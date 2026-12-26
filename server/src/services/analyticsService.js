const {
    getAllConversations
} = require("../storage/database");

const {
    CONVERSATION_STATUS,
    OUTCOMES
} = require("../config/conversationConfig");

const RESCUE_OUTCOMES = new Set([
    OUTCOMES.REATTEMPT,
    OUTCOMES.ADDRESS_UPDATE,
    OUTCOMES.PREPAID
]);

function percentage(value, total) {
    if (!total) {
        return 0;
    }

    return Number(
        ((value / total) * 100).toFixed(2)
    );
}

function calculateAverage(values) {
    if (!values.length) {
        return 0;
    }

    const total = values.reduce(
        (sum, value) => sum + value,
        0
    );

    return Number(
        (total / values.length).toFixed(2)
    );
}

function calculateMedian(values) {
    if (!values.length) {
        return 0;
    }

    const sorted = [...values].sort(
        (a, b) => a - b
    );

    const middle = Math.floor(
        sorted.length / 2
    );

    if (sorted.length % 2 === 0) {
        return Number(
            (
                (
                    sorted[middle - 1] +
                    sorted[middle]
                ) / 2
            ).toFixed(2)
        );
    }

    return Number(
        sorted[middle].toFixed(2)
    );
}

function getResolutionMinutes(conversation) {
    if (
        !conversation.contactedAt ||
        !conversation.resolvedAt
    ) {
        return null;
    }

    const started = Date.parse(
        conversation.contactedAt
    );

    const resolved = Date.parse(
        conversation.resolvedAt
    );

    if (
        !Number.isFinite(started) ||
        !Number.isFinite(resolved) ||
        resolved < started
    ) {
        return null;
    }

    return (resolved - started) / 60000;
}

function countBy(conversations, field) {
    const result = Object.create(null);

    for (const conversation of conversations) {
        const key = String(
            conversation[field] || "unknown"
        );

        result[key] = (result[key] || 0) + 1;
    }

    return result;
}

function getAnalytics(
    conversations = getAllConversations()
) {
    const total = conversations.length;

    const contacted = conversations.filter(
        item => Boolean(item.contactedAt)
    );

    const replied = conversations.filter(
        item => item.hasCustomerReplied
    );

    const resolved = conversations.filter(
        item =>
            item.status ===
            CONVERSATION_STATUS.RESOLVED
    );

    const rescued = resolved.filter(
        item =>
            RESCUE_OUTCOMES.has(
                item.outcome
            )
    );

    const rto = resolved.filter(
        item =>
            item.outcome === OUTCOMES.RTO
    );

    const humanTakeover = conversations.filter(
        item => item.humanTakeover
    );

    const optedOut = conversations.filter(
        item => item.optedOut
    );

    const reminders = conversations.filter(
        item => item.reminderSent
    );

    const noReply = conversations.filter(
        item =>
            item.outcome === OUTCOMES.NO_REPLY
    );

    const needsReview = conversations.filter(
        item =>
            item.status ===
                CONVERSATION_STATUS.NEEDS_REVIEW ||
            Boolean(item.pendingOperation)
    );

    const resolutionTimes = resolved
        .map(getResolutionMinutes)
        .filter(value => value !== null);

    const withinTwoHours = resolutionTimes.filter(
        minutes => minutes < 120
    );

    const messageCount = conversations.reduce(
        (sum, conversation) =>
            sum + conversation.messages.length,
        0
    );

    const estimatedMinSavings =
        rescued.length * 150;

    const estimatedMaxSavings =
        rescued.length * 200;

    const configuredCost =
        process.env.PILOT_TOTAL_COST_INR;

    const hasConfiguredCost =
        typeof configuredCost === "string" &&
        configuredCost.trim() !== "" &&
        Number.isFinite(Number(configuredCost)) &&
        Number(configuredCost) >= 0;

    const totalCost = hasConfiguredCost
        ? Number(configuredCost)
        : null;

    const costPerRescue =
        totalCost !== null &&
        rescued.length > 0
            ? Number(
                (
                    totalCost / rescued.length
                ).toFixed(2)
            )
            : null;

    return {
        total,

        contacted: contacted.length,

        replied: replied.length,

        resolved: resolved.length,

        rescued: rescued.length,

        rtoConfirmed: rto.length,

        humanTakeover: humanTakeover.length,

        optedOut: optedOut.length,

        remindersSent: reminders.length,

        noReply: noReply.length,

        needsReview: needsReview.length,

        totalMessages: messageCount,

        contactRate: percentage(
            contacted.length,
            total
        ),

        responseRate: percentage(
            replied.length,
            contacted.length
        ),

        resolutionRate: percentage(
            resolved.length,
            contacted.length
        ),

        rescueRate: percentage(
            rescued.length,
            contacted.length
        ),

        averageResolutionMinutes:
            calculateAverage(resolutionTimes),

        medianResolutionMinutes:
            calculateMedian(resolutionTimes),

        resolvedWithinTwoHoursPercentage:
            percentage(
                withinTwoHours.length,
                resolutionTimes.length
            ),

        financials: {
            currency: "INR",

            estimatedAvoidedRtoCostMin:
                estimatedMinSavings,

            estimatedAvoidedRtoCostMax:
                estimatedMaxSavings,

            totalPilotCost: totalCost,

            costPerRescuedShipment:
                costPerRescue,

            costTarget: 10
        },

        breakdown: {
            byStatus: countBy(
                conversations,
                "status"
            ),

            byLanguage: countBy(
                conversations,
                "language"
            ),

            byBrand: countBy(
                conversations,
                "brand"
            ),

            byReason: countBy(
                conversations,
                "reasonCode"
            ),

            byOutcome: countBy(
                conversations,
                "outcome"
            )
        },

        definitions: {
            contacted:
                "Initial web-chat message created",

            rescued:
                "TMS accepted a reattempt, address update or prepaid conversion",

            savings:
                "Potential avoided RTO freight cost, not verified net savings"
        },

        generatedAt: new Date().toISOString()
    };
}

module.exports = {
    getAnalytics,
    calculateAverage,
    calculateMedian,
    percentage,
    getResolutionMinutes
};