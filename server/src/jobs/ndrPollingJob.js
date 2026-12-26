const {
    getNdrPages
} = require("../services/tmsClient");

const {
    startConversation
} = require("../services/orchestratorService");

const {
    generateReference
} = require("../services/conversationService");

const {
    findConversationByReference
} = require("../storage/database");

const {
    validateAwb,
    validateApiKey
} = require("../utils/inputSanitizer");

const logger =
    require("../utils/safeLogger");

const JOB_CONFIG =
    require("../config/jobConfig");

let isRunning = false;

async function runNdrPollingJob() {
    if (!JOB_CONFIG.POLLING_ENABLED) {
        return {
            skipped: true,
            reason: "POLLING_DISABLED"
        };
    }

    if (isRunning) {
        return {
            skipped: true,
            reason: "ALREADY_RUNNING"
        };
    }

    const apiKey = process.env.TMS_API_KEY;

    if (!validateApiKey(apiKey)) {
        logger.error(
            "POLLING_API_KEY_MISSING"
        );

        return {
            skipped: true,
            reason: "INVALID_API_KEY"
        };
    }

    isRunning = true;

    let processed = 0;

    let created = 0;

    let skipped = 0;

    let failed = 0;

    try {
        logger.info("NDR_POLLING_STARTED");

        const pages = getNdrPages({
            apiKey,
            status: "open"
        });

        for await (const events of pages) {
            for (const ndr of events) {
                processed++;

                try {
                    if (!validateAwb(ndr?.awb)) {
                        skipped++;
                        continue;
                    }

                    const reference =
                        generateReference(
                            apiKey,
                            ndr.awb
                        );

                    const existing =
                        findConversationByReference(
                            reference
                        );

                    if (existing) {
                        skipped++;
                        continue;
                    }

                    await startConversation({
                        awb: ndr.awb,
                        apiKey,
                        source: "polling",
                        ndr
                    });

                    created++;
                } catch {
                    failed++;

                    logger.warn(
                        "NDR_INGESTION_FAILED"
                    );
                }
            }
        }

        logger.info(
            "NDR_POLLING_COMPLETED",
            {
                count: created,
                success: failed === 0
            }
        );

        return {
            processed,
            created,
            skipped,
            failed
        };
    } catch (error) {
        logger.error(
            "NDR_POLLING_FAILED",
            {
                status: error.status || 503
            }
        );

        return {
            processed,
            created,
            skipped,
            failed,
            incomplete: true
        };
    } finally {
        isRunning = false;
    }
}

module.exports = {
    runNdrPollingJob
};