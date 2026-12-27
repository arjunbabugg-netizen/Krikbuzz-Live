const express = require("express");
const router = express.Router();

const pool = require("../config/db");

const {
    authenticateToken
} = require("../middleware/authMiddleware");

// GET /api/matches/:id/leaderboard
router.get("/:id/leaderboard", authenticateToken, async (req, res) => {
    try {
        const matchId = req.params.id;

        const result = await pool.query(
            `SELECT
                u.id AS user_id,
                u.name,
                ls.total_points
             FROM leaderboard_scores ls
             JOIN users u ON u.id = ls.user_id
             WHERE ls.match_id = $1
             ORDER BY ls.total_points DESC, u.name ASC`,
            [matchId]
        );

        return res.status(200).json({
            matchId,
            leaderboard: result.rows
        });

    } catch (error) {
        console.error("Leaderboard error:", error.message);

        return res.status(500).json({
            message: "Failed to fetch leaderboard."
        });
    }
});

module.exports = router;