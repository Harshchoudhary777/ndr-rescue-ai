function readPositiveNumber(
    value,
    defaultValue,
    name
) {
    const number = Number(value ?? defaultValue);

    if (
        !Number.isFinite(number) ||
        number <= 0
    ) {
        throw new Error(
            `Invalid configuration: ${name}`
        );
    }

    return number;
}

const JOB_CONFIG = {
    POLLING_ENABLED:
        process.env.POLL_TMS === "true",

    POLLING_INTERVAL_MS:
        readPositiveNumber(
            process.env.POLLING_INTERVAL_MINUTES,
            5,
            "POLLING_INTERVAL_MINUTES"
        ) * 60 * 1000,

    REMINDER_DELAY_MS:
        readPositiveNumber(
            process.env.REMINDER_DELAY_MINUTES,
            30,
            "REMINDER_DELAY_MINUTES"
        ) * 60 * 1000,

    ESCALATION_DELAY_MS:
        readPositiveNumber(
            process.env.ESCALATION_DELAY_MINUTES,
            30,
            "ESCALATION_DELAY_MINUTES"
        ) * 60 * 1000,

    REMINDER_CHECK_INTERVAL_MS:
        readPositiveNumber(
            process.env.REMINDER_CHECK_SECONDS,
            30,
            "REMINDER_CHECK_SECONDS"
        ) * 1000,

    RECOVERY_INTERVAL_MS:
        readPositiveNumber(
            process.env.RECOVERY_INTERVAL_SECONDS,
            60,
            "RECOVERY_INTERVAL_SECONDS"
        ) * 1000
};

module.exports = JOB_CONFIG;