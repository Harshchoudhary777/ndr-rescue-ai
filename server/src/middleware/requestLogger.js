const {
    randomUUID
} = require("node:crypto");

const logger = require("../utils/safeLogger");

function requestLogger(req, res, next) {
    const startedAt = Date.now();

    req.requestId = randomUUID();

    res.setHeader(
        "X-Request-ID",
        req.requestId
    );

    res.on("finish", () => {
        const durationMs =
            Date.now() - startedAt;

        const metadata = {
            method: req.method,
            statusCode: res.statusCode,
            durationMs,
            success:
                res.statusCode >= 200 &&
                res.statusCode < 400
        };

        if (res.statusCode >= 500) {
            logger.error(
                "HTTP_REQUEST_FAILED",
                metadata
            );

            return;
        }

        if (res.statusCode >= 400) {
            logger.warn(
                "HTTP_REQUEST_REJECTED",
                metadata
            );

            return;
        }

        logger.info(
            "HTTP_REQUEST_COMPLETED",
            metadata
        );
    });

    next();
}

module.exports = requestLogger;