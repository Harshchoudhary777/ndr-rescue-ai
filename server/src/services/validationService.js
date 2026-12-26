const {
    validateDeliveryDate,
    validateDeliverySlot
} = require("../utils/dateValidator");

const {
    checkPincode
} = require("./tmsClient");

const {
    sanitizeText
} = require("../utils/inputSanitizer");

const {
    detectPromptInjection
} = require("./safetyService");

function fail(reason, messageKey) {
    return {
        valid: false,
        reason,
        messageKey
    };
}

function success() {
    return {
        valid: true
    };
}

function validateReattempt(payload) {
    if (!payload.date) {
        return fail(
            "DATE_REQUIRED",
            "askDate"
        );
    }

    const dateValidation =
        validateDeliveryDate(payload.date);

    if (!dateValidation.valid) {
        return fail(
            dateValidation.reason,
            "invalidDate"
        );
    }

    if (!validateDeliverySlot(payload.slot)) {
        return fail(
            "INVALID_SLOT",
            "askSlot"
        );
    }

    return success();
}

function extractServiceability(result) {
    const values = [
        result?.serviceable,
        result?.is_serviceable,
        result?.data?.serviceable,
        result?.data?.is_serviceable
    ];

    for (const value of values) {
        if (typeof value === "boolean") {
            return value;
        }
    }

    return null;
}

async function validateAddress(
    payload,
    conversation
) {
    const line1 = sanitizeText(payload.line1);

    const landmark = sanitizeText(
        payload.landmark
    );

    const city = sanitizeText(payload.city);

    const pincode = String(
        payload.pincode || ""
    ).trim();

    if (
        line1.length < 2 ||
        line1.length > 250 ||
        !/\d/.test(line1) ||
        detectPromptInjection(line1)
    ) {
        return fail(
            "INVALID_ADDRESS",
            "askAddress"
        );
    }

    if (
        landmark.length < 2 ||
        landmark.length > 150 ||
        detectPromptInjection(landmark)
    ) {
        return fail(
            "INVALID_LANDMARK",
            "askLandmark"
        );
    }

    if (
        !city ||
        city.length > 100
    ) {
        return fail(
            "INVALID_CITY",
            "human"
        );
    }

    if (!/^[1-9]\d{5}$/.test(pincode)) {
        return fail(
            "INVALID_PINCODE",
            "invalidPincode"
        );
    }

    try {
        const result = await checkPincode(
            pincode,
            conversation.apiKey
        );

        const serviceable =
            extractServiceability(result);

        if (serviceable === false) {
            return fail(
                "UNSERVICEABLE_PINCODE",
                "unserviceable"
            );
        }

        if (serviceable !== true) {
            return fail(
                "UNKNOWN_SERVICEABILITY",
                "human"
            );
        }

        return success();
    } catch {
        return fail(
            "PINCODE_SERVICE_UNAVAILABLE",
            "human"
        );
    }
}

function validatePrepaid(conversation) {
    const paymentMode = String(
        conversation.paymentMode || ""
    ).trim().toUpperCase();

    if (
        paymentMode !== "COD" &&
        paymentMode !== "CASH_ON_DELIVERY" &&
        paymentMode !== "CASH ON DELIVERY"
    ) {
        return fail(
            "PAYMENT_MODE_NOT_COD",
            "human"
        );
    }

    return success();
}

async function validateAction(
    action,
    payload = {},
    conversation
) {
    if (!conversation) {
        return fail(
            "CONVERSATION_REQUIRED",
            "human"
        );
    }

    if (action === "opt_out") {
        return success();
    }

    if (conversation.optedOut) {
        return fail(
            "CUSTOMER_OPTED_OUT",
            "human"
        );
    }

    if (conversation.humanTakeover) {
        return fail(
            "HUMAN_TAKEOVER_ACTIVE",
            "human"
        );
    }

    switch (action) {
        case "reattempt":
            return validateReattempt(payload);

        case "address_update":
            return validateAddress(
                payload,
                conversation
            );

        case "prepaid":
            return validatePrepaid(conversation);

        case "rto":
            return success();

        default:
            return fail(
                "UNSUPPORTED_ACTION",
                "fallback"
            );
    }
}

module.exports = {
    validateAction,
    validateReattempt,
    validateAddress,
    validatePrepaid,
    extractServiceability
};