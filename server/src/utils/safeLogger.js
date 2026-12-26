const { maskObject } = require("./piiMasker");

const ALLOWED_FIELDS = new Set([
    "status",
    "statusCode",
    "durationMs",
    "count",
    "attempt",
    "action",
    "language",
    "intent",
    "confidence",
    "success",
    "method",
    "errorCode"
]);

function createLog(level, event, metadata = {}) {
    const safeMetadata = {};

    for (const [key, value] of Object.entries(metadata)) {
        if (!ALLOWED_FIELDS.has(key)) {
            continue;
        }

        if (
            typeof value === "string" ||
            typeof value === "number" ||
            typeof value === "boolean"
        ) {
            safeMetadata[key] = value;
        }
    }

    const safeEvent =
        typeof event === "string" &&
        /^[A-Z0-9_]{1,80}$/.test(event)
            ? event
            : "APPLICATION_EVENT";

    return JSON.stringify({
        timestamp: new Date().toISOString(),
        level,
        event: safeEvent,
        metadata: maskObject(safeMetadata)
    });
}

function info(event, metadata = {}) {
    console.log(
        createLog("INFO", event, metadata)
    );
}

function warn(event, metadata = {}) {
    console.warn(
        createLog("WARN", event, metadata)
    );
}

function error(event, metadata = {}) {
    console.error(
        createLog("ERROR", event, metadata)
    );
}

module.exports = {
    info,
    warn,
    error
};