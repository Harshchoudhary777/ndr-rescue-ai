function sanitizeText(text) {
    if (typeof text !== "string") {
        return "";
    }

    return text
        .normalize("NFC")
        .replace(
            /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g,
            ""
        )
        .replace(
            /[\u200B\uFEFF]/g,
            ""
        )
        .replace(/\s+/g, " ")
        .trim();
}

function validateCustomerInput(text) {
    if (typeof text !== "string") {
        return {
            valid: false,
            reason: "INVALID_MESSAGE_TYPE"
        };
    }

    if (text.length > 2000) {
        return {
            valid: false,
            reason: "MESSAGE_TOO_LONG"
        };
    }

    const sanitized = sanitizeText(text);

    if (!sanitized) {
        return {
            valid: false,
            reason: "EMPTY_MESSAGE"
        };
    }

    return {
        valid: true,
        text: sanitized
    };
}

function validateAwb(awb) {
    return (
        typeof awb === "string" &&
        /^[A-Za-z0-9_-]{1,100}$/.test(awb)
    );
}

function validateApiKey(apiKey) {
    return (
        typeof apiKey === "string" &&
        apiKey.trim().length > 0 &&
        apiKey.length <= 512 &&
        !/[\r\n]/.test(apiKey)
    );
}

function validateConversationId(id) {
    return (
        typeof id === "string" &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)
    );
}

module.exports = {
    sanitizeText,
    validateCustomerInput,
    validateAwb,
    validateApiKey,
    validateConversationId
};