const SENSITIVE_FIELDS = new Set([
    "apikey",
    "api_key",
    "tms_api_key",
    "authorization",
    "password",
    "token",
    "secret",
    "state_key",
    "ops_token",
    "phone",
    "mobile",
    "name",
    "customer_name",
    "customer",
    "address",
    "line1",
    "line2",
    "landmark",
    "pincode",
    "email",
    "text",
    "messages",
    "payload"
]);

function maskText(text) {
    if (typeof text !== "string") {
        return text;
    }

    return text
        .replace(
            /Bearer\s+[^\s]+/gi,
            "Bearer [REDACTED]"
        )
        .replace(
            /(?:\+91[\s-]?)?[6-9]\d{9}\b/g,
            "[PHONE]"
        )
        .replace(
            /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
            "[EMAIL]"
        )
        .replace(
            /\b[1-9]\d{5}\b/g,
            "[PINCODE]"
        )
        .replace(
            /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g,
            "[IDENTIFIER]"
        )
        .replace(
            /\bDLV[A-Z0-9]+\b/gi,
            "[SHIPMENT]"
        );
}

function maskObject(value) {
    if (value === null || value === undefined) {
        return value;
    }

    if (typeof value === "string") {
        return maskText(value);
    }

    if (Array.isArray(value)) {
        return value.map(maskObject);
    }

    if (typeof value === "object") {
        const result = {};

        for (const [key, item] of Object.entries(value)) {
            if (SENSITIVE_FIELDS.has(key.toLowerCase())) {
                result[key] = "[REDACTED]";
            } else {
                result[key] = maskObject(item);
            }
        }

        return result;
    }

    return value;
}

module.exports = {
    maskText,
    maskObject
};