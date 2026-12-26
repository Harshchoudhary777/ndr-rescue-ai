const express = require("express");

const router = express.Router();

const opsAuth =
    require("../middleware/opsAuth");

const {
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
} = require("../controllers/opsController");

router.use(opsAuth);

router.get(
    "/auth/verify",
    verifyAccess
);

router.get(
    "/metrics",
    getMetrics
);

router.get(
    "/filters",
    getFilters
);

router.get(
    "/system",
    getSystemStatus
);

router.get(
    "/conversations",
    getConversations
);

router.get(
    "/conversations/:id",
    getConversationById
);

router.get(
    "/conversations/:id/timeline",
    getConversationTimeline
);

router.get(
    "/conversations/:id/shipment",
    getShipmentStatus
);

router.post(
    "/conversations/:id/takeover",
    takeOver
);

router.post(
    "/conversations/:id/resume",
    resume
);

router.post(
    "/conversations/:id/messages",
    sendMessage
);

module.exports = router;