
const express = require("express");
const router = express.Router();
const pool = require("../config/db");

// GET live scoreboard for a match
router.get("/:id/score", async (req, res) => {
    try {
        const matchId = req.params.id;

        const matchResult = await pool.query(
            `SELECT id, team1, team2, status, current_innings
             FROM matches
             WHERE id = $1`,
            [matchId]
        );

        if (matchResult.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Match not found"
            });
        }

        const scoreResult = await pool.query(
            `SELECT
                i.innings_number,
                i.batting_team,
                COALESCE(SUM(b.total_runs), 0)::int AS runs,
                COUNT(*) FILTER (WHERE b.wicket = TRUE)::int AS wickets,
                COUNT(*) FILTER (WHERE b.is_legal = TRUE)::int AS legal_balls
             FROM innings i
             LEFT JOIN balls b ON b.innings_id = i.id
             WHERE i.match_id = $1
             GROUP BY i.id, i.innings_number, i.batting_team
             ORDER BY i.innings_number`,
            [matchId]
        );

        const innings = scoreResult.rows.map(item => {
            const legalBalls = item.legal_balls;

            return {
                innings: item.innings_number,
                battingTeam: item.batting_team,
                runs: item.runs,
                wickets: item.wickets,
                legalBalls,
                overs: `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`
            };
        });

        res.status(200).json({
            success: true,
            match: matchResult.rows[0],
            innings
        });

    } catch (error) {
    console.error("========== SCOREBOARD ERROR ==========");
    console.error(error);
    console.error(error.stack);
    console.error("======================================");

    res.status(500).json({
        success: false,
        message: "Unable to calculate scoreboard"
    });
}
});

module.exports = router;
