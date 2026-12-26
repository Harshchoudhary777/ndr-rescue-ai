const Dashboard = (() => {
    let currentPage = 1;

    const pageSize = 25;

    let initialized = false;

    function element(id) {
        return document.getElementById(id);
    }

    function setText(id, value) {
        const target = element(id);

        if (target) {
            target.textContent = value;
        }
    }

    function formatNumber(value) {
        return Number(value || 0)
            .toLocaleString("en-IN");
    }

    function formatCurrency(value) {
        return new Intl.NumberFormat("en-IN", {
            style: "currency",
            currency: "INR",
            maximumFractionDigits: 0
        }).format(value || 0);
    }

    function formatLabel(value) {
        return String(value || "Unknown")
            .replaceAll("_", " ")
            .toLowerCase()
            .replace(
                /\b\w/g,
                character => character.toUpperCase()
            );
    }

    function formatTime(value) {
        if (!value) {
            return "—";
        }

        return new Date(value).toLocaleString(
            "en-IN",
            {
                dateStyle: "medium",
                timeStyle: "short"
            }
        );
    }

    function createStatusBadge(status) {
        const badge =
            document.createElement("span");

        badge.className = "status-badge";

        const allowed = [
            "open",
            "processing",
            "resolved",
            "closed",
            "human_takeover",
            "awaiting_confirmation",
            "needs_review",
            "opted_out"
        ];

        if (allowed.includes(status)) {
            badge.classList.add(status);
        }

        badge.textContent = formatLabel(status);

        return badge;
    }

    function createCell(value) {
        const cell = document.createElement("td");

        cell.textContent = value ?? "—";

        return cell;
    }

    function openConversation(id) {
        window.dispatchEvent(
            new CustomEvent(
                "relay:open-conversation",
                {
                    detail: { id }
                }
            )
        );
    }

    function renderTable(targetId, records) {
        const body = element(targetId);

        body.replaceChildren();

        if (!records.length) {
            const row =
                document.createElement("tr");

            const cell =
                document.createElement("td");

            cell.colSpan = 6;

            cell.className = "empty-state";

            cell.textContent =
                "No matching shipments found.";

            row.appendChild(cell);

            body.appendChild(row);

            return;
        }

        for (const item of records) {
            const row =
                document.createElement("tr");

            const awbCell = createCell(item.awb);

            awbCell.className = "awb-text";

            row.appendChild(awbCell);

            row.appendChild(
                createCell(item.brand)
            );

            row.appendChild(
                createCell(
                    formatLabel(item.reasonCode)
                )
            );

            row.appendChild(
                createCell(
                    String(item.language || "en")
                        .toUpperCase()
                )
            );

            const statusCell =
                document.createElement("td");

            statusCell.appendChild(
                createStatusBadge(item.status)
            );

            row.appendChild(statusCell);

            const actionCell =
                document.createElement("td");

            const button =
                document.createElement("button");

            button.className = "table-action";

            button.textContent = "View →";

            button.addEventListener(
                "click",
                () => openConversation(item.id)
            );

            actionCell.appendChild(button);

            row.appendChild(actionCell);

            body.appendChild(row);
        }
    }

    function renderMetrics(metrics) {
        setText(
            "totalNdr",
            formatNumber(metrics.total)
        );

        setText(
            "contactedCount",
            formatNumber(metrics.contacted)
        );

        setText(
            "resolvedCount",
            formatNumber(metrics.resolved)
        );

        setText(
            "rescueRate",
            `${metrics.rescueRate}%`
        );

        setText(
            "rescuedCount",
            formatNumber(metrics.rescued)
        );

        setText(
            "averageTime",
            `${metrics.averageResolutionMinutes} min`
        );

        setText(
            "humanCount",
            formatNumber(metrics.humanTakeover)
        );

        const minimum =
            metrics.financials
                .estimatedAvoidedRtoCostMin;

        const maximum =
            metrics.financials
                .estimatedAvoidedRtoCostMax;

        setText(
            "estimatedSavings",
            `${formatCurrency(minimum)} – ${formatCurrency(maximum)}`
        );

        setText(
            "lastUpdated",
            `Updated ${new Date().toLocaleTimeString("en-IN")}`
        );

        Analytics.renderChart(
            "reasonChart",
            metrics.breakdown.byReason
        );
    }

    async function loadOverview() {
        const [metrics, shipments] =
            await Promise.all([
                API.getMetrics(),
                API.getConversations({
                    page: 1,
                    limit: 8
                })
            ]);

        renderMetrics(metrics);

        renderTable(
            "recentTableBody",
            shipments.data
        );
    }

    function readFilters() {
        return {
            search:
                element("shipmentSearch").value.trim(),

            status:
                element("statusFilter").value,

            reason:
                element("reasonFilter").value,

            language:
                element("languageFilter").value,

            brand:
                element("brandFilter").value
        };
    }

    function populateSelect(
        id,
        values,
        placeholder
    ) {
        const select = element(id);

        const selected = select.value;

        select.replaceChildren();

        select.add(
            new Option(placeholder, "")
        );

        for (const value of values) {
            select.add(
                new Option(
                    formatLabel(value),
                    value
                )
            );
        }

        if (values.includes(selected)) {
            select.value = selected;
        }
    }

    async function loadFilters() {
        const filters = await API.getFilters();

        populateSelect(
            "statusFilter",
            filters.statuses,
            "All statuses"
        );

        populateSelect(
            "reasonFilter",
            filters.reasons,
            "All reasons"
        );

        populateSelect(
            "languageFilter",
            filters.languages,
            "All languages"
        );

        populateSelect(
            "brandFilter",
            filters.brands,
            "All brands"
        );
    }

    async function loadShipments() {
        const result =
            await API.getConversations({
                ...readFilters(),
                page: currentPage,
                limit: pageSize
            });

        renderTable(
            "shipmentTableBody",
            result.data
        );

        const pagination = result.pagination;

        setText(
            "paginationInfo",
            `Page ${pagination.page} of ${
                Math.max(1, pagination.totalPages)
            } · ${pagination.total} shipments`
        );

        element("previousPage").disabled =
            !pagination.hasPrevious;

        element("nextPage").disabled =
            !pagination.hasNext;
    }

    function refreshFilters() {
        currentPage = 1;

        loadShipments().catch(App.handleError);
    }

    function initialize() {
        if (initialized) {
            return;
        }

        initialized = true;

        let searchTimer;

        element("shipmentSearch")
            .addEventListener("input", () => {
                clearTimeout(searchTimer);

                searchTimer = setTimeout(
                    refreshFilters,
                    350
                );
            });

        [
            "statusFilter",
            "reasonFilter",
            "languageFilter",
            "brandFilter"
        ].forEach(id => {
            element(id).addEventListener(
                "change",
                refreshFilters
            );
        });

        element("resetFilters")
            .addEventListener("click", () => {
                [
                    "shipmentSearch",
                    "statusFilter",
                    "reasonFilter",
                    "languageFilter",
                    "brandFilter"
                ].forEach(id => {
                    element(id).value = "";
                });

                refreshFilters();
            });

        element("previousPage")
            .addEventListener("click", () => {
                if (currentPage > 1) {
                    currentPage--;

                    loadShipments()
                        .catch(App.handleError);
                }
            });

        element("nextPage")
            .addEventListener("click", () => {
                currentPage++;

                loadShipments()
                    .catch(App.handleError);
            });

        element("viewAllButton")
            .addEventListener("click", () => {
                App.navigate("shipments");
            });
    }

    return {
        initialize,
        loadOverview,
        loadShipments,
        loadFilters,
        formatNumber,
        formatCurrency,
        formatLabel,
        formatTime,
        createStatusBadge,
        openConversation
    };
})();