
const express = require("express");
const router = express.Router();
const pool = require("../config/db");

// GET ball-by-ball details for a match
// Example: /api/matches/demo/balls?since=0

router.get("/:id/balls", async (req, res) => {
    try {
        const matchId = req.params.id;
        const since = Number(req.query.since ?? 0);

        if (!Number.isSafeInteger(since) || since < 0) {
            return res.status(400).json({
                success: false,
                message: "since must be a non-negative integer"
            });
        }

        // Check whether match exists
        const match = await pool.query(
            "SELECT id FROM matches WHERE id = $1",
            [matchId]
        );

        if (match.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Match not found"
            });
        }

        // Retrieve balls after the supplied sequence number
        const result = await pool.query(
            `SELECT
                seq,
                innings_id,
                over_number,
                delivery_number,
                batsman,
                bowler,
                runs_batsman,
                extras,
                total_runs,
                extra_type,
                is_legal,
                wicket,
                wicket_type,
                dismissed_player,
                created_at
             FROM balls
             WHERE match_id = $1 AND seq > $2
             ORDER BY seq ASC
             LIMIT 500`,
            [matchId, since]
        );

        res.status(200).json({
            success: true,
            matchId,
            balls: result.rows
        });

    } catch (error) {
        console.error("Get balls error:", error.message);

        res.status(500).json({
            success: false,
            message: "Unable to retrieve ball details"
        });
    }
});

module.exports = router;
