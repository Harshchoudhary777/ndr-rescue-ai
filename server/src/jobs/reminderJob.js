const {
    getAllConversations,
    getConversation,
    saveConversation
} = require("../storage/database");

const {
    addMessage,
    addTimelineEvent
} = require("../services/timelineService");

const {
    getResponse
} = require("../agents/responseTemplates");

const {
    CONVERSATION_STATUS,
    OUTCOMES
} = require("../config/conversationConfig");

const withConversationLock =
    require("../services/conversationLock");

const JOB_CONFIG =
    require("../config/jobConfig");

const logger =
    require("../utils/safeLogger");

let isRunning = false;

function isEligible(conversation) {
    if (!conversation) {
        return false;
    }

    if (
        conversation.optedOut ||
        conversation.humanTakeover ||
        conversation.hasCustomerReplied ||
        conversation.pendingOperation
    ) {
        return false;
    }

    if (
        conversation.status !==
        CONVERSATION_STATUS.OPEN
    ) {
        return false;
    }

    return Boolean(
        conversation.contactedAt
    );
}

async function processReminder(
    conversationId,
    now = Date.now()
) {
    return withConversationLock(
        conversationId,
        async () => {
            const conversation =
                getConversation(conversationId);

            if (!isEligible(conversation)) {
                return "skipped";
            }

            const contactedAt = Date.parse(
                conversation.contactedAt
            );

            if (!Number.isFinite(contactedAt)) {
                return "skipped";
            }

            if (!conversation.reminderSent) {
                const elapsed =
                    now - contactedAt;

                if (
                    elapsed <
                    JOB_CONFIG.REMINDER_DELAY_MS
                ) {
                    return "waiting";
                }

                const reminder = getResponse(
                    conversation.language,
                    "reminder"
                );

                addMessage(
                    conversation,
                    "agent",
                    reminder
                );

                conversation.reminderSent = true;

                conversation.reminderSentAt =
                    new Date(now).toISOString();

                addTimelineEvent(
                    conversation,
                    "REMINDER_SENT",
                    "One-time customer reminder issued"
                );

                saveConversation(conversation);

                return "reminded";
            }

            const reminderTime = Date.parse(
                conversation.reminderSentAt
            );

            if (!Number.isFinite(reminderTime)) {
                return "skipped";
            }

            const timeSinceReminder =
                now - reminderTime;

            if (
                timeSinceReminder <
                JOB_CONFIG.ESCALATION_DELAY_MS
            ) {
                return "waiting";
            }

            conversation.humanTakeover = true;

            conversation.status =
                CONVERSATION_STATUS.HUMAN_TAKEOVER;

            conversation.outcome =
                OUTCOMES.NO_REPLY;

            conversation.pendingAction = null;

            addTimelineEvent(
                conversation,
                "NO_REPLY_ESCALATED",
                "Customer did not respond after one reminder"
            );

            saveConversation(conversation);

            return "escalated";
        }
    );
}

async function runReminderJob() {
    if (isRunning) {
        return {
            skipped: true
        };
    }

    isRunning = true;

    let reminded = 0;

    let escalated = 0;

    let failed = 0;

    try {
        const conversations =
            getAllConversations();

        const now = Date.now();

        for (const conversation of conversations) {
            if (!isEligible(conversation)) {
                continue;
            }

            try {
                const result =
                    await processReminder(
                        conversation.id,
                        now
                    );

                if (result === "reminded") {
                    reminded++;
                }

                if (result === "escalated") {
                    escalated++;
                }
            } catch {
                failed++;

                logger.warn(
                    "REMINDER_PROCESSING_FAILED"
                );
            }
        }

        if (reminded > 0) {
            logger.info(
                "REMINDERS_ISSUED",
                {
                    count: reminded
                }
            );
        }

        if (escalated > 0) {
            logger.info(
                "CONVERSATIONS_ESCALATED",
                {
                    count: escalated
                }
            );
        }

        return {
            reminded,
            escalated,
            failed
        };
    } finally {
        isRunning = false;
    }
}

module.exports = {
    runReminderJob,
    processReminder
};