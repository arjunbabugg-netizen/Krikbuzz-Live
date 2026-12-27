
require("dotenv").config();

const bcrypt = require("bcryptjs");
const pool = require("./config/db");

async function createAdmin() {
    try {
        const name = process.env.ADMIN_NAME;
        const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
        const password = process.env.ADMIN_PASSWORD;

        if (!name || !email || !password || password.length < 12) {
            throw new Error(
                "Set ADMIN_NAME, ADMIN_EMAIL and a password of at least 12 characters in .env"
            );
        }

        const passwordHash = await bcrypt.hash(password, 12);

        const result = await pool.query(
            `INSERT INTO users (name, email, password_hash, role)
             VALUES ($1, $2, $3, 'admin')
             ON CONFLICT (email) DO NOTHING
             RETURNING id, name, email, role`,
            [name, email, passwordHash]
        );

        if (result.rows.length === 0) {
            console.log("This email already exists. No changes made.");
        } else {
            console.log("Admin account created:");
            console.log(result.rows[0]);
        }

    } catch (error) {
        console.error("Admin creation failed:", error.message);
        process.exitCode = 1;
    } finally {
        await pool.end();
    }
}

createAdmin();
