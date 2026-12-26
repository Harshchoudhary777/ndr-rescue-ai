const { randomUUID } = require("node:crypto");

function addTimelineEvent(
    conversation,
    type,
    description,
    metadata = {}
) {
    const event = {
        id: randomUUID(),

        type,

        description,

        metadata,

        timestamp: new Date().toISOString()
    };

    conversation.timeline.push(event);

    return event;
}

function addMessage(
    conversation,
    role,
    text
) {
    const allowedRoles = [
        "customer",
        "agent",
        "human"
    ];

    if (!allowedRoles.includes(role)) {
        throw new Error("Invalid message role");
    }

    if (
        typeof text !== "string" ||
        !text.trim()
    ) {
        throw new Error("Invalid message content");
    }

    const message = {
        id: randomUUID(),

        role,

        text: text.trim(),

        timestamp: new Date().toISOString()
    };

    conversation.messages.push(message);

    conversation.lastMessageAt = message.timestamp;

    if (role === "customer") {
        conversation.lastCustomerMessageAt =
            message.timestamp;

        conversation.hasCustomerReplied = true;
    }

    addTimelineEvent(
        conversation,
        "MESSAGE_ADDED",
        `${role} message recorded`,
        {
            messageId: message.id,
            role
        }
    );

    return message;
}

module.exports = {
    addTimelineEvent,
    addMessage
};