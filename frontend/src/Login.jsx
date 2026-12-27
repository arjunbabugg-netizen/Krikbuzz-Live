
import React, { useState } from "react";
import { Mail, Lock, User, LogIn } from "lucide-react";
import "./Login.css";

const API_URL = "http://localhost:5000";

function Login({ onLogin }) {
    const [isSignup, setIsSignup] = useState(false);
    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    async function handleSubmit(event) {
        event.preventDefault();
        setError("");
        setLoading(true);

        try {
            const endpoint = isSignup
                ? "/api/auth/signup"
                : "/api/auth/login";

            const body = isSignup
                ? { name, email, password }
                : { email, password };

            const response = await fetch(API_URL + endpoint, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(body)
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message || "Authentication failed"
                );
            }

            if (data.user.role !== "fan") {
                throw new Error(
                    "Please use a fan account to access predictions."
                );
            }

            onLogin(data.token, data.user);

        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }

    return (
        <div className="login-page">

            <div className="login-card">

                <div className="login-logo">
                    🏏
                </div>

                <h1>Krikbuzz Live</h1>

                <p className="login-subtitle">
                    Your Cricket. Your Predictions. Your Game.
                </p>

                <h2>
                    {isSignup ? "Create Your Account" : "Welcome Back!"}
                </h2>

                <p className="login-description">
                    {isSignup
                        ? "Join the Krikbuzz cricket community."
                        : "Login to continue to Krikbuzz Live."}
                </p>

                <form onSubmit={handleSubmit}>

                    {isSignup && (
                        <div className="login-input">
                            <User size={19} />
                            <input
                                type="text"
                                placeholder="Full Name"
                                value={name}
                                onChange={e => setName(e.target.value)}
                                required
                                minLength={2}
                                maxLength={100}
                            />
                        </div>
                    )}

                    <div className="login-input">
                        <Mail size={19} />
                        <input
                            type="email"
                            placeholder="Email Address"
                            value={email}
                            onChange={e => setEmail(e.target.value)}
                            required
                        />
                    </div>

                    <div className="login-input">
                        <Lock size={19} />
                        <input
                            type="password"
                            placeholder="Password"
                            value={password}
                            onChange={e => setPassword(e.target.value)}
                            required
                            minLength={8}
                            maxLength={72}
                        />
                    </div>

                    {error && (
                        <div className="login-error">
                            {error}
                        </div>
                    )}

                    <button
                        type="submit"
                        className="login-button"
                        disabled={loading}
                    >
                        <LogIn size={18} />
                        {loading
                            ? "Please wait..."
                            : isSignup
                                ? "Create Account"
                                : "Login"}
                    </button>

                </form>

                <p className="signup-text">
                    {isSignup
                        ? "Already have an account?"
                        : "Don't have an account?"}

                    <button
                        type="button"
                        onClick={() => {
                            setIsSignup(!isSignup);
                            setError("");
                        }}
                    >
                        {isSignup ? "Login" : "Sign Up"}
                    </button>
                </p>

            </div>

        </div>
    );
}

export default Login;
