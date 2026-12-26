function getISTDate(offset = 0, now = Date.now()) {
    const IST_OFFSET = 5.5 * 60 * 60 * 1000;

    const DAY = 24 * 60 * 60 * 1000;

    const date = new Date(
        now + IST_OFFSET + (offset * DAY)
    );

    return date.toISOString().slice(0, 10);
}

function extractDate(text, now = Date.now()) {
    const message = text.toLowerCase();

    const explicitDate = message.match(
        /\b\d{4}-\d{2}-\d{2}\b/
    );

    if (explicitDate) {
        return explicitDate[0];
    }

    if (
        /day after tomorrow|parso|parson|परसों|மறுநாள்/iu.test(message)
    ) {
        return getISTDate(2, now);
    }

    if (
        /tomorrow|\bkal\b|कल|நாளை/iu.test(message)
    ) {
        return getISTDate(1, now);
    }

    if (
        /today|\baaj\b|आज|இன்று/iu.test(message)
    ) {
        return getISTDate(0, now);
    }

    const weekdays = [
        "sunday",
        "monday",
        "tuesday",
        "wednesday",
        "thursday",
        "friday",
        "saturday"
    ];

    const requestedDay = weekdays.findIndex(
        day => message.includes(day)
    );

    if (requestedDay !== -1) {
        const today = new Date(
            getISTDate(0, now)
        ).getUTCDay();

        const offset =
            (requestedDay - today + 7) % 7;

        return getISTDate(offset, now);
    }

    return null;
}

function extractSlot(text) {
    const message = text.toLowerCase();

    if (
        /morning|subah|savera|सुबह|காலை/iu.test(message)
    ) {
        return "morning";
    }

    if (
        /afternoon|dopahar|dopaher|dupehar|दोपहर|மதியம்/iu.test(message)
    ) {
        return "afternoon";
    }

    if (
        /evening|shaam|sham|शाम|மாலை/iu.test(message)
    ) {
        return "evening";
    }

    return null;
}

function extractPincode(text) {
    const match = text.match(
        /\b\d{5,7}\b/
    );

    return match ? match[0] : null;
}

function extractAddress(text) {
    const result = {};

    const pincode = extractPincode(text);

    if (pincode) {
        result.pincode = pincode;
    }

    let clean = text.trim();

    clean = clean.replace(
        /^.*?(?:address is wrong[.]\s*it is\s*|full address\s*:|address galat hai[.]|missing tha[.]|पता गलत है।|முகவரி தவறு[.]|my address is\s*|address is\s*|address\s*:)/iu,
        ""
    );

    clean = clean.replace(
        /[,\s]*(?:pin(?:code)?|pin code|पिनकोड|பின்கோடு)?[\s:\-]*\b\d{5,7}\b.*$/iu,
        ""
    ).trim();

    const landmarkParts = clean.split(
        /,?\s+(?:near|landmark)\s*[:\-]?\s+/iu
    );

    if (landmarkParts[1]) {
        result.landmark = landmarkParts[1]
            .trim()
            .replace(/[,.]+$/, "");

        clean = landmarkParts[0];
    } else if (
        /ke paas|के पास|அருகில்/iu.test(clean)
    ) {
        const parts = clean.split(",");

        const landmark = parts.pop();

        result.landmark = landmark
            .replace(
                /ke paas|के पास|அருகில்/giu,
                ""
            )
            .trim();

        clean = parts.join(",");
    } else if (
        /^(near|landmark)\s*[:\s]/iu.test(clean)
    ) {
        result.landmark = clean.replace(
            /^(near|landmark)\s*[:\s]+/iu,
            ""
        ).trim();

        clean = "";
    }

    if (
        /\d/.test(clean) &&
        clean.length >= 2 &&
        !/^\d{5,7}$/.test(clean)
    ) {
        result.line1 = clean
            .replace(/[,.]+$/, "")
            .trim();
    }

    return result;
}

function extractEntities(text, now = Date.now()) {
    return {
        date: extractDate(text, now),

        slot: extractSlot(text),

        pincode: extractPincode(text),

        address: extractAddress(text)
    };
}

module.exports = {
    getISTDate,
    extractDate,
    extractSlot,
    extractPincode,
    extractAddress,
    extractEntities
};