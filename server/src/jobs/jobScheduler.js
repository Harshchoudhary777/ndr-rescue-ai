const JOB_CONFIG =
    require("../config/jobConfig");

const {
    runNdrPollingJob
} = require("./ndrPollingJob");

const {
    runReminderJob
} = require("./reminderJob");

const {
    runRecoveryJob
} = require("./recoveryJob");

const logger =
    require("../utils/safeLogger");

const timers = new Map();

let schedulerStarted = false;

function scheduleJob(
    name,
    job,
    intervalMs
) {
    async function execute() {
        if (!schedulerStarted) {
            return;
        }

        try {
            await job();
        } catch {
            logger.error(
                "BACKGROUND_JOB_FAILED"
            );
        } finally {
            if (schedulerStarted) {
                const timer = setTimeout(
                    execute,
                    intervalMs
                );

                timer.unref();

                timers.set(name, timer);
            }
        }
    }

    void execute();
}

function startScheduler() {
    if (schedulerStarted) {
        return;
    }

    schedulerStarted = true;

    if (JOB_CONFIG.POLLING_ENABLED) {
        scheduleJob(
            "ndrPolling",
            runNdrPollingJob,
            JOB_CONFIG.POLLING_INTERVAL_MS
        );
    }

    scheduleJob(
        "reminder",
        runReminderJob,
        JOB_CONFIG.REMINDER_CHECK_INTERVAL_MS
    );

    scheduleJob(
        "recovery",
        runRecoveryJob,
        JOB_CONFIG.RECOVERY_INTERVAL_MS
    );

    logger.info(
        "BACKGROUND_SCHEDULER_STARTED"
    );
}

function stopScheduler() {
    schedulerStarted = false;

    for (const timer of timers.values()) {
        clearTimeout(timer);
    }

    timers.clear();

    logger.info(
        "BACKGROUND_SCHEDULER_STOPPED"
    );
}

function getSchedulerStatus() {
    return {
        running: schedulerStarted,

        pollingEnabled:
            JOB_CONFIG.POLLING_ENABLED,

        pollingIntervalMs:
            JOB_CONFIG.POLLING_INTERVAL_MS,

        reminderDelayMs:
            JOB_CONFIG.REMINDER_DELAY_MS,

        escalationDelayMs:
            JOB_CONFIG.ESCALATION_DELAY_MS,

        recoveryIntervalMs:
            JOB_CONFIG.RECOVERY_INTERVAL_MS
    };
}

module.exports = {
    startScheduler,
    stopScheduler,
    getSchedulerStatus
};