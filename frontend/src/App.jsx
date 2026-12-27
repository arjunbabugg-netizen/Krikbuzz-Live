

import Login from "./Login";
import React, { useEffect, useState } from "react";
import {
    Activity,
    Trophy,
    MessageCircle,
    Brain,
    Radio,
    RefreshCw
} from "lucide-react";

import "./App.css";

const API_URL = "http://localhost:5000";
const MATCH_ID = "demo";

function App() {
    const [match, setMatch] = useState(null);
    const [innings, setInnings] = useState([]);
    const [recentBalls, setRecentBalls] = useState([]);
    const [commentary, setCommentary] = useState([]);
    const [connection, setConnection] = useState("Connecting");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [predictionOver, setPredictionOver] = useState("0");
const [predictionBucket, setPredictionBucket] = useState("6-10");
const [predictionMessage, setPredictionMessage] = useState("");
const [predictionLoading, setPredictionLoading] = useState(false);

const [leaderboard, setLeaderboard] = useState([]);
const [leaderboardError, setLeaderboardError] = useState("");
    const [authToken, setAuthToken] = useState(
    () => localStorage.getItem("krikbuzz_token") || ""
);

const [user, setUser] = useState(() => {
    const savedUser = localStorage.getItem("krikbuzz_user");
    return savedUser ? JSON.parse(savedUser) : null;
});

function handleLogin(token, userData) {
    localStorage.setItem("krikbuzz_token", token);
    localStorage.setItem("krikbuzz_user", JSON.stringify(userData));

    setAuthToken(token);
    setUser(userData);
}
async function loadLeaderboard() {
    try {
        const response = await fetch(
            `${API_URL}/api/matches/${MATCH_ID}/leaderboard`,
            {
                headers: {
                    Authorization: `Bearer ${authToken}`
                }
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.message || "Unable to load leaderboard"
            );
        }

        setLeaderboard(data.leaderboard || []);
        setLeaderboardError("");
    } catch (err) {
        setLeaderboardError(err.message);
    }
}

async function submitPrediction(event) {
    event.preventDefault();

    setPredictionLoading(true);
    setPredictionMessage("");

    try {
        const response = await fetch(
            `${API_URL}/api/matches/${MATCH_ID}/predictions`,
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${authToken}`
                },
                body: JSON.stringify({
                    innings: Number(currentInnings?.innings || 1),
                    over: Number(predictionOver),
                    bucket: predictionBucket
                })
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.message || `Request failed (${response.status})`
            );
        }

        setPredictionMessage(
            "Prediction submitted successfully!"
        );

        await loadLeaderboard();

    } catch (err) {
        setPredictionMessage(err.message);
    } finally {
        setPredictionLoading(false);
    }
}

    useEffect(() => {
        let socket;
        let active = true;

        async function loadScore() {
            try {
                const response = await fetch(
                    `${API_URL}/api/matches/${MATCH_ID}/score`
                );

                if (!response.ok) {
                    throw new Error("Unable to load scoreboard");
                }

                const data = await response.json();

                if (!active) return;

                setMatch(data.match);
                setInnings(data.innings || []);
                setError("");
            } catch (err) {
                if (active) {
                    setError(err.message);
                }
            } finally {
                if (active) {
                    setLoading(false);
                }
            }
        }
        useEffect(() => {
    if (authToken) {
        loadLeaderboard();
    }
}, [authToken]);

        loadScore();

        socket = new WebSocket(
            `ws://localhost:5000/ws?matchId=${MATCH_ID}&since=0`
        );

        socket.onopen = () => {
            if (active) {
                setConnection("Connected");
            }
        };

        socket.onmessage = (event) => {
            try {
                const data = JSON.parse(event.data);

                if (data.type === "ball" && data.ball) {
                    const ball = data.ball;

                    setRecentBalls(previous => {
                        const updated = [
                            ball,
                            ...previous.filter(
                                item =>
                                    Number(item.seq) !== Number(ball.seq)
                            )
                        ];

                        return updated
                            .sort((a, b) => Number(b.seq) - Number(a.seq))
                            .slice(0, 8);
                    });

                    // Refresh scoreboard after receiving a ball.
                    loadScore();
                }

                if (data.type === "commentary" && data.commentary) {
                    setCommentary(previous => [
                        data.commentary,
                        ...previous.filter(
                            item => item.id !== data.commentary.id
                        )
                    ].slice(0, 5));
                }

            } catch (err) {
                console.error("Invalid WebSocket message:", err);
            }
        };

        socket.onclose = () => {
            if (active) {
                setConnection("Disconnected");
            }
        };

        socket.onerror = (err) => {
            console.error("WebSocket error:", err);

            if (active) {
                setConnection("Connection error");
            }
        };

        return () => {
            active = false;

            if (socket) {
                socket.close();
            }
        };
    }, []);

    const currentInnings = innings.find(
        item =>
            Number(item.innings) === Number(match?.current_innings)
    ) || innings[0];

    const runRate =
        currentInnings &&
        Number(currentInnings.legalBalls) > 0
            ? (
                Number(currentInnings.runs) /
                (Number(currentInnings.legalBalls) / 6)
            ).toFixed(2)
            : "0.00";

    function formatBall(ball) {
        if (ball.wicket) return "W";

        if (
            Number(ball.extras) > 0 &&
            Number(ball.runs_batsman) === 0
        ) {
            return `${ball.total_runs}E`;
        }

        return String(ball.total_runs);
    }
    if (!authToken || !user) {
    return <Login onLogin={handleLogin} />;
}

    return (
        <div className="app">

            <header className="navbar">
                <h1>🏏 Krikbuzz Live</h1>

                <nav>
                    <a href="#score">Live Score</a>
                    <a href="#deliveries">Deliveries</a>
                    <a href="#commentary">Commentary</a>
                    <a href="#predictions">Predictions</a>
                    <a href="#chat">Fan Chat</a>
                    <a href="#ask">Ask Match</a>
                    <a href="#leaderboard">Leaderboard</a>
                </nav>

                <span className="connection-status">
                    <span
                        className={
                            connection === "Connected"
                                ? "status-dot connected"
                                : "status-dot disconnected"
                        }
                    />
                    {connection}
                </span>
            </header>

            <main>

                <section className="hero">
                    <p className="live-label">
                        <Radio size={17} />
                        LIVE CRICKET CENTRE
                    </p>

                    <h2>Welcome to Krikbuzz Live</h2>

                    <p>
                        Experience live cricket scores,
                        commentary and fan predictions.
                    </p>
                </section>

                <section className="score-card" id="score">

                    {loading ? (
                        <p>Loading live scoreboard...</p>
                    ) : error ? (
                        <div className="error-message">
                            {error}
                            <p>Check whether your backend server is running.</p>
                        </div>
                    ) : match && currentInnings ? (
                        <>
                            <h2>
                                {match.team1} vs {match.team2}
                            </h2>

                            <p className="batting-team">
                                {currentInnings.battingTeam} batting
                            </p>

                            <div className="score">
                                <h1>
                                    {currentInnings.runs}/
                                    {currentInnings.wickets}
                                </h1>

                                <p>
                                    {currentInnings.overs} Overs
                                </p>
                            </div>

                            <div className="score-details">
                                <p>
                                    Run Rate: <strong>{runRate}</strong>
                                </p>

                                <p>
                                    Innings: {currentInnings.innings}
                                </p>
                            </div>

                            <span className="live-status">
                                {match.status}
                            </span>
                        </>
                    ) : (
                        <p>No scoreboard information available.</p>
                    )}

                    <button
                        className="refresh-btn"
                        onClick={() => window.location.reload()}
                    >
                        <RefreshCw size={16} />
                        Refresh
                    </button>

                </section>

                <section
                    className="live-section"
                    id="deliveries"
                >
                    <h2>Recent Deliveries</h2>

                    <p className="section-description">
                        Latest eight deliveries received from the server.
                    </p>

                    <div className="ball-list">
                        {recentBalls.length > 0 ? (
                            recentBalls.map(ball => (
                                <div
                                    className={
                                        ball.wicket
                                            ? "ball wicket-ball"
                                            : "ball"
                                    }
                                    key={ball.seq}
                                    title={`Sequence ${ball.seq}`}
                                >
                                    {formatBall(ball)}
                                </div>
                            ))
                        ) : (
                            <p>No deliveries received yet.</p>
                        )}
                    </div>
                </section>

                <section
                    className="live-section"
                    id="commentary"
                >
                    <h2>Live Commentary</h2>

                    <p className="section-description">
                        Commentary generated for incoming deliveries.
                    </p>

                    {commentary.length > 0 ? (
                        commentary.map((item, index) => (
                            <div
                                className="commentary-card"
                                key={item.id || index}
                            >
                                <Radio size={18} />
                                <p>{item.commentary_text}</p>
                            </div>
                        ))
                    ) : (
                        <p>No new commentary received yet.</p>
                    )}
                </section>

                <section className="features">

                    <section className="feature-card prediction-card" id="predictions">

    <Trophy size={30} />

    <h2>Match Predictions</h2>

    <p>Predict the total runs in an upcoming over.</p>

    <form onSubmit={submitPrediction}>

        <label htmlFor="predictionOver">
            Over Number (0-based)
        </label>

        <input
            id="predictionOver"
            type="number"
            min="0"
            value={predictionOver}
            onChange={(e) => setPredictionOver(e.target.value)}
            required
        />

        <label htmlFor="predictionBucket">
            Expected Runs
        </label>

        <select
            id="predictionBucket"
            value={predictionBucket}
            onChange={(e) => setPredictionBucket(e.target.value)}
        >
            <option value="0-5">0–5 Runs</option>
            <option value="6-10">6–10 Runs</option>
            <option value="11+">11+ Runs</option>
        </select>

        <button
            type="submit"
            disabled={predictionLoading}
        >
            {predictionLoading
                ? "Submitting..."
                : "Submit Prediction"}
        </button>

    </form>

    {predictionMessage && (
        <p className="prediction-message" role="status">
            {predictionMessage}
        </p>
    )}

</section>
                    <section className="live-section" id="leaderboard">

    <h2>
        <Trophy size={24} /> Fan Leaderboard
    </h2>

    <p className="section-description">
        Top fans ranked by prediction points.
    </p>

    {leaderboardError ? (
        <p className="error-message">
            {leaderboardError}
        </p>
    ) : leaderboard.length > 0 ? (

        <div className="leaderboard-list">

            {leaderboard.map((player, index) => (

                <div className="leaderboard-item" key={player.user_id}>

                    <span className="leaderboard-rank">
                        #{index + 1}
                    </span>

                    <span className="leaderboard-name">
                        {player.name}
                        {Number(player.user_id) === Number(user.id)
                            ? " (You)"
                            : ""}
                    </span>

                    <strong>
                        {player.total_points} points
                    </strong>

                </div>

            ))}

        </div>

    ) : (
        <p>No leaderboard scores yet. Complete an over to earn points!</p>
    )}

    <button
        className="refresh-btn"
        onClick={loadLeaderboard}
    >
        <RefreshCw size={16} />
        Refresh Leaderboard
    </button>

</section>

                    <div className="feature-card" id="chat">
                        <MessageCircle size={30} />
                        <h3>Fan Chat</h3>
                        <p>
                            Connect with cricket fans in real time.
                        </p>
                    </div>

                    <div className="feature-card" id="ask">
                        <Brain size={30} />
                        <h3>Ask the Match</h3>
                        <p>
                            Ask questions about match statistics.
                        </p>
                    </div>

                    <div className="feature-card">
                        <Activity size={30} />
                        <h3>Ball-by-Ball</h3>
                        <p>
                            Follow every delivery in real time.
                        </p>
                    </div>

                </section>

            </main>

            <footer>
                © 2026 Krikbuzz Live | Built for Cricket Fans
            </footer>

        </div>
    );
}

export default App;


