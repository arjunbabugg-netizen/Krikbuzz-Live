
-- ==========================================
-- KRIKBUZZ LIVE DATABASE
-- ==========================================

-- 1. USERS
CREATE TABLE IF NOT EXISTS users (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role VARCHAR(10) NOT NULL DEFAULT 'fan'
        CHECK (role IN ('fan', 'admin')),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. MATCHES
CREATE TABLE IF NOT EXISTS matches (
    id VARCHAR(50) PRIMARY KEY,
    team1 VARCHAR(100) NOT NULL,
    team2 VARCHAR(100) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'LIVE'
        CHECK (status IN ('UPCOMING', 'LIVE', 'COMPLETED')),
    current_innings INTEGER DEFAULT 1,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. INNINGS
CREATE TABLE IF NOT EXISTS innings (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    match_id VARCHAR(50) NOT NULL REFERENCES matches(id),
    innings_number INTEGER NOT NULL CHECK (innings_number > 0),
    batting_team VARCHAR(100) NOT NULL,
    bowling_team VARCHAR(100) NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE (match_id, innings_number)
);

-- 4. BALLS
CREATE TABLE IF NOT EXISTS balls (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    match_id VARCHAR(50) NOT NULL REFERENCES matches(id),
    innings_id BIGINT NOT NULL REFERENCES innings(id),
    seq BIGINT NOT NULL CHECK (seq > 0),

    over_number INTEGER NOT NULL CHECK (over_number >= 0),
    delivery_number INTEGER NOT NULL CHECK (delivery_number > 0),

    batsman VARCHAR(100),
    bowler VARCHAR(100),

    runs_batsman INTEGER NOT NULL DEFAULT 0,
    extras INTEGER NOT NULL DEFAULT 0,
    total_runs INTEGER NOT NULL DEFAULT 0,

    extra_type VARCHAR(20),
    is_legal BOOLEAN NOT NULL DEFAULT TRUE,

    wicket BOOLEAN NOT NULL DEFAULT FALSE,
    wicket_type VARCHAR(30),
    dismissed_player VARCHAR(100),

    created_at TIMESTAMPTZ DEFAULT NOW(),

    UNIQUE (match_id, seq),

    CHECK (runs_batsman >= 0),
    CHECK (extras >= 0),
    CHECK (total_runs = runs_batsman + extras)
);

-- 5. PREDICTIONS
CREATE TABLE IF NOT EXISTS predictions (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    user_id BIGINT NOT NULL REFERENCES users(id),
    match_id VARCHAR(50) NOT NULL REFERENCES matches(id),

    innings INTEGER NOT NULL,
    over_number INTEGER NOT NULL,

    bucket VARCHAR(10) NOT NULL
        CHECK (bucket IN ('0-5', '6-10', '11+')),

    points INTEGER NOT NULL DEFAULT 0,

    created_at TIMESTAMPTZ DEFAULT NOW(),

    UNIQUE (user_id, match_id, innings, over_number)
);

-- 6. LEADERBOARD SCORES
CREATE TABLE IF NOT EXISTS leaderboard_scores (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    user_id BIGINT NOT NULL REFERENCES users(id),
    match_id VARCHAR(50) NOT NULL REFERENCES matches(id),

    total_points INTEGER NOT NULL DEFAULT 0,
    updated_at TIMESTAMPTZ DEFAULT NOW(),

    UNIQUE (user_id, match_id)
);

-- 7. CHAT MESSAGES
CREATE TABLE IF NOT EXISTS chat_messages (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    user_id BIGINT NOT NULL REFERENCES users(id),
    match_id VARCHAR(50) NOT NULL REFERENCES matches(id),

    message TEXT NOT NULL,
    is_moderated BOOLEAN NOT NULL DEFAULT FALSE,

    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 8. AI COMMENTARY
CREATE TABLE IF NOT EXISTS commentary (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    ball_id BIGINT NOT NULL UNIQUE REFERENCES balls(id),
    match_id VARCHAR(50) NOT NULL REFERENCES matches(id),

    commentary_text TEXT NOT NULL,

    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ==========================================
-- INDEXES FOR PERFORMANCE
-- ==========================================

CREATE INDEX IF NOT EXISTS idx_balls_match_seq
ON balls(match_id, seq);

CREATE INDEX IF NOT EXISTS idx_balls_innings
ON balls(innings_id, seq);

CREATE INDEX IF NOT EXISTS idx_predictions_match
ON predictions(match_id, innings, over_number);

CREATE INDEX IF NOT EXISTS idx_leaderboard_match
ON leaderboard_scores(match_id, total_points DESC);

CREATE INDEX IF NOT EXISTS idx_chat_match
ON chat_messages(match_id, created_at);

CREATE INDEX IF NOT EXISTS idx_commentary_match
ON commentary(match_id, created_at);

-- ==========================================
-- DEMO MATCH
-- ==========================================

INSERT INTO matches (
    id, team1, team2, status, current_innings
)
VALUES (
    'demo',
    'India',
    'Australia',
    'LIVE',
    1
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO innings (
    match_id,
    innings_number,
    batting_team,
    bowling_team
)
VALUES (
    'demo',
    1,
    'India',
    'Australia'
)
ON CONFLICT (match_id, innings_number) DO NOTHING;
