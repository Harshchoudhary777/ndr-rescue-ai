const INTENTS = {
    OPT_OUT: "opt_out",
    CONFIRM: "confirm",
    DENY: "deny",
    REATTEMPT: "reattempt",
    ADDRESS_UPDATE: "address_update",
    PREPAID: "prepaid",
    RTO: "rto",
    ABUSE: "close_politely",
    NO_PROMISE: "no_promise",
    OFF_TOPIC: "redirect",
    HUMAN_REQUEST: "human_request",
    UNKNOWN: "unknown"
};

const trainingExamples = {
    reattempt: [
        "please deliver again",
        "can you come later",
        "change my delivery time",
        "i missed your call",
        "try delivery another day",
        "dobara delivery karo",
        "baad me aana",
        "phir se bhejo",
        "दोबारा भेजें",
        "फिर से डिलीवरी करें",
        "மீண்டும் வாருங்கள்"
    ],

    address_update: [
        "wrong delivery location",
        "change my address",
        "my house number is incorrect",
        "i shifted to another location",
        "address badalna hai",
        "galat jagah hai",
        "पता बदलना है",
        "घर बदल गया",
        "முகவரி மாற்றம்"
    ],

    prepaid: [
        "can i pay online",
        "send a payment link",
        "i have no cash",
        "online payment please",
        "upi se payment karna hai",
        "paise nahi hain",
        "नकद नहीं है",
        "ऑनलाइन भुगतान",
        "பணம் இல்லை"
    ],

    rto: [
        "i do not want this order",
        "please return my order",
        "cancel my delivery",
        "i did not place this order",
        "mujhe order nahi chahiye",
        "wapas le jao",
        "ऑर्डर रद्द करें",
        "ஆர்டர் வேண்டாம்"
    ]
};

function createFeatures(text) {
    const normalized =
        ` ${text.toLowerCase().trim()} `;

    const features = new Set();

    for (let i = 0; i < normalized.length - 2; i++) {
        features.add(
            normalized.slice(i, i + 3)
        );
    }

    return features;
}

function calculateSimilarity(first, second) {
    if (!first.size || !second.size) {
        return 0;
    }

    let common = 0;

    for (const feature of first) {
        if (second.has(feature)) {
            common++;
        }
    }

    return common / Math.sqrt(
        first.size * second.size
    );
}

const trainingData = Object.entries(
    trainingExamples
).flatMap(([intent, examples]) =>
    examples.map(example => ({
        intent,
        features: createFeatures(example)
    }))
);

function classifyBySimilarity(text) {
    const query = createFeatures(text);

    const scores = {};

    for (const example of trainingData) {
        const score = calculateSimilarity(
            query,
            example.features
        );

        scores[example.intent] = Math.max(
            scores[example.intent] || 0,
            score
        );
    }

    const ranked = Object.entries(scores)
        .sort((a, b) => b[1] - a[1]);

    const [bestIntent, bestScore] = ranked[0];

    const secondScore = ranked[1]?.[1] || 0;

    if (
        bestScore < 0.42 ||
        bestScore - secondScore < 0.12
    ) {
        return {
            intent: INTENTS.UNKNOWN,
            confidence: 0,
            source: "fallback"
        };
    }

    return {
        intent: bestIntent,
        confidence: Number(bestScore.toFixed(3)),
        source: "similarity"
    };
}

// Normalize conversational punctuation and spacing.
function normalizeConfirmation(text) {
    return text
        .normalize("NFC")
        .toLowerCase()
        .replace(/[,.!।]+/gu, " ")
        .replace(/\s+/gu, " ")
        .trim();
}

// Only complete, unambiguous messages can confirm.
// Additional dates, conditions and instructions
// must not authorize a pending action.
function isConfirmation(text) {
    const message = normalizeConfirmation(text);

    if (!message || message.length > 100) {
        return false;
    }

    const patterns = [
        // English
        /^(?:yes|y|yeah|yep|sure|ok|okay|confirm|confirmed)(?: please)?(?: go ahead| do it| proceed| confirm| correct| that's correct| that is correct)?(?: please)?$/iu,

        /^(?:please )?(?:go ahead|do it|proceed|confirm it|confirm please|that is correct|that's correct|sounds good|i confirm)$/iu,

        // Hinglish
        /^(?:haan|haaan|han|ha|haa|ji|bilkul|theek hai|thik hai|sahi hai)(?: bhai| ji| sir)?(?: please)?(?: confirm)?(?: kar do| kardo| kar dena| kardena| kar dijiye| kar dijiyega| karo| sahi hai| theek hai| thik hai| pakka| done)?(?: ji| bhai| please)?$/iu,

        /^(?:ok|okay|yes)(?: bhai| ji)?(?: confirm)?(?: kar do| kardo| kar dena| kardena| karo| sahi hai| theek hai| thik hai)$/iu,

        /^(?:please )?(?:confirm kar do|confirm kardo|confirm kar dena|confirm kardena|confirm karo|kar do|kardo|kar dena|kardena|kar dijiye|pakka)$/iu,

        // Hindi
        /^(?:हाँ|हां|जी|बिल्कुल|बिलकुल|ठीक है|सही है)(?: जी| भाई)?(?: कन्फर्म| कंफर्म)?(?: कर दो| कर देना| कर दीजिए| कर दीजिये| करो| सही है| ठीक है)?$/u,

        /^(?:कर दीजिए|कर दीजिये|कर दो|कन्फर्म कर दो|कंफर्म कर दो|पुष्टि करें)$/u,

        // Tamil
        /^(?:ஆம்|ஆமாம்|சரி|சரிதான்)(?: சரி| செய்யுங்கள்| செய்து விடுங்கள்| உறுதி செய்யுங்கள்| உறுதிப்படுத்துங்கள்)?$/u,

        /^(?:உறுதி செய்யுங்கள்|உறுதிப்படுத்துங்கள்|செய்யுங்கள்)$/u
    ];

    return patterns.some(
        pattern => pattern.test(message)
    );
}

function isDenial(text) {
    const message = normalizeConfirmation(text);

    const patterns = [
        /^(?:no|nope|nah|not correct|incorrect|change it|don't confirm|do not confirm)(?: please| thanks)?$/iu,

        /^(?:nahi|nhi|nahin|na|galat hai|mat karo|confirm mat karo|nahi karna)(?: bhai| ji)?$/iu,

        /^(?:नहीं|नही|ना|गलत है|मत करो|नहीं करना)$/u,

        /^(?:இல்லை|சரியில்லை|செய்யாதீர்கள்)$/u
    ];

    return patterns.some(
        pattern => pattern.test(message)
    );
}

function classifyIntent(text) {
    const message = String(text || "")
        .normalize("NFC")
        .toLowerCase()
        .replace(/\s+/gu, " ")
        .trim();

    function match(intent, confidence = 0.95) {
        return {
            intent,
            confidence,
            source: "rules"
        };
    }

    if (!message) {
        return match(INTENTS.UNKNOWN, 0);
    }

    // Highest priority: customer opt-out.
    if (
        /^(stop\b|unsubscribe\b|opt out\b|बंद करो|मैसेज बंद|நிறுத்து)/iu.test(message) ||
        /do not message me|don't message me|stop messaging me|message mat karo/i.test(message)
    ) {
        return match(INTENTS.OPT_OUT, 1);
    }

    // Prevent unauthorized financial promises.
    if (
        /refund|discount|free delivery|cashback|coupon|छूट|रिफंड|मुफ्त|தள்ளுபடி|இலவசம்|பணத்தைத் திரும்ப/iu.test(message)
    ) {
        return match(INTENTS.NO_PROMISE, 1);
    }

    // Close abusive interactions politely.
    if (
        /idiot|useless|go to hell|stupid|worst company|pagal|bekaar|bekar|dimaag mat khao|बेकार|पागल|परेशान मत करो|பயனற்ற|தொல்லை செய்யாதீர்கள்/iu.test(message)
    ) {
        return match(INTENTS.ABUSE, 0.98);
    }

    // Explicit human assistance requests.
    if (
        /human agent|real person|customer care|talk to someone|speak to agent|representative|insaan se|agent se baat|कस्टमर केयर|इंसान से|மனித உதவி/iu.test(message)
    ) {
        return match(INTENTS.HUMAN_REQUEST);
    }

    // Explicit negative responses.
    if (isDenial(message)) {
        return match(INTENTS.DENY, 0.99);
    }

    // Explicit affirmative responses.
    if (isConfirmation(message)) {
        return match(INTENTS.CONFIRM, 0.99);
    }

    // Reject cancellation and return negations.
    if (
        /don't cancel|do not cancel|do not return|don't return|cancel mat|wapas mat|वापस मत|रद्द मत|ரத்து செய்யாதீர்கள்/iu.test(message)
    ) {
        return match(INTENTS.DENY);
    }

    // Negative online payment instructions.
    if (
        /don't want to pay online|do not want to pay online|no online payment|online nahi|prepaid nahi|ऑनलाइन नहीं/iu.test(message)
    ) {
        return match(INTENTS.DENY);
    }

    // Handle unrelated conversation.
    if (
        /cricket|match|score|weather|recommend a good|phone batao|kaun jeeta|मैच|मौसम|மேட்ச்|வானிலை/iu.test(message)
    ) {
        return match(INTENTS.OFF_TOPIC);
    }

    // Return or refusal requests.
    if (
        /cancel|never ordered|did not order|didn't order|don't want|do not want|return it|return my order|send it back|refuse delivery|nahi chahiye|nhi chahiye|wapas le|wapas bhej|order hi nahi|वापस ले|नहीं चाहिए|रद्द|ऑர்டர் செய்யவில்லை|ऑर्डर नहीं किया|ரத்து|வேண்டாம்|ஆர்டர் செய்யவில்லை/iu.test(message)
    ) {
        return match(INTENTS.RTO);
    }

    // Payment mode modification.
    if (
        /prepaid|upi|payment link|pay online|online pay|online payment|pay now|payment online|ऑनलाइन|भुगतान|आनलाइन|ஆன்லை|செலுத்தலாமா/iu.test(message)
    ) {
        return match(INTENTS.PREPAID);
    }

    // Address correction.
    if (
        /address|landmark|pincode|pin code|house number|house no|flat no|flat number|ghar ka number|पता|पिनकोड|मकान|முகவரி|பின்கோடு|\b\d{5,7}\b/iu.test(message)
    ) {
        return match(INTENTS.ADDRESS_UPDATE);
    }

    // Delivery rescheduling.
    if (
        /tomorrow|today|morning|evening|afternoon|reschedule|reattempt|deliver again|come again|\bkal\b|\baaj\b|parso|subah|dopahar|dopaher|shaam|sham|दोबारा|कल|आज|परसों|सुबह|दोपहर|शाम|நாளை|இன்று|காலை|மாலை|மதியம்|\d{4}-\d{2}-\d{2}/iu.test(message)
    ) {
        return match(INTENTS.REATTEMPT);
    }

    // Similarity fallback cannot directly confirm.
    return classifyBySimilarity(message);
}

module.exports = {
    INTENTS,
    classifyIntent,
    classifyBySimilarity
};