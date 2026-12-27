
const { attachWebSocketServer } = require("./websocket");

const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const http = require("http");
require("dotenv").config();

const authRoutes = require("./routes/authRoutes");
const matchRoutes = require("./routes/matchRoutes");
const ballRoutes = require("./routes/ballRoutes");
const scoreRoutes = require("./routes/scoreRoutes");
const simulationRoutes = require("./routes/simulationRoutes");
const predictionRoutes = require("./routes/predictionRoutes");
const leaderboardRoutes = require("./routes/leaderboardRoutes");
const chatRoutes = require("./routes/chatRoutes");
const askRoutes = require("./routes/askRoutes");

const {
    authenticateToken,
    authorizeRole
} = require("./middleware/authMiddleware");

const app = express();
const server = http.createServer(app);

const PORT = process.env.PORT || 5000;

// Security middleware
app.use(helmet());

app.use(cors({
    origin: process.env.CLIENT_URL || "http://localhost:5173"
}));

app.use(express.json({ limit: "10kb" }));

// Home route
app.get("/", (req, res) => {
    res.json({
        message: "Welcome to Krikbuzz Live API"
    });
});

// Health check
app.get("/api/health", (req, res) => {
    res.status(200).json({
        status: "ok"
    });
});


// Protected profile API
app.get(
    "/api/auth/me",
    authenticateToken,
    async (req, res) => {
        const pool = require("./config/db");

        try {
            const result = await pool.query(
                `SELECT id, name, email, role, created_at
                 FROM users WHERE id = $1`,
                [req.user.id]
            );

            if (result.rows.length === 0) {
                return res.status(401).json({
                    error: "User account not found"
                });
            }

            res.json({
                user: result.rows[0]
            });

        } catch (error) {
            console.error(error);

            res.status(500).json({
                error: "Unable to retrieve profile"
            });
        }
    }
);

// Admin-only test route
app.get(
    "/api/admin/dashboard",
    authenticateToken,
    authorizeRole("admin"),
    (req, res) => {
        res.json({
            message: "Welcome to Krikbuzz Admin Dashboard",
            user: req.user
        });
    }
);

// Authentication APIs
app.use("/api/auth", authRoutes);
app.use("/api/matches", matchRoutes);
app.use("/api/matches", ballRoutes);
app.use("/api/matches", scoreRoutes);
app.use("/api/matches", simulationRoutes);
app.use("/api/matches", predictionRoutes);
app.use("/api/matches", leaderboardRoutes);
app.use("/api/matches", chatRoutes);
app.use("/api/matches", askRoutes);

// 404
app.use((req, res) => {
    res.status(404).json({
        error: "Route not found"
    });
});

// Global error handler
app.use((err, req, res, next) => {
    console.error(err);

    res.status(500).json({
        error: "Internal server error"
    });
});


// Attach WebSocket to the same HTTP server
attachWebSocketServer(server);
server.listen(PORT, () => {
    console.log("================================");
    console.log("Krikbuzz Live Backend Started");
    console.log(`Server: http://localhost:${PORT}`);
    console.log("================================");
});

