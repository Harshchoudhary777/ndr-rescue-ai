const API = (() => {
    let accessToken = "";

    function setToken(token) {
        accessToken = token;
    }

    function clearToken() {
        accessToken = "";
    }

    function hasToken() {
        return Boolean(accessToken);
    }

    async function request(
        endpoint,
        options = {}
    ) {
        const headers = {
            Accept: "application/json"
        };

        if (accessToken) {
            headers.Authorization =
                `Bearer ${accessToken}`;
        }

        if (options.body !== undefined) {
            headers["Content-Type"] =
                "application/json";
        }

        const response = await fetch(
            `/api/ops${endpoint}`,
            {
                method: options.method || "GET",

                headers,

                body: options.body === undefined
                    ? undefined
                    : JSON.stringify(options.body),

                signal: AbortSignal.timeout(30000),

                cache: "no-store"
            }
        );

        const data = await response.json();

        if (!response.ok) {
            const error = new Error(
                data.error || "Request failed"
            );

            error.status = response.status;

            throw error;
        }

        return data;
    }

    function buildQuery(parameters = {}) {
        const query = new URLSearchParams();

        for (
            const [key, value] of
            Object.entries(parameters)
        ) {
            if (
                value !== undefined &&
                value !== null &&
                value !== ""
            ) {
                query.set(key, String(value));
            }
        }

        const encoded = query.toString();

        return encoded ? `?${encoded}` : "";
    }

    return {
        setToken,

        clearToken,

        hasToken,

        verifyAccess() {
            return request("/auth/verify");
        },

        getMetrics(filters = {}) {
            return request(
                `/metrics${buildQuery(filters)}`
            );
        },

        getFilters() {
            return request("/filters");
        },

        getSystemStatus() {
            return request("/system");
        },

        getConversations(filters = {}) {
            return request(
                `/conversations${buildQuery(filters)}`
            );
        },

        getConversation(id) {
            return request(
                `/conversations/${encodeURIComponent(id)}`
            );
        },

        getTimeline(id) {
            return request(
                `/conversations/${encodeURIComponent(id)}/timeline`
            );
        },

        getShipment(id) {
            return request(
                `/conversations/${encodeURIComponent(id)}/shipment`
            );
        },

        takeOver(id) {
            return request(
                `/conversations/${encodeURIComponent(id)}/takeover`,
                {
                    method: "POST",
                    body: {}
                }
            );
        },

        resume(id) {
            return request(
                `/conversations/${encodeURIComponent(id)}/resume`,
                {
                    method: "POST",
                    body: {}
                }
            );
        },

        sendMessage(id, text) {
            return request(
                `/conversations/${encodeURIComponent(id)}/messages`,
                {
                    method: "POST",
                    body: { text }
                }
            );
        }
    };
})();