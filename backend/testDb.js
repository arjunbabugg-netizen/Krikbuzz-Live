
require("dotenv").config();

const pool = require("./config/db");

async function testDatabase() {
    try {
        const result = await pool.query(
            "SELECT NOW() AS current_time"
        );

        console.log("================================");
        console.log("Krikbuzz Live Database Connected!");
        console.log("Current Database Time:");
        console.log(result.rows[0].current_time);
        console.log("================================");

        const matches = await pool.query(
            "SELECT * FROM matches"
        );

        console.log("Available Matches:");
        console.log(matches.rows);

    } catch (error) {
        console.error("Database Test Failed:", error.message);
    } finally {
        await pool.end();
    }
}

testDatabase();
