const {
    executeOperation
} = require("./tmsWriteService");

const {
    buildWriteOperation
} = require("./actionService");

const {
    saveConversation
} = require("../storage/database");

const {
    addTimelineEvent
} = require("./timelineService");

const {
    CONVERSATION_STATUS
} = require("../config/conversationConfig");

const {
    validateAction
} = require("./validationService");

async function executePendingOperation(conversation) {
    const operation = conversation.pendingOperation;

    if (!operation) {
        throw new Error(
            "No pending write-back operation"
        );
    }

    const isOptOut =
        operation.action === "opt-out";

    operation.status = "processing";

    operation.attempts =
        (operation.attempts || 0) + 1;

    conversation.status = isOptOut
        ? CONVERSATION_STATUS.OPTED_OUT
        : CONVERSATION_STATUS.PROCESSING;

    addTimelineEvent(
        conversation,
        "WRITE_STARTED",
        "TMS write-back started",
        {
            action: operation.action,
            operationId: operation.operationId,
            attempt: operation.attempts
        }
    );

    saveConversation(conversation);

    try {
        await executeOperation({
            awb: conversation.awb,
            apiKey: conversation.apiKey,
            operation
        });
    } catch (error) {
        operation.status = "unverified";

        operation.lastFailureAt =
            new Date().toISOString();

        conversation.status = isOptOut
            ? CONVERSATION_STATUS.OPTED_OUT
            : CONVERSATION_STATUS.NEEDS_REVIEW;

        addTimelineEvent(
            conversation,
            "WRITE_FAILED",
            "TMS outcome requires verification",
            {
                action: operation.action,
                operationId: operation.operationId,
                status: error.status || 503
            }
        );

        saveConversation(conversation);

        return {
            success: false,
            needsReview: true,
            status: error.status || 503
        };
    }

    operation.status = "completed";

    operation.completedAt =
        new Date().toISOString();

    conversation.operationHistory.push({
        operationId: operation.operationId,
        action: operation.action,
        status: operation.status,
        attempts: operation.attempts,
        completedAt: operation.completedAt
    });

    conversation.outcome =
        operation.businessAction;

    conversation.status = isOptOut
        ? CONVERSATION_STATUS.OPTED_OUT
        : CONVERSATION_STATUS.RESOLVED;

    conversation.resolvedAt =
        new Date().toISOString();

    conversation.pendingAction = null;

    conversation.pendingOperation = null;

    conversation.collectedData = {};

    addTimelineEvent(
        conversation,
        "WRITE_SUCCESS",
        "TMS accepted the shipment update",
        {
            action: operation.action,
            operationId: operation.operationId
        }
    );

    saveConversation(conversation);

    return {
        success: true,
        outcome: conversation.outcome
    };
}

async function commitAction(
    conversation,
    action,
    payload = {}
) {
    if (conversation.pendingOperation) {
        throw new Error(
            "A previous operation requires verification"
        );
    }

    if (conversation.optedOut && action !== "opt_out") {
        throw new Error(
            "Customer has opted out"
        );
    }

    if (
        action !== "opt_out" &&
        (
            !conversation.pendingAction ||
            conversation.pendingAction.action !== action ||
            !conversation.pendingAction.confirmedAt
        )
    ) {
        throw new Error(
            "Customer confirmation required"
        );
    }

    const validation = await validateAction(
        action,
        payload,
        conversation
    );

    if (!validation.valid) {
        return {
            success: false,
            validationFailed: true,
            messageKey: validation.messageKey,
            reason: validation.reason
        };
    }

    const operation = buildWriteOperation(
        action,
        payload
    );

    operation.businessAction = action;

    conversation.pendingOperation = operation;

    saveConversation(conversation);

    return executePendingOperation(conversation);
}

module.exports = {
    executePendingOperation,
    commitAction
};