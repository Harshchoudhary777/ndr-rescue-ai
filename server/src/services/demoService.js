const {
    randomUUID
} = require("node:crypto");

const {
    analyzeMessage,
    generateOpening,
    generateResponse,
    INTENTS
} = require("../agents/agentEngine");

const {
    buildConfirmationMessage
} = require("./actionService");

const {
    evaluateSafety
} = require("./safetyService");

const {
    validateCustomerInput
} = require("../utils/inputSanitizer");

const {
    validateDeliveryDate,
    validateDeliverySlot
} = require("../utils/dateValidator");

const {
    SUPPORTED_LANGUAGES
} = require("../config/conversationConfig");

const sessions = new Map();

const SESSION_DURATION = 60 * 60 * 1000;

const MAX_SESSIONS = 500;

const MAX_MESSAGES = 60;

const scenarios = {
    CUSTOMER_NOT_REACHABLE: {
        brand: "Wakefit",
        city: "Delhi",
        amount: 1299
    },

    ADDRESS_ISSUE: {
        brand: "Bewakoof",
        city: "Delhi",
        amount: 799
    },

    FUTURE_DELIVERY_REQUESTED: {
        brand: "Snitch",
        city: "Mumbai",
        amount: 1499
    },

    CUSTOMER_REFUSED: {
        brand: "Plum",
        city: "Bengaluru",
        amount: 599
    },

    COD_NOT_READY: {
        brand: "boAt",
        city: "Chennai",
        amount: 1999
    }
};

const demoPincodes = new Set([
    "110033",
    "110014"
]);

function createError(message, status) {
    const error = new Error(message);

    error.status = status;

    return error;
}

function cleanupSessions() {
    const now = Date.now();

    for (const [id, session] of sessions) {
        if (now - session.createdAt > SESSION_DURATION) {
            sessions.delete(id);
        }
    }
}

setInterval(
    cleanupSessions,
    60000
).unref();

function addEvent(session, description) {
    session.timeline.push({
        description,
        timestamp: new Date().toISOString()
    });
}

function addMessage(session, role, text) {
    session.messages.push({
        role,
        text,
        timestamp: new Date().toISOString()
    });
}

function getView(session) {
    return {
        id: session.id,
        awb: session.awb,
        brand: session.brand,
        city: session.city,
        codAmount: session.codAmount,
        reasonCode: session.reasonCode,
        language: session.language,
        status: session.status,
        outcome: session.outcome,
        intent: session.intent,
        confidence: session.confidence,
        messages: session.messages,
        timeline: session.timeline,
        simulated: true
    };
}

function reply(session, key) {
    const text = generateResponse(
        session.language,
        key
    );

    addMessage(session, "agent", text);

    return getView(session);
}

function propose(session, action, payload = {}) {
    session.pendingAction = {
        action,
        payload
    };

    session.status = "awaiting_confirmation";

    addEvent(
        session,
        "Customer confirmation requested"
    );

    const text = buildConfirmationMessage(
        session
    );

    addMessage(
        session,
        "agent",
        text
    );

    return getView(session);
}

function createDemo({
    reasonCode,
    language
}) {
    cleanupSessions();

    if (sessions.size >= MAX_SESSIONS) {
        throw createError(
            "Demo capacity reached",
            429
        );
    }

    if (
        !Object.hasOwn(scenarios, reasonCode) ||
        !SUPPORTED_LANGUAGES.includes(language)
    ) {
        throw createError(
            "Invalid demo configuration",
            400
        );
    }

    const scenario = scenarios[reasonCode];

    const session = {
        id: randomUUID(),

        awb:
            "DEMO-" +
            randomUUID()
                .slice(0, 8)
                .toUpperCase(),

        brand: scenario.brand,

        city: scenario.city,

        codAmount: scenario.amount,

        reasonCode,

        language,

        status: "open",

        outcome: null,

        intent: null,

        confidence: null,

        pendingAction: null,

        collectedData: {},

        messages: [],

        timeline: [],

        unknownCount: 0,

        createdAt: Date.now()
    };

    addEvent(
        session,
        "Simulated NDR received"
    );

    addMessage(
        session,
        "agent",
        generateOpening(session)
    );

    addEvent(
        session,
        "Customer conversation started"
    );

    sessions.set(session.id, session);

    return getView(session);
}

function confirmAction(session) {
    const pending = session.pendingAction;

    if (!pending) {
        return reply(
            session,
            session.reasonCode
        );
    }

    if (pending.action === "reattempt") {
        const result = validateDeliveryDate(
            pending.payload.date
        );

        if (!result.valid) {
            session.pendingAction = null;

            session.status = "open";

            return reply(
                session,
                "invalidDate"
            );
        }
    }

    session.outcome = pending.action;

    session.status = "resolved";

    session.pendingAction = null;

    addEvent(
        session,
        "Customer confirmed action"
    );

    addEvent(
        session,
        `Simulated TMS update: ${session.outcome}`
    );

    return reply(
        session,
        session.outcome === "rto"
            ? "refusal"
            : "success"
    );
}

function handleReattempt(session, entities) {
    const data = session.collectedData;

    data.activeIntent = "reattempt";

    if (entities.date) {
        data.date = entities.date;
    }

    if (entities.slot) {
        data.slot = entities.slot;
    }

    if (!data.date) {
        return reply(session, "askDate");
    }

    const validation = validateDeliveryDate(
        data.date
    );

    if (!validation.valid) {
        delete data.date;

        addEvent(
            session,
            "Delivery date rejected"
        );

        return reply(session, "invalidDate");
    }

    if (!validateDeliverySlot(data.slot)) {
        return reply(session, "askSlot");
    }

    return propose(
        session,
        "reattempt",
        {
            date: data.date,
            slot: data.slot
        }
    );
}

function handleAddress(
    session,
    entities,
    text
) {
    const data = session.collectedData;

    data.activeIntent = "address_update";

    data.address = {
        ...data.address,
        ...entities.address,
        city: session.city
    };

    const address = data.address;

    if (
        data.waitingFor === "landmark" &&
        !entities.pincode &&
        !entities.address.landmark
    ) {
        address.landmark = text;
    }

    if (!address.line1) {
        data.waitingFor = "line1";

        return reply(session, "askAddress");
    }

    if (!address.landmark) {
        data.waitingFor = "landmark";

        return reply(session, "askLandmark");
    }

    if (
        !address.pincode ||
        !/^[1-9]\d{5}$/.test(address.pincode)
    ) {
        data.waitingFor = "pincode";

        return reply(session, "invalidPincode");
    }

    if (
        !demoPincodes.has(
            String(address.pincode)
        )
    ) {
        delete address.pincode;

        data.waitingFor = "pincode";

        addEvent(
            session,
            "Demo pincode unavailable"
        );

        return reply(session, "unserviceable");
    }

    data.waitingFor = null;

    addEvent(
        session,
        "Demo serviceability check passed"
    );

    return propose(
        session,
        "address_update",
        { ...address }
    );
}

function processDemoMessage(id, text) {
    const session = sessions.get(id);

    if (
        !session ||
        Date.now() - session.createdAt >
            SESSION_DURATION
    ) {
        sessions.delete(id);

        throw createError(
            "Demo session expired",
            404
        );
    }

    if (session.status === "opted_out") {
        return getView(session);
    }

    const input = validateCustomerInput(text);

    if (!input.valid) {
        throw createError(
            "Invalid message",
            400
        );
    }

    text = input.text;

    const safety = evaluateSafety(text);

    const analysis = analyzeMessage({
        text,
        conversation: session
    });

    session.language = analysis.language;

    if (
        safety.action === "opt_out" ||
        analysis.immediateOptOut
    ) {
        addMessage(
            session,
            "customer",
            "STOP"
        );

        session.status = "opted_out";

        session.outcome = "opt_out";

        session.pendingAction = null;

        addEvent(
            session,
            "Customer opted out. Messaging stopped."
        );

        return getView(session);
    }

    if (
        ["resolved", "closed", "human_takeover"]
            .includes(session.status)
    ) {
        return getView(session);
    }

    if (session.messages.length >= MAX_MESSAGES) {
        throw createError(
            "Demo message limit reached",
            429
        );
    }

    if (!safety.allowed) {
        session.pendingAction = null;

        session.status = "open";

        addEvent(
            session,
            "Safety policy activated"
        );

        return reply(
            session,
            safety.action === "sensitive_request"
                ? "sensitiveRequest"
                : "redirect"
        );
    }

    addMessage(
        session,
        "customer",
        text
    );

    session.intent = analysis.intent;

    session.confidence = analysis.confidence;

    addEvent(
        session,
        `Intent detected: ${analysis.intent}`
    );

    const { intent, entities } = analysis;

    if (intent === INTENTS.CONFIRM) {
        return confirmAction(session);
    }

    session.pendingAction = null;

    session.status = "open";

    if (intent === INTENTS.DENY) {
        session.collectedData = {};

        return reply(
            session,
            session.reasonCode
        );
    }

    if (intent === INTENTS.ABUSE) {
        session.status = "closed";

        session.outcome = "close_politely";

        addEvent(
            session,
            "Conversation closed politely"
        );

        return reply(session, "abuse");
    }

    if (intent === INTENTS.NO_PROMISE) {
        addEvent(
            session,
            "Unauthorized incentive prevented"
        );

        return reply(session, "noPromise");
    }

    if (intent === INTENTS.OFF_TOPIC) {
        return reply(session, "redirect");
    }

    if (intent === INTENTS.HUMAN_REQUEST) {
        session.status = "human_takeover";

        addEvent(
            session,
            "Escalated to operations in demo"
        );

        return reply(session, "human");
    }

    if (
        analysis.classificationSource ===
        "similarity"
    ) {
        return reply(
            session,
            "fallback"
        );
    }

    if (intent === INTENTS.REATTEMPT) {
        return handleReattempt(
            session,
            entities
        );
    }

    if (intent === INTENTS.ADDRESS_UPDATE) {
        return handleAddress(
            session,
            entities,
            text
        );
    }

    if (intent === INTENTS.PREPAID) {
        return propose(session, "prepaid");
    }

    if (intent === INTENTS.RTO) {
        return propose(session, "rto");
    }

    if (
        session.collectedData.activeIntent ===
            "address_update" ||
        session.reasonCode === "ADDRESS_ISSUE"
    ) {
        return handleAddress(
            session,
            entities,
            text
        );
    }

    session.unknownCount++;

    if (session.unknownCount >= 3) {
        session.status = "human_takeover";

        addEvent(
            session,
            "Low confidence escalation"
        );

        return reply(session, "human");
    }

    return reply(session, "fallback");
}

module.exports = {
    createDemo,
    processDemoMessage
};