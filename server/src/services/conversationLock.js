const locks = new Map();

function withConversationLock(
    conversationId,
    task
) {
    const previousTask =
        locks.get(conversationId) ||
        Promise.resolve();

    const currentTask = previousTask
        .catch(() => {})
        .then(() => task());

    locks.set(
        conversationId,
        currentTask
    );

    return currentTask.finally(() => {
        if (
            locks.get(conversationId) === currentTask
        ) {
            locks.delete(conversationId);
        }
    });
}

module.exports = withConversationLock;