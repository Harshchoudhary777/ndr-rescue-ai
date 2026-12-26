const App = (() => {
    let currentPage = "overview";

    let refreshTimer = null;

    let toastTimer = null;

    let refreshing = false;

    let navigationVersion = 0;

    const pages = {
        overview: {
            title: "Operations Overview",
            subtitle:
                "Monitor failed deliveries and recovery actions."
        },

        shipments: {
            title: "NDR Shipments",
            subtitle:
                "Search, filter and manage shipment exceptions."
        },

        conversations: {
            title: "Conversations",
            subtitle:
                "Review customer interactions and delivery updates."
        },

        takeover: {
            title: "Human Takeover",
            subtitle:
                "Manage conversations that require operator attention."
        },

        analytics: {
            title: "Recovery Analytics",
            subtitle:
                "Track operational performance and business impact."
        },

        system: {
            title: "System Status",
            subtitle:
                "Monitor background services and system availability."
        }
    };

    function element(id) {
        return document.getElementById(id);
    }

    function toast(message, type = "success") {
        const target = element("toast");

        clearTimeout(toastTimer);

        target.textContent = message;

        target.className = `toast ${type}`;

        toastTimer = setTimeout(() => {
            target.classList.add("hidden");
        }, 3500);
    }

    function setLiveStatus(connected) {
        const badge = element("liveBadge");

        badge.classList.toggle(
            "offline",
            !connected
        );

        element("liveText").textContent =
            connected ? "Live" : "Disconnected";
    }

    function handleError(error) {
        if (error.status === 401) {
            Auth.logout();

            return;
        }

        const banner = element("globalError");

        banner.textContent =
            error.message ||
            "Something went wrong. Please try again.";

        banner.classList.remove("hidden");

        setLiveStatus(false);
    }

    function clearError() {
        const banner = element("globalError");

        banner.classList.add("hidden");

        banner.textContent = "";
    }

    async function loadPage(page) {
        switch (page) {
            case "overview":
                await Dashboard.loadOverview();
                break;

            case "shipments":
                await Dashboard.loadFilters();
                await Dashboard.loadShipments();
                break;

            case "conversations":
                await Conversations.load();
                break;

            case "takeover":
                await Conversations.loadTakeovers();
                break;

            case "analytics":
                await Analytics.load();
                break;

            case "system":
                await Analytics.loadSystem();
                break;
        }
    }

    async function refresh() {
        if (!API.hasToken() || refreshing) {
            return;
        }

        refreshing = true;

        const version = navigationVersion;

        const button =
            element("refreshButton");

        button.disabled = true;

        button.textContent = "Refreshing...";

        try {
            await loadPage(currentPage);

            if (version === navigationVersion) {
                clearError();

                setLiveStatus(true);
            }
        } catch (error) {
            if (version === navigationVersion) {
                handleError(error);
            }
        } finally {
            refreshing = false;

            button.disabled = false;

            button.textContent = "↻ Refresh";
        }
    }

    function showPage(page) {
        document.querySelectorAll(".page")
            .forEach(section => {
                section.classList.add("hidden");
            });

        element(`${page}Page`)
            .classList.remove("hidden");

        document.querySelectorAll(".nav-item")
            .forEach(button => {
                button.classList.toggle(
                    "active",
                    button.dataset.page === page
                );
            });

        element("pageTitle").textContent =
            pages[page].title;

        element("pageSubtitle").textContent =
            pages[page].subtitle;

        element("sidebar")
            .classList.remove("open");
    }

    async function navigate(page) {
        if (!pages[page] || !API.hasToken()) {
            return;
        }

        currentPage = page;

        const version = ++navigationVersion;

        showPage(page);

        clearError();

        try {
            await loadPage(page);

            if (version === navigationVersion) {
                setLiveStatus(true);
            }
        } catch (error) {
            if (version === navigationVersion) {
                handleError(error);
            }
        }
    }

    function startAutomaticRefresh() {
        clearInterval(refreshTimer);

        refreshTimer = setInterval(() => {
            if (
                !document.hidden &&
                API.hasToken()
            ) {
                refresh();
            }
        }, 15000);
    }

    function stopAutomaticRefresh() {
        clearInterval(refreshTimer);

        refreshTimer = null;
    }

    function initialize() {
        Dashboard.initialize();

        Conversations.initialize();

        document.querySelectorAll(".nav-item")
            .forEach(button => {
                button.addEventListener(
                    "click",
                    () => navigate(
                        button.dataset.page
                    )
                );
            });

        element("refreshButton")
            .addEventListener(
                "click",
                refresh
            );

        element("menuButton")
            .addEventListener("click", () => {
                element("sidebar")
                    .classList.toggle("open");
            });

        document.addEventListener(
            "keydown",
            event => {
                if (event.key === "Escape") {
                    element("sidebar")
                        .classList.remove("open");
                }
            }
        );

        document.addEventListener(
            "click",
            event => {
                const sidebar = element("sidebar");

                const menu = element("menuButton");

                if (
                    window.innerWidth <= 1024 &&
                    !sidebar.contains(event.target) &&
                    !menu.contains(event.target)
                ) {
                    sidebar.classList.remove("open");
                }
            }
        );

        window.addEventListener(
            "relay:login",
            async () => {
                await navigate("overview");

                startAutomaticRefresh();
            }
        );

        window.addEventListener(
            "relay:logout",
            stopAutomaticRefresh
        );

        window.addEventListener(
            "relay:open-conversation",
            async event => {
                currentPage = "conversations";

                navigationVersion++;

                showPage("conversations");

                clearError();

                try {
                    await Conversations
                        .selectConversation(
                            event.detail.id
                        );

                    setLiveStatus(true);
                } catch (error) {
                    handleError(error);
                }
            }
        );
    }

    return {
        initialize,
        navigate,
        refresh,
        handleError,
        toast
    };
})();

App.initialize();