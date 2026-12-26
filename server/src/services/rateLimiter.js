const { createHash } = require("node:crypto");

const sleep = require("../utils/sleep");

const TMS_CONFIG = require("../config/tmsConfig");

const queues = new Map();

function getQueue(apiKey) {
    const keyHash = createHash("sha256")
        .update(apiKey)
        .digest("hex");

    if (!queues.has(keyHash)) {
        queues.set(keyHash, {
            pending: Promise.resolve(),
            nextRequestAt: 0
        });
    }

    return queues.get(keyHash);
}

function scheduleRequest(apiKey, task) {
    const queue = getQueue(apiKey);

    const request = queue.pending.then(async () => {
        const waitTime = Math.max(
            0,
            queue.nextRequestAt - Date.now()
        );

        if (waitTime > 0) {
            await sleep(waitTime);
        }

        queue.nextRequestAt =
            Date.now() + TMS_CONFIG.REQUEST_INTERVAL_MS;

        return task();
    });

    queue.pending = request.catch(() => {});

    return request;
}

function applyCooldown(apiKey, milliseconds) {
    const queue = getQueue(apiKey);

    queue.nextRequestAt = Math.max(
        queue.nextRequestAt,
        Date.now() + milliseconds
    );
}

module.exports = {
    scheduleRequest,
    applyCooldown
};