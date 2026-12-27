function getISTDate(offset = 0, now = Date.now()) {
    const IST_OFFSET = 5.5 * 60 * 60 * 1000;
    const DAY = 24 * 60 * 60 * 1000;

    const date = new Date(
        now + IST_OFFSET + offset * DAY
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

function normalizeText(text) {
    return String(text || "")
        .normalize("NFC")
        .replace(/\s+/gu, " ")
        .trim();
}

function cleanField(value) {
    return normalizeText(value)
        .replace(/^[,;:\s]+/gu, "")
        .replace(/[,;:.।\s]+$/gu, "")
        .trim();
}

function extractPincode(text) {
    const message = normalizeText(text);

    const matches = message.match(
        /\b[1-9]\d{5}\b/g
    );

    if (!matches) {
        return null;
    }

    const unique = [...new Set(matches)];

    return unique.length === 1
        ? unique[0]
        : null;
}

function removeAddressInstructions(text) {
    let clean = normalizeText(text);

    const prefixes = [
        // Additional address introductions.
        /^(?:the\s+|my\s+)?address\s+(?:is\s+)?(?:wrong|incorrect)[.,!]\s*(?:it\s+is|the\s+correct\s+address\s+is|it\s+should\s+be)?\s*[:\-]?\s*/iu,

        /^(?:the\s+|my\s+)?(?:house|flat|building)\s*(?:no\.?|number)\s+(?:is\s+)?(?:missing|incorrect|wrong)[.,!]?\s*/iu,

        /^(?:ghar|house|flat)\s+ka\s+(?:number|no\.?)\s+(?:missing|galat)\s+(?:tha|hai)[.,!]?\s*/iu,

        /^(?:here\s+is\s+)?(?:my\s+)?(?:full|complete|correct|updated|new)\s+address\s*(?:is|:|-)?\s*/iu,

        /^(?:sorry[,.]?\s*)?(?:the\s+)?correct\s+address\s*(?:is|:|-)?\s*/iu,

        /^(?:please\s+)?(?:change|update|correct|modify)\s+(?:my\s+)?(?:delivery\s+)?address\s*(?:to|as|is|:|-)?\s*/iu,

        /^(?:my\s+)?(?:correct|new|updated|full|complete|delivery)\s+address\s*(?:is|:|-)?\s*/iu,

        /^(?:my\s+)?address\s+is\s+wrong[.,]?\s*(?:it is|correct address is)?\s*/iu,

        /^(?:my\s+)?address\s*(?:is|:|-)\s*/iu,

        /^(?:please\s+)?deliver\s+(?:it\s+)?(?:to|at)\s+/iu,

        /^(?:mera|meri)\s+(?:naya\s+|sahi\s+)?(?:address|pata)\s*(?:hai|:|-)?\s*/iu,

        /^address\s+galat\s+hai[.,]?\s*/iu,

        /^missing\s+tha[.,]?\s*/iu,

        /^(?:मेरा\s+)?(?:सही\s+|नया\s+)?पता\s+गलत\s+है[।.]?\s*/u,

        /^(?:मेरा\s+)?(?:सही\s+|नया\s+)?पता\s*(?:है|:|-)?\s*/u,

        /^முகவரி\s+தவறு[.]?\s*/u,

        /^(?:எனது\s+)?(?:புதிய\s+)?முகவரி\s*[:\-]?\s*/u
    ];

    for (let pass = 0; pass < 3; pass++) {
        const previous = clean;

        for (const pattern of prefixes) {
            clean = clean.replace(pattern, "");
        }

        clean = clean.trim();

        if (clean === previous) {
            break;
        }
    }

    return cleanField(clean);
}

function removePincodeFragments(text) {
    return cleanField(
        normalizeText(text)

            // Remove PIN labels, including malformed PINs.
            .replace(
                /(?:\bpin\s*code\b|\bpin\b|पिन\s*कोड|पिनकोड|பின்கோடு)\s*(?:is|hai|है|:|-)?\s*\d+/giu,
                " "
            )

            // Remove standalone six-digit PINs.
            .replace(
                /\b\d{6}\b/gu,
                " "
            )

            // Remove malformed trailing PIN-like fragments.
            .replace(
                /[,;]\s*\d{5,7}\s*$/gu,
                ""
            )

            .replace(/\s+,/gu, ",")
            .replace(/,\s*,/gu, ",")
    );
}

function extractAddress(text) {
    const message = normalizeText(text);

    const result = {};

    const pincode = extractPincode(message);

    if (pincode) {
        result.pincode = pincode;
    }

    // A PIN-only reply must preserve previously
    // collected address and landmark information.
    if (
        /^(?:(?:my\s+)?(?:correct\s+|new\s+)?(?:pin\s*code|pin|पिनकोड|பின்கோடு)\s*(?:is|hai|है|:|-)?\s*)?\d{1,10}[.!।]?$/iu.test(message)
    ) {
        return result;
    }

    let clean = removeAddressInstructions(message);

    clean = removePincodeFragments(clean);

    if (!clean) {
        return result;
    }

    const landmarkPattern =
        /(?:^|[,\s;]+)(?:landmark|near|opposite|लैंडमार्क|लैंडमार्क है|அடையாளம்)\s*(?:is|hai|है|:|-)?\s+/iu;

    const landmarkMatch = landmarkPattern.exec(clean);

    if (landmarkMatch) {
        const start = landmarkMatch.index;

        const end =
            start + landmarkMatch[0].length;

        const landmark = cleanField(
            clean.slice(end)
        );

        if (landmark) {
            result.landmark = landmark;
        }

        clean = cleanField(
            clean.slice(0, start)
        );
    } else if (
        /ke paas|के पास|அருகில்/iu.test(clean)
    ) {
        const parts = clean.split(",");

        const lastPart = parts.pop();

        const landmark = cleanField(
            lastPart.replace(
                /ke paas|के पास|அருகில்/giu,
                ""
            )
        );

        if (landmark) {
            result.landmark = landmark;
        }

        clean = cleanField(
            parts.join(",")
        );
    }

    clean = cleanField(clean);

    if (
        clean.length >= 2 &&
        /\d/u.test(clean) &&
        !/^\d{5,7}$/u.test(clean)
    ) {
        result.line1 = clean;
    }

    return result;
}

function extractEntities(text, now = Date.now()) {
    const message = normalizeText(text);

    return {
        date: extractDate(message, now),

        slot: extractSlot(message),

        pincode: extractPincode(message),

        address: extractAddress(message)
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