const {
    randomUUID,
    createHash
} = require("node:crypto");

const {
    saveConversation,
    findConversationByReference
} = require("../storage/database");

const {
    CONVERSATION_STATUS,
    SUPPORTED_LANGUAGES
} = require("../config/conversationConfig");

const {
    addTimelineEvent
} = require("./timelineService");

function generateReference(apiKey, awb) {
    return createHash("sha256")
        .update(JSON.stringify([apiKey, awb]))
        .digest("hex");
}

function normalizeLanguage(language) {
    const value = String(language || "")
        .trim()
        .toLowerCase();

    const aliases = {
        english: "en",
        hindi: "hi",
        tamil: "ta",
        hinglish: "hinglish"
    };

    const normalized = aliases[value] || value;

    return SUPPORTED_LANGUAGES.includes(normalized)
        ? normalized
        : "en";
}

function createConversation({
    ndr,
    apiKey,
    source = "tms"
}) {
    if (!ndr?.awb || !apiKey) {
        throw new Error(
            "Shipment and API key are required"
        );
    }

    const reference = generateReference(
        apiKey,
        ndr.awb
    );

    const existingConversation =
        findConversationByReference(reference);

    if (existingConversation) {
        return existingConversation;
    }

    const now = new Date().toISOString();

    const conversation = {
        id: randomUUID(),

        reference,

        source,

        awb: ndr.awb,

        ndrId: ndr.ndr_id,

        brand: ndr.brand,

        reasonCode: ndr.reason_code,

        attemptNumber: ndr.attempt_no,

        attemptedAt: ndr.attempted_at,

        paymentMode: ndr.payment_mode,

        codAmount: ndr.cod_amount,

        language: normalizeLanguage(
            ndr.customer?.preferred_language
        ),

        city: ndr.address?.city || null,

        apiKey,

        status: CONVERSATION_STATUS.OPEN,

        messages: [],

        timeline: [],

        collectedData: {},

        pendingAction: null,

        pendingOperation: null,

        operationHistory: [],

        outcome: null,

        humanTakeover: false,

        optedOut: false,

        hasCustomerReplied: false,

        reminderSent: false,

        reminderSentAt: null,

        lastMessageAt: null,

        lastCustomerMessageAt: null,

        contactedAt: null,

        resolvedAt: null,

        unknownIntentCount: 0,

        createdAt: now,

        updatedAt: now
    };

    addTimelineEvent(
        conversation,
        "NDR_RECEIVED",
        "Failed delivery event received",
        {
            reasonCode: conversation.reasonCode,
            attemptNumber: conversation.attemptNumber
        }
    );

    return saveConversation(conversation);
}

function getConversationSummary(conversation) {
    return {
        id: conversation.id,

        awb: conversation.awb,

        brand: conversation.brand,

        reasonCode: conversation.reasonCode,

        status: conversation.status,

        language: conversation.language,

        outcome: conversation.outcome,

        humanTakeover: conversation.humanTakeover,

        reminderSent: conversation.reminderSent,

        createdAt: conversation.createdAt,

        updatedAt: conversation.updatedAt,

        resolvedAt: conversation.resolvedAt
    };
}

function getConversationDetails(conversation) {
    return {
        ...getConversationSummary(conversation),

        messages: conversation.messages,

        timeline: conversation.timeline,

        contactedAt: conversation.contactedAt,

        optedOut: conversation.optedOut
    };
}

module.exports = {
    generateReference,
    normalizeLanguage,
    createConversation,
    getConversationSummary,
    getConversationDetails
};