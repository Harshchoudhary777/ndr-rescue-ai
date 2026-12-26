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

const withConversationLock =
    require("./conversationLock");

const logger = require("../utils/safeLogger");

const MAX_RECOVERY_ATTEMPTS = 5;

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
                (operation.attempts || 0) >=
                MAX_RECOVERY_ATTEMPTS
            ) {
                if (
                    operation.action !== "opt-out"
                ) {
                    conversation.status =
                        CONVERSATION_STATUS.NEEDS_REVIEW;
                }

                if (!operation.recoveryExhausted) {
                    operation.recoveryExhausted = true;

                    addTimelineEvent(
                        conversation,
                        "RECOVERY_EXHAUSTED",
                        "Manual verification required",
                        {
                            operationId:
                                operation.operationId
                        }
                    );

                    saveConversation(conversation);
                }

                return {
                    success: false,
                    needsReview: true
                };
            }

            addTimelineEvent(
                conversation,
                "RECOVERY_STARTED",
                "Retrying previous operation with original ID",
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
        conversation =>
            conversation.pendingOperation ||
            (
                conversation.optedOut &&
                conversation.outcome !== "opt_out"
            )
    );

    let recovered = 0;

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
        } catch {
            logger.error(
                "OPERATION_RECOVERY_FAILED"
            );
        }
    }

    return {
        pending: pending.length,
        recovered
    };
}

module.exports = {
    recoverOperation,
    recoverPendingOperations
};