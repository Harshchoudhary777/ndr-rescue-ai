const {
    recoverPendingOperations
} = require("../services/recoveryService");

const logger =
    require("../utils/safeLogger");

let isRunning = false;

async function runRecoveryJob() {
    if (isRunning) {
        return {
            skipped: true,
            reason: "ALREADY_RUNNING"
        };
    }

    isRunning = true;

    try {
        const result =
            await recoverPendingOperations();

        if (result.pending > 0) {
            logger.info(
                "RECOVERY_JOB_COMPLETED",
                {
                    count: result.recovered,
                    success:
                        result.recovered ===
                        result.pending
                }
            );
        }

        return result;
    } catch (error) {
        logger.error(
            "RECOVERY_JOB_FAILED",
            {
                status: error.status || 503
            }
        );

        return {
            success: false
        };
    } finally {
        isRunning = false;
    }
}

module.exports = {
    runRecoveryJob
};