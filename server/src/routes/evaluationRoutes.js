const express = require("express");

const router = express.Router();

const {
    createEvaluationConversation,
    sendEvaluationMessage
} = require("../controllers/evaluationController");

const evaluationGuard =
    require("../middleware/evaluationGuard");

router.use(evaluationGuard);

router.post(
    "/conversations",
    createEvaluationConversation
);

router.post(
    "/conversations/:id/messages",
    sendEvaluationMessage
);

module.exports = router;