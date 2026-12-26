const TmsError = require("../utils/tmsError");

const logger = require("../utils/safeLogger");

function notFoundHandler(req, res) {
    return res.status(404).json({
        error: "Route not found"
    });
}

function errorHandler(err, req, res, next) {
    if (res.headersSent) {
        return next(err);
    }

    let status = 500;

    let message = "Internal server error";

    let errorCode = "INTERNAL_ERROR";

    if (err.type === "entity.parse.failed") {
        status = 400;

        message = "Invalid JSON request body";

        errorCode = "INVALID_JSON";
    } else if (err.type === "entity.too.large") {
        status = 413;

        message = "Request body too large";

        errorCode = "PAYLOAD_TOO_LARGE";
    } else if (err instanceof TmsError) {
        const upstreamStatus = Number(err.status);

        if (upstreamStatus === 404) {
            status = 404;

            message = "Shipment not found";

            errorCode = "SHIPMENT_NOT_FOUND";
        } else if (
            upstreamStatus === 401 ||
            upstreamStatus === 403
        ) {
            status = upstreamStatus;

            message = "TMS authentication failed";

            errorCode = "TMS_AUTH_FAILED";
        } else if (upstreamStatus === 429) {
            status = 429;

            message = "TMS rate limit reached";

            errorCode = "TMS_RATE_LIMIT";

            if (
                err.retryAfter &&
                /^\d+$/.test(err.retryAfter)
            ) {
                res.setHeader(
                    "Retry-After",
                    err.retryAfter
                );
            }
        } else if (
            upstreamStatus >= 400 &&
            upstreamStatus < 500
        ) {
            status = 400;

            message = "TMS rejected the request";

            errorCode = "TMS_REQUEST_REJECTED";
        } else {
            status = 503;

            message = "TMS temporarily unavailable";

            errorCode = "TMS_UNAVAILABLE";
        }
    } else if (
        Number.isInteger(err.status) &&
        err.status >= 400 &&
        err.status <= 599
    ) {
        status = err.status;

        const messages = {
            400: "Invalid request",
            401: "Authentication required",
            403: "Access denied",
            404: "Resource not found",
            409: "Operation conflicts with current state",
            413: "Request body too large",
            415: "Unsupported content type",
            429: "Too many requests",
            503: "Service temporarily unavailable"
        };

        message =
            messages[status] ||
            "Request could not be completed";

        errorCode = `HTTP_${status}`;
    }

    logger.error("API_REQUEST_FAILED", {
        statusCode: status,
        errorCode,
        method: req.method
    });

    return res.status(status).json({
        error: message,
        code: errorCode,
        request_id: req.requestId
    });
}

module.exports = {
    errorHandler,
    notFoundHandler
};