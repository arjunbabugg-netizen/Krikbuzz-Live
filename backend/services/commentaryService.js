
const pool = require("../config/db");
const { broadcastCommentary } = require("../websocket");

function generateCommentary(ball) {
    const batsman = ball.batsman || "The batter";
    const bowler = ball.bowler || "The bowler";

    const runs = Number(ball.runs_batsman || 0);
    const totalRuns = Number(ball.total_runs || 0);

    const over = ball.over_number;
    const delivery = ball.delivery_number;

    const position = `${over}.${delivery}`;

    if (ball.wicket) {
        return `WICKET! ${bowler} gets ${batsman} out at ${position}.`;
    }

    if (runs === 6) {
        return `SIX! ${batsman} launches ${bowler} for a maximum at ${position}.`;
    }

    if (runs === 4) {
        return `FOUR! ${batsman} finds the boundary against ${bowler} at ${position}.`;
    }

    if (totalRuns === 0) {
        return `Dot ball! ${bowler} keeps ${batsman} from scoring at ${position}.`;
    }

    if (runs === 0 && totalRuns > 0) {
        return `${totalRuns} extra run(s) conceded by ${bowler} at ${position}.`;
    }

    return `${batsman} scores ${runs} run(s) off ${bowler} at ${position}. Total runs from the delivery: ${totalRuns}.`;
}

async function generateAndSaveCommentary(ball) {
    const commentaryText = generateCommentary(ball);

    const result = await pool.query(
        `INSERT INTO commentary
            (ball_id, match_id, commentary_text)
         VALUES ($1, $2, $3)
         ON CONFLICT (ball_id) DO NOTHING
         RETURNING *`,
        [ball.id, ball.match_id, commentaryText]
    );

    if (result.rows.length > 0) {
        const savedCommentary = result.rows[0];

        broadcastCommentary(ball.match_id, savedCommentary);

        console.log("Commentary generated:", commentaryText);

        return savedCommentary;
    }

    return null;
}

module.exports = {
    generateCommentary,
    generateAndSaveCommentary
};
