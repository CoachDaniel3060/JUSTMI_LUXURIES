
/* ============================================================
   JUSTMI LUXURIES — COMPLETE ADMIN DASHBOARD SCRIPT
   Dashboard: admin/dashboard.html
   Backend:   https://justmi-luxuries-backend.onrender.com
   Currency:  Nigerian Naira (NGN)
   Timezone:  Africa/Lagos

   Sections:
   Overview, Analytics, Business Tracker, Products, Categories,
   Orders, Customers, Messages, Reviews, Inventory, Records,
   Settings
============================================================ */

(() => {
    "use strict";

    const API_BASE = "https://justmi-luxuries-backend.onrender.com";
    const TOKEN_KEY = "justmi_admin_token";
    const ADMIN_KEY = "justmi_admin";
    const TIME_ZONE = "Africa/Lagos";

    const money = new Intl.NumberFormat("en-NG", {
        style: "currency",
        currency: "NGN",
        maximumFractionDigits: 2
    });

    const numbers = new Intl.NumberFormat("en-NG");

    const state = {
        products: [],
        categories: [],
        orders: [],
        customers: [],
        reviews: [],
        inventory: [],
        movements: [],
        conversations: [],
        activeConversation: null,
        selectedOrder: null,
        currentSection: "overview"
    };

    const $ = id => document.getElementById(id);

    // ========================================================
    // GENERAL HELPERS
    // ========================================================

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[char]);
    }

    function formatMoney(value) {
        return money.format(Number(value) || 0);
    }

    function formatNumber(value) {
        return numbers.format(Number(value) || 0);
    }

    function formatDate(value, includeTime = false) {
        if (!value) return "—";

        const date = new Date(value);

        if (Number.isNaN(date.getTime())) return "—";

        return new Intl.DateTimeFormat("en-NG", {
            dateStyle: "medium",
            ...(includeTime ? { timeStyle: "short" } : {}),
            timeZone: TIME_ZONE
        }).format(date);
    }

    function setText(id, value) {
        const element = $(id);
        if (element) element.textContent = value ?? "";
    }

    function setHTML(id, value) {
        const element = $(id);
        if (element) element.innerHTML = value ?? "";
    }

    function show(element) {
        if (element) element.hidden = false;
    }

    function hide(element) {
        if (element) element.hidden = true;
    }

    function showMessage(id, message, type = "info") {
        const element = $(id);
        if (!element) return;

        element.textContent = message;
        element.className = `message-box ${type}`;
        show(element);
    }

    function clearMessage(id) {
        const element = $(id);
        if (!element) return;

        element.textContent = "";
        element.className = "message-box";
    }

    function getArray(data, key) {
        return Array.isArray(data?.[key]) ? data[key] : [];
    }

    function badge(status) {
        const value = String(status || "unknown").toLowerCase();
        const safeClass = value.replace(/[^a-z0-9_-]/g, "");

        return `
            <span class="status-badge status-${escapeHTML(safeClass)}">
                ${escapeHTML(value.replace(/_/g, " "))}
            </span>
        `;
    }

    function emptyRow(colspan, message) {
        return `
            <tr>
                <td colspan="${colspan}" class="empty-state">
                    ${escapeHTML(message)}
                </td>
            </tr>
        `;
    }

    function adminInfo() {
        try {
            return JSON.parse(sessionStorage.getItem(ADMIN_KEY) || "{}");
        } catch {
            return {};
        }
    }

    function getErrorMessage(error) {
        return error?.message || "Something went wrong. Please try again.";
    }

    // ========================================================
    // API CONNECTION
    // ========================================================

    async function api(path, options = {}) {
        const headers = { ...(options.headers || {}) };
        const token = sessionStorage.getItem(TOKEN_KEY);

        if (token) {
            headers.Authorization = `Bearer ${token}`;
        }

        const isFormData =
            typeof FormData !== "undefined" &&
            options.body instanceof FormData;

        if (options.body !== undefined && !isFormData) {
            headers["Content-Type"] = "application/json";
        }

        let response;

        try {
            response = await fetch(`${API_BASE}${path}`, {
                ...options,
                headers
            });
        } catch (error) {
            console.error("Backend connection error:", error);

            throw new Error(
                "Cannot connect to the live backend. Please check your internet connection and try again."
            );
        }

        let data = {};

        try {
            data = await response.json();
        } catch {
            data = {};
        }

        if (response.status === 401) {
            logout();
            throw new Error(
                "Your login session has expired. Please log in again."
            );
        }

        if (!response.ok || data.success === false) {
            throw new Error(
                data.message ||
                data.error ||
                `Request failed. Server status: ${response.status}`
            );
        }

        return data;
    }

    // ========================================================
    // LOGIN AND ADMIN ACCOUNT
    // ========================================================

    function checkLogin() {
        if (!sessionStorage.getItem(TOKEN_KEY)) {
            window.location.href = "index.html";
            return false;
        }

        const admin = adminInfo();

        const name =
            admin.name ||
            admin.full_name ||
            "Administrator";

        const email = admin.email || "";

        setText("adminName", name);
        setText("adminEmail", email);
        setText("settingsAdminName", name);
        setText("settingsAdminEmail", email);

        return true;
    }

    function logout() {
        sessionStorage.removeItem(TOKEN_KEY);
        sessionStorage.removeItem(ADMIN_KEY);
        window.location.href = "index.html";
    }

    // ========================================================
    // NAVIGATION
    // ========================================================

    const sectionTitles = {
        overview: "Dashboard Overview",
        analytics: "Business Analytics",
        business: "Business Tracker",
        products: "Product Management",
        categories: "Category Management",
        orders: "Order Management",
        customers: "Customer Management",
        messages: "Customer Messages",
        reviews: "Review Management",
        inventory: "Inventory Management",
        records: "Business Records",
        settings: "Admin Settings"
    };

    function activateSection(name) {
        const target = $(name);

        if (!target) {
            console.error(`Dashboard section not found: ${name}`);
            return;
        }

        document.querySelectorAll(".admin-section").forEach(section => {
            section.classList.remove("active");
        });

        target.classList.add("active");

        document.querySelectorAll(".nav-item[data-section]").forEach(button => {
            button.classList.toggle(
                "active",
                button.dataset.section === name
            );
        });

        state.currentSection = name;

        setText("pageTitle", sectionTitles[name] || name);

        loadSection(name);
    }

    function loadSection(name) {
        const loaders = {
            overview: loadOverview,
            analytics: loadAnalytics,
            business: loadBusinessReport,
            products: loadProducts,
            categories: loadCategories,
            orders: loadOrders,
            customers: loadCustomers,
            messages: loadConversations,
            reviews: loadReviews,
            inventory: loadInventory,
            records: loadBusinessActivities
        };

        if (loaders[name]) {
            loaders[name]();
        }
    }

    // ========================================================
    // OVERVIEW
    // ========================================================

    async function loadOverview() {
        try {
            const [statsData, ordersData] = await Promise.all([
                api("/api/admin/stats"),
                api("/api/admin/orders")
            ]);

            const stats = statsData.stats || {};

            state.orders = getArray(ordersData, "orders");

            setText("productsStat", formatNumber(stats.products));
            setText("categoriesStat", formatNumber(stats.categories));
            setText("customersStat", formatNumber(stats.customers));
            setText("ordersStat", formatNumber(stats.orders));
            setText("reviewsStat", formatNumber(stats.reviews));
            setText("orderValueStat", formatMoney(stats.totalOrderValue));

            setText("apiStatus", "Connected");
            setText("databaseStatus", "Connected");

            renderRecentOrders();

        } catch (error) {
            console.error("Overview loading error:", error);

            setText("apiStatus", "Unavailable");
            setText("databaseStatus", "Check connection");

            const body = $("recentOrdersTableBody");

            if (body) {
                body.innerHTML = emptyRow(
                    6,
                    getErrorMessage(error)
                );
            }
        }
    }

    function renderRecentOrders() {
        const body = $("recentOrdersTableBody");
        if (!body) return;

        const recent = state.orders.slice(0, 5);

        body.innerHTML = recent.length
            ? recent.map(order => `
                <tr>
                    <td>${escapeHTML(order.order_number || order.id)}</td>
                    <td>${escapeHTML(order.customer_name || "Guest")}</td>
                    <td>${formatMoney(order.total_amount)}</td>
                    <td>${badge(order.payment_status)}</td>
                    <td>${badge(order.status)}</td>
                    <td>${formatDate(order.created_at)}</td>
                </tr>
            `).join("")
            : emptyRow(6, "No recent orders found.");
    }

    // ========================================================
    // ANALYTICS
    // ========================================================

    async function loadAnalytics() {
        try {
            const data = await api("/api/admin/analytics");
            const analytics = data.analytics || {};

            setText(
                "paidRevenueStat",
                formatMoney(analytics.paidRevenue)
            );

            setText(
                "pendingOrdersStat",
                formatNumber(analytics.pendingOrders)
            );

            setText(
                "averageOrderStat",
                formatMoney(analytics.averageOrderValue)
            );

            renderStatusAnalytics(
                "orderAnalytics",
                analytics.orderStatuses,
                "No order analytics available."
            );

            renderStatusAnalytics(
                "paymentAnalytics",
                analytics.paymentStatuses,
                "No payment analytics available."
            );

            const products = Array.isArray(analytics.topProducts)
                ? analytics.topProducts
                : [];

            const body = $("topProductsTableBody");

            if (body) {
                body.innerHTML = products.length
                    ? products.map(product => `
                        <tr>
                            <td>${escapeHTML(product.product_name || "Product")}</td>
                            <td>${formatNumber(product.units_sold)}</td>
                            <td>${formatMoney(product.sales_value)}</td>
                        </tr>
                    `).join("")
                    : emptyRow(3, "No product sales data available.");
            }

        } catch (error) {
            console.error("Analytics loading error:", error);

            showMessage(
                "analyticsMessage",
                getErrorMessage(error),
                "error"
            );
        }
    }

    function renderStatusAnalytics(elementId, values, emptyMessage) {
        const element = $(elementId);
        if (!element) return;

        const entries = Object.entries(values || {});

        if (!entries.length) {
            element.textContent = emptyMessage;
            return;
        }

        element.innerHTML = `
            <div class="analytics-status-list">
                ${entries.map(([name, total]) => `
                    <div class="analytics-status-item">
                        <span>${escapeHTML(name.replace(/_/g, " "))}</span>
                        <strong>${formatNumber(total)}</strong>
                    </div>
                `).join("")}
            </div>
        `;
    }

    // ========================================================
    // PRODUCTS
    // ========================================================

    async function loadProducts() {
        const body = $("productsTableBody");

        if (body) {
            body.innerHTML = emptyRow(7, "Loading products...");
        }

        try {
            const data = await api("/api/products/admin/all");

            state.products = getArray(data, "products");

            renderProducts();

            await loadProductCategories();

        } catch (error) {
            console.error("Products loading error:", error);

            if (body) {
                body.innerHTML = emptyRow(7, getErrorMessage(error));
            }

            showMessage(
                "productsMessage",
                getErrorMessage(error),
                "error"
            );
        }
    }

    function renderProducts() {
        const body = $("productsTableBody");
        if (!body) return;

        if (!state.products.length) {
            body.innerHTML = emptyRow(
                7,
                "No products have been added yet."
            );
            return;
        }

        body.innerHTML = state.products.map(product => `
            <tr>
                <td>
                    <div class="product-table-info">
                        ${
                            product.image_url
                                ? `<img
                                    src="${escapeHTML(product.image_url)}"
                                    alt="${escapeHTML(product.name)}"
                                    class="table-product-image"
                                >`
                                : `<div class="table-product-placeholder">JM</div>`
                        }

                        <strong>${escapeHTML(product.name)}</strong>
                    </div>
                </td>

                <td>${escapeHTML(product.category_name || "Uncategorised")}</td>
                <td>${formatMoney(product.price)}</td>
                <td>${formatNumber(product.stock_quantity)}</td>
                <td>${badge(product.is_active ? "active" : "inactive")}</td>
                <td>${product.is_featured ? "Yes" : "No"}</td>

                <td>
                    <div class="product-action-buttons">
                        <button
                            type="button"
                            class="btn btn-outline"
                            data-action="edit-product"
                            data-id="${escapeHTML(product.id)}"
                        >Edit</button>

                        <button
                            type="button"
                            class="btn btn-danger"
                            data-action="delete-product"
                            data-id="${escapeHTML(product.id)}"
                        >Delete</button>
                    </div>
                </td>
            </tr>
        `).join("");
    }

    async function loadProductCategories() {
        try {
            const data = await api("/api/categories");

            const categories = getArray(data, "categories");

            if (categories.length) {
                state.categories = categories;
            }

            const select = $("productCategory");
            if (!select) return;

            const currentValue = select.value;

            select.innerHTML = `
                <option value="">Select a category</option>
                ${categories.map(category => `
                    <option value="${escapeHTML(category.id)}">
                        ${escapeHTML(category.name)}
                    </option>
                `).join("")}
            `;

            if (currentValue) {
                select.value = currentValue;
            }

        } catch (error) {
            console.error("Product categories loading error:", error);
        }
    }

    function openProductForm() {
        resetProductForm();

        setText("productFormTitle", "Add New Product");

        show($("productForm"));

        $("productForm")?.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });

        $("productName")?.focus();
    }

    function resetProductForm() {
        $("productFormElement")?.reset();

        if ($("productId")) $("productId").value = "";
        if ($("productImageUrl")) $("productImageUrl").value = "";

        const preview = $("productImagePreview");

        if (preview?.dataset.objectUrl) {
            URL.revokeObjectURL(preview.dataset.objectUrl);
            delete preview.dataset.objectUrl;
        }

        if (preview) preview.removeAttribute("src");

        setText("productFormTitle", "Add New Product");
        setText("productImageStatus", "Choose an image to upload.");

        hide($("productImagePreviewContainer"));

        clearMessage("productFormMessage");
    }

    function cancelProductForm() {
        resetProductForm();
        hide($("productForm"));
    }

    function editProduct(id) {
        const product = state.products.find(
            item => String(item.id) === String(id)
        );

        if (!product) return;

        $("productId").value = product.id;
        $("productName").value = product.name || "";
        $("productPrice").value = product.price ?? "";
        $("productCategory").value = product.category_id || "";
        $("productStock").value = product.stock_quantity ?? 0;
        $("productDescription").value = product.description || "";

        if ($("productImageUrl")) {
            $("productImageUrl").value = product.image_url || "";
        }

        if ($("productFeatured")) {
            $("productFeatured").checked = Boolean(product.is_featured);
        }

        if ($("productActive")) {
            $("productActive").checked = Boolean(product.is_active);
        }

        if (product.image_url && $("productImagePreview")) {
            $("productImagePreview").src = product.image_url;
            show($("productImagePreviewContainer"));
        } else {
            hide($("productImagePreviewContainer"));
        }

        setText("productFormTitle", "Edit Product");

        clearMessage("productFormMessage");

        show($("productForm"));

        $("productForm")?.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });
    }

    async function uploadProductImage() {
        const file = $("productImageFile")?.files?.[0];

        if (!file) {
            return $("productImageUrl")?.value || "";
        }

        if (!file.type.startsWith("image/")) {
            throw new Error("Please select a valid image file.");
        }

        const formData = new FormData();

        formData.append("image", file);

        setText("productImageStatus", "Uploading image...");

        const result = await api("/api/products/upload-image", {
            method: "POST",
            body: formData
        });

        const imageUrl =
            result.image_url ||
            result.imageUrl ||
            result.url ||
            result.secure_url ||
            result.image?.url ||
            "";

        if (!imageUrl) {
            throw new Error(
                "The image upload did not return an image URL. Check the backend upload route."
            );
        }

        $("productImageUrl").value = imageUrl;

        setText(
            "productImageStatus",
            "Image uploaded successfully."
        );

        return imageUrl;
    }

    async function saveProduct(event) {
        event.preventDefault();

        const id = $("productId")?.value;

        try {
            const imageUrl = await uploadProductImage();

            const payload = {
                name: $("productName")?.value.trim(),
                description: $("productDescription")?.value.trim() || "",
                price: Number($("productPrice")?.value),
                category_id: $("productCategory")?.value || null,
                stock_quantity: Number($("productStock")?.value || 0),
                image_url: imageUrl,
                tag: "JUSTMI LUXURIES",
                sizes: ["One Size"],
                is_featured: Boolean($("productFeatured")?.checked),
                is_active: Boolean($("productActive")?.checked)
            };

            if (!payload.name) {
                throw new Error("Please enter a product name.");
            }

            if (!Number.isFinite(payload.price) || payload.price <= 0) {
                throw new Error("Please enter a valid product price.");
            }

            if (
                !Number.isSafeInteger(payload.stock_quantity) ||
                payload.stock_quantity < 0
            ) {
                throw new Error(
                    "Stock quantity must be zero or a positive whole number."
                );
            }

            if (!payload.category_id) {
                throw new Error("Please select a product category.");
            }

            await api(
                id
                    ? `/api/products/${encodeURIComponent(id)}`
                    : "/api/products",
                {
                    method: id ? "PUT" : "POST",
                    body: JSON.stringify(payload)
                }
            );

            showMessage(
                "productFormMessage",
                id
                    ? "Product updated successfully."
                    : "Product added successfully.",
                "success"
            );

            await loadProducts();
            await loadOverview();

            resetProductForm();
            hide($("productForm"));

        } catch (error) {
            console.error("Saving product error:", error);

            showMessage(
                "productFormMessage",
                getErrorMessage(error),
                "error"
            );
        }
    }

    async function deleteProduct(id) {
        if (!confirm("Are you sure you want to delete this product?")) {
            return;
        }

        try {
            await api(
                `/api/products/${encodeURIComponent(id)}`,
                { method: "DELETE" }
            );

            await loadProducts();
            await loadOverview();

            showMessage(
                "productsMessage",
                "Product deleted successfully.",
                "success"
            );

        } catch (error) {
            showMessage(
                "productsMessage",
                getErrorMessage(error),
                "error"
            );
        }
    }

    function previewProductImage() {
        const file = $("productImageFile")?.files?.[0];

        if (!file) return;

        if (!file.type.startsWith("image/")) {
            showMessage(
                "productFormMessage",
                "Please select a valid image file.",
                "error"
            );
            return;
        }

        const preview = $("productImagePreview");

        if (preview) {
            if (preview.dataset.objectUrl) {
                URL.revokeObjectURL(preview.dataset.objectUrl);
            }

            const objectUrl = URL.createObjectURL(file);

            preview.src = objectUrl;
            preview.dataset.objectUrl = objectUrl;

            show($("productImagePreviewContainer"));
        }

        setText("productImageStatus", file.name);
        clearMessage("productFormMessage");
    }

    // ========================================================
    // CATEGORIES
    // ========================================================

    async function loadCategories() {
        const body = $("categoryTableBody");

        if (body) {
            body.innerHTML = emptyRow(3, "Loading categories...");
        }

        try {
            const data = await api("/api/categories/admin/all");

            state.categories = getArray(data, "categories");

            renderCategories();

            await loadProductCategories();

        } catch (error) {
            console.error("Categories loading error:", error);

            if (body) {
                body.innerHTML = emptyRow(3, getErrorMessage(error));
            }

            showMessage(
                "categoryMessage",
                getErrorMessage(error),
                "error"
            );
        }
    }

    function renderCategories() {
        const body = $("categoryTableBody");
        if (!body) return;

        body.innerHTML = state.categories.length
            ? state.categories.map(category => `
                <tr>
                    <td>${escapeHTML(category.name)}</td>
                    <td>${formatNumber(category.product_count)}</td>

                    <td>
                        <button
                            type="button"
                            class="btn btn-outline"
                            data-action="edit-category"
                            data-id="${escapeHTML(category.id)}"
                        >Edit</button>

                        <button
                            type="button"
                            class="btn btn-danger"
                            data-action="delete-category"
                            data-id="${escapeHTML(category.id)}"
                        >Delete</button>
                    </td>
                </tr>
            `).join("")
            : emptyRow(3, "No categories have been added yet.");
    }

    function resetCategoryForm() {
        $("categoryForm")?.reset();

        if ($("categoryId")) $("categoryId").value = "";

        setText("categoryFormTitle", "Add Category");
        setText("categorySubmitBtn", "Save Category");

        hide($("cancelCategoryEdit"));

        clearMessage("categoryMessage");
    }

    function editCategory(id) {
        const category = state.categories.find(
            item => String(item.id) === String(id)
        );

        if (!category) return;

        $("categoryId").value = category.id;
        $("categoryName").value = category.name || "";

        setText("categoryFormTitle", "Edit Category");
        setText("categorySubmitBtn", "Save Changes");

        show($("cancelCategoryEdit"));

        $("categoryName")?.focus();
    }

    async function saveCategory(event) {
        event.preventDefault();

        const id = $("categoryId")?.value;
        const name = $("categoryName")?.value.trim();

        if (!name) {
            showMessage(
                "categoryMessage",
                "Enter a category name.",
                "error"
            );
            return;
        }

        try {
            await api(
                id
                    ? `/api/categories/${encodeURIComponent(id)}`
                    : "/api/categories",
                {
                    method: id ? "PUT" : "POST",
                    body: JSON.stringify({ name })
                }
            );

            resetCategoryForm();

            await loadCategories();
            await loadProducts();
            await loadOverview();

            showMessage(
                "categoryMessage",
                "Category saved successfully.",
                "success"
            );

        } catch (error) {
            showMessage(
                "categoryMessage",
                getErrorMessage(error),
                "error"
            );
        }
    }

    async function deleteCategory(id) {
        if (!confirm(
            "Delete this category? Categories containing products cannot be deleted."
        )) {
            return;
        }

        try {
            await api(
                `/api/categories/${encodeURIComponent(id)}`,
                { method: "DELETE" }
            );

            await loadCategories();
            await loadOverview();

            showMessage(
                "categoryMessage",
                "Category deleted successfully.",
                "success"
            );

        } catch (error) {
            showMessage(
                "categoryMessage",
                getErrorMessage(error),
                "error"
            );
        }
    }

    // ========================================================
    // ORDERS
    // ========================================================

    async function loadOrders() {
        const body = $("ordersTableBody");

        if (body) {
            body.innerHTML = emptyRow(7, "Loading orders...");
        }

        try {
            const data = await api("/api/admin/orders");

            state.orders = getArray(data, "orders");

            renderOrders();

        } catch (error) {
            console.error("Orders loading error:", error);

            if (body) {
                body.innerHTML = emptyRow(7, getErrorMessage(error));
            }

            showMessage(
                "ordersMessage",
                getErrorMessage(error),
                "error"
            );
        }
    }

    function renderOrders() {
        const body = $("ordersTableBody");
        if (!body) return;

        body.innerHTML = state.orders.length
            ? state.orders.map(order => `
                <tr>
                    <td>${escapeHTML(order.order_number || order.id)}</td>
                    <td>${escapeHTML(order.customer_name || "Guest")}</td>
                    <td>${formatMoney(order.total_amount)}</td>
                    <td>${badge(order.payment_status)}</td>
                    <td>${badge(order.status)}</td>
                    <td>${formatDate(order.created_at)}</td>

                    <td>
                        <button
                            type="button"
                            class="btn btn-outline"
                            data-action="view-order"
                            data-id="${escapeHTML(order.id)}"
                        >View</button>
                    </td>
                </tr>
            `).join("")
            : emptyRow(7, "No orders found.");
    }

    async function viewOrder(id) {
        try {
            const data = await api(
                `/api/admin/orders/${encodeURIComponent(id)}`
            );

            state.selectedOrder = data.order || null;

            const order = data.order || {};
            const items = getArray(data, "items");
            const history = getArray(data, "status_history");

            if ($("selectedOrderId")) {
                $("selectedOrderId").value = order.id || "";
            }

            if ($("orderStatusSelect")) {
                $("orderStatusSelect").value = order.status || "pending";
            }

            if ($("paymentStatusSelect")) {
                $("paymentStatusSelect").value =
                    order.payment_status || "pending";
            }

            if ($("trackingNumber")) {
                $("trackingNumber").value = order.tracking_number || "";
            }

            if ($("deliveryNote")) {
                $("deliveryNote").value = order.delivery_note || "";
            }

            setText(
                "orderDetailsSubtitle",
                `Order ${order.order_number || order.id || ""}`
            );

            setHTML("orderDetailsContent", `
                <div class="order-information">
                    <p><strong>Order Reference:</strong>
                        ${escapeHTML(order.order_number || order.id)}
                    </p>

                    <p><strong>Customer:</strong>
                        ${escapeHTML(order.customer_name || "Guest")}
                    </p>

                    <p><strong>Email:</strong>
                        ${escapeHTML(order.customer_email || "—")}
                    </p>

                    <p><strong>Phone:</strong>
                        ${escapeHTML(order.customer_phone || "—")}
                    </p>

                    <p><strong>Total:</strong>
                        ${formatMoney(order.total_amount)}
                    </p>

                    <p><strong>Order Date:</strong>
                        ${formatDate(order.created_at, true)}
                    </p>
                </div>

                <h4>Ordered Items</h4>

                <div class="order-items-list">
                    ${
                        items.length
                            ? items.map(item => `
                                <div class="order-item-row">
                                    <span>
                                        ${escapeHTML(item.product_name || "Product")}
                                        × ${formatNumber(item.quantity)}
                                    </span>

                                    <strong>
                                        ${formatMoney(item.subtotal ?? item.price)}
                                    </strong>
                                </div>
                            `).join("")
                            : "<p>No order items found.</p>"
                    }
                </div>

                <h4>Order Status History</h4>

                <div class="order-history-list">
                    ${
                        history.length
                            ? history.map(item => `
                                <p>
                                    ${escapeHTML(item.previous_status || "New")}
                                    →
                                    ${escapeHTML(item.new_status || "")}

                                    <small>
                                        ${formatDate(item.created_at, true)}
                                    </small>
                                </p>
                            `).join("")
                            : "<p>No status history available.</p>"
                    }
                </div>
            `);

            clearMessage("orderUpdateMessage");

            show($("orderDetailsPanel"));

            $("orderDetailsPanel")?.scrollIntoView({
                behavior: "smooth",
                block: "start"
            });

        } catch (error) {
            showMessage(
                "ordersMessage",
                getErrorMessage(error),
                "error"
            );
        }
    }

    async function updateOrder(event) {
        event.preventDefault();

        const id = $("selectedOrderId")?.value;

        if (!id) {
            showMessage(
                "orderUpdateMessage",
                "Select an order first.",
                "error"
            );
            return;
        }

        const payload = {
            status: $("orderStatusSelect")?.value,
            payment_status: $("paymentStatusSelect")?.value,
            tracking_number: $("trackingNumber")?.value || "",
            delivery_note: $("deliveryNote")?.value || ""
        };

        try {
            await api(
                `/api/admin/orders/${encodeURIComponent(id)}`,
                {
                    method: "PATCH",
                    body: JSON.stringify(payload)
                }
            );

            showMessage(
                "orderUpdateMessage",
                "Order updated successfully.",
                "success"
            );

            await loadOrders();
            await loadOverview();
            await viewOrder(id);

        } catch (error) {
            showMessage(
                "orderUpdateMessage",
                getErrorMessage(error),
                "error"
            );
        }
    }

    // ========================================================
    // CUSTOMERS
    // ========================================================

    async function loadCustomers() {
        const body = $("customersTableBody");

        if (!body) {
            console.error(
                "customersTableBody was not found in dashboard.html."
            );
            return;
        }

        body.innerHTML = emptyRow(
            6,
            "Loading registered customers..."
        );

        clearMessage("customersMessage");

        try {
            const data = await api("/api/admin/customers");

            if (!Array.isArray(data.customers)) {
                throw new Error(
                    "The customers API did not return a valid customer list."
                );
            }

            state.customers = data.customers;

            renderCustomers();

            console.log(
                `JUSTMI LUXURIES: ${state.customers.length} registered customers loaded.`
            );

        } catch (error) {
            console.error("Customers loading error:", error);

            body.innerHTML = emptyRow(
                6,
                getErrorMessage(error)
            );

            showMessage(
                "customersMessage",
                getErrorMessage(error),
                "error"
            );
        }
    }

    function renderCustomers() {
        const body = $("customersTableBody");

        if (!body) return;

        if (!state.customers.length) {
            body.innerHTML = emptyRow(
                6,
                "No registered customers found."
            );
            return;
        }

        body.innerHTML = state.customers.map(customer => `
            <tr>
                <td>${escapeHTML(customer.full_name || "Unnamed Customer")}</td>
                <td>${escapeHTML(customer.email || "—")}</td>
                <td>${escapeHTML(customer.phone || "—")}</td>
                <td>${formatNumber(customer.total_orders || 0)}</td>
                <td>${formatMoney(customer.total_spent || 0)}</td>
                <td>${formatDate(customer.created_at)}</td>
            </tr>
        `).join("");
    }

    // ========================================================
    // REVIEWS AND TESTIMONIALS
    // ========================================================

    async function loadReviews() {
        const body = $("reviewsTableBody");

        if (body) {
            body.innerHTML = emptyRow(7, "Loading reviews...");
        }

        try {
            const data = await api("/api/admin/reviews");

            state.reviews = getArray(data, "reviews");

            renderReviews();

        } catch (error) {
            console.error("Reviews loading error:", error);

            if (body) {
                body.innerHTML = emptyRow(7, getErrorMessage(error));
            }

            showMessage(
                "reviewsMessage",
                getErrorMessage(error),
                "error"
            );
        }
    }

    function renderReviews() {
        const body = $("reviewsTableBody");
        if (!body) return;

        body.innerHTML = state.reviews.length
            ? state.reviews.map(review => `
                <tr>
                    <td>${escapeHTML(review.customer_name || "Customer")}</td>

                    <td>
                        ${escapeHTML(
                            review.product_name ||
                            (review.review_type === "testimonial"
                                ? "Store testimonial"
                                : "—")
                        )}
                    </td>

                    <td>${formatNumber(review.rating)} / 5</td>
                    <td>${escapeHTML(review.comment || "")}</td>
                    <td>${badge(review.status)}</td>
                    <td>${formatDate(review.created_at)}</td>

                    <td>
                        <div class="review-action-buttons">
                            <select
                                data-review-status="${escapeHTML(review.id)}"
                                aria-label="Review status"
                            >
                                <option value="pending"
                                    ${review.status === "pending" ? "selected" : ""}
                                >Pending</option>

                                <option value="approved"
                                    ${review.status === "approved" ? "selected" : ""}
                                >Approved</option>

                                <option value="rejected"
                                    ${review.status === "rejected" ? "selected" : ""}
                                >Rejected</option>
                            </select>

                            <button
                                type="button"
                                class="btn btn-outline"
                                data-action="update-review"
                                data-id="${escapeHTML(review.id)}"
                            >Save</button>

                            <button
                                type="button"
                                class="btn btn-danger"
                                data-action="delete-review"
                                data-id="${escapeHTML(review.id)}"
                            >Delete</button>
                        </div>
                    </td>
                </tr>
            `).join("")
            : emptyRow(7, "No reviews or testimonials found.");
    }

    async function updateReview(id) {
        const select = document.querySelector(
            `[data-review-status="${CSS.escape(String(id))}"]`
        );

        if (!select) return;

        try {
            await api(
                `/api/admin/reviews/${encodeURIComponent(id)}/status`,
                {
                    method: "PATCH",
                    body: JSON.stringify({ status: select.value })
                }
            );

            await loadReviews();

            showMessage(
                "reviewsMessage",
                "Review status updated successfully.",
                "success"
            );

        } catch (error) {
            showMessage(
                "reviewsMessage",
                getErrorMessage(error),
                "error"
            );
        }
    }

    async function deleteReview(id) {
        if (!confirm(
            "Are you sure you want to delete this review or testimonial?"
        )) {
            return;
        }

        try {
            await api(
                `/api/admin/reviews/${encodeURIComponent(id)}`,
                { method: "DELETE" }
            );

            await loadReviews();
            await loadOverview();

            showMessage(
                "reviewsMessage",
                "Review deleted successfully.",
                "success"
            );

        } catch (error) {
            showMessage(
                "reviewsMessage",
                getErrorMessage(error),
                "error"
            );
        }
    }

    // ========================================================
    // INVENTORY
    // ========================================================

    async function loadInventory() {
        const body = $("inventoryTableBody");

        if (body) {
            body.innerHTML = emptyRow(5, "Loading inventory...");
        }

        try {
            const [inventoryData, movementData] = await Promise.all([
                api("/api/admin/inventory"),
                api("/api/admin/inventory/movements")
            ]);

            state.inventory = getArray(inventoryData, "inventory");
            state.movements = getArray(movementData, "movements");

            const summary = inventoryData.summary || {};

            setText(
                "inventoryProductsStat",
                formatNumber(
                    summary.total_products ?? state.inventory.length
                )
            );

            setText(
                "lowStockStat",
                formatNumber(summary.low_stock)
            );

            setText(
                "outOfStockStat",
                formatNumber(summary.out_of_stock)
            );

            renderInventory();
            renderInventoryMovements();

        } catch (error) {
            console.error("Inventory loading error:", error);

            if (body) {
                body.innerHTML = emptyRow(5, getErrorMessage(error));
            }

            showMessage(
                "inventoryMessage",
                getErrorMessage(error),
                "error"
            );
        }
    }

    function renderInventory() {
        const body = $("inventoryTableBody");
        if (!body) return;

        body.innerHTML = state.inventory.length
            ? state.inventory.map(product => `
                <tr>
                    <td>${escapeHTML(product.name)}</td>
                    <td>${formatMoney(product.price)}</td>
                    <td>${formatNumber(product.stock_quantity)}</td>
                    <td>${badge(product.stock_status || "available")}</td>

                    <td>
                        <button
                            type="button"
                            class="btn btn-outline"
                            data-action="adjust-stock"
                            data-id="${escapeHTML(product.id)}"
                        >Adjust Stock</button>
                    </td>
                </tr>
            `).join("")
            : emptyRow(5, "No inventory products found.");
    }

    function renderInventoryMovements() {
        const body = $("inventoryMovementsTableBody");
        if (!body) return;

        body.innerHTML = state.movements.length
            ? state.movements.map(movement => `
                <tr>
                    <td>${escapeHTML(movement.product_name || "Product")}</td>
                    <td>${escapeHTML(movement.movement_type || "Adjustment")}</td>
                    <td>${formatNumber(movement.quantity_change)}</td>
                    <td>${escapeHTML(movement.admin_name || movement.order_number || "System")}</td>
                    <td>${formatDate(movement.created_at, true)}</td>
                </tr>
            `).join("")
            : emptyRow(5, "No inventory movements recorded.");
    }

    function openStockAdjustment(id) {
        const product = state.inventory.find(
            item => String(item.id) === String(id)
        );

        if (!product) return;

        $("stockAdjustmentProductId").value = product.id;

        setText(
            "stockAdjustmentProductName",
            `${product.name} — Current stock: ${formatNumber(product.stock_quantity)}`
        );

        $("stockAdjustmentQuantity").value = "";
        $("stockAdjustmentNote").value = "";

        clearMessage("stockAdjustmentMessage");

        show($("stockAdjustmentPanel"));

        $("stockAdjustmentPanel")?.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });
    }

    async function adjustStock(event) {
        event.preventDefault();

        const id = $("stockAdjustmentProductId")?.value;
        const quantityChange = Number(
            $("stockAdjustmentQuantity")?.value
        );

        const note = $("stockAdjustmentNote")?.value.trim();

        if (!id) {
            showMessage(
                "stockAdjustmentMessage",
                "Select a product first.",
                "error"
            );
            return;
        }

        if (
            !Number.isSafeInteger(quantityChange) ||
            quantityChange === 0
        ) {
            showMessage(
                "stockAdjustmentMessage",
                "Enter a non-zero whole number. Use a positive number to add stock or a negative number to remove stock.",
                "error"
            );
            return;
        }

        if (!note) {
            showMessage(
                "stockAdjustmentMessage",
                "Enter a reason for this adjustment.",
                "error"
            );
            return;
        }

        try {
            await api(
                `/api/admin/inventory/${encodeURIComponent(id)}/adjust`,
                {
                    method: "POST",
                    body: JSON.stringify({
                        quantity_change: quantityChange,
                        note
                    })
                }
            );

            showMessage(
                "stockAdjustmentMessage",
                "Stock updated successfully.",
                "success"
            );

            await loadInventory();
            await loadProducts();

        } catch (error) {
            showMessage(
                "stockAdjustmentMessage",
                getErrorMessage(error),
                "error"
            );
        }
    }

    // ========================================================
    // CUSTOMER MESSAGES
    // ========================================================

    async function loadConversations() {
        const container = $("conversationsList");

        if (container) {
            container.innerHTML =
                "<p class='empty-state'>Loading customer conversations...</p>";
        }

        try {
            const data = await api(
                "/api/admin/messages/conversations"
            );

            state.conversations = getArray(data, "conversations");

            renderConversations();

        } catch (error) {
            console.error("Messages loading error:", error);

            if (container) {
                container.textContent = getErrorMessage(error);
            }

            showMessage(
                "messagesMessage",
                getErrorMessage(error),
                "error"
            );
        }
    }

    function renderConversations() {
        const container = $("conversationsList");
        if (!container) return;

        if (!state.conversations.length) {
            container.innerHTML =
                "<p class='empty-state'>No customer conversations yet.</p>";
            return;
        }

        container.innerHTML = state.conversations.map(conversation => `
            <button
                type="button"
                class="conversation-item"
                data-action="open-conversation"
                data-id="${escapeHTML(conversation.id)}"
            >
                <strong>
                    ${escapeHTML(conversation.customer_name || "Customer")}
                </strong>

                <span>
                    ${escapeHTML(conversation.last_message || "No messages yet")}
                </span>

                <small>
                    ${formatDate(conversation.last_message_at, true)}
                </small>

                ${
                    Number(conversation.unread_count) > 0
                        ? `<span class="unread-count">
                            ${formatNumber(conversation.unread_count)}
                          </span>`
                        : ""
                }

                ${badge(conversation.status)}
            </button>
        `).join("");
    }

    async function openConversation(id) {
        try {
            const data = await api(
                `/api/admin/messages/conversations/${encodeURIComponent(id)}/messages`
            );

            state.activeConversation = data.conversation || null;

            const conversation = state.activeConversation || {};

            setText(
                "conversationCustomerName",
                conversation.customer_name || "Customer"
            );

            setText(
                "conversationCustomerContact",
                conversation.customer_email ||
                conversation.customer_phone ||
                ""
            );

            const statusButton = $("conversationStatusButton");

            if (statusButton) {
                statusButton.textContent =
                    conversation.status === "open"
                        ? "Close Conversation"
                        : "Reopen Conversation";

                show(statusButton);
            }

            const replyForm = $("adminReplyForm");

            if (replyForm) {
                if (conversation.status === "open") {
                    show(replyForm);
                } else {
                    hide(replyForm);
                }
            }

            renderConversationMessages(
                getArray(data, "messages")
            );

            await loadConversations();

        } catch (error) {
            console.error("Opening conversation error:", error);

            showMessage(
                "messagesMessage",
                getErrorMessage(error),
                "error"
            );
        }
    }

    function renderConversationMessages(messages) {
        const container = $("conversationMessages");
        if (!container) return;

        container.innerHTML = messages.length
            ? messages.map(message => `
                <div class="message-bubble ${
                    message.sender_type === "admin"
                        ? "admin-message"
                        : "customer-message"
                }">
                    <p>${escapeHTML(message.message)}</p>

                    <small>
                        ${escapeHTML(message.sender_type || "customer")}
                        · ${formatDate(message.created_at, true)}
                    </small>
                </div>
            `).join("")
            : "<p class='empty-state'>No messages in this conversation.</p>";

        container.scrollTop = container.scrollHeight;
    }

    async function sendAdminReply(event) {
        event.preventDefault();

        const conversation = state.activeConversation;

        if (!conversation) {
            showMessage(
                "messagesMessage",
                "Select a conversation first.",
                "error"
            );
            return;
        }

        if (conversation.status !== "open") {
            showMessage(
                "messagesMessage",
                "This conversation is closed. Reopen it before replying.",
                "error"
            );
            return;
        }

        const message = $("adminReplyMessage")?.value.trim();

        if (!message) {
            showMessage(
                "messagesMessage",
                "Enter a message before sending.",
                "error"
            );
            return;
        }

        if (message.length > 4000) {
            showMessage(
                "messagesMessage",
                "Your message cannot exceed 4,000 characters.",
                "error"
            );
            return;
        }

        try {
            await api(
                `/api/admin/messages/conversations/${encodeURIComponent(conversation.id)}/reply`,
                {
                    method: "POST",
                    body: JSON.stringify({ message })
                }
            );

            $("adminReplyMessage").value = "";

            await openConversation(conversation.id);

            showMessage(
                "messagesMessage",
                "Reply sent successfully.",
                "success"
            );

        } catch (error) {
            showMessage(
                "messagesMessage",
                getErrorMessage(error),
                "error"
            );
        }
    }

    async function toggleConversationStatus() {
        const conversation = state.activeConversation;

        if (!conversation) {
            showMessage(
                "messagesMessage",
                "Select a conversation first.",
                "error"
            );
            return;
        }

        const newStatus =
            conversation.status === "open" ? "closed" : "open";

        try {
            await api(
                `/api/admin/messages/conversations/${encodeURIComponent(conversation.id)}/status`,
                {
                    method: "PATCH",
                    body: JSON.stringify({ status: newStatus })
                }
            );

            await openConversation(conversation.id);

            showMessage(
                "messagesMessage",
                `Conversation ${newStatus === "open" ? "reopened" : "closed"} successfully.`,
                "success"
            );

        } catch (error) {
            showMessage(
                "messagesMessage",
                getErrorMessage(error),
                "error"
            );
        }
    }

    // ========================================================
    // BUSINESS REPORTS
    // ========================================================

    async function loadBusinessReport() {
        const period = $("businessPeriod")?.value || "monthly";
        const query = `?period=${encodeURIComponent(period)}`;

        try {
            const [
                summaryData,
                salesData,
                productsData,
                paymentsData
            ] = await Promise.all([
                api(`/api/admin/business-reports/summary${query}`),
                api(`/api/admin/business-reports/sales${query}`),
                api(`/api/admin/business-reports/products${query}`),
                api(`/api/admin/business-reports/payments${query}`)
            ]);

            renderBusinessReport({
                summary: summaryData.summary || {},
                sales: getArray(salesData, "sales"),
                products: getArray(productsData, "products"),
                payments: getArray(paymentsData, "payments")
            });

            clearMessage("businessMessage");

        } catch (error) {
            console.error("Business report loading error:", error);

            showMessage(
                "businessMessage",
                getErrorMessage(error),
                "error"
            );
        }
    }

    function renderBusinessReport(report) {
        const summary = report.summary || {};

        setText(
            "businessRevenue",
            formatMoney(summary.sales_revenue)
        );

        setText(
            "businessPaidRevenue",
            formatMoney(summary.paid_revenue)
        );

        setText(
            "businessOrders",
            formatNumber(summary.total_orders)
        );

        setText(
            "businessPaidOrders",
            formatNumber(summary.paid_orders)
        );

        setText(
            "businessPendingOrders",
            formatNumber(summary.pending_orders)
        );

        setText(
            "businessUnitsSold",
            formatNumber(summary.units_sold)
        );

        const salesElement = $("businessSalesList");

        if (salesElement) {
            salesElement.innerHTML = report.sales.length
                ? report.sales.map(sale => `
                    <div class="report-list-row">
                        <span>${formatDate(sale.sales_date)}</span>

                        <strong>
                            ${formatMoney(sale.sales_revenue)}
                        </strong>

                        <small>
                            ${formatNumber(sale.orders)} orders
                            · Paid ${formatMoney(sale.paid_revenue)}
                        </small>
                    </div>
                `).join("")
                : "<p class='empty-state'>No sales recorded for this period.</p>";
        }

        const paymentsElement = $("businessPaymentsList");

        if (paymentsElement) {
            paymentsElement.innerHTML = report.payments.length
                ? report.payments.map(payment => `
                    <div class="report-list-row">
                        <span>
                            ${escapeHTML(payment.payment_status || "Unknown")}
                        </span>

                        <strong>
                            ${formatMoney(payment.sales_revenue)}
                        </strong>

                        <small>
                            ${formatNumber(payment.order_count)} orders
                        </small>
                    </div>
                `).join("")
                : "<p class='empty-state'>No payment records found.</p>";
        }

        const productsBody = $("businessProductsTableBody");

        if (productsBody) {
            productsBody.innerHTML = report.products.length
                ? report.products.map(product => `
                    <tr>
                        <td>${escapeHTML(product.product_name || "Product")}</td>
                        <td>${formatNumber(product.units_sold)}</td>
                        <td>${formatMoney(product.sales_revenue)}</td>
                    </tr>
                `).join("")
                : emptyRow(3, "No product sales recorded.");
        }
    }

    // ========================================================
    // BUSINESS ACTIVITY RECORDS
    // ========================================================

    async function loadBusinessActivities() {
        const limit = Number($("recordsLimit")?.value || 100);

        try {
            const data = await api(
                `/api/admin/business-reports/activities?limit=${encodeURIComponent(limit)}`
            );

            const activities = getArray(data, "activities");
            const body = $("businessActivitiesTableBody");

            if (!body) return;

            body.innerHTML = activities.length
                ? activities.map(activity => `
                    <tr>
                        <td>${formatDate(activity.created_at, true)}</td>
                        <td>${escapeHTML(activity.admin_name || "Administrator")}</td>
                        <td>${escapeHTML(activity.description || "")}</td>
                        <td>${escapeHTML(activity.entity_type || activity.activity_type || "—")}</td>
                        <td>${escapeHTML(activity.entity_id || "—")}</td>
                    </tr>
                `).join("")
                : emptyRow(
                    5,
                    "No business activities have been recorded."
                );

            clearMessage("recordsMessage");

        } catch (error) {
            console.error("Business records loading error:", error);

            showMessage(
                "recordsMessage",
                getErrorMessage(error),
                "error"
            );
        }
    }

    // ========================================================
    // PRINT REPORTS
    // ========================================================

    function printElement(elementId, reportTitle) {
        const element = $(elementId);

        if (!element) {
            alert("The report area could not be found.");
            return;
        }

        const printWindow = window.open(
            "",
            "_blank",
            "width=1100,height=800"
        );

        if (!printWindow) {
            alert("Allow pop-ups in your browser to print reports.");
            return;
        }

        printWindow.document.write(`
            <!DOCTYPE html>
            <html lang="en">
            <head>
                <meta charset="UTF-8">

                <title>${escapeHTML(reportTitle)}</title>

                <style>
                    body {
                        font-family: Arial, sans-serif;
                        color: #222;
                        padding: 28px;
                    }

                    h1, h2, h3 {
                        color: #4b1828;
                    }

                    table {
                        width: 100%;
                        border-collapse: collapse;
                        margin: 15px 0;
                    }

                    th, td {
                        border: 1px solid #ddd;
                        padding: 9px;
                        text-align: left;
                    }

                    th {
                        background: #f3eee8;
                    }

                    img {
                        max-width: 65px;
                    }

                    button, select, input, textarea {
                        display: none !important;
                    }

                    .stat-card, .report-list-row {
                        padding: 10px;
                        border: 1px solid #ddd;
                        margin: 8px 0;
                    }

                    @media print {
                        body {
                            padding: 0;
                        }
                    }
                </style>
            </head>

            <body>
                <h1>JUSTMI LUXURIES</h1>
                <h2>${escapeHTML(reportTitle)}</h2>

                ${element.innerHTML}

                <hr>

                <p>
                    Printed:
                    ${escapeHTML(formatDate(new Date(), true))}
                </p>

                <p>POWERED BY FOCUS PROFESSIONALS</p>
            </body>
            </html>
        `);

        printWindow.document.close();
        printWindow.focus();

        printWindow.onload = () => {
            printWindow.print();
        };
    }

    // ========================================================
    // EVENT LISTENERS — NAVIGATION
    // ========================================================

    function setupNavigation() {
        document.querySelectorAll(".nav-item[data-section]").forEach(button => {
            button.addEventListener("click", () => {
                activateSection(button.dataset.section);
            });
        });

        document.querySelectorAll("[data-go-section]").forEach(button => {
            button.addEventListener("click", () => {
                activateSection(button.dataset.goSection);
            });
        });

        document.querySelectorAll("[data-refresh-section]").forEach(button => {
            button.addEventListener("click", () => {
                loadSection(button.dataset.refreshSection);
            });
        });

        document.querySelectorAll("[data-refresh-dashboard]").forEach(button => {
            button.addEventListener("click", loadOverview);
        });
    }

    // ========================================================
    // EVENT LISTENERS — FORMS
    // ========================================================

    function setupForms() {
        $("productFormElement")?.addEventListener(
            "submit",
            saveProduct
        );

        $("categoryForm")?.addEventListener(
            "submit",
            saveCategory
        );

        $("orderUpdateForm")?.addEventListener(
            "submit",
            updateOrder
        );

        $("stockAdjustmentForm")?.addEventListener(
            "submit",
            adjustStock
        );

        $("adminReplyForm")?.addEventListener(
            "submit",
            sendAdminReply
        );
    }

    // ========================================================
    // EVENT LISTENERS — BUTTONS
    // ========================================================

    function setupButtons() {
        $("logoutButton")?.addEventListener("click", logout);

        $("settingsLogoutButton")?.addEventListener(
            "click",
            logout
        );

        $("addProductButton")?.addEventListener(
            "click",
            openProductForm
        );

        $("cancelProductButton")?.addEventListener(
            "click",
            cancelProductForm
        );

        $("cancelCategoryEdit")?.addEventListener(
            "click",
            resetCategoryForm
        );

        $("cancelStockAdjustmentButton")?.addEventListener(
            "click",
            () => hide($("stockAdjustmentPanel"))
        );

        $("closeOrderDetailsButton")?.addEventListener(
            "click",
            () => hide($("orderDetailsPanel"))
        );

        $("conversationStatusButton")?.addEventListener(
            "click",
            toggleConversationStatus
        );

        $("businessPrintButton")?.addEventListener(
            "click",
            () => printElement(
                "businessReportPrintArea",
                "Business Performance Report"
            )
        );

        $("printRecordsButton")?.addEventListener(
            "click",
            () => printElement(
                "businessRecordsPrintArea",
                "Business Activity Records"
            )
        );

        $("loadBusinessReportButton")?.addEventListener(
            "click",
            loadBusinessReport
        );

        $("loadRecordsButton")?.addEventListener(
            "click",
            loadBusinessActivities
        );

        $("productImageFile")?.addEventListener(
            "change",
            previewProductImage
        );
    }

    // ========================================================
    // EVENT LISTENERS — TABLE AND LIST ACTIONS
    // ========================================================

    function setupTableActions() {
        document.addEventListener("click", event => {
            const button = event.target.closest("[data-action]");

            if (!button) return;

            const { action, id } = button.dataset;

            switch (action) {
                case "edit-product":
                    editProduct(id);
                    break;

                case "delete-product":
                    deleteProduct(id);
                    break;

                case "edit-category":
                    editCategory(id);
                    break;

                case "delete-category":
                    deleteCategory(id);
                    break;

                case "view-order":
                    viewOrder(id);
                    break;

                case "update-review":
                    updateReview(id);
                    break;

                case "delete-review":
                    deleteReview(id);
                    break;

                case "adjust-stock":
                    openStockAdjustment(id);
                    break;

                case "open-conversation":
                    openConversation(id);
                    break;

                default:
                    break;
            }
        });
    }

    // ========================================================
    // INITIALIZATION
    // ========================================================

    function initializeDashboard() {
        if (!checkLogin()) return;

        setupNavigation();
        setupForms();
        setupButtons();
        setupTableActions();

        setText(
            "currentYear",
            new Date().getFullYear()
        );

        const now = new Date();

        setText(
            "nigeriaDate",
            new Intl.DateTimeFormat("en-NG", {
                dateStyle: "full",
                timeZone: TIME_ZONE
            }).format(now)
        );

        setText(
            "nigeriaTime",
            new Intl.DateTimeFormat("en-NG", {
                timeStyle: "medium",
                timeZone: TIME_ZONE
            }).format(now)
        );

        activateSection("overview");
    }

    if (document.readyState === "loading") {
        document.addEventListener(
            "DOMContentLoaded",
            initializeDashboard,
            { once: true }
        );
    } else {
        initializeDashboard();
    }

})();
