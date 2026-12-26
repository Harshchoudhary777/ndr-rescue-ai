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
    return withConversationLock(id, async () => {
        const conversation = requireConversation(id);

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
            throw new Error(
                "Conversation cannot be taken over"
            );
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
    });
}

async function resumeAutomation(id) {
    return withConversationLock(id, async () => {
        const conversation = requireConversation(id);

        if (
            conversation.optedOut ||
            !conversation.humanTakeover ||
            conversation.pendingOperation
        ) {
            throw new Error(
                "Automation cannot be resumed"
            );
        }

        conversation.humanTakeover = false;

        conversation.status =
            CONVERSATION_STATUS.OPEN;

        conversation.unknownIntentCount = 0;

        conversation.collectedData = {};

        addTimelineEvent(
            conversation,
            "AUTOMATION_RESUMED",
            "AI agent resumed conversation"
        );

        return saveConversation(conversation);
    });
}

async function sendHumanMessage(id, text) {
    return withConversationLock(id, async () => {
        const conversation = requireConversation(id);

        if (
            !conversation.humanTakeover ||
            conversation.optedOut
        ) {
            throw new Error(
                "Human messaging is unavailable"
            );
        }

        if (
            typeof text !== "string" ||
            !text.trim() ||
            text.length > 2000
        ) {
            throw new Error(
                "Invalid human message"
            );
        }

        const restrictedPattern =
            /refund|discount|free delivery|cashback|छूट|रिफंड|मुफ्त|தள்ளுபடி|இலவசம்/iu;

        if (restrictedPattern.test(text)) {
            throw new Error(
                "Restricted customer promise"
            );
        }

        addMessage(
            conversation,
            "human",
            text
        );

        return saveConversation(conversation);
    });
}

module.exports = {
    takeOverConversation,
    resumeAutomation,
    sendHumanMessage
};