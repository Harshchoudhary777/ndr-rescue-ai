const detectLanguage = require("./languageDetector");

const {
    classifyIntent,
    INTENTS
} = require("./intentClassifier");

const {
    extractEntities
} = require("./entityExtractor");

const {
    getOpeningMessage,
    getResponse
} = require("./responseTemplates");

function analyzeMessage({
    text,
    conversation,
    now = Date.now()
}) {
    if (
        typeof text !== "string" ||
        !text.trim()
    ) {
        throw new Error("Message is required");
    }

    if (text.length > 2000) {
        throw new Error("Message is too long");
    }

    const message = text.trim();

    const language = detectLanguage(
        message,
        conversation.language || "en"
    );

    const classification = classifyIntent(
        message
    );

    const entities = extractEntities(
        message,
        now
    );

    const requiresClarification =
        classification.intent === INTENTS.UNKNOWN ||
        classification.source === "similarity" ||
        classification.confidence < 0.75;

    const sensitiveActions = [
        INTENTS.REATTEMPT,
        INTENTS.ADDRESS_UPDATE,
        INTENTS.PREPAID,
        INTENTS.RTO
    ];

    return {
        language,

        intent: classification.intent,

        confidence: classification.confidence,

        classificationSource:
            classification.source,

        entities,

        requiresClarification,

        requiresConfirmation:
            sensitiveActions.includes(
                classification.intent
            ),

        immediateOptOut:
            classification.intent ===
            INTENTS.OPT_OUT,

        requiresHuman:
            classification.intent ===
            INTENTS.HUMAN_REQUEST
    };
}

function generateOpening(conversation) {
    return getOpeningMessage(conversation);
}

function generateResponse(language, key) {
    return getResponse(language, key);
}

module.exports = {
    analyzeMessage,
    generateOpening,
    generateResponse,
    INTENTS
};