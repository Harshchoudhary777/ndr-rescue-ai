const Analytics = (() => {
    const colors = [
        "#059669",
        "#2563eb",
        "#7c3aed",
        "#d97706",
        "#0891b2",
        "#db2777",
        "#4f46e5",
        "#0d9488"
    ];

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

    function renderChart(targetId, data) {
        const container =
            document.getElementById(targetId);

        container.replaceChildren();

        const entries = Object.entries(
            data || {}
        ).sort(
            (a, b) => b[1] - a[1]
        );

        if (!entries.length) {
            container.appendChild(
                createNode(
                    "div",
                    "empty-state",
                    "No data available yet."
                )
            );

            return;
        }

        const total = entries.reduce(
            (sum, entry) => sum + entry[1],
            0
        );

        entries.forEach(
            ([name, value], index) => {
                const percentage = total
                    ? (value / total) * 100
                    : 0;

                const item = createNode(
                    "div",
                    "bar-item"
                );

                const label = createNode(
                    "div",
                    "bar-label"
                );

                label.appendChild(
                    createNode(
                        "span",
                        "",
                        Dashboard.formatLabel(
                            name
                        )
                    )
                );

                label.appendChild(
                    createNode(
                        "strong",
                        "",
                        `${Dashboard.formatNumber(
                            value
                        )} · ${
                            percentage.toFixed(1)
                        }%`
                    )
                );

                const track = createNode(
                    "div",
                    "bar-track"
                );

                const fill = createNode(
                    "div",
                    "bar-fill"
                );

                fill.style.width =
                    `${percentage}%`;

                fill.style.backgroundColor =
                    colors[index % colors.length];

                track.appendChild(fill);

                item.append(label, track);

                container.appendChild(item);
            }
        );
    }

    function renderCards(metrics) {
        const container =
            document.getElementById(
                "analyticsCards"
            );

        container.replaceChildren();

        const cost =
            metrics.financials
                .costPerRescuedShipment;

        const cards = [
            {
                title: "Response rate",
                value: `${metrics.responseRate}%`,
                subtitle: "Customers who replied",
                icon: "↗",
                color: "blue"
            },

            {
                title: "Resolution rate",
                value: `${metrics.resolutionRate}%`,
                subtitle: "Resolved conversations",
                icon: "✓",
                color: "green"
            },

            {
                title: "Median resolution",
                value:
                    `${metrics.medianResolutionMinutes} min`,
                subtitle: "Target below 120 minutes",
                icon: "◷",
                color: "purple"
            },

            {
                title: "Cost per rescue",
                value: cost === null
                    ? "—"
                    : Dashboard.formatCurrency(cost),

                subtitle: cost === null
                    ? "Pilot cost not configured"
                    : "Target below ₹10",

                icon: "₹",
                color: "green"
            },

            {
                title: "RTO confirmed",
                value:
                    Dashboard.formatNumber(
                        metrics.rtoConfirmed
                    ),

                subtitle: "Confirmed return requests",
                icon: "↩",
                color: "orange"
            },

            {
                title: "Opted out",
                value:
                    Dashboard.formatNumber(
                        metrics.optedOut
                    ),

                subtitle: "Communication suppressed",
                icon: "⊘",
                color: "purple"
            },

            {
                title: "Reminders",
                value:
                    Dashboard.formatNumber(
                        metrics.remindersSent
                    ),

                subtitle: "One-time reminders",
                icon: "◷",
                color: "blue"
            },

            {
                title: "Needs review",
                value:
                    Dashboard.formatNumber(
                        metrics.needsReview
                    ),

                subtitle: "Pending or uncertain writes",
                icon: "!",
                color: "orange"
            }
        ];

        for (const card of cards) {
            const article = createNode(
                "article",
                "kpi-card"
            );

            const header = createNode(
                "div",
                "kpi-top"
            );

            header.appendChild(
                createNode(
                    "span",
                    "",
                    card.title
                )
            );

            header.appendChild(
                createNode(
                    "span",
                    `kpi-icon ${card.color}`,
                    card.icon
                )
            );

            article.appendChild(header);

            article.appendChild(
                createNode(
                    "h2",
                    "",
                    card.value
                )
            );

            article.appendChild(
                createNode(
                    "p",
                    "",
                    card.subtitle
                )
            );

            container.appendChild(article);
        }
    }

    async function load() {
        const metrics = await API.getMetrics();

        renderCards(metrics);

        renderChart(
            "languageChart",
            metrics.breakdown.byLanguage
        );

        renderChart(
            "outcomeChart",
            metrics.breakdown.byOutcome
        );

        renderChart(
            "brandChart",
            metrics.breakdown.byBrand
        );
    }

    async function loadSystem() {
        const data =
            await API.getSystemStatus();

        const container =
            document.getElementById(
                "systemDetails"
            );

        container.replaceChildren();

        const scheduler = data.scheduler;

        const rows = [
            ["Service", data.service],

            ["Server status", data.status],

            [
                "Server uptime",
                `${Math.floor(
                    data.uptimeSeconds / 60
                )} minutes`
            ],

            [
                "Evaluation API",
                data.evaluationEnabled
                    ? "Enabled"
                    : "Disabled"
            ],

            [
                "Background scheduler",
                scheduler.running
                    ? "Running"
                    : "Stopped"
            ],

            [
                "TMS polling",
                scheduler.pollingEnabled
                    ? "Enabled"
                    : "Disabled"
            ],

            [
                "Polling interval",
                `${scheduler.pollingIntervalMs / 60000} min`
            ],

            [
                "Reminder delay",
                `${scheduler.reminderDelayMs / 60000} min`
            ],

            [
                "Escalation delay",
                `${scheduler.escalationDelayMs / 60000} min`
            ],

            [
                "Recovery interval",
                `${scheduler.recoveryIntervalMs / 1000} sec`
            ],

            [
                "Last checked",
                Dashboard.formatTime(
                    data.timestamp
                )
            ]
        ];

        for (const [label, value] of rows) {
            const row = createNode(
                "div",
                "system-row"
            );

            row.appendChild(
                createNode(
                    "span",
                    "",
                    label
                )
            );

            row.appendChild(
                createNode(
                    "strong",
                    "",
                    value
                )
            );

            container.appendChild(row);
        }
    }

    return {
        renderChart,
        load,
        loadSystem
    };
})();