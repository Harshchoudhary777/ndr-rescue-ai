async function validateAction(action) {
    if (action === "opt_out") {
        return {
            valid: true
        };
    }

    return {
        valid: false,
        messageKey: "human",
        reason: "VALIDATION_NOT_CONFIGURED"
    };
}

module.exports = {
    validateAction
};