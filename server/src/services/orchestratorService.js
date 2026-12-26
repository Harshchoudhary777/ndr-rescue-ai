const {
    getNdrByAwb
} = require("./tmsClient");

const {
    createConversation,
    generateReference
} = require("./conversationService");

const {
    getConversation,
    saveConversation,
    findConversationByReference
} = require("../storage/database");

const {
    analyzeMessage,
    generateOpening,
    generateResponse,
    INTENTS
} = require("../agents/agentEngine");

const {
    addMessage,
    addTimelineEvent
} = require("./timelineService");

const {
    proposeAction,
    clearPendingAction,
    buildConfirmationMessage
} = require("./actionService");

const {
    commitAction,
    executePendingOperation
} = require("./writeBackService");

const {
    validateAction
} = require("./validationService");

const {
    CONVERSATION_STATUS
} = require("../config/conversationConfig");

const withConversationLock =
    require("./conversationLock");

function reply(conversation, text) {
    if (conversation.optedOut) {
        return [];
    }

    addMessage(
        conversation,
        "agent",
        text
    );

    saveConversation(conversation);

    return [{ text }];
}

function replyWithKey(conversation, key) {
    return reply(
        conversation,
        generateResponse(
            conversation.language,
            key
        )
    );
}

function handToHuman(
    conversation,
    reason
) {
    conversation.humanTakeover = true;

    conversation.status =
        CONVERSATION_STATUS.HUMAN_TAKEOVER;

    conversation.pendingAction = null;

    addTimelineEvent(
        conversation,
        "HUMAN_TAKEOVER",
        "Conversation escalated to operations",
        { reason }
    );

    return replyWithKey(
        conversation,
        "human"
    );
}

async function startConversation({
    awb,
    apiKey,
    source = "tms",
    ndr = null
}) {
    if (
        typeof awb !== "string" ||
        !awb.trim() ||
        typeof apiKey !== "string" ||
        !apiKey.trim()
    ) {
        throw new Error(
            "AWB and API key are required"
        );
    }

    const reference = generateReference(
        apiKey,
        awb
    );

    return withConversationLock(
        `start:${reference}`,
        async () => {
            const existing =
                findConversationByReference(
                    reference
                );

            if (existing) {
                return {
                    conversation_id: existing.id,

                    messages: existing.optedOut
                        ? []
                        : existing.messages
                            .filter(
                                message =>
                                    message.role === "agent"
                            )
                            .slice(0, 1)
                            .map(
                                message => ({
                                    text: message.text
                                })
                            )
                };
            }

            const shipment =
                ndr || await getNdrByAwb(
                    awb,
                    apiKey
                );

            if (shipment.awb !== awb) {
                throw new Error(
                    "Shipment reference mismatch"
                );
            }

            const conversation =
                createConversation({
                    ndr: shipment,
                    apiKey,
                    source
                });

            const opening = generateOpening(
                conversation
            );

            conversation.contactedAt =
                new Date().toISOString();

            const messages = reply(
                conversation,
                opening
            );

            return {
                conversation_id: conversation.id,
                messages
            };
        }
    );
}

async function handleOptOut(conversation) {
    const alreadyOptedOut =
        conversation.optedOut;

    conversation.optedOut = true;

    conversation.humanTakeover = false;

    conversation.status =
        CONVERSATION_STATUS.OPTED_OUT;

    conversation.pendingAction = null;

    if (alreadyOptedOut) {
        if (
            conversation.pendingOperation
                ?.action === "opt-out"
        ) {
            const result =
                await executePendingOperation(
                    conversation
                );

            if (!result.success) {
                throw new Error(
                    "Opt-out synchronization pending"
                );
            }
        }

        return [];
    }

    if (conversation.pendingOperation) {
        conversation.operationHistory.push({
            ...conversation.pendingOperation,
            status: "requires_reconciliation"
        });

        conversation.pendingOperation = null;
    }

    addTimelineEvent(
        conversation,
        "OPT_OUT",
        "Customer disabled further communication"
    );

    saveConversation(conversation);

    const result = await commitAction(
        conversation,
        "opt_out"
    );

    if (!result.success) {
        throw new Error(
            "Opt-out synchronization pending"
        );
    }

    return [];
}

async function handleConfirmation(conversation) {
    const pending = conversation.pendingAction;

    if (!pending) {
        return replyWithKey(
            conversation,
            conversation.reasonCode
        );
    }

    pending.confirmedAt =
        new Date().toISOString();

    addTimelineEvent(
        conversation,
        "CUSTOMER_CONFIRMED",
        "Customer confirmed proposed action",
        {
            action: pending.action
        }
    );

    saveConversation(conversation);

    const result = await commitAction(
        conversation,
        pending.action,
        pending.payload
    );

    if (result.validationFailed) {
        clearPendingAction(conversation);

        return replyWithKey(
            conversation,
            result.messageKey || "fallback"
        );
    }

    if (!result.success) {
        return replyWithKey(
            conversation,
            "human"
        );
    }

    return replyWithKey(
        conversation,
        result.outcome === "rto"
            ? "refusal"
            : "success"
    );
}

async function prepareAction(
    conversation,
    action,
    payload
) {
    const validation = await validateAction(
        action,
        payload,
        conversation
    );

    if (!validation.valid) {
        return replyWithKey(
            conversation,
            validation.messageKey || "fallback"
        );
    }

    proposeAction(
        conversation,
        action,
        payload
    );

    return reply(
        conversation,
        buildConfirmationMessage(conversation)
    );
}

async function handleReattempt(
    conversation,
    entities
) {
    const data = conversation.collectedData;

    data.activeIntent = "reattempt";

    if (entities.date) {
        data.date = entities.date;
    }

    if (entities.slot) {
        data.slot = entities.slot;
    }

    if (!data.date) {
        return replyWithKey(
            conversation,
            "askDate"
        );
    }

    if (!data.slot) {
        return replyWithKey(
            conversation,
            "askSlot"
        );
    }

    return prepareAction(
        conversation,
        "reattempt",
        {
            date: data.date,
            slot: data.slot
        }
    );
}

async function handleAddress(
    conversation,
    entities,
    text
) {
    const data = conversation.collectedData;

    data.activeIntent = "address_update";

    data.address = {
        ...data.address,
        ...entities.address,
        city: conversation.city
    };

    const address = data.address;

    if (
        data.waitingFor === "landmark" &&
        !entities.address.landmark &&
        !entities.pincode &&
        text.trim().length >= 2
    ) {
        address.landmark = text.trim();
    }

    if (
        data.waitingFor === "line1" &&
        !entities.address.line1 &&
        /\d/.test(text) &&
        !entities.pincode
    ) {
        address.line1 = text.trim();
    }

    if (!address.line1) {
        data.waitingFor = "line1";

        return replyWithKey(
            conversation,
            "askAddress"
        );
    }

    if (!address.landmark) {
        data.waitingFor = "landmark";

        return replyWithKey(
            conversation,
            "askLandmark"
        );
    }

    if (
        !address.pincode ||
        !/^[1-9]\d{5}$/.test(address.pincode)
    ) {
        data.waitingFor = "pincode";

        return replyWithKey(
            conversation,
            "invalidPincode"
        );
    }

    if (!address.city) {
        return handToHuman(
            conversation,
            "MISSING_CITY"
        );
    }

    data.waitingFor = null;

    return prepareAction(
        conversation,
        "address_update",
        { ...address }
    );
}

async function processCustomerMessage(
    conversationId,
    text
) {
    if (
        typeof text !== "string" ||
        !text.trim() ||
        text.length > 2000
    ) {
        throw new Error(
            "Invalid customer message"
        );
    }

    return withConversationLock(
        conversationId,
        async () => {
            const conversation =
                getConversation(conversationId);

            if (!conversation) {
                const error = new Error(
                    "Conversation not found"
                );

                error.status = 404;

                throw error;
            }

            if (conversation.optedOut) {
                return handleOptOut(conversation);
            }

            const analysis = analyzeMessage({
                text,
                conversation
            });

            if (analysis.immediateOptOut) {
                addMessage(
                    conversation,
                    "customer",
                    text
                );

                return handleOptOut(conversation);
            }

            const closedStatuses = [
                CONVERSATION_STATUS.RESOLVED,
                CONVERSATION_STATUS.CLOSED
            ];

            if (
                closedStatuses.includes(
                    conversation.status
                )
            ) {
                return [];
            }

            addMessage(
                conversation,
                "customer",
                text
            );

            conversation.language =
                analysis.language;

            saveConversation(conversation);

            if (
                conversation.humanTakeover ||
                conversation.pendingOperation
            ) {
                return [];
            }

            const {
                intent,
                entities
            } = analysis;

            addTimelineEvent(
                conversation,
                "INTENT_DETECTED",
                "Customer intent classified",
                {
                    intent,
                    language: analysis.language,
                    confidence: analysis.confidence,
                    source:
                        analysis.classificationSource
                }
            );

            if (intent === INTENTS.ABUSE) {
                conversation.pendingAction = null;

                conversation.status =
                    CONVERSATION_STATUS.CLOSED;

                conversation.outcome =
                    INTENTS.ABUSE;

                conversation.resolvedAt =
                    new Date().toISOString();

                return replyWithKey(
                    conversation,
                    "abuse"
                );
            }

            if (intent === INTENTS.HUMAN_REQUEST) {
                return handToHuman(
                    conversation,
                    "CUSTOMER_REQUEST"
                );
            }

            if (intent === INTENTS.NO_PROMISE) {
                clearPendingAction(conversation);

                return replyWithKey(
                    conversation,
                    "noPromise"
                );
            }

            if (intent === INTENTS.OFF_TOPIC) {
                clearPendingAction(conversation);

                return replyWithKey(
                    conversation,
                    "redirect"
                );
            }

            if (intent === INTENTS.CONFIRM) {
                return handleConfirmation(
                    conversation
                );
            }

            if (intent === INTENTS.DENY) {
                clearPendingAction(conversation);

                conversation.collectedData = {};

                return replyWithKey(
                    conversation,
                    conversation.reasonCode
                );
            }

            if (conversation.pendingAction) {
                clearPendingAction(conversation);
            }

            if (
                analysis.classificationSource ===
                "similarity"
            ) {
                conversation.unknownIntentCount++;

                if (
                    conversation.unknownIntentCount >= 3
                ) {
                    return handToHuman(
                        conversation,
                        "LOW_CONFIDENCE"
                    );
                }

                const clarificationKeys = {
                    reattempt: "askDate",
                    address_update: "askAddress",
                    prepaid: "COD_NOT_READY",
                    rto: "CUSTOMER_REFUSED"
                };

                return replyWithKey(
                    conversation,
                    clarificationKeys[intent] ||
                    "fallback"
                );
            }

            if (intent !== INTENTS.UNKNOWN) {
                conversation.unknownIntentCount = 0;
            }

            switch (intent) {
                case INTENTS.REATTEMPT:
                    return handleReattempt(
                        conversation,
                        entities
                    );

                case INTENTS.ADDRESS_UPDATE:
                    return handleAddress(
                        conversation,
                        entities,
                        text
                    );

                case INTENTS.PREPAID:
                    return prepareAction(
                        conversation,
                        "prepaid",
                        {}
                    );

                case INTENTS.RTO:
                    return prepareAction(
                        conversation,
                        "rto",
                        {}
                    );
            }

            if (
                conversation.collectedData
                    .activeIntent === "address_update" ||
                conversation.reasonCode ===
                    "ADDRESS_ISSUE"
            ) {
                return handleAddress(
                    conversation,
                    entities,
                    text
                );
            }

            if (
                conversation.collectedData
                    .activeIntent === "reattempt" &&
                (entities.date || entities.slot)
            ) {
                return handleReattempt(
                    conversation,
                    entities
                );
            }

            conversation.unknownIntentCount++;

            if (
                conversation.unknownIntentCount >= 3
            ) {
                return handToHuman(
                    conversation,
                    "REPEATED_UNKNOWN_INTENT"
                );
            }

            return replyWithKey(
                conversation,
                "fallback"
            );
        }
    );
}

module.exports = {
    startConversation,
    processCustomerMessage
};