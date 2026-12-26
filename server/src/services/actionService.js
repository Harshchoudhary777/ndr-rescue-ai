const {
    createReattemptOperation,
    createAddressOperation,
    createPrepaidOperation,
    createRtoOperation,
    createOptOutOperation
} = require("./tmsWriteService");

const {
    CONVERSATION_STATUS
} = require("../config/conversationConfig");

const {
    addTimelineEvent
} = require("./timelineService");

const {
    getResponse
} = require("../agents/responseTemplates");

function proposeAction(
    conversation,
    action,
    payload = {}
) {
    conversation.pendingAction = {
        action,
        payload,
        createdAt: new Date().toISOString()
    };

    conversation.status =
        CONVERSATION_STATUS.AWAITING_CONFIRMATION;

    addTimelineEvent(
        conversation,
        "ACTION_PROPOSED",
        "Customer confirmation requested",
        { action }
    );
}

function clearPendingAction(conversation) {
    conversation.pendingAction = null;

    conversation.status =
        CONVERSATION_STATUS.OPEN;
}

function buildConfirmationMessage(conversation) {
    const pending = conversation.pendingAction;

    if (!pending) {
        throw new Error("No pending action");
    }

    const language = conversation.language;

    const confirm = getResponse(
        language,
        "confirm"
    );

    switch (pending.action) {
        case "reattempt": {
            const { date, slot } = pending.payload;

            const translatedSlot = getResponse(
                language,
                slot
            );

            return `${date} — ${translatedSlot}. ${confirm}`;
        }

        case "address_update": {
            const {
                line1,
                landmark,
                city,
                pincode
            } = pending.payload;

            return `${line1}, ${landmark}, ${city}, ${pincode}. ${confirm}`;
        }

        case "prepaid":
            return `${getResponse(
                language,
                "prepaid"
            )} ${confirm}`;

        case "rto":
            return `${getResponse(
                language,
                "rto"
            )} ${confirm}`;

        default:
            throw new Error("Unsupported action");
    }
}

function buildWriteOperation(action, payload = {}) {
    switch (action) {
        case "reattempt":
            return createReattemptOperation(
                payload.date,
                payload.slot
            );

        case "address_update":
            return createAddressOperation(payload);

        case "prepaid":
            return createPrepaidOperation();

        case "rto":
            return createRtoOperation();

        case "opt_out":
            return createOptOutOperation();

        default:
            throw new Error(
                "Unsupported write-back action"
            );
    }
}

module.exports = {
    proposeAction,
    clearPendingAction,
    buildConfirmationMessage,
    buildWriteOperation
};