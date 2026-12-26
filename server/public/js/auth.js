const Auth = (() => {
    function showDashboard() {
        document
            .getElementById("loginScreen")
            .classList.add("hidden");

        document
            .getElementById("dashboardApp")
            .classList.remove("hidden");
    }

    function showLogin() {
        document
            .getElementById("dashboardApp")
            .classList.add("hidden");

        document
            .getElementById("loginScreen")
            .classList.remove("hidden");
    }

    async function login(event) {
        event.preventDefault();

        const input =
            document.getElementById("opsToken");

        const button =
            document.getElementById("loginButton");

        const errorElement =
            document.getElementById("loginError");

        const token = input.value.trim();

        errorElement.textContent = "";

        if (!token) {
            errorElement.textContent =
                "Please enter your operations token.";

            return;
        }

        button.disabled = true;

        button.textContent = "Verifying access...";

        API.setToken(token);

        try {
            await API.verifyAccess();

            input.value = "";

            showDashboard();

            window.dispatchEvent(
                new CustomEvent("relay:login")
            );
        } catch (error) {
            API.clearToken();

            input.value = "";

            errorElement.textContent =
                error.status === 401
                    ? "Invalid operations token."
                    : "Unable to connect to the server.";
        } finally {
            button.disabled = false;

            button.textContent =
                "Open operations console →";
        }
    }

    function logout() {
        API.clearToken();

        window.dispatchEvent(
            new CustomEvent("relay:logout")
        );

        window.location.reload();
    }

    function initialize() {
        showLogin();

        document
            .getElementById("loginForm")
            .addEventListener("submit", login);

        document
            .getElementById("logoutButton")
            .addEventListener("click", logout);

        document
            .getElementById("openDemoButton")
            .addEventListener("click", () => {
                window.location.href = "/demo.html";
            });
    }

    return {
        initialize,
        logout,
        showLogin,
        showDashboard
    };
})();

Auth.initialize();