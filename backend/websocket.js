

const { WebSocketServer, WebSocket } = require("ws");
const { URL } = require("url");
const pool = require("./config/db");

// Store connected fans by match ID
const matchClients = new Map();

function sendMessage(ws, data) {
    if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify(data));
    }
}

function addClient(matchId, client) {
    if (!matchClients.has(matchId)) {
        matchClients.set(matchId, new Set());
    }

    matchClients.get(matchId).add(client);
}

function removeClient(matchId, client) {
    const clients = matchClients.get(matchId);

    if (clients) {
        clients.delete(client);

        if (clients.size === 0) {
            matchClients.delete(matchId);
        }
    }
}

// Broadcast newly saved cricket balls
function broadcastBall(matchId, ball) {
    const clients = matchClients.get(matchId);

    if (!clients) return;

    const seq = Number(ball.seq);

    if (!Number.isSafeInteger(seq)) {
        console.error("Invalid ball sequence number:", ball.seq);
        return;
    }

    const message = {
        type: "ball",
        seq,
        ball
    };

    for (const client of clients) {
        if (client.replaying) {
            client.pending.push(message);
        } else if (seq > client.lastSeq) {
            sendMessage(client.ws, message);
            client.lastSeq = seq;
        }
    }
}

// Broadcast a saved chat message
function broadcastChat(matchId, chatMessage) {
    const clients = matchClients.get(matchId);

    if (!clients) return;

    const message = {
        type: "chat",
        message: chatMessage
    };

    for (const client of clients) {
        sendMessage(client.ws, message);
    }
}


function broadcastCommentary(matchId, commentary) {
    const clients = matchClients.get(matchId);

    if (!clients) return;

    const message = {
        type: "commentary",
        commentary
    };

    for (const client of clients) {
        sendMessage(client.ws, message);
    }
}

function attachWebSocketServer(server) {
    const wss = new WebSocketServer({ noServer: true });

    server.on("upgrade", (request, socket, head) => {
        let url;

        try {
            url = new URL(request.url, "http://localhost");
        } catch {
            socket.destroy();
            return;
        }

        if (url.pathname !== "/ws") {
            socket.destroy();
            return;
        }

        wss.handleUpgrade(request, socket, head, (ws) => {
            wss.emit("connection", ws, request, url);
        });
    });

    wss.on("connection", async (ws, request, url) => {
        const matchId = url.searchParams.get("matchId");
        const sinceText = url.searchParams.get("since") || "0";
        const since = Number(sinceText);

        if (
            !matchId ||
            !/^(0|[1-9]\d*)$/.test(sinceText) ||
            !Number.isSafeInteger(since) ||
            since < 0
        ) {
            ws.close(1008, "Invalid matchId or since value");
            return;
        }

        try {
            const match = await pool.query(
                "SELECT id FROM matches WHERE id = $1",
                [matchId]
            );

            if (match.rows.length === 0) {
                ws.close(1008, "Match not found");
                return;
            }

            const client = {
                ws,
                lastSeq: since,
                replaying: true,
                pending: []
            };

            // Subscribe before replaying saved balls
            addClient(matchId, client);

            ws.on("close", () => {
                removeClient(matchId, client);
            });

            ws.on("error", () => {
                removeClient(matchId, client);
            });

            // Replay saved balls
            const result = await pool.query(
                `SELECT *
                 FROM balls
                 WHERE match_id = $1 AND seq > $2
                 ORDER BY seq ASC`,
                [matchId, since]
            );

            for (const ball of result.rows) {
                const seq = Number(ball.seq);

                if (!Number.isSafeInteger(seq)) {
                    throw new Error(
                        "Invalid sequence number in database"
                    );
                }

                if (seq > client.lastSeq) {
                    sendMessage(ws, {
                        type: "ball",
                        seq,
                        ball
                    });

                    client.lastSeq = seq;
                }
            }

            // Send live balls received during replay
            client.pending.sort((a, b) => a.seq - b.seq);

            for (const message of client.pending) {
                if (message.seq > client.lastSeq) {
                    sendMessage(ws, message);
                    client.lastSeq = message.seq;
                }
            }

            client.pending = [];
            client.replaying = false;

            console.log(
                `Fan connected to match ${matchId}, last sequence: ${client.lastSeq}`
            );

        } catch (error) {
            console.error("WebSocket error:", error.message);

            ws.close(1011, "Unable to load match updates");
        }
    });

    console.log("WebSocket server configured at /ws");

    return wss;
}

module.exports = {
    attachWebSocketServer,
    broadcastBall,
    broadcastChat,
    broadcastCommentary
};

