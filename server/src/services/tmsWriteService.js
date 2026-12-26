const { randomUUID } = require("node:crypto");

const { requestTms } = require("./tmsClient");

const TmsError = require("../utils/tmsError");

const ALLOWED_ACTIONS = new Set([
    "reattempt",
    "address",
    "payment-mode",
    "rto",
    "opt-out"
]);

function createOperation(action, payload = {}) {
    if (!ALLOWED_ACTIONS.has(action)) {
        throw new TmsError(
            "Unsupported TMS action",
            400
        );
    }

    return {
        operationId: randomUUID(),

        action,

        payload,

        status: "pending",

        createdAt: new Date().toISOString()
    };
}

async function executeOperation({
    awb,
    apiKey,
    operation
}) {
    if (
        !awb ||
        !operation?.operationId ||
        !ALLOWED_ACTIONS.has(operation.action)
    ) {
        throw new TmsError(
            "Invalid write-back operation",
            400
        );
    }

    return requestTms({
        endpoint:
            `/v1/shipments/${encodeURIComponent(awb)}/${operation.action}`,

        method: "POST",

        apiKey,

        body: operation.payload,

        idempotencyKey: operation.operationId
    });
}

function createReattemptOperation(date, slot) {
    return createOperation("reattempt", {
        date,
        slot,
        note: "Customer confirmed delivery slot via chat"
    });
}

function createAddressOperation({
    line1,
    landmark,
    city,
    pincode
}) {
    return createOperation("address", {
        line1,
        landmark,
        city,
        pincode
    });
}

function createPrepaidOperation() {
    return createOperation("payment-mode", {
        mode: "prepaid"
    });
}

function createRtoOperation() {
    return createOperation("rto", {
        reason: "Customer explicitly confirmed refusal"
    });
}

function createOptOutOperation() {
    return createOperation("opt-out", {});
}

module.exports = {
    createOperation,
    executeOperation,
    createReattemptOperation,
    createAddressOperation,
    createPrepaidOperation,
    createRtoOperation,
    createOptOutOperation
};