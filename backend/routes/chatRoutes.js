
const express = require("express");
const pool = require("../config/db");

const {
    authenticateToken,
    authorizeRole
} = require("../middleware/authMiddleware");

const { broadcastChat } = require("../websocket");
const { moderateMessage } = require("../services/moderationService");

const router = express.Router();

// Temporary in-memory rate limiter.
// Maximum 5 messages per user in 10 seconds.
const messageAttempts = new Map();

function checkRateLimit(userId) {
    const now = Date.now();
    const windowMs = 10 * 1000;

    const recentMessages = (messageAttempts.get(userId) || [])
        .filter(timestamp => now - timestamp < windowMs);

    if (recentMessages.length >= 5) {
        messageAttempts.set(userId, recentMessages);
        return false;
    }

    recentMessages.push(now);
    messageAttempts.set(userId, recentMessages);

    return true;
}

// POST /api/matches/:id/chat
router.post(
    "/:id/chat",
    authenticateToken,
    authorizeRole("fan"),
    async (req, res) => {
        try {
            const matchId = req.params.id;
            const userId = req.user.id;
            const { text } = req.body;

            if (typeof text !== "string" || !text.trim()) {
                return res.status(400).json({
                    message: "Message text is required."
                });
            }

            const message = text.trim();

            if (message.length > 500) {
                return res.status(400).json({
                    message: "Message cannot exceed 500 characters."
                });
            }

            const match = await pool.query(
                "SELECT id FROM matches WHERE id = $1",
                [matchId]
            );

            if (match.rows.length === 0) {
                return res.status(404).json({
                    message: "Match not found."
                });
            }

            if (!checkRateLimit(userId)) {
                return res.status(429).json({
                    message: "Maximum 5 messages allowed in 10 seconds."
                });
            }

            // Temporary rule-based moderation.
            const moderation = moderateMessage(message);

            if (!moderation.allowed) {
                return res.status(422).json({
                    message: moderation.reason
                });
            }

            const result = await pool.query(
                `INSERT INTO chat_messages
                    (user_id, match_id, message, is_moderated)
                 VALUES ($1, $2, $3, TRUE)
                 RETURNING id, user_id, match_id, message, created_at`,
                [userId, matchId, message]
            );

            const userResult = await pool.query(
                "SELECT name FROM users WHERE id = $1",
                [userId]
            );

            const chatMessage = {
                ...result.rows[0],
                user_name: userResult.rows[0].name
            };

            // Send the message to connected fans.
            broadcastChat(matchId, chatMessage);

            return res.status(201).json({
                message: "Chat message sent successfully.",
                chat: chatMessage
            });

        } catch (error) {
            console.error("Chat error:", error.message);

            return res.status(500).json({
                message: "Unable to send chat message."
            });
        }
    }
);

// GET /api/matches/:id/chat
router.get(
    "/:id/chat",
    authenticateToken,
    async (req, res) => {
        try {
            const matchId = req.params.id;

            const result = await pool.query(
                `SELECT
                    c.id,
                    c.user_id,
                    u.name AS user_name,
                    c.match_id,
                    c.message,
                    c.created_at
                 FROM chat_messages c
                 JOIN users u ON u.id = c.user_id
                 WHERE c.match_id = $1
                 ORDER BY c.created_at DESC
                 LIMIT 50`,
                [matchId]
            );

            return res.status(200).json({
                chats: result.rows.reverse()
            });

        } catch (error) {
            console.error("Chat history error:", error.message);

            return res.status(500).json({
                message: "Unable to retrieve chat history."
            });
        }
    }
);

module.exports = router;
