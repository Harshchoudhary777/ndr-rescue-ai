const {
    startConversation,
    processCustomerMessage
} = require("../services/orchestratorService");

const {
    validateAwb,
    validateApiKey,
    validateCustomerInput,
    validateConversationId
} = require("../utils/inputSanitizer");

const {
    getConversation,
    saveConversation
} = require("../storage/database");

const {
    generateReference
} = require("../services/conversationService");

const withConversationLock =
    require("../services/conversationLock");

async function createEvaluationConversation(
    req,
    res
) {
    const {
        awb,
        tms_api_key
    } = req.body || {};

    if (!validateAwb(awb)) {
        return res.status(400).json({
            error: "Invalid or missing AWB"
        });
    }

    if (!validateApiKey(tms_api_key)) {
        return res.status(400).json({
            error: "Invalid or missing TMS API key"
        });
    }

    const result = await startConversation({
        awb,
        apiKey: tms_api_key,
        source: "evaluation"
    });

    await withConversationLock(
        result.conversation_id,
        async () => {
            const conversation =
                getConversation(
                    result.conversation_id
                );

            const expectedReference =
                generateReference(
                    tms_api_key,
                    awb
                );

            if (
                !conversation ||
                conversation.reference !==
                    expectedReference
            ) {
                const error = new Error(
                    "Conversation access denied"
                );

                error.status = 403;

                throw error;
            }

            if (!conversation.evaluationEnabled) {
                conversation.evaluationEnabled = true;

                saveConversation(conversation);
            }
        }
    );

    return res.status(200).json({
        conversation_id: result.conversation_id,

        messages: result.messages.map(
            message => ({
                text: message.text
            })
        )
    });
}

async function sendEvaluationMessage(
    req,
    res
) {
    const { id } = req.params;

    const { text } = req.body || {};

    if (!validateConversationId(id)) {
        return res.status(400).json({
            error: "Invalid conversation ID"
        });
    }

    const input = validateCustomerInput(text);

    if (!input.valid) {
        return res.status(400).json({
            error: "Invalid customer message"
        });
    }

    const conversation = getConversation(id);

    if (
        !conversation ||
        (
            conversation.source !== "evaluation" &&
            !conversation.evaluationEnabled
        )
    ) {
        return res.status(404).json({
            error: "Conversation not found"
        });
    }

    const messages = await processCustomerMessage(
        id,
        input.text
    );

    return res.status(200).json({
        messages: messages.map(
            message => ({
                text: message.text
            })
        )
    });
}

module.exports = {
    createEvaluationConversation,
    sendEvaluationMessage
};