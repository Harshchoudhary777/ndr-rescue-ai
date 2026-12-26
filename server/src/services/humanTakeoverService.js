const {
    getConversation,
    saveConversation
} = require("../storage/database");

const {
    addTimelineEvent,
    addMessage
} = require("./timelineService");

const {
    CONVERSATION_STATUS
} = require("../config/conversationConfig");

const {
    containsRestrictedPromise,
    containsSensitiveInformationRequest
} = require("./safetyService");

const {
    validateCustomerInput
} = require("../utils/inputSanitizer");

const withConversationLock =
    require("./conversationLock");

function requireConversation(id) {
    const conversation = getConversation(id);

    if (!conversation) {
        const error = new Error(
            "Conversation not found"
        );

        error.status = 404;

        throw error;
    }

    return conversation;
}

async function takeOverConversation(id) {
    return withConversationLock(
        id,
        async () => {
            const conversation =
                requireConversation(id);

            if (conversation.humanTakeover) {
                return conversation;
            }

            const allowedStatuses = [
                CONVERSATION_STATUS.OPEN,
                CONVERSATION_STATUS.AWAITING_CONFIRMATION,
                CONVERSATION_STATUS.NEEDS_REVIEW
            ];

            if (
                conversation.optedOut ||
                !allowedStatuses.includes(
                    conversation.status
                )
            ) {
                const error = new Error(
                    "Conversation cannot be taken over"
                );

                error.status = 409;

                throw error;
            }

            conversation.humanTakeover = true;

            conversation.status =
                CONVERSATION_STATUS.HUMAN_TAKEOVER;

            conversation.pendingAction = null;

            addTimelineEvent(
                conversation,
                "HUMAN_TAKEOVER",
                "Operations team took control"
            );

            return saveConversation(conversation);
        }
    );
}

async function resumeAutomation(id) {
    return withConversationLock(
        id,
        async () => {
            const conversation =
                requireConversation(id);

            if (
                conversation.optedOut ||
                !conversation.humanTakeover ||
                conversation.pendingOperation
            ) {
                const error = new Error(
                    "Automation cannot be resumed"
                );

                error.status = 409;

                throw error;
            }

            conversation.humanTakeover = false;

            conversation.status =
                CONVERSATION_STATUS.OPEN;

            conversation.unknownIntentCount = 0;

            conversation.collectedData = {};

            conversation.pendingAction = null;

            addTimelineEvent(
                conversation,
                "AUTOMATION_RESUMED",
                "AI agent resumed conversation"
            );

            return saveConversation(conversation);
        }
    );
}

async function sendHumanMessage(id, text) {
    return withConversationLock(
        id,
        async () => {
            const conversation =
                requireConversation(id);

            if (
                !conversation.humanTakeover ||
                conversation.optedOut
            ) {
                const error = new Error(
                    "Human messaging is unavailable"
                );

                error.status = 409;

                throw error;
            }

            const input =
                validateCustomerInput(text);

            if (!input.valid) {
                const error = new Error(
                    "Invalid human message"
                );

                error.status = 400;

                throw error;
            }

            const sanitizedText = input.text;

            if (
                containsRestrictedPromise(
                    sanitizedText
                ) ||
                containsSensitiveInformationRequest(
                    sanitizedText
                )
            ) {
                addTimelineEvent(
                    conversation,
                    "HUMAN_MESSAGE_BLOCKED",
                    "Message blocked by safety policy"
                );

                saveConversation(conversation);

                const error = new Error(
                    "Message violates customer safety policy"
                );

                error.status = 400;

                throw error;
            }

            addMessage(
                conversation,
                "human",
                sanitizedText
            );

            return saveConversation(conversation);
        }
    );
}

module.exports = {
    takeOverConversation,
    resumeAutomation,
    sendHumanMessage
};