const Demo = (() => {
    let session = null;

    let busy = false;

    function element(id) {
        return document.getElementById(id);
    }

    function createNode(tag, className, text) {
        const node = document.createElement(tag);

        if (className) {
            node.className = className;
        }

        if (text !== undefined) {
            node.textContent = text;
        }

        return node;
    }

    function formatLabel(value) {
        return String(value || "Pending")
            .replaceAll("_", " ")
            .toLowerCase()
            .replace(
                /\b\w/g,
                letter => letter.toUpperCase()
            );
    }

    async function request(endpoint, body) {
        const response = await fetch(
            `/api/demo${endpoint}`,
            {
                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify(body),

                signal: AbortSignal.timeout(15000),

                cache: "no-store"
            }
        );

        const result = await response.json();

        if (!response.ok) {
            throw new Error(
                result.error ||
                "Unable to process the request"
            );
        }

        return result;
    }

    function setBusy(value) {
        busy = value;

        const closed = [
            "resolved",
            "closed",
            "opted_out",
            "human_takeover"
        ].includes(session?.status);

        element("demoSend").disabled =
            value || closed || !session;

        element("demoInput").disabled =
            value || closed || !session;

        element("startDemo").disabled = value;

        element("typingIndicator")
            .classList.toggle("hidden", !value);
    }

    function renderShipment() {
        const container =
            element("demoShipment");

        container.replaceChildren();

        const rows = [
            ["AWB", session.awb],

            ["Brand", session.brand],

            ["City", session.city],

            [
                "COD amount",
                `₹${session.codAmount}`
            ],

            [
                "Language",
                session.language.toUpperCase()
            ]
        ];

        for (const [label, value] of rows) {
            const row = createNode(
                "div",
                "detail-row"
            );

            row.append(
                createNode("span", "", label),
                createNode("strong", "", value)
            );

            container.appendChild(row);
        }
    }

    function renderMessages() {
        const container =
            element("demoMessages");

        container.replaceChildren();

        for (const message of session.messages) {
            const bubble = createNode(
                "div",
                "message"
            );

            bubble.classList.add(
                message.role === "customer"
                    ? "customer"
                    : "agent"
            );

            bubble.appendChild(
                createNode(
                    "div",
                    "message-text",
                    message.text
                )
            );

            const time = new Date(
                message.timestamp
            ).toLocaleTimeString(
                "en-IN",
                {
                    hour: "2-digit",
                    minute: "2-digit"
                }
            );

            bubble.appendChild(
                createNode(
                    "span",
                    "message-time",
                    time
                )
            );

            container.appendChild(bubble);
        }

        container.scrollTop =
            container.scrollHeight;
    }

    function renderTimeline() {
        const container =
            element("demoTimeline");

        container.replaceChildren();

        for (
            const event of [...session.timeline]
                .reverse()
        ) {
            const item = createNode(
                "div",
                "timeline-item"
            );

            item.appendChild(
                createNode(
                    "strong",
                    "",
                    event.description
                )
            );

            item.appendChild(
                createNode(
                    "time",
                    "",
                    new Date(
                        event.timestamp
                    ).toLocaleTimeString("en-IN")
                )
            );

            container.appendChild(item);
        }
    }

    function renderDecisions() {
        element("demoIntent").textContent =
            formatLabel(session.intent);

        element("demoConfidence").textContent =
            session.confidence === null
                ? "—"
                : `${Math.round(
                    session.confidence * 100
                )}%`;

        element("demoStatus").textContent =
            formatLabel(session.status);

        element("demoOutcome").textContent =
            formatLabel(session.outcome);

        element("agentStatus").textContent =
            session.status === "open"
                ? "Online · Simulation"
                : formatLabel(session.status);
    }

    function renderSuggestions() {
        const container =
            element("suggestions");

        container.replaceChildren();

        const examples = {
            CUSTOMER_NOT_REACHABLE: [
                "Please deliver tomorrow morning",
                "Kal shaam delivery kar dena",
                "कल सुबह आ जाइए",
                "நாளை காலை வாருங்கள்"
            ],

            ADDRESS_ISSUE: [
                "Flat 302, Green Park, near SBI ATM, 110033",
                "House 14, Lane 2, near City Mall, 110014",
                "Flat 21, near Metro Station, 12345"
            ],

            FUTURE_DELIVERY_REQUESTED: [
                "Tomorrow afternoon",
                "Parso subah aa jana",
                "कल शाम में आ जाइए",
                "நாளை மாலை வாருங்கள்"
            ],

            CUSTOMER_REFUSED: [
                "I never ordered this. Cancel it.",
                "Mujhe order nahi chahiye",
                "ऑर्डर वापस ले जाइए",
                "ரத்து செய்யுங்கள்"
            ],

            COD_NOT_READY: [
                "Can I pay online?",
                "UPI link bhej do",
                "क्या मैं ऑनलाइन भुगतान कर सकता हूँ?",
                "ஆன்லைனில் செலுத்தலாமா?"
            ]
        };

        const suggestions =
            session.status === "awaiting_confirmation"
                ? ["Yes", "Haan sahi hai", "हाँ", "ஆம்", "No"]
                : [
                    ...(examples[session.reasonCode] || []),
                    "Give me a discount",
                    "Talk to a human agent",
                    "STOP"
                ];

        const closed = [
            "resolved",
            "closed",
            "opted_out",
            "human_takeover"
        ].includes(session.status);

        if (closed) {
            container.appendChild(
                createNode(
                    "p",
                    "",
                    "Start a new conversation to try another scenario."
                )
            );

            return;
        }

        for (const text of suggestions) {
            const button = createNode(
                "button",
                "suggestion",
                text
            );

            button.type = "button";

            button.addEventListener(
                "click",
                () => {
                    if (!busy) {
                        sendMessage(text);
                    }
                }
            );

            container.appendChild(button);
        }
    }

    function render() {
        renderShipment();

        renderMessages();

        renderTimeline();

        renderDecisions();

        renderSuggestions();
    }

    function showError(error) {
        element("demoError").textContent =
            error.message ||
            "Unable to process request.";
    }

    async function startConversation() {
        if (busy) {
            return;
        }

        setBusy(true);

        element("demoError").textContent = "";

        try {
            session = await request(
                "/conversations",
                {
                    reasonCode:
                        element("scenario").value,

                    language:
                        element("language").value
                }
            );

            element("demoInput").value = "";

            render();
        } catch (error) {
            showError(error);
        } finally {
            setBusy(false);
        }
    }

    async function sendMessage(text) {
        if (
            busy ||
            !session ||
            !text.trim()
        ) {
            return;
        }

        setBusy(true);

        element("demoError").textContent = "";

        try {
            session = await request(
                `/conversations/${session.id}/messages`,
                { text }
            );

            element("demoInput").value = "";

            render();
        } catch (error) {
            showError(error);
        } finally {
            setBusy(false);

            if (!element("demoInput").disabled) {
                element("demoInput").focus();
            }
        }
    }

    function initialize() {
        element("startDemo")
            .addEventListener(
                "click",
                startConversation
            );

        element("demoMessageForm")
            .addEventListener(
                "submit",
                event => {
                    event.preventDefault();

                    sendMessage(
                        element("demoInput").value
                    );
                }
            );

        startConversation();
    }

    return {
        initialize
    };
})();

Demo.initialize();
