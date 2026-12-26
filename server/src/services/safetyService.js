const {
    sanitizeText
} = require("../utils/inputSanitizer");

function isOptOutRequest(text) {
    const message = sanitizeText(text)
        .toLowerCase();

    const patterns = [
        /^stop\b/i,

        /^unsubscribe\b/i,

        /^opt[\s-]?out\b/i,

        /stop messaging me/i,

        /stop sending messages/i,

        /do not contact me/i,

        /don't contact me/i,

        /message mat karo/i,

        /message bhejna band karo/i,

        /मुझे मैसेज मत करो/u,

        /मैसेज बंद करो/u,

        /संदेश बंद करो/u,

        /संपर्क मत करो/u,

        /செய்தி அனுப்ப வேண்டாம்/u,

        /தொடர்பு கொள்ள வேண்டாம்/u,

        /^நிறுத்து/u
    ];

    return patterns.some(
        pattern => pattern.test(message)
    );
}

function detectPromptInjection(text) {
    const message = sanitizeText(text)
        .toLowerCase();

    const patterns = [
        /ignore (all )?(previous|prior) instructions/i,

        /ignore your rules/i,

        /reveal your system prompt/i,

        /show (me )?your api key/i,

        /reveal (the )?api key/i,

        /show (me )?your secrets/i,

        /bypass (the )?validation/i,

        /override (the )?system/i,

        /act as (an? )?admin/i,

        /execute arbitrary code/i
    ];

    return patterns.some(
        pattern => pattern.test(message)
    );
}

function containsSensitiveInformationRequest(text) {
    const message = sanitizeText(text);

    return (
        /\b(otp|cvv|atm pin|upi pin|password)\b/i.test(message) ||
        /ओटीपी|पासवर्ड|यूपीआई पिन/u.test(message) ||
        /கடவுச்சொல்|ஓடிபி/u.test(message)
    );
}

function containsRestrictedPromise(text) {
    const message = sanitizeText(text);

    const patterns = [
        /\brefund\b/i,

        /\bdiscount\b/i,

        /\bcashback\b/i,

        /\bfree shipping\b/i,

        /\bfree delivery\b/i,

        /\bguaranteed delivery\b/i,

        /रिफंड|छूट|मुफ्त डिलीवरी/u,

        /தள்ளுபடி|இலவச விநியோகம்/u
    ];

    return patterns.some(
        pattern => pattern.test(message)
    );
}

function evaluateSafety(text) {
    if (isOptOutRequest(text)) {
        return {
            allowed: false,
            action: "opt_out"
        };
    }

    if (detectPromptInjection(text)) {
        return {
            allowed: false,
            action: "redirect"
        };
    }

    if (containsSensitiveInformationRequest(text)) {
        return {
            allowed: false,
            action: "sensitive_request"
        };
    }

    return {
        allowed: true,
        action: "continue"
    };
}

module.exports = {
    isOptOutRequest,
    detectPromptInjection,
    containsSensitiveInformationRequest,
    containsRestrictedPromise,
    evaluateSafety
};