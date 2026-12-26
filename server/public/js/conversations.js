const Conversations = (() => {
    let selectedId = null;

    let initialized = false;

    let actionRunning = false;

    let selectedConversation = null;

    function element(id) {
        return document.getElementById(id);
    }

    function createElement(
        tag,
        className,
        text
    ) {
        const node = document.createElement(tag);

        if (className) {
            node.className = className;
        }

        if (text !== undefined) {
            node.textContent = text;
        }

        return node;
    }

    function renderConversationList(records) {
        const container =
            element("conversationList");

        container.replaceChildren();

        if (!records.length) {
            container.appendChild(
                createElement(
                    "div",
                    "empty-state",
                    "No conversations available."
                )
            );

            return;
        }

        for (const item of records) {
            const button = createElement(
                "button",
                "conversation-item"
            );

            if (item.id === selectedId) {
                button.classList.add("selected");
            }

            button.appendChild(
                createElement(
                    "strong",
                    "",
                    item.awb
                )
            );

            button.appendChild(
                createElement(
                    "p",
                    "",
                    item.brand
                )
            );

            button.appendChild(
                createElement(
                    "p",
                    "",
                    Dashboard.formatLabel(
                        item.reasonCode
                    )
                )
            );

            button.appendChild(
                Dashboard.createStatusBadge(
                    item.status
                )
            );

            button.addEventListener(
                "click",
                () => {
                    selectConversation(item.id)
                        .catch(App.handleError);
                }
            );

            container.appendChild(button);
        }
    }

    function renderMessages(messages) {
        const container =
            element("chatMessages");

        const nearBottom =
            container.scrollHeight -
            container.scrollTop -
            container.clientHeight < 100;

        container.replaceChildren();

        if (!messages.length) {
            container.appendChild(
                createElement(
                    "div",
                    "empty-state",
                    "No messages yet."
                )
            );

            return;
        }

        for (const message of messages) {
            const bubble = createElement(
                "div",
                "message"
            );

            const allowedRoles = [
                "customer",
                "agent",
                "human"
            ];

            if (allowedRoles.includes(message.role)) {
                bubble.classList.add(message.role);
            }

            const roleNames = {
                customer: "Customer",
                agent: "AI Agent",
                human: "Operations"
            };

            bubble.appendChild(
                createElement(
                    "span",
                    "message-role",
                    roleNames[message.role] ||
                    "Message"
                )
            );

            bubble.appendChild(
                createElement(
                    "div",
                    "message-text",
                    message.text
                )
            );

            bubble.appendChild(
                createElement(
                    "span",
                    "message-time",
                    new Date(
                        message.timestamp
                    ).toLocaleTimeString(
                        "en-IN",
                        {
                            hour: "2-digit",
                            minute: "2-digit"
                        }
                    )
                )
            );

            container.appendChild(bubble);
        }

        if (nearBottom) {
            container.scrollTop =
                container.scrollHeight;
        }
    }

    function renderTimeline(events) {
        const container =
            element("shipmentTimeline");

        container.replaceChildren();

        if (!events.length) {
            container.appendChild(
                createElement(
                    "div",
                    "empty-state",
                    "No recorded events."
                )
            );

            return;
        }

        for (const event of [...events].reverse()) {
            const item = createElement(
                "div",
                "timeline-item"
            );

            item.appendChild(
                createElement(
                    "strong",
                    "",
                    Dashboard.formatLabel(
                        event.type
                    )
                )
            );

            item.appendChild(
                createElement(
                    "p",
                    "",
                    event.description
                )
            );

            item.appendChild(
                createElement(
                    "time",
                    "",
                    Dashboard.formatTime(
                        event.timestamp
                    )
                )
            );

            container.appendChild(item);
        }
    }

    function renderShipmentDetails(conversation) {
        const container =
            element("shipmentDetails");

        container.replaceChildren();

        const details = [
            ["AWB", conversation.awb],

            ["Brand", conversation.brand],

            [
                "Failure",
                Dashboard.formatLabel(
                    conversation.reasonCode
                )
            ],

            [
                "Language",
                conversation.language
                    ?.toUpperCase()
            ],

            [
                "Payment",
                conversation.paymentMode
            ],

            [
                "COD amount",
                Dashboard.formatCurrency(
                    conversation.codAmount
                )
            ],

            [
                "Attempt",
                conversation.attemptNumber
            ],

            [
                "Outcome",
                conversation.outcome
                    ? Dashboard.formatLabel(
                        conversation.outcome
                    )
                    : "Pending"
            ],

            [
                "Reminder",
                conversation.reminderSent
                    ? "Sent"
                    : "Not sent"
            ]
        ];

        for (const [label, value] of details) {
            const row = createElement(
                "div",
                "detail-row"
            );

            row.appendChild(
                createElement(
                    "span",
                    "",
                    label
                )
            );

            row.appendChild(
                createElement(
                    "strong",
                    "",
                    value ?? "—"
                )
            );

            container.appendChild(row);
        }
    }

    function renderControls(conversation) {
        const takeoverButton =
            element("takeoverButton");

        const input =
            element("operatorMessage");

        const sendButton =
            element("sendOperatorMessage");

        const closed = [
            "resolved",
            "closed",
            "opted_out",
            "processing"
        ].includes(conversation.status);

        const human =
            conversation.humanTakeover;

        takeoverButton.textContent = human
            ? "Resume AI"
            : "Take over";

        takeoverButton.disabled =
            closed ||
            actionRunning ||
            Boolean(
                human &&
                conversation.operationStatus
            );

        input.disabled =
            !human ||
            closed ||
            actionRunning;

        sendButton.disabled =
            !human ||
            closed ||
            actionRunning;

        input.placeholder = human
            ? "Write an operator message..."
            : "Take over to send a message";
    }

    function displayConversation(conversation) {
        selectedConversation = conversation;

        element("chatTitle").textContent =
            conversation.awb;

        element("chatSubtitle").textContent =
            `${conversation.brand} · ${
                Dashboard.formatLabel(
                    conversation.status
                )
            }`;

        renderMessages(
            conversation.messages || []
        );

        renderTimeline(
            conversation.timeline || []
        );

        renderShipmentDetails(conversation);

        renderControls(conversation);
    }

    async function loadList() {
        const search =
            element("conversationSearch")
                .value.trim();

        const result =
            await API.getConversations({
                search,
                page: 1,
                limit: 100
            });

        renderConversationList(result.data);

        if (!selectedId && result.data.length) {
            selectedId = result.data[0].id;
        }
    }

    async function loadSelected() {
        if (!selectedId) {
            return;
        }

        const requestedId = selectedId;

        const conversation =
            await API.getConversation(
                requestedId
            );

        if (selectedId !== requestedId) {
            return;
        }

        displayConversation(conversation);
    }

    async function selectConversation(id) {
        if (actionRunning) {
            return;
        }

        selectedId = id;

        selectedConversation = null;

        element("operatorMessage").value = "";

        element("takeoverButton").disabled = true;

        element("sendOperatorMessage").disabled =
            true;

        await loadSelected();

        await loadList();

        const messages = element("chatMessages");

        messages.scrollTop =
            messages.scrollHeight;
    }

    async function load() {
        await loadList();

        await loadSelected();
    }

    async function toggleTakeover() {
        if (
            !selectedId ||
            !selectedConversation ||
            actionRunning
        ) {
            return;
        }

        actionRunning = true;

        renderControls(selectedConversation);

        try {
            const id = selectedId;

            if (selectedConversation.humanTakeover) {
                await API.resume(id);

                App.toast(
                    "Automation resumed",
                    "success"
                );
            } else {
                await API.takeOver(id);

                App.toast(
                    "Human takeover activated",
                    "success"
                );
            }

            await load();
        } catch (error) {
            App.handleError(error);
        } finally {
            actionRunning = false;

            if (selectedConversation) {
                renderControls(
                    selectedConversation
                );
            }
        }
    }

    async function sendOperatorMessage(event) {
        event.preventDefault();

        if (
            !selectedId ||
            !selectedConversation?.humanTakeover ||
            actionRunning
        ) {
            return;
        }

        const input =
            element("operatorMessage");

        const text = input.value.trim();

        if (!text) {
            return;
        }

        actionRunning = true;

        renderControls(selectedConversation);

        try {
            await API.sendMessage(
                selectedId,
                text
            );

            input.value = "";

            await loadSelected();

            const messages =
                element("chatMessages");

            messages.scrollTop =
                messages.scrollHeight;
        } catch (error) {
            App.handleError(error);
        } finally {
            actionRunning = false;

            if (selectedConversation) {
                renderControls(
                    selectedConversation
                );
            }
        }
    }

    async function loadTakeovers() {
        const [human, review] =
            await Promise.all([
                API.getConversations({
                    status: "human_takeover",
                    limit: 100
                }),

                API.getConversations({
                    status: "needs_review",
                    limit: 100
                })
            ]);

        const records = [
            ...human.data,
            ...review.data
        ];

        const total =
            human.pagination.total +
            review.pagination.total;

        const container =
            element("takeoverList");

        container.replaceChildren();

        element("takeoverCount").textContent =
            `${total} cases`;

        if (!records.length) {
            container.appendChild(
                createElement(
                    "div",
                    "empty-state",
                    "No shipments currently require attention."
                )
            );

            return;
        }

        for (const item of records) {
            const card = createElement(
                "div",
                "takeover-card"
            );

            const details =
                createElement("div");

            details.appendChild(
                createElement(
                    "strong",
                    "",
                    `${item.awb} · ${item.brand}`
                )
            );

            details.appendChild(
                createElement(
                    "p",
                    "",
                    Dashboard.formatLabel(
                        item.reasonCode
                    )
                )
            );

            details.appendChild(
                Dashboard.createStatusBadge(
                    item.status
                )
            );

            const button = createElement(
                "button",
                "primary-btn",
                "Open conversation"
            );

            button.addEventListener(
                "click",
                () => Dashboard.openConversation(
                    item.id
                )
            );

            card.append(details, button);

            container.appendChild(card);
        }
    }

    function initialize() {
        if (initialized) {
            return;
        }

        initialized = true;

        element("takeoverButton")
            .addEventListener(
                "click",
                toggleTakeover
            );

        element("operatorMessageForm")
            .addEventListener(
                "submit",
                sendOperatorMessage
            );

        let timer;

        element("conversationSearch")
            .addEventListener("input", () => {
                clearTimeout(timer);

                timer = setTimeout(() => {
                    loadList().catch(
                        App.handleError
                    );
                }, 350);
            });
    }

    return {
        initialize,
        load,
        loadList,
        loadSelected,
        selectConversation,
        loadTakeovers
    };
})();