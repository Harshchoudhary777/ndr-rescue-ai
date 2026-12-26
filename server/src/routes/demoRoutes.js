const express = require("express");

const router = express.Router();

const {
    createDemo,
    processDemoMessage
} = require("../services/demoService");

const {
    validateConversationId
} = require("../utils/inputSanitizer");

const requests = new Map();

const WINDOW_MS = 60000;

const MAX_REQUESTS = 60;

function demoRateLimit(req, res, next) {
    const ip = req.ip;

    const now = Date.now();

    let entry = requests.get(ip);

    if (!entry || now >= entry.expiresAt) {
        entry = {
            count: 0,
            expiresAt: now + WINDOW_MS
        };
    }

    entry.count++;

    requests.set(ip, entry);

    if (entry.count > MAX_REQUESTS) {
        res.setHeader(
            "Retry-After",
            String(
                Math.ceil(
                    (entry.expiresAt - now) / 1000
                )
            )
        );

        return res.status(429).json({
            error: "Please wait before continuing."
        });
    }

    next();
}

setInterval(() => {
    const now = Date.now();

    for (const [ip, entry] of requests) {
        if (now >= entry.expiresAt) {
            requests.delete(ip);
        }
    }
}, WINDOW_MS).unref();

router.use(demoRateLimit);

router.post(
    "/conversations",
    (req, res) => {
        const {
            reasonCode,
            language
        } = req.body || {};

        const result = createDemo({
            reasonCode,
            language
        });

        return res.status(201).json(result);
    }
);

router.post(
    "/conversations/:id/messages",
    (req, res) => {
        const { id } = req.params;

        if (!validateConversationId(id)) {
            return res.status(400).json({
                error: "Invalid session ID"
            });
        }

        const result = processDemoMessage(
            id,
            req.body?.text
        );

        return res.status(200).json(result);
    }
);

module.exports = router;