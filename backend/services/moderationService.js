
const blockedPatterns = [
    /\b(threatening phrase example)\b/i
];

function moderateMessage(message) {
    const isBlocked = blockedPatterns.some(pattern =>
        pattern.test(message)
    );

    if (isBlocked) {
        return {
            allowed: false,
            reason: "Your message violates chat guidelines."
        };
    }

    return {
        allowed: true,
        reason: null
    };
}

module.exports = { moderateMessage };
