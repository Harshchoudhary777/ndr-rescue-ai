const {
    getConversation,
    getAllConversations
} = require("../storage/database");

const {
    getConversationSummary,
    getConversationDetails
} = require("./conversationService");

const {
    getShipment
} = require("./tmsClient");

const {
    validateConversationId
} = require("../utils/inputSanitizer");

const {
    getAnalytics
} = require("./analyticsService");

function createError(message, status) {
    const error = new Error(message);

    error.status = status;

    return error;
}

function requireConversation(id) {
    if (!validateConversationId(id)) {
        throw createError(
            "Invalid conversation ID",
            400
        );
    }

    const conversation = getConversation(id);

    if (!conversation) {
        throw createError(
            "Conversation not found",
            404
        );
    }

    return conversation;
}

function readPositiveInteger(
    value,
    defaultValue,
    maximum
) {
    if (
        value === undefined ||
        value === ""
    ) {
        return defaultValue;
    }

    const number = Number(value);

    if (
        !Number.isInteger(number) ||
        number < 1 ||
        number > maximum
    ) {
        throw createError(
            "Invalid pagination value",
            400
        );
    }

    return number;
}

function normalizeFilter(value) {
    if (typeof value !== "string") {
        return "";
    }

    return value
        .trim()
        .toLowerCase()
        .slice(0, 100);
}

function filterConversations(
    conversations,
    filters = {}
) {
    const search = normalizeFilter(
        filters.search
    );

    const status = normalizeFilter(
        filters.status
    );

    const language = normalizeFilter(
        filters.language
    );

    const brand = normalizeFilter(
        filters.brand
    );

    const reason = normalizeFilter(
        filters.reason
    );

    const source = normalizeFilter(
        filters.source
    );

    return conversations.filter(
        conversation => {
            const currentAwb = String(
                conversation.awb || ""
            ).toLowerCase();

            const currentBrand = String(
                conversation.brand || ""
            ).toLowerCase();

            const currentReason = String(
                conversation.reasonCode || ""
            ).toLowerCase();

            if (
                search &&
                !currentAwb.includes(search) &&
                !currentBrand.includes(search) &&
                !currentReason.includes(search)
            ) {
                return false;
            }

            if (
                status &&
                status !== "all" &&
                conversation.status !== status
            ) {
                return false;
            }

            if (
                language &&
                language !== "all" &&
                conversation.language !== language
            ) {
                return false;
            }

            if (
                brand &&
                brand !== "all" &&
                currentBrand !== brand
            ) {
                return false;
            }

            if (
                reason &&
                reason !== "all" &&
                currentReason !== reason
            ) {
                return false;
            }

            if (
                source &&
                source !== "all" &&
                conversation.source !== source
            ) {
                return false;
            }

            return true;
        }
    );
}

function listConversations(query = {}) {
    const page = readPositiveInteger(
        query.page,
        1,
        100000
    );

    const limit = readPositiveInteger(
        query.limit,
        25,
        100
    );

    const conversations =
        getAllConversations();

    const filtered = filterConversations(
        conversations,
        query
    );

    filtered.sort(
        (first, second) =>
            Date.parse(second.updatedAt) -
            Date.parse(first.updatedAt)
    );

    const start = (page - 1) * limit;

    const records = filtered
        .slice(start, start + limit)
        .map(conversation => ({
            ...getConversationSummary(
                conversation
            ),

            source: conversation.source,

            messageCount:
                conversation.messages.length,

            hasCustomerReplied:
                conversation.hasCustomerReplied,

            pendingOperation:
                Boolean(
                    conversation.pendingOperation
                ),

            lastMessageAt:
                conversation.lastMessageAt
        }));

    return {
        data: records,

        pagination: {
            page,
            limit,
            total: filtered.length,

            totalPages: Math.ceil(
                filtered.length / limit
            ),

            hasNext:
                start + limit < filtered.length,

            hasPrevious: page > 1
        }
    };
}

function readConversation(id) {
    const conversation =
        requireConversation(id);

    return {
        ...getConversationDetails(
            conversation
        ),

        source: conversation.source,

        reasonCode: conversation.reasonCode,

        attemptNumber:
            conversation.attemptNumber,

        paymentMode:
            conversation.paymentMode,

        codAmount:
            conversation.codAmount,

        lastCustomerMessageAt:
            conversation.lastCustomerMessageAt,

        reminderSentAt:
            conversation.reminderSentAt,

        pendingAction:
            conversation.pendingAction?.action ||
            null,

        operationStatus:
            conversation.pendingOperation?.status ||
            null
    };
}

function getTimeline(id) {
    const conversation =
        requireConversation(id);

    return {
        conversationId: conversation.id,

        awb: conversation.awb,

        totalEvents:
            conversation.timeline.length,

        timeline: conversation.timeline
    };
}

async function getLiveShipmentStatus(id) {
    const conversation =
        requireConversation(id);

    const result = await getShipment(
        conversation.awb,
        conversation.apiKey
    );

    const shipment =
        result?.data || result;

    return {
        awb: conversation.awb,

        status:
            shipment?.status ||
            shipment?.shipment_status ||
            null,

        timelineAvailable:
            Array.isArray(shipment?.timeline),

        timelineEventCount:
            Array.isArray(shipment?.timeline)
                ? shipment.timeline.length
                : 0,

        checkedAt: new Date().toISOString()
    };
}

function getFilterOptions() {
    const conversations =
        getAllConversations();

    function distinct(field) {
        return [
            ...new Set(
                conversations
                    .map(item => item[field])
                    .filter(Boolean)
            )
        ].sort();
    }

    return {
        brands: distinct("brand"),

        languages: distinct("language"),

        statuses: distinct("status"),

        reasons: distinct("reasonCode"),

        sources: distinct("source")
    };
}

function getDashboardAnalytics(query = {}) {
    const conversations =
        getAllConversations();

    const filtered = filterConversations(
        conversations,
        query
    );

    const analytics = getAnalytics(filtered);

    const hasFilters = [
        "search",
        "status",
        "language",
        "brand",
        "reason",
        "source"
    ].some(key => {
        const value = normalizeFilter(
            query[key]
        );

        return value && value !== "all";
    });

    if (hasFilters) {
        analytics.financials.totalPilotCost =
            null;

        analytics.financials
            .costPerRescuedShipment = null;
    }

    return analytics;
}

module.exports = {
    requireConversation,
    listConversations,
    readConversation,
    getTimeline,
    getLiveShipmentStatus,
    getFilterOptions,
    getDashboardAnalytics
};