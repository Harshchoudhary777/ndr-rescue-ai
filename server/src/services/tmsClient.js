const TMS_CONFIG = require("../config/tmsConfig");

const sleep = require("../utils/sleep");

const TmsError = require("../utils/tmsError");

const {
    scheduleRequest,
    applyCooldown
} = require("./rateLimiter");

function validateConfiguration(apiKey) {
    if (!TMS_CONFIG.BASE_URL) {
        throw new TmsError("TMS_BASE_URL is missing", 500);
    }

    const baseUrl = new URL(TMS_CONFIG.BASE_URL);

    if (
        baseUrl.origin !==
        "https://d2fx6o52qv8n2b.cloudfront.net"
    ) {
        throw new TmsError("Invalid TMS origin", 500);
    }

    if (
        typeof apiKey !== "string" ||
        !apiKey.trim() ||
        apiKey.length > 512 ||
        /[\r\n]/.test(apiKey)
    ) {
        throw new TmsError("Invalid TMS API key", 400);
    }
}

function getRetryDelay(attempt) {
    const exponentialDelay =
        TMS_CONFIG.BASE_RETRY_DELAY_MS * (2 ** attempt);

    const jitter = Math.floor(Math.random() * 500);

    return exponentialDelay + jitter;
}

function parseRetryAfter(value) {
    if (!value) {
        return 5000;
    }

    const seconds = Number(value);

    if (Number.isFinite(seconds)) {
        return Math.max(0, seconds * 1000);
    }

    const timestamp = Date.parse(value);

    if (Number.isFinite(timestamp)) {
        return Math.max(0, timestamp - Date.now());
    }

    return 5000;
}

function isRetryable(error) {
    if (error instanceof TmsError) {
        return (
            error.status === 429 ||
            error.status === 408 ||
            error.status >= 500
        );
    }

    return (
        error.name === "TimeoutError" ||
        error.name === "AbortError" ||
        error instanceof TypeError
    );
}

async function requestTms({
    endpoint,
    method = "GET",
    apiKey = process.env.TMS_API_KEY,
    query = {},
    body,
    idempotencyKey
}) {
    validateConfiguration(apiKey);

    const url = new URL(
        endpoint,
        TMS_CONFIG.BASE_URL
    );

    if (url.origin !== new URL(TMS_CONFIG.BASE_URL).origin) {
        throw new TmsError("Invalid request origin", 400);
    }

    for (const [key, value] of Object.entries(query)) {
        if (value !== undefined && value !== null) {
            url.searchParams.set(key, String(value));
        }
    }

    const headers = {
        Authorization: `Bearer ${apiKey}`,
        Accept: "application/json"
    };

    if (method !== "GET") {
        if (!idempotencyKey) {
            throw new TmsError(
                "Idempotency key is required",
                400
            );
        }

        headers["Content-Type"] = "application/json";

        headers["Idempotency-Key"] = idempotencyKey;
    }

    for (
        let attempt = 0;
        attempt <= TMS_CONFIG.MAX_RETRIES;
        attempt++
    ) {
        try {
            return await scheduleRequest(
                apiKey,
                async () => {
                    const response = await fetch(url, {
                        method,
                        headers,

                        redirect: "error",

                        body: body === undefined
                            ? undefined
                            : JSON.stringify(body),

                        signal: AbortSignal.timeout(
                            TMS_CONFIG.TIMEOUT_MS
                        )
                    });

                    if (!response.ok) {
                        const retryAfter =
                            response.headers.get(
                                "retry-after"
                            );

                        if (response.status === 429) {
                            applyCooldown(
                                apiKey,
                                parseRetryAfter(retryAfter)
                            );
                        }

                        await response.body?.cancel()
                            .catch(() => {});

                        throw new TmsError(
                            `TMS request failed: ${response.status}`,
                            response.status,
                            retryAfter
                        );
                    }

                    if (response.status === 204) {
                        return { success: true };
                    }

                    const text = await response.text();

                    if (!text.trim()) {
                        return { success: true };
                    }

                    try {
                        return JSON.parse(text);
                    } catch {
                        throw new TmsError(
                            "Invalid JSON response from TMS",
                            502
                        );
                    }
                }
            );
        } catch (error) {
            const lastAttempt =
                attempt === TMS_CONFIG.MAX_RETRIES;

            if (!isRetryable(error) || lastAttempt) {
                if (error instanceof TmsError) {
                    throw error;
                }

                throw new TmsError(
                    "TMS network request failed",
                    503
                );
            }

            await sleep(getRetryDelay(attempt));
        }
    }
}

async function getNdrEvents({
    apiKey = process.env.TMS_API_KEY,
    status = "open",
    page = 1,
    perPage = TMS_CONFIG.PAGE_SIZE,
    awb
} = {}) {
    const query = awb
        ? { awb }
        : {
            status,
            page,
            per_page: perPage
        };

    const result = await requestTms({
        endpoint: "/v1/ndr",
        apiKey,
        query
    });

    if (!Array.isArray(result?.data)) {
        throw new TmsError(
            "Invalid NDR response format",
            502
        );
    }

    return result;
}

async function getNdrByAwb(
    awb,
    apiKey = process.env.TMS_API_KEY
) {
    if (!awb || typeof awb !== "string") {
        throw new TmsError("AWB is required", 400);
    }

    const result = await getNdrEvents({
        awb,
        apiKey
    });

    const event = result.data.find(
        (item) => item.awb === awb
    );

    if (!event) {
        throw new TmsError("NDR event not found", 404);
    }

    return event;
}

async function getShipment(
    awb,
    apiKey = process.env.TMS_API_KEY
) {
    return requestTms({
        endpoint:
            `/v1/shipments/${encodeURIComponent(awb)}`,
        apiKey
    });
}

async function checkPincode(
    pincode,
    apiKey = process.env.TMS_API_KEY
) {
    if (!/^[1-9]\d{5}$/.test(String(pincode))) {
        return {
            serviceable: false,
            reason: "INVALID_PINCODE"
        };
    }

    try {
        return await requestTms({
            endpoint:
                `/v1/pincodes/${encodeURIComponent(pincode)}`,
            apiKey
        });
    } catch (error) {
        if (error.status === 404) {
            return {
                serviceable: false,
                reason: "PINCODE_NOT_FOUND"
            };
        }

        throw error;
    }
}

async function* getNdrPages({
    apiKey = process.env.TMS_API_KEY,
    status = "open"
} = {}) {
    let page = 1;

    let pagesFetched = 0;

    const visitedPages = new Set();

    while (page !== null) {
        if (
            !Number.isInteger(page) ||
            page < 1 ||
            visitedPages.has(page) ||
            pagesFetched >= TMS_CONFIG.MAX_PAGES
        ) {
            throw new TmsError(
                "Invalid TMS pagination sequence",
                502
            );
        }

        visitedPages.add(page);

        const result = await getNdrEvents({
            apiKey,
            status,
            page
        });

        yield result.data;

        pagesFetched++;

        page = result.next_page;
    }
}

async function getAllNdrEvents(options = {}) {
    const events = [];

    for await (const page of getNdrPages(options)) {
        events.push(...page);
    }

    return events;
}

module.exports = {
    requestTms,
    getNdrEvents,
    getNdrByAwb,
    getShipment,
    checkPincode,
    getNdrPages,
    getAllNdrEvents
};