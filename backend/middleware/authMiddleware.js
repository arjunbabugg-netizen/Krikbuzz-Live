
const jwt = require("jsonwebtoken");

// Verify JWT token
function authenticateToken(req, res, next) {

    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return res.status(401).json({
            error: "Access token required"
        });
    }

    const token = authHeader.split(" ")[1];

    if (!token) {
        return res.status(401).json({
            error: "Invalid authorization header"
        });
    }

    jwt.verify(token, process.env.JWT_SECRET, (err, decoded) => {

        if (err) {
            return res.status(401).json({
                error: "Invalid or expired token"
            });
        }

        req.user = decoded;

        next();
    });
}

// Check user role
function authorizeRole(...allowedRoles) {

    return (req, res, next) => {

        if (!req.user) {
            return res.status(401).json({
                error: "Authentication required"
            });
        }

        if (!allowedRoles.includes(req.user.role)) {
            return res.status(403).json({
                error: "You do not have permission"
            });
        }

        next();
    };
}

module.exports = {
    authenticateToken,
    authorizeRole
};
