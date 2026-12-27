
const express = require("express");
const router = express.Router();
const pool = require("../config/db");

// GET all cricket matches
router.get("/", async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT
                id,
                team1,
                team2,
                status,
                current_innings
             FROM matches
             ORDER BY created_at DESC`
        );

        res.status(200).json({
            success: true,
            count: result.rows.length,
            matches: result.rows
        });

    } catch (error) {
        console.error("Get matches error:", error.message);

        res.status(500).json({
            success: false,
            message: "Unable to retrieve matches"
        });
    }
});

// GET one match by ID
router.get("/:id", async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT id, team1, team2, status, current_innings
             FROM matches
             WHERE id = $1`,
            [req.params.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Match not found"
            });
        }

        res.status(200).json({
            success: true,
            match: result.rows[0]
        });

    } catch (error) {
        console.error("Get match error:", error.message);

        res.status(500).json({
            success: false,
            message: "Unable to retrieve match"
        });
    }
});

module.exports = router;
