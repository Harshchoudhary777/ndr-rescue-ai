const CONVERSATION_STATUS = {
    OPEN: "open",

    AWAITING_CONFIRMATION: "awaiting_confirmation",

    PROCESSING: "processing",

    RESOLVED: "resolved",

    HUMAN_TAKEOVER: "human_takeover",

    NEEDS_REVIEW: "needs_review",

    OPTED_OUT: "opted_out",

    CLOSED: "closed"
};

const OUTCOMES = {
    REATTEMPT: "reattempt",

    ADDRESS_UPDATE: "address_update",

    PREPAID: "prepaid",

    RTO: "rto",

    OPT_OUT: "opt_out",

    ABUSE: "close_politely",

    NO_REPLY: "no_reply"
};

const SUPPORTED_LANGUAGES = [
    "en",
    "hi",
    "hinglish",
    "ta"
];

const REMINDER_DELAY_MS =
    Number(process.env.REMINDER_DELAY_MINUTES || 30)
    * 60
    * 1000;

if (
    !Number.isFinite(REMINDER_DELAY_MS) ||
    REMINDER_DELAY_MS <= 0
) {
    throw new Error("Invalid reminder delay");
}

module.exports = {
    CONVERSATION_STATUS,
    OUTCOMES,
    SUPPORTED_LANGUAGES,
    REMINDER_DELAY_MS
};
