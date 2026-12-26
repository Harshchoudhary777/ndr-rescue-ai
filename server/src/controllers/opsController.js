const {
    requireConversation,
    listConversations,
    readConversation,
    getTimeline,
    getLiveShipmentStatus,
    getFilterOptions,
    getDashboardAnalytics
} = require("../services/opsService");

const {
    takeOverConversation,
    resumeAutomation,
    sendHumanMessage
} = require("../services/humanTakeoverService");

const {
    getSchedulerStatus
} = require("../jobs/jobScheduler");

const {
    getConversationDetails
} = require("../services/conversationService");

function verifyAccess(req, res) {
    return res.status(200).json({
        authenticated: true,
        role: "operations"
    });
}

function getConversations(req, res) {
    const result = listConversations(
        req.query
    );

    return res.status(200).json(result);
}

function getConversationById(req, res) {
    const result = readConversation(
        req.params.id
    );

    return res.status(200).json(result);
}

function getConversationTimeline(req, res) {
    const result = getTimeline(
        req.params.id
    );

    return res.status(200).json(result);
}

async function getShipmentStatus(req, res) {
    const result =
        await getLiveShipmentStatus(
            req.params.id
        );

    return res.status(200).json(result);
}

function getMetrics(req, res) {
    const result =
        getDashboardAnalytics(req.query);

    return res.status(200).json(result);
}

function getFilters(req, res) {
    return res.status(200).json(
        getFilterOptions()
    );
}

async function takeOver(req, res) {
    const { id } = req.params;

    requireConversation(id);

    const conversation =
        await takeOverConversation(id);

    return res.status(200).json({
        success: true,

        message:
            "Human takeover activated",

        conversation:
            getConversationDetails(
                conversation
            )
    });
}

async function resume(req, res) {
    const { id } = req.params;

    requireConversation(id);

    const conversation =
        await resumeAutomation(id);

    return res.status(200).json({
        success: true,

        message:
            "Automation resumed",

        conversation:
            getConversationDetails(
                conversation
            )
    });
}

async function sendMessage(req, res) {
    const { id } = req.params;

    const { text } = req.body || {};

    requireConversation(id);

    const conversation =
        await sendHumanMessage(
            id,
            text
        );

    return res.status(200).json({
        success: true,

        message:
            "Operator message recorded",

        conversation:
            getConversationDetails(
                conversation
            )
    });
}

function getSystemStatus(req, res) {
    const scheduler = getSchedulerStatus();

    return res.status(200).json({
        service: "NDR Rescue AI",

        status: "online",

        uptimeSeconds: Math.floor(
            process.uptime()
        ),

        evaluationEnabled:
            process.env.ENABLE_EVAL === "true",

        scheduler,

        timestamp:
            new Date().toISOString()
    });
}

module.exports = {
    verifyAccess,
    getConversations,
    getConversationById,
    getConversationTimeline,
    getShipmentStatus,
    getMetrics,
    getFilters,
    takeOver,
    resume,
    sendMessage,
    getSystemStatus
};