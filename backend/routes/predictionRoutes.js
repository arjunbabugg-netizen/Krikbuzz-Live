const express = require("express");
const router = express.Router();

const pool = require("../config/db");
const {
    authenticateToken,
    authorizeRole
} = require("../middleware/authMiddleware");

// POST /api/matches/:id/predictions
router.post(
    "/:id/predictions",
    authenticateToken,
    authorizeRole("fan"),
    async (req, res) => {
        const { innings, over, bucket } = req.body;
        const matchId = req.params.id;
        const userId = req.user.id;

        const validBuckets = ["0-5", "6-10", "11+"];

        if (
            !Number.isInteger(innings) ||
            innings < 1 ||
            !Number.isInteger(over) ||
            over < 0 ||
            !validBuckets.includes(bucket)
        ) {
            return res.status(400).json({
                message: "Invalid innings, over, or prediction bucket."
            });
        }

        const client = await pool.connect();

        try {
            await client.query("BEGIN");

            // Lock the match row to prevent a race with ball simulation.
            const matchResult = await client.query(
                "SELECT id FROM matches WHERE id = $1 FOR UPDATE",
                [matchId]
            );

            if (matchResult.rows.length === 0) {
                await client.query("ROLLBACK");
                return res.status(404).json({
                    message: "Match not found."
                });
            }

            // Find the innings using its innings number.
            const inningsResult = await client.query(
                `SELECT id
                 FROM innings
                 WHERE match_id = $1 AND innings_number = $2`,
                [matchId, innings]
            );

            if (inningsResult.rows.length === 0) {
                await client.query("ROLLBACK");
                return res.status(404).json({
                    message: "Innings not found."
                });
            }

            const inningsId = inningsResult.rows[0].id;

            // Reject predictions if the requested over has started.
            const ballResult = await client.query(
                `SELECT id
                 FROM balls
                 WHERE match_id = $1
                   AND innings_id = $2
                   AND over_number = $3
                 LIMIT 1`,
                [matchId, inningsId, over]
            );

            if (ballResult.rows.length > 0) {
                await client.query("ROLLBACK");
                return res.status(409).json({
                    message: "Predictions are locked because this over has started."
                });
            }

            const result = await client.query(
                `INSERT INTO predictions
                    (user_id, match_id, innings, over_number, bucket)
                 VALUES ($1, $2, $3, $4, $5)
                 RETURNING *`,
                [userId, matchId, innings, over, bucket]
            );

            await client.query("COMMIT");

            return res.status(201).json({
                message: "Prediction submitted successfully.",
                prediction: result.rows[0]
            });

        } catch (error) {
            await client.query("ROLLBACK");

            if (error.code === "23505") {
                return res.status(409).json({
                    message: "You have already submitted a prediction for this over."
                });
            }

            console.error("Prediction error:", error.message);

            return res.status(500).json({
                message: "Failed to submit prediction."
            });

        } finally {
            client.release();
        }
    }
);

module.exports = router;