const {
    getISTDate
} = require("../agents/entityExtractor");

const ALLOWED_SLOTS = [
    "morning",
    "afternoon",
    "evening"
];

function isValidDateFormat(date) {
    if (
        typeof date !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(date)
    ) {
        return false;
    }

    const parsed = new Date(
        `${date}T00:00:00.000Z`
    );

    if (Number.isNaN(parsed.getTime())) {
        return false;
    }

    return parsed.toISOString().slice(0, 10) === date;
}

function isSunday(date) {
    const parsed = new Date(
        `${date}T00:00:00.000Z`
    );

    return parsed.getUTCDay() === 0;
}

function validateDeliveryDate(
    date,
    now = Date.now()
) {
    if (!isValidDateFormat(date)) {
        return {
            valid: false,
            reason: "INVALID_DATE_FORMAT"
        };
    }

    const today = getISTDate(0, now);

    const maximumDate = getISTDate(3, now);

    if (date < today) {
        return {
            valid: false,
            reason: "PAST_DATE"
        };
    }

    if (date > maximumDate) {
        return {
            valid: false,
            reason: "OUTSIDE_DELIVERY_WINDOW"
        };
    }

    if (isSunday(date)) {
        return {
            valid: false,
            reason: "SUNDAY_NOT_ALLOWED"
        };
    }

    return {
        valid: true
    };
}

function validateDeliverySlot(slot) {
    return ALLOWED_SLOTS.includes(slot);
}

function getAvailableDates(now = Date.now()) {
    const availableDates = [];

    for (let offset = 0; offset <= 3; offset++) {
        const date = getISTDate(offset, now);

        if (!isSunday(date)) {
            availableDates.push(date);
        }
    }

    return availableDates;
}

module.exports = {
    validateDeliveryDate,
    validateDeliverySlot,
    getAvailableDates,
    isSunday,
    isValidDateFormat
};