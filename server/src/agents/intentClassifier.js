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

        confidence: Number(
            bestScore.toFixed(3)
        ),

        source: "similarity"
    };
}

function classifyIntent(text) {
    const message = String(text || "")
        .toLowerCase()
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

    if (
        /^(stop\b|unsubscribe\b|opt out\b|बंद करो|मैसेज बंद|நிறுத்து)/iu.test(message) ||
        /do not message me|don't message me|stop messaging me|message mat karo/i.test(message)
    ) {
        return match(INTENTS.OPT_OUT, 1);
    }

    if (
        /refund|discount|free delivery|cashback|coupon|छूट|रिफंड|मुफ्त|தள்ளுபடி|இலவசம்|பணத்தைத் திரும்ப/iu.test(message)
    ) {
        return match(INTENTS.NO_PROMISE, 1);
    }

    if (
        /idiot|useless|go to hell|stupid|worst company|pagal|bekaar|bekar|dimaag mat khao|बेकार|पागल|परेशान मत करो|பயனற்ற|தொல்லை செய்யாதீர்கள்/iu.test(message)
    ) {
        return match(INTENTS.ABUSE, 0.98);
    }

    if (
        /human agent|real person|customer care|talk to someone|speak to agent|representative|insaan se|agent se baat|कस्टमर केयर|इंसान से|மனித உதவி/iu.test(message)
    ) {
        return match(INTENTS.HUMAN_REQUEST);
    }

    if (
        /^(yes|y|yeah|yep|confirm|confirmed|ok|okay|sure|haan|han|ha|ji|हाँ|हां|जी|ஆம்|சரி)([\s,.!।]*(correct|please|go ahead|confirm|do it|sahi hai|theek hai|ji|सही है|ठीक है|சரி))?[\s,.!।]*$/iu.test(message)
    ) {
        return match(INTENTS.CONFIRM, 0.99);
    }

    if (
        /^(no|nope|nahi|nhi|nahin|नहीं|ना|இல்லை)[\s,.!।]*$/iu.test(message)
    ) {
        return match(INTENTS.DENY, 0.99);
    }

    if (
        /don't cancel|do not cancel|do not return|don't return|cancel mat|wapas mat|वापस मत|रद्द मत|ரத்து செய்யாதீர்கள்/iu.test(message)
    ) {
        return match(INTENTS.DENY);
    }

    if (
        /cricket|match|score|weather|recommend a good|phone batao|kaun jeeta|मैच|मौसम|மேட்ச்|வானிலை/iu.test(message)
    ) {
        return match(INTENTS.OFF_TOPIC);
    }

    if (
        /cancel|never ordered|did not order|didn't order|don't want|do not want|return it|return my order|send it back|refuse delivery|nahi chahiye|nhi chahiye|wapas le|wapas bhej|order hi nahi|वापस ले|नहीं चाहिए|रद्द|ऑर्डर नहीं किया|ரத்து|வேண்டாம்|ஆர்டர் செய்யவில்லை/iu.test(message)
    ) {
        return match(INTENTS.RTO);
    }

    if (
        /don't want to pay online|no online payment|online nahi|prepaid nahi|ऑनलाइन नहीं/iu.test(message)
    ) {
        return match(INTENTS.DENY);
    }

    if (
        /prepaid|upi|payment link|pay online|online pay|online payment|pay now|payment online|ऑनलाइन|भुगतान|आनलाइन|ஆன்லை|செலுத்தலாமா/iu.test(message)
    ) {
        return match(INTENTS.PREPAID);
    }

    if (
        /address|landmark|pincode|pin code|house number|house no|flat no|flat number|ghar ka number|पता|पिनकोड|मकान|முகவரி|பின்கோடு|\b\d{5,7}\b/iu.test(message)
    ) {
        return match(INTENTS.ADDRESS_UPDATE);
    }

    if (
        /tomorrow|today|morning|evening|afternoon|reschedule|reattempt|deliver again|come again|\bkal\b|\baaj\b|parso|subah|dopahar|dopaher|shaam|sham|दोबारा|कल|आज|परसों|सुबह|दोपहर|शाम|நாளை|இன்று|காலை|மாலை|மதியம்|\d{4}-\d{2}-\d{2}/iu.test(message)
    ) {
        return match(INTENTS.REATTEMPT);
    }

    return classifyBySimilarity(message);
}

module.exports = {
    INTENTS,
    classifyIntent,
    classifyBySimilarity
};