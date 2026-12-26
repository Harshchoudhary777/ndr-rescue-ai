function detectLanguage(text, fallback = "en") {
    if (typeof text !== "string" || !text.trim()) {
        return fallback;
    }

    const message = text.trim().toLowerCase();

    if (/[\u0B80-\u0BFF]/u.test(message)) {
        return "ta";
    }

    if (/[\u0900-\u097F]/u.test(message)) {
        return "hi";
    }

    const hinglishPattern =
        /\b(haan|han|nahi|nhi|kal|aaj|parso|parson|subah|dopahar|dopaher|shaam|sham|bhej|bhejo|karo|karna|chahiye|ghar|paas|hai|hoon|mera|meri|bhai|galat|sahi|wapas|paisa|paise|kyun|kya|lunga|dunga|tha|theek|batao|mat|abhi|naya|dena|aana|sakta|tum|mujhe|krdo|krna)\b/i;

    if (hinglishPattern.test(message)) {
        return "hinglish";
    }

    const englishPattern =
        /\b(please|delivery|tomorrow|today|want|address|order|evening|morning|afternoon|payment|cash|return|send|wrong|house|deliver|my|the|what|where|can|could|never|instead)\b/i;

    if (englishPattern.test(message)) {
        return "en";
    }

    return fallback;
}

module.exports = detectLanguage;