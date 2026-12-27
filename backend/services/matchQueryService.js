
const pool = require("../config/db");

async function answerMatchQuestion(matchId, question) {
    const normalized = question.toLowerCase().trim();

    // Check whether the match exists.
    const matchResult = await pool.query(
        `SELECT id, team1, team2, status, current_innings
         FROM matches
         WHERE id = $1`,
        [matchId]
    );

    if (matchResult.rows.length === 0) {
        return "I could not find this match.";
    }

    const match = matchResult.rows[0];

    // Get current innings information.
    const inningsResult = await pool.query(
        `SELECT id, innings_number, batting_team, bowling_team
         FROM innings
         WHERE match_id = $1 AND innings_number = $2`,
        [matchId, match.current_innings]
    );

    if (inningsResult.rows.length === 0) {
        return "There are no recorded innings statistics yet.";
    }

    const innings = inningsResult.rows[0];

    // Get current innings score.
    const scoreResult = await pool.query(
        `SELECT
            COALESCE(SUM(total_runs), 0) AS runs,
            COUNT(*) FILTER (WHERE wicket = TRUE) AS wickets,
            COUNT(*) FILTER (WHERE is_legal = TRUE) AS legal_balls,
            COUNT(*) FILTER (
                WHERE runs_batsman = 4
            ) AS fours,
            COUNT(*) FILTER (
                WHERE runs_batsman = 6
            ) AS sixes
         FROM balls
         WHERE match_id = $1 AND innings_id = $2`,
        [matchId, innings.id]
    );

    const score = scoreResult.rows[0];

    const runs = Number(score.runs);
    const wickets = Number(score.wickets);
    const legalBalls = Number(score.legal_balls);

    const overs =
        Math.floor(legalBalls / 6) + "." + (legalBalls % 6);

    // Total runs question.
    if (
        normalized.includes("run") ||
        normalized.includes("score")
    ) {
        if (
            normalized.includes("virat") ||
            normalized.includes("kohli")
        ) {
            const batterResult = await pool.query(
                `SELECT COALESCE(SUM(runs_batsman), 0) AS runs
                 FROM balls
                 WHERE match_id = $1
                   AND innings_id = $2
                   AND batsman ILIKE '%Virat Kohli%'`,
                [matchId, innings.id]
            );

            return `Virat Kohli has scored ${batterResult.rows[0].runs} runs.`;
        }

        return `${innings.batting_team} has scored ${runs}/${wickets} in ${overs} overs.`;
    }

    // Wickets question.
    if (normalized.includes("wicket")) {
        return `${innings.batting_team} has lost ${wickets} wickets.`;
    }

    // Overs question.
    if (normalized.includes("over")) {
        return `${innings.batting_team} has played ${overs} overs.`;
    }

    // Fours question.
    if (normalized.includes("four") || normalized.includes("boundary")) {
        return `${innings.batting_team} has hit ${score.fours} fours.`;
    }

    // Sixes question.
    if (normalized.includes("six")) {
        return `${innings.batting_team} has hit ${score.sixes} sixes.`;
    }

    // Current batting team.
    if (
        normalized.includes("batting") ||
        normalized.includes("batting team")
    ) {
        return `${innings.batting_team} is the current batting team.`;
    }

    // Current bowling team.
    if (normalized.includes("bowling")) {
        return `${innings.bowling_team} is the current bowling team.`;
    }

    // Latest recorded batter.
    if (
        normalized.includes("who is batting") ||
        normalized.includes("batsman")
    ) {
        const result = await pool.query(
            `SELECT batsman
             FROM balls
             WHERE match_id = $1 AND innings_id = $2
             ORDER BY seq DESC
             LIMIT 1`,
            [matchId, innings.id]
        );

        if (result.rows.length === 0) {
            return "No batter has been recorded yet.";
        }

        return `The latest recorded batter is ${result.rows[0].batsman}.`;
    }

    // Latest recorded bowler.
    if (normalized.includes("bowler")) {
        const result = await pool.query(
            `SELECT bowler
             FROM balls
             WHERE match_id = $1 AND innings_id = $2
             ORDER BY seq DESC
             LIMIT 1`,
            [matchId, innings.id]
        );

        if (result.rows.length === 0) {
            return "No bowler has been recorded yet.";
        }

        return `The latest recorded bowler is ${result.rows[0].bowler}.`;
    }

    return "I don't have enough information to answer that question from the match database.";
}

module.exports = { answerMatchQuestion };
