
const express = require("express");

const {
    authenticateToken
} = require("../middleware/authMiddleware");

const {
    answerMatchQuestion
} = require("../services/matchQueryService");

const router = express.Router();

// POST /api/matches/:id/ask
router.post(
    "/:id/ask",
    authenticateToken,
    async (req, res) => {
        try {
            const matchId = req.params.id;
            const { question } = req.body;

            if (
                typeof question !== "string" ||
                !question.trim()
            ) {
                return res.status(400).json({
                    message: "Please provide a question."
                });
            }

            if (question.length > 300) {
                return res.status(400).json({
                    message: "Question cannot exceed 300 characters."
                });
            }

            const answer = await answerMatchQuestion(
                matchId,
                question
            );

            return res.status(200).json({
                question,
                answer
            });

        } catch (error) {
            console.error("Ask Match error:", error.message);

            return res.status(500).json({
                message: "Unable to answer your question."
            });
        }
    }
);

module.exports = router;
