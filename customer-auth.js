
/* ============================================================
   JUSTMI_LUXURIES
   COMPLETE CUSTOMER AUTHENTICATION SCRIPT

   Registration
   Login
   Logout
   Customer Profile
   Session Restoration
   Customer Order History
   Checkout Autofill

   Backend: Node.js + Neon PostgreSQL
============================================================ */

(() => {
    "use strict";

    // ========================================================
    // CONFIGURATION
    // ========================================================

    const API_BASE =
        window.JUSTMI_API_BASE || "https://justmi-luxuries-backend.onrender.com/api";

    const AUTH_API = `${API_BASE}/customer/auth`;
    const ORDERS_API = `${API_BASE}/orders`;

    const TOKEN_KEY = "justmiCustomerToken";
    const CUSTOMER_KEY = "justmiCustomer";

    let customerToken =
        localStorage.getItem(TOKEN_KEY) || "";

    let currentCustomer = loadCustomer();

    let isAuthenticating = false;

    // ========================================================
    // HELPERS
    // ========================================================

    function $(id) {
        return document.getElementById(id);
    }

    function loadCustomer() {
        try {
            return JSON.parse(
                localStorage.getItem(CUSTOMER_KEY) || "null"
            );
        } catch {
            return null;
        }
    }

    function saveSession(token, customer) {
        customerToken = token;
        currentCustomer = customer;

        localStorage.setItem(TOKEN_KEY, token);
        localStorage.setItem(
            CUSTOMER_KEY,
            JSON.stringify(customer)
        );

        updateAccountDisplay();
        prefillCheckout();
    }

    function clearSession() {
        customerToken = "";
        currentCustomer = null;

        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem(CUSTOMER_KEY);

        updateAccountDisplay();
    }

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, character => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[character]);
    }

    function showMessage(element, message, type = "") {
        if (!element) return;

        element.textContent = message;
        element.className = "account-message";

        if (type) {
            element.classList.add(type);
        }
    }

    async function apiRequest(url, options = {}) {
        const response = await fetch(url, {
            ...options,
            headers: {
                "Content-Type": "application/json",
                ...(options.headers || {})
            }
        });

        let data = {};

        try {
            data = await response.json();
        } catch {
            data = {};
        }

        if (!response.ok || data.success === false) {
            if (response.status === 401) {
                clearSession();
            }

            throw new Error(
                data.message ||
                data.error ||
                `Request failed (${response.status})`
            );
        }

        return data;
    }

    function authHeaders() {
        return customerToken
            ? {
                Authorization: `Bearer ${customerToken}`
            }
            : {};
    }

    // ========================================================
    // ACCOUNT MODAL
    // ========================================================

    function openAccount() {
        $("accountModal")?.classList.add("active");
        document.body.classList.add("modal-open");

        if (currentCustomer) {
            showProfile();
        } else {
            showLogin();
        }
    }

    function closeAccount() {
        $("accountModal")?.classList.remove("active");
        document.body.classList.remove("modal-open");
    }

    $("accountButton")?.addEventListener(
        "click",
        openAccount
    );

    $("accountClose")?.addEventListener(
        "click",
        closeAccount
    );

    // ========================================================
    // ACCOUNT FORM VIEWS
    // ========================================================

    function showLogin() {
        if ($("customerLoginForm")) {
            $("customerLoginForm").hidden = false;
        }

        if ($("customerRegisterForm")) {
            $("customerRegisterForm").hidden = true;
        }

        if ($("customerProfile")) {
            $("customerProfile").hidden = true;
        }

        if ($("accountTitle")) {
            $("accountTitle").textContent = "My Account";
        }

        if ($("accountDescription")) {
            $("accountDescription").textContent =
                "Sign in to access your customer account.";
        }
    }

    function showRegister() {
        if ($("customerLoginForm")) {
            $("customerLoginForm").hidden = true;
        }

        if ($("customerRegisterForm")) {
            $("customerRegisterForm").hidden = false;
        }

        if ($("customerProfile")) {
            $("customerProfile").hidden = true;
        }

        if ($("accountTitle")) {
            $("accountTitle").textContent = "Create Account";
        }

        if ($("accountDescription")) {
            $("accountDescription").textContent =
                "Join JUSTMI_LUXURIES for a personal shopping experience.";
        }
    }

    function showProfile() {
        if ($("customerLoginForm")) {
            $("customerLoginForm").hidden = true;
        }

        if ($("customerRegisterForm")) {
            $("customerRegisterForm").hidden = true;
        }

        if ($("customerProfile")) {
            $("customerProfile").hidden = false;
        }

        if ($("accountTitle")) {
            $("accountTitle").textContent = "My Account";
        }

        if ($("accountDescription")) {
            $("accountDescription").textContent =
                "Welcome to your JUSTMI customer account.";
        }

        updateAccountDisplay();
        loadCustomerOrders();
    }

    $("showRegister")?.addEventListener(
        "click",
        showRegister
    );

    $("showLogin")?.addEventListener(
        "click",
        showLogin
    );

    // ========================================================
    // CUSTOMER PROFILE
    // ========================================================

    function updateAccountDisplay() {
        const button = $("accountButton");

        if (button) {
            button.textContent = currentCustomer
                ? "My Account"
                : "My Account";
        }

        if (!currentCustomer) return;

        if ($("profileName")) {
            $("profileName").textContent =
                currentCustomer.full_name ||
                currentCustomer.name ||
                "JUSTMI Customer";
        }

        if ($("profileEmail")) {
            $("profileEmail").textContent =
                currentCustomer.email || "";
        }

        if ($("profilePhone")) {
            $("profilePhone").textContent =
                currentCustomer.phone || "";
        }
    }

    // ========================================================
    // CHECKOUT AUTOFILL
    // ========================================================

    function prefillCheckout() {
        if (!currentCustomer) return;

        if ($("customerName")) {
            $("customerName").value =
                currentCustomer.full_name ||
                currentCustomer.name ||
                "";
        }

        if ($("customerPhone")) {
            $("customerPhone").value =
                currentCustomer.phone || "";
        }

        if ($("customerEmail")) {
            $("customerEmail").value =
                currentCustomer.email || "";
        }
    }

    // ========================================================
    // CUSTOMER REGISTRATION
    // ========================================================

    $("customerRegisterForm")?.addEventListener(
        "submit",
        async event => {
            event.preventDefault();

            if (isAuthenticating) return;

            const full_name =
                $("registerName")?.value.trim() || "";

            const email =
                $("registerEmail")?.value.trim() || "";

            const phone =
                $("registerPhone")?.value.trim() || "";

            const password =
                $("registerPassword")?.value || "";

            const message = $("registerMessage");
            const button = $("registerSubmit");

            if (!full_name || !email || !password) {
                showMessage(
                    message,
                    "Please complete all required fields."
                );
                return;
            }

            if (password.length < 8) {
                showMessage(
                    message,
                    "Your password must contain at least 8 characters."
                );
                return;
            }

            isAuthenticating = true;

            if (button) {
                button.disabled = true;
                button.textContent = "Creating Account...";
            }

            try {
                const data = await apiRequest(
                    `${AUTH_API}/register`,
                    {
                        method: "POST",
                        body: JSON.stringify({
                            full_name,
                            email,
                            phone,
                            password
                        })
                    }
                );

                if (!data.token || !data.customer) {
                    throw new Error(
                        "The server did not return the customer account details."
                    );
                }

                saveSession(data.token, data.customer);

                showMessage(
                    $("profileMessage"),
                    "Your account has been created successfully.",
                    "success"
                );

                showProfile();

            } catch (error) {
                console.error("Registration error:", error);

                showMessage(
                    message,
                    error.message || "Registration failed."
                );

            } finally {
                isAuthenticating = false;

                if (button) {
                    button.disabled = false;
                    button.textContent = "Create My Account";
                }
            }
        }
    );

    // ========================================================
    // CUSTOMER LOGIN
    // ========================================================

    $("customerLoginForm")?.addEventListener(
        "submit",
        async event => {
            event.preventDefault();

            if (isAuthenticating) return;

            const email =
                $("loginEmail")?.value.trim() || "";

            const password =
                $("loginPassword")?.value || "";

            const message = $("loginMessage");
            const button = $("loginSubmit");

            if (!email || !password) {
                showMessage(
                    message,
                    "Enter your email and password."
                );
                return;
            }

            isAuthenticating = true;

            if (button) {
                button.disabled = true;
                button.textContent = "Signing In...";
            }

            try {
                const data = await apiRequest(
                    `${AUTH_API}/login`,
                    {
                        method: "POST",
                        body: JSON.stringify({
                            email,
                            password
                        })
                    }
                );

                if (!data.token || !data.customer) {
                    throw new Error(
                        "The server did not return your account details."
                    );
                }

                saveSession(data.token, data.customer);

                showMessage(
                    $("profileMessage"),
                    "You are signed in successfully.",
                    "success"
                );

                $("customerLoginForm").reset();

                showProfile();

            } catch (error) {
                console.error("Login error:", error);

                showMessage(
                    message,
                    error.message || "Unable to sign in."
                );

            } finally {
                isAuthenticating = false;

                if (button) {
                    button.disabled = false;
                    button.textContent = "Sign In";
                }
            }
        }
    );

    // ========================================================
    // CUSTOMER ORDER HISTORY
    // ========================================================

    function getOrderHistoryContainer() {
        let container = $("customerOrderHistory");

        if (container) return container;

        const profile = $("customerProfile");

        if (!profile) return null;

        container = document.createElement("section");
        container.id = "customerOrderHistory";
        container.className = "customer-order-history";

        container.innerHTML = `
            <div class="customer-orders-heading">
                <h3>My Orders</h3>
                <p>View your previous JUSTMI purchases and order status.</p>
            </div>

            <div id="customerOrdersList">
                <p>Loading your orders...</p>
            </div>
        `;

        const logoutButton = $("accountLogout");

        if (logoutButton) {
            profile.insertBefore(container, logoutButton);
        } else {
            profile.appendChild(container);
        }

        return container;
    }

    function formatMoney(value) {
        return new Intl.NumberFormat("en-NG", {
            style: "currency",
            currency: "NGN",
            maximumFractionDigits: 0
        }).format(Number(value) || 0);
    }

    function formatOrderDate(value) {
        if (!value) return "-";

        const date = new Date(value);

        if (Number.isNaN(date.getTime())) return "-";

        return new Intl.DateTimeFormat("en-NG", {
            dateStyle: "medium",
            timeZone: "Africa/Lagos"
        }).format(date);
    }

    async function loadCustomerOrders() {
        const container = getOrderHistoryContainer();
        const list = $("customerOrdersList");

        if (!container || !list) return;

        if (!customerToken) {
            list.innerHTML =
                "<p>Please sign in again to view your orders.</p>";
            return;
        }

        list.innerHTML = "<p>Loading your orders...</p>";

        try {
            const data = await apiRequest(
                `${ORDERS_API}/my-orders`,
                {
                    method: "GET",
                    headers: authHeaders()
                }
            );

            const orders = Array.isArray(data)
                ? data
                : data.orders || data.data || [];

            if (!orders.length) {
                list.innerHTML = `
                    <div class="customer-orders-empty">
                        <h4>No orders yet</h4>
                        <p>Your completed purchases will appear here.</p>
                    </div>
                `;
                return;
            }

            list.innerHTML = orders.map(order => {
                const reference =
                    order.order_number ||
                    order.order_reference ||
                    `Order #${order.id}`;

                const status =
                    order.order_status ||
                    order.status ||
                    "Pending";

                const total =
                    order.total_amount ||
                    order.total ||
                    0;

                return `
                    <article class="customer-order-card">
                        <div class="customer-order-top">
                            <strong>${escapeHTML(reference)}</strong>
                            <span>${escapeHTML(status)}</span>
                        </div>

                        <p>
                            Order date:
                            ${escapeHTML(formatOrderDate(order.created_at || order.order_date))}
                        </p>

                        <p>
                            Total:
                            <strong>${formatMoney(total)}</strong>
                        </p>

                        <p>
                            Payment:
                            ${escapeHTML(order.payment_method || "Not specified")}
                        </p>
                    </article>
                `;
            }).join("");

        } catch (error) {
            console.error("Customer order history error:", error);

            list.innerHTML = `
                <div class="customer-orders-empty">
                    <p>${escapeHTML(error.message)}</p>
                    <button type="button"
                        class="secondary-button"
                        id="retryCustomerOrders">
                        Try Again
                    </button>
                </div>
            `;

            $("retryCustomerOrders")?.addEventListener(
                "click",
                loadCustomerOrders
            );
        }
    }

    // ========================================================
    // CUSTOMER LOGOUT
    // ========================================================

    $("accountLogout")?.addEventListener("click", () => {
        clearSession();

        $("customerLoginForm")?.reset();
        $("customerRegisterForm")?.reset();

        showLogin();

        showMessage(
            $("loginMessage"),
            "You have signed out successfully.",
            "success"
        );
    });

    // ========================================================
    // RESTORE CUSTOMER SESSION
    // ========================================================

    async function restoreSession() {
        if (!customerToken) {
            updateAccountDisplay();
            return;
        }

        try {
            const data = await apiRequest(
                `${AUTH_API}/me`,
                {
                    method: "GET",
                    headers: authHeaders()
                }
            );

            if (data.customer) {
                currentCustomer = data.customer;

                localStorage.setItem(
                    CUSTOMER_KEY,
                    JSON.stringify(currentCustomer)
                );

                updateAccountDisplay();
                prefillCheckout();
            }

        } catch (error) {
            console.error("Session restoration:", error);

            // Invalid or expired sessions are cleared by apiRequest.
            if (!customerToken) {
                clearSession();
            }
        }
    }

    // ========================================================
    // EXPOSE CUSTOMER SESSION TO STOREFRONT SCRIPT
    // ========================================================

    window.justmiCustomer = () => currentCustomer;

    window.justmiCustomerToken = () => customerToken;

    window.justmiRefreshOrders = loadCustomerOrders;

    // ========================================================
    // INITIALIZATION
    // ========================================================

    updateAccountDisplay();
    prefillCheckout();

    restoreSession();

    console.log("JUSTMI_LUXURIES customer authentication initialized.");

})();
