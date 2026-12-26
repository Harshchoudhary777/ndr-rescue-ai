const {
    timingSafeEqual,
    createHash
} = require("node:crypto");

const logger =
    require("../utils/safeLogger");

function compareTokens(received, expected) {
    const receivedHash = createHash("sha256")
        .update(received)
        .digest();

    const expectedHash = createHash("sha256")
        .update(expected)
        .digest();

    return timingSafeEqual(
        receivedHash,
        expectedHash
    );
}

function opsAuth(req, res, next) {
    const expectedToken = process.env.OPS_TOKEN;

    if (
        !expectedToken ||
        expectedToken.length < 32
    ) {
        logger.error("OPS_AUTH_NOT_CONFIGURED");

        return res.status(503).json({
            error: "Operations access is unavailable"
        });
    }

    const authorization =
        req.get("Authorization");

    if (
        !authorization ||
        !authorization.startsWith("Bearer ")
    ) {
        return res.status(401).json({
            error: "Authentication required"
        });
    }

    const token = authorization
        .slice(7)
        .trim();

    if (
        !token ||
        token.length > 512 ||
        !compareTokens(token, expectedToken)
    ) {
        logger.warn("OPS_AUTH_FAILED");

        return res.status(401).json({
            error: "Invalid operations credentials"
        });
    }

    res.setHeader(
        "Cache-Control",
        "no-store, private"
    );

    return next();
}

module.exports = opsAuth;