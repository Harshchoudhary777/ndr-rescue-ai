const {
    getAllConversations,
    getConversation,
    saveConversation
} = require("../storage/database");

const {
    executePendingOperation,
    commitAction
} = require("./writeBackService");

const {
    addTimelineEvent
} = require("./timelineService");

const {
    CONVERSATION_STATUS
} = require("../config/conversationConfig");

const {
    validateDeliveryDate
} = require("../utils/dateValidator");

const withConversationLock =
    require("./conversationLock");

const logger =
    require("../utils/safeLogger");

const MAX_RECOVERY_ATTEMPTS = 5;

function isPermanentFailure(status) {
    return (
        Number.isInteger(status) &&
        status >= 400 &&
        status < 500 &&
        status !== 408 &&
        status !== 429
    );
}

function markForReview(
    conversation,
    operation,
    reason
) {
    if (operation.action !== "opt-out") {
        conversation.status =
            CONVERSATION_STATUS.NEEDS_REVIEW;
    }

    if (!operation.recoveryExhausted) {
        operation.recoveryExhausted = true;

        addTimelineEvent(
            conversation,
            "RECOVERY_REQUIRES_REVIEW",
            "Manual operation verification required",
            {
                operationId:
                    operation.operationId,
                reason
            }
        );

        saveConversation(conversation);
    }

    return {
        success: false,
        needsReview: true
    };
}

async function recoverOperation(
    conversationId
) {
    return withConversationLock(
        conversationId,
        async () => {
            const conversation =
                getConversation(conversationId);

            if (!conversation) {
                return {
                    success: false,
                    skipped: true
                };
            }

            if (
                conversation.optedOut &&
                !conversation.pendingOperation &&
                conversation.outcome !== "opt_out"
            ) {
                return commitAction(
                    conversation,
                    "opt_out"
                );
            }

            const operation =
                conversation.pendingOperation;

            if (!operation) {
                return {
                    success: true,
                    skipped: true
                };
            }

            if (operation.recoveryExhausted) {
                return {
                    success: false,
                    skipped: true
                };
            }

            if (
                conversation.optedOut &&
                operation.action !== "opt-out"
            ) {
                return {
                    success: false,
                    skipped: true
                };
            }

            if (
                conversation.humanTakeover &&
                operation.action !== "opt-out"
            ) {
                return {
                    success: false,
                    skipped: true
                };
            }

            if (
                isPermanentFailure(
                    operation.lastErrorStatus
                )
            ) {
                return markForReview(
                    conversation,
                    operation,
                    "PERMANENT_TMS_ERROR"
                );
            }

            if (
                (operation.attempts || 0) >=
                MAX_RECOVERY_ATTEMPTS
            ) {
                return markForReview(
                    conversation,
                    operation,
                    "MAX_ATTEMPTS_REACHED"
                );
            }

            if (
                operation.action === "reattempt"
            ) {
                const validation =
                    validateDeliveryDate(
                        operation.payload?.date
                    );

                if (!validation.valid) {
                    return markForReview(
                        conversation,
                        operation,
                        "DELIVERY_DATE_EXPIRED"
                    );
                }
            }

            addTimelineEvent(
                conversation,
                "RECOVERY_STARTED",
                "Retrying operation with original idempotency key",
                {
                    operationId:
                        operation.operationId
                }
            );

            saveConversation(conversation);

            return executePendingOperation(
                conversation
            );
        }
    );
}

async function recoverPendingOperations() {
    const conversations =
        getAllConversations();

    const pending = conversations.filter(
        conversation => {
            const operation =
                conversation.pendingOperation;

            if (operation?.recoveryExhausted) {
                return false;
            }

            return Boolean(
                operation ||
                (
                    conversation.optedOut &&
                    conversation.outcome !== "opt_out"
                )
            );
        }
    );

    let recovered = 0;

    let failed = 0;

    for (const conversation of pending) {
        try {
            const result =
                await recoverOperation(
                    conversation.id
                );

            if (
                result.success &&
                !result.skipped
            ) {
                recovered++;
            }

            if (
                !result.success &&
                !result.skipped
            ) {
                failed++;
            }
        } catch {
            failed++;

            logger.error(
                "OPERATION_RECOVERY_FAILED"
            );
        }
    }

    return {
        pending: pending.length,
        recovered,
        failed
    };
}

module.exports = {
    recoverOperation,
    recoverPendingOperations
};