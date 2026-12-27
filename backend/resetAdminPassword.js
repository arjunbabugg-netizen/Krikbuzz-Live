
require("dotenv").config();

const bcrypt = require("bcryptjs");
const pool = require("./config/db");

async function resetAdminPassword() {
    try {
        const email = process.env.ADMIN_EMAIL;
        const password = process.env.ADMIN_PASSWORD;

        if (!email || !password || password.length < 12) {
            throw new Error(
                "Check ADMIN_EMAIL and ADMIN_PASSWORD in .env. Password must have at least 12 characters."
            );
        }

        const hashedPassword = await bcrypt.hash(password, 12);

        const result = await pool.query(
            `UPDATE users
             SET password_hash = $1
             WHERE email = $2 AND role = 'admin'
             RETURNING id, name, email, role`,
            [hashedPassword, email.toLowerCase()]
        );

        if (result.rows.length === 0) {
            console.log("Admin account not found. No account was changed.");
        } else {
            console.log("Admin password reset successfully!");
            console.log(result.rows[0]);
        }

    } catch (error) {
        console.error("Password reset failed:", error.message);
    } finally {
        await pool.end();
    }
}

resetAdminPassword();
