const {
    generateAndSaveCommentary
} = require("./commentaryService");
const pool = require("../config/db");
const { broadcastBall } = require("../websocket");

const buckets = ["0-5", "6-10", "11+"];

function getBucket(runs) {
    if (runs <= 5) return "0-5";
    if (runs <= 10) return "6-10";
    return "11+";
}

function calculatePoints(predictedBucket, actualBucket) {
    const predictedIndex = buckets.indexOf(predictedBucket);
    const actualIndex = buckets.indexOf(actualBucket);

    if (predictedIndex === actualIndex) return 10;
    if (Math.abs(predictedIndex - actualIndex) === 1) return 3;

    return 0;
}

async function scoreCompletedOver(client, matchId, inningsId, overNumber) {
    // Find the innings number.
    const inningsResult = await client.query(
        `SELECT innings_number
         FROM innings
         WHERE id = $1 AND match_id = $2`,
        [inningsId, matchId]
    );

    if (inningsResult.rows.length === 0) {
        throw new Error("Innings not found.");
    }

    const inningsNumber = inningsResult.rows[0].innings_number;

    // Count legal balls and calculate total runs.
    const overResult = await client.query(
        `SELECT
            COUNT(*) FILTER (WHERE is_legal = TRUE) AS legal_balls,
            COALESCE(SUM(total_runs), 0) AS total_runs
         FROM balls
         WHERE match_id = $1
           AND innings_id = $2
           AND over_number = $3`,
        [matchId, inningsId, overNumber]
    );

    const legalBalls = Number(overResult.rows[0].legal_balls);

    // An over is complete after six legal deliveries.
    if (legalBalls < 6) {
        return;
    }

    const totalRuns = Number(overResult.rows[0].total_runs);
    const actualBucket = getBucket(totalRuns);

    // Find all fan predictions for this over.
    const predictionResult = await client.query(
        `SELECT id, user_id, bucket
         FROM predictions
         WHERE match_id = $1
           AND innings = $2
           AND over_number = $3`,
        [matchId, inningsNumber, overNumber]
    );

    // Calculate and save each prediction's points.
    for (const prediction of predictionResult.rows) {
        const points = calculatePoints(
            prediction.bucket,
            actualBucket
        );

        await client.query(
            `UPDATE predictions
             SET points = $1
             WHERE id = $2`,
            [points, prediction.id]
        );
    }

    // Recalculate the leaderboard from all saved predictions.
    await client.query(
        `INSERT INTO leaderboard_scores
            (user_id, match_id, total_points)
         SELECT
            user_id,
            match_id,
            COALESCE(SUM(points), 0)
         FROM predictions
         WHERE match_id = $1
         GROUP BY user_id, match_id
         ON CONFLICT (user_id, match_id)
         DO UPDATE SET
            total_points = EXCLUDED.total_points,
            updated_at = CURRENT_TIMESTAMP`,
        [matchId]
    );

    console.log(
        `Over ${overNumber} completed. Runs: ${totalRuns}. Bucket: ${actualBucket}`
    );
}

async function addBall(ballData) {
    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        // Lock the match to serialize ball sequence updates.
        const matchResult = await client.query(
            "SELECT id FROM matches WHERE id = $1 FOR UPDATE",
            [ballData.matchId]
        );

        if (matchResult.rows.length === 0) {
            throw new Error("Match not found.");
        }

        // Generate the next sequence number.
        const seqResult = await client.query(
            `SELECT COALESCE(MAX(seq), 0) + 1 AS next_seq
             FROM balls
             WHERE match_id = $1`,
            [ballData.matchId]
        );

        const seq = Number(seqResult.rows[0].next_seq);

        // Insert the new ball.
        const result = await client.query(
            `INSERT INTO balls (
                match_id, innings_id, seq, over_number, delivery_number,
                batsman, bowler, runs_batsman, extras, total_runs,
                extra_type, is_legal, wicket, wicket_type, dismissed_player
            )
            VALUES (
                $1, $2, $3, $4, $5, $6, $7,
                $8, $9, $10, $11, $12, $13, $14, $15
            )
            RETURNING *`,
            [
                ballData.matchId,
                ballData.inningsId,
                seq,
                ballData.overNumber,
                ballData.deliveryNumber,
                ballData.batsman,
                ballData.bowler,
                ballData.runsBatsman,
                ballData.extras,
                ballData.totalRuns,
                ballData.extraType,
                ballData.isLegal,
                ballData.wicket,
                ballData.wicketType,
                ballData.dismissedPlayer
            ]
        );

        const savedBall = result.rows[0];

        // Check whether this delivery completed the over.
        await scoreCompletedOver(
            client,
            ballData.matchId,
            ballData.inningsId,
            ballData.overNumber
        );

        await client.query("COMMIT");

// Immediately broadcast the saved ball.
broadcastBall(ballData.matchId, savedBall);

// Generate and save commentary asynchronously.
setImmediate(() => {
    generateAndSaveCommentary(savedBall)
        .catch(error => {
            console.error(
                "Commentary generation failed:",
                error.message
            );
        });
});

return savedBall;

    } catch (error) {
        await client.query("ROLLBACK");
        throw error;

    } finally {
        client.release();
    }
}

module.exports = { addBall };





