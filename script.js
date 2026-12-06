
/* ============================================================
   JUSTMI_LUXURIES
   COMPLETE CUSTOMER STOREFRONT SCRIPT
   Backend: Node.js + Neon PostgreSQL
   Currency: Nigerian Naira
   Timezone: Africa/Lagos

   FEATURES:
   - Live products from backend
   - Product search and category filters
   - Stock availability checks
   - Product sizes
   - Shopping bag and quantity controls
   - Wishlist
   - Checkout and order submission
   - WhatsApp order confirmation
   - Public order tracking
   - Customer testimonials
   - Nigeria date and time
============================================================ */

(() => {
    "use strict";

    // ========================================================
    // CONFIGURATION
    // ========================================================

    const API_BASE = window.JUSTMI_API_BASE || "https://justmi-luxuries-backend.onrender.com/api";

    const PRODUCTS_API = `${API_BASE}/products`;
    const ORDERS_API = `${API_BASE}/orders`;
    const TESTIMONIALS_API = `${API_BASE}/testimonials`;

    const WHATSAPP_NUMBER = "2348129422499";

    const CURRENCY = "NGN";
    const TIME_ZONE = "Africa/Lagos";

    const CART_KEY = "justmiCart";
    const WISHLIST_KEY = "justmiWishlist";
    const ORDERS_KEY = "justmiOrders";

    const FALLBACK_IMAGE =
        "https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=900&q=85";

    // ========================================================
    // STATE
    // ========================================================

    let products = [];
    let cart = loadStorage(CART_KEY, []);
    let wishlist = loadStorage(WISHLIST_KEY, []);

    let activeFilter = "all";
    let searchTerm = "";

    let selectedProduct = null;
    let selectedOrder = null;

    let isSubmittingOrder = false;

    // ========================================================
    // HELPERS
    // ========================================================

    function $(id) {
        return document.getElementById(id);
    }

    function loadStorage(key, fallback) {
        try {
            const value = JSON.parse(localStorage.getItem(key));
            return Array.isArray(value) ? value : fallback;
        } catch {
            return fallback;
        }
    }

    function saveStorage(key, value) {
        localStorage.setItem(key, JSON.stringify(value));
    }

    function money(value) {
        return new Intl.NumberFormat("en-NG", {
            style: "currency",
            currency: CURRENCY,
            maximumFractionDigits: 0
        }).format(Number(value) || 0);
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

    function safeImage(url) {
        if (!url) return FALLBACK_IMAGE;

        try {
            const parsed = new URL(url, window.location.href);

            if (["http:", "https:"].includes(parsed.protocol)) {
                return parsed.href;
            }
        } catch {
            return FALLBACK_IMAGE;
        }

        return FALLBACK_IMAGE;
    }

    function normalizeText(value) {
        return String(value || "").trim().toLowerCase();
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
            throw new Error(
                data.message ||
                data.error ||
                `Request failed (${response.status})`
            );
        }

        return data;
    }

    function getCustomerToken() {
        if (typeof window.justmiCustomerToken === "function") {
            return window.justmiCustomerToken() || "";
        }

        return localStorage.getItem("justmiCustomerToken") || "";
    }

    function getCustomer() {
        if (typeof window.justmiCustomer === "function") {
            return window.justmiCustomer();
        }

        try {
            return JSON.parse(
                localStorage.getItem("justmiCustomer") || "null"
            );
        } catch {
            return null;
        }
    }

    function customerHeaders() {
        const token = getCustomerToken();

        return token
            ? { Authorization: `Bearer ${token}` }
            : {};
    }

    function normalizeProduct(product) {
        return {
            id: Number(product.id),
            name: product.name || "Untitled Product",
            description: product.description || "",
            price: Number(product.price) || 0,
            image: safeImage(product.image_url || product.image),
            tag: product.tag || "",
            sizes: Array.isArray(product.sizes)
                ? product.sizes
                : [],
            stock: Math.max(0, Number(product.stock_quantity) || 0),
            isActive: product.is_active !== false,
            categoryId: product.category_id,
            categoryName: product.category_name || "",
            categorySlug: normalizeText(product.category_slug),
            featured: Boolean(product.is_featured)
        };
    }

    function getProduct(productId) {
        return products.find(
            product => Number(product.id) === Number(productId)
        );
    }

    function getCartQuantity(productId) {
        return cart
            .filter(item => Number(item.product_id) === Number(productId))
            .reduce((total, item) => total + Number(item.quantity || 0), 0);
    }

    function getCartSubtotal() {
        return cart.reduce((total, item) => {
            return total + (Number(item.price) * Number(item.quantity));
        }, 0);
    }

    function getCartCount() {
        return cart.reduce(
            (total, item) => total + Number(item.quantity || 0),
            0
        );
    }

    function formatDate(dateValue) {
        if (!dateValue) return "-";

        const date = new Date(dateValue);

        if (Number.isNaN(date.getTime())) return "-";

        return new Intl.DateTimeFormat("en-NG", {
            dateStyle: "medium",
            timeZone: TIME_ZONE
        }).format(date);
    }

    function formatTime(dateValue) {
        if (!dateValue) return "-";

        const date = new Date(dateValue);

        if (Number.isNaN(date.getTime())) return "-";

        return new Intl.DateTimeFormat("en-NG", {
            hour: "numeric",
            minute: "2-digit",
            hour12: true,
            timeZone: TIME_ZONE
        }).format(date);
    }

    // ========================================================
    // NIGERIA DATE AND TIME
    // ========================================================

    function updateNigeriaClock() {
        const now = new Date();

        if ($("nigeriaDate")) {
            $("nigeriaDate").textContent =
                new Intl.DateTimeFormat("en-NG", {
                    weekday: "long",
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                    timeZone: TIME_ZONE
                }).format(now);
        }

        if ($("nigeriaTime")) {
            $("nigeriaTime").textContent =
                new Intl.DateTimeFormat("en-NG", {
                    hour: "numeric",
                    minute: "2-digit",
                    second: "2-digit",
                    hour12: true,
                    timeZone: TIME_ZONE
                }).format(now);
        }
    }

    updateNigeriaClock();
    setInterval(updateNigeriaClock, 1000);

    if ($("currentYear")) {
        $("currentYear").textContent =
            new Date().getFullYear();
    }

    // ========================================================
    // LOAD PRODUCTS
    // ========================================================

    async function loadProducts() {
        const grid = $("productGrid");

        if (grid) {
            grid.innerHTML =
                '<div class="empty-state"><p>Loading our collection...</p></div>';
        }

        try {
            const data = await apiRequest(PRODUCTS_API);

            const list = Array.isArray(data)
                ? data
                : data.products || data.data || [];

            products = list
                .map(normalizeProduct)
                .filter(product => product.isActive);

            renderProducts();
            renderWishlist();
            renderCart();

        } catch (error) {
            console.error("Product loading error:", error);

            if (grid) {
                grid.innerHTML = `
                    <div class="empty-state">
                        <h3>Our collection is temporarily unavailable</h3>
                        <p>${escapeHTML(error.message)}</p>
                        <button type="button" class="secondary-button"
                            onclick="location.reload()">
                            Try Again
                        </button>
                    </div>
                `;
            }

            if ($("productCount")) {
                $("productCount").textContent = "0 items";
            }
        }
    }

    // ========================================================
    // PRODUCT FILTERING
    // ========================================================

    function productMatchesFilter(product, filter) {
        if (filter === "all") return true;

        const category = normalizeText(product.categorySlug);
        const name = normalizeText(product.name);
        const tag = normalizeText(product.tag);

        if (filter === "women" || filter === "men") {
            return category.includes(filter) ||
                name.includes(filter) ||
                tag.includes(filter);
        }

        if (filter === "shoes") {
            return category.includes("shoe") ||
                name.includes("shoe") ||
                name.includes("heel");
        }

        if (filter === "bags") {
            return category.includes("bag") ||
                name.includes("bag");
        }

        if (filter === "accessories") {
            return category.includes("accessor") ||
                name.includes("accessor") ||
                category.includes("bag") ||
                category.includes("shoe");
        }

        return category === filter;
    }

    function getFilteredProducts() {
        return products.filter(product => {
            const matchesFilter =
                productMatchesFilter(product, activeFilter);

            const searchable = [
                product.name,
                product.description,
                product.categoryName,
                product.categorySlug,
                product.tag
            ].join(" ").toLowerCase();

            const matchesSearch =
                searchable.includes(searchTerm);

            return matchesFilter && matchesSearch;
        });
    }

    function renderProducts() {
        const grid = $("productGrid");
        if (!grid) return;

        const filtered = getFilteredProducts();

        if ($("productCount")) {
            $("productCount").textContent =
                `${filtered.length} ${filtered.length === 1 ? "item" : "items"}`;
        }

        if (!filtered.length) {
            grid.innerHTML = `
                <div class="empty-state">
                    <h3>No products found</h3>
                    <p>Try another search or category.</p>
                </div>
            `;
            return;
        }

        grid.innerHTML = filtered.map(product => {
            const saved = wishlist.includes(product.id);
            const outOfStock = product.stock <= 0;

            return `
                <article class="product-card">
                    <div class="product-image-wrap"
                        data-product="${product.id}">
                        <img
                            src="${escapeHTML(product.image)}"
                            alt="${escapeHTML(product.name)}"
                            loading="lazy"
                            onerror="this.src='${FALLBACK_IMAGE}'"
                        >

                        ${product.tag
                            ? `<span class="product-tag">${escapeHTML(product.tag)}</span>`
                            : ""}

                        <button type="button"
                            class="wishlist-button ${saved ? "active" : ""}"
                            data-wishlist="${product.id}"
                            aria-label="Save to wishlist">
                            ${saved ? "♥" : "♡"}
                        </button>
                    </div>

                    <div class="product-card-info">
                        <p class="product-category">
                            ${escapeHTML(product.categoryName)}
                        </p>

                        <h3>${escapeHTML(product.name)}</h3>

                        <p class="product-price">${money(product.price)}</p>

                        <p class="product-stock">
                            ${outOfStock
                                ? "Currently unavailable"
                                : `${product.stock} available`}
                        </p>

                        <button type="button"
                            class="primary-button product-view-button"
                            data-view-product="${product.id}">
                            ${outOfStock ? "View Details" : "View Product"}
                        </button>
                    </div>
                </article>
            `;
        }).join("");
    }

    // ========================================================
    // FILTER AND SEARCH EVENTS
    // ========================================================

    document.querySelectorAll("[data-filter]").forEach(button => {
        button.addEventListener("click", () => {
            activeFilter = button.dataset.filter || "all";

            document.querySelectorAll(".filter-button").forEach(item => {
                item.classList.toggle(
                    "active",
                    item.dataset.filter === activeFilter
                );
            });

            renderProducts();

            if (button.classList.contains("filter-link")) {
                document.querySelector("#shop")?.scrollIntoView({
                    behavior: "smooth"
                });
            }
        });
    });

    $("productSearch")?.addEventListener("input", event => {
        searchTerm = normalizeText(event.target.value);
        renderProducts();
    });

    // ========================================================
    // WISHLIST
    // ========================================================

    function toggleWishlist(productId) {
        productId = Number(productId);

        if (wishlist.includes(productId)) {
            wishlist = wishlist.filter(id => id !== productId);
        } else {
            wishlist.push(productId);
        }

        saveStorage(WISHLIST_KEY, wishlist);

        renderProducts();
        renderWishlist();
    }

    function renderWishlist() {
        const grid = $("wishlistGrid");
        if (!grid) return;

        const savedProducts = wishlist
            .map(id => getProduct(id))
            .filter(Boolean);

        if ($("wishlistCount")) {
            $("wishlistCount").textContent = savedProducts.length;
        }

        if ($("wishlistItemCount")) {
            $("wishlistItemCount").textContent = savedProducts.length;
        }

        if (!savedProducts.length) {
            grid.innerHTML = `
                <div class="empty-state">
                    <h3>Your wishlist is waiting</h3>
                    <p>Tap the heart on a product to save it here.</p>
                </div>
            `;
            return;
        }

        grid.innerHTML = savedProducts.map(product => `
            <article class="product-card">
                <div class="product-image-wrap">
                    <img src="${escapeHTML(product.image)}"
                        alt="${escapeHTML(product.name)}"
                        loading="lazy">
                </div>

                <div class="product-card-info">
                    <h3>${escapeHTML(product.name)}</h3>
                    <p class="product-price">${money(product.price)}</p>

                    <button type="button"
                        class="primary-button"
                        data-view-product="${product.id}">
                        View Product
                    </button>

                    <button type="button"
                        class="secondary-button"
                        data-wishlist="${product.id}">
                        Remove From Wishlist
                    </button>
                </div>
            </article>
        `).join("");
    }

    // ========================================================
    // PRODUCT MODAL
    // ========================================================

    function openProductModal(productId) {
        const product = getProduct(productId);
        if (!product) return;

        selectedProduct = product;

        if ($("modalProductImage")) {
            $("modalProductImage").src = product.image;
            $("modalProductImage").alt = product.name;
        }

        if ($("modalProductName")) {
            $("modalProductName").textContent = product.name;
        }

        if ($("modalProductPrice")) {
            $("modalProductPrice").textContent = money(product.price);
        }

        if ($("modalProductDescription")) {
            $("modalProductDescription").textContent =
                product.description;
        }

        const sizeSelect = $("modalSize");

        if (sizeSelect) {
            const sizes = product.sizes.length
                ? product.sizes
                : ["One Size"];

            sizeSelect.innerHTML = sizes.map(size => `
                <option value="${escapeHTML(size)}">
                    ${escapeHTML(size)}
                </option>
            `).join("");
        }

        if ($("modalAddToCart")) {
            $("modalAddToCart").disabled = product.stock <= 0;
            $("modalAddToCart").textContent =
                product.stock <= 0 ? "Out Of Stock" : "Add To Shopping Bag";
        }

        if ($("modalOrder")) {
            $("modalOrder").disabled = product.stock <= 0;
        }

        if ($("modalWishlistButton")) {
            $("modalWishlistButton").textContent =
                wishlist.includes(product.id)
                    ? "♥ Saved To Wishlist"
                    : "♡ Save To Wishlist";
        }

        if ($("productReviews")) {
            $("productReviews").innerHTML = `
                <p>Customer reviews will appear here when available.</p>
            `;
        }

        $("productModal")?.classList.add("active");
        document.body.classList.add("modal-open");
    }

    function closeProductModal() {
        $("productModal")?.classList.remove("active");
        document.body.classList.remove("modal-open");
        selectedProduct = null;
    }

    $("productModalClose")?.addEventListener(
        "click",
        closeProductModal
    );

    $("modalAddToCart")?.addEventListener("click", () => {
        if (!selectedProduct) return;

        const size = $("modalSize")?.value || "One Size";

        if (addToCart(selectedProduct, size)) {
            closeProductModal();
            openCart();
        }
    });

    $("modalOrder")?.addEventListener("click", () => {
        if (!selectedProduct) return;

        const size = $("modalSize")?.value || "One Size";

        if (addToCart(selectedProduct, size)) {
            closeProductModal();
            openCart();
            openCheckout();
        }
    });

    $("modalWishlistButton")?.addEventListener("click", () => {
        if (!selectedProduct) return;

        toggleWishlist(selectedProduct.id);

        $("modalWishlistButton").textContent =
            wishlist.includes(selectedProduct.id)
                ? "♥ Saved To Wishlist"
                : "♡ Save To Wishlist";
    });

    // ========================================================
    // SHOPPING BAG
    // ========================================================

    function addToCart(product, size) {
        const alreadyInCart = getCartQuantity(product.id);

        if (product.stock <= 0) {
            alert("Sorry, this product is currently out of stock.");
            return false;
        }

        if (alreadyInCart >= product.stock) {
            alert("You have reached the available stock quantity.");
            return false;
        }

        const existing = cart.find(item =>
            Number(item.product_id) === Number(product.id) &&
            String(item.size) === String(size)
        );

        if (existing) {
            if (alreadyInCart + 1 > product.stock) {
                alert("There is not enough stock for this quantity.");
                return false;
            }

            existing.quantity += 1;
        } else {
            cart.push({
                product_id: product.id,
                name: product.name,
                price: product.price,
                image: product.image,
                size: size,
                quantity: 1,
                stock: product.stock
            });
        }

        saveStorage(CART_KEY, cart);
        renderCart();

        return true;
    }

    function changeCartQuantity(productId, size, change) {
        const item = cart.find(entry =>
            Number(entry.product_id) === Number(productId) &&
            String(entry.size) === String(size)
        );

        if (!item) return;

        const product = getProduct(productId);
        const stock = product ? product.stock : Number(item.stock || 0);

        const totalForProduct = getCartQuantity(productId);

        if (change > 0 && totalForProduct >= stock) {
            alert("You have reached the available stock quantity.");
            return;
        }

        item.quantity += change;

        if (item.quantity <= 0) {
            cart = cart.filter(entry => entry !== item);
        }

        saveStorage(CART_KEY, cart);
        renderCart();
    }

    function removeCartItem(productId, size) {
        cart = cart.filter(item =>
            !(
                Number(item.product_id) === Number(productId) &&
                String(item.size) === String(size)
            )
        );

        saveStorage(CART_KEY, cart);
        renderCart();
    }

    function renderCart() {
        const container = $("cartItems");
        if (!container) return;

        if ($("cartCount")) {
            $("cartCount").textContent = getCartCount();
        }

        if ($("cartItemCount")) {
            $("cartItemCount").textContent =
                `${getCartCount()} ${getCartCount() === 1 ? "item" : "items"}`;
        }

        const subtotal = getCartSubtotal();

        if ($("cartSubtotal")) {
            $("cartSubtotal").textContent = money(subtotal);
        }

        if ($("cartTotal")) {
            $("cartTotal").textContent = money(subtotal);
        }

        if ($("cartDelivery")) {
            $("cartDelivery").textContent = "To be confirmed";
        }

        if (!cart.length) {
            container.innerHTML = `
                <div class="empty-state">
                    <h3>Your shopping bag is empty</h3>
                    <p>Discover something beautiful from our collection.</p>
                </div>
            `;
        } else {
            container.innerHTML = cart.map(item => `
                <div class="cart-item">
                    <img src="${escapeHTML(item.image)}"
                        alt="${escapeHTML(item.name)}">

                    <div class="cart-item-info">
                        <h4>${escapeHTML(item.name)}</h4>
                        <p>Size: ${escapeHTML(item.size)}</p>
                        <strong>${money(item.price)}</strong>

                        <div class="cart-quantity">
                            <button type="button"
                                data-cart-minus="${item.product_id}"
                                data-size="${escapeHTML(item.size)}">−</button>

                            <span>${item.quantity}</span>

                            <button type="button"
                                data-cart-plus="${item.product_id}"
                                data-size="${escapeHTML(item.size)}">+</button>

                            <button type="button"
                                class="cart-remove"
                                data-cart-remove="${item.product_id}"
                                data-size="${escapeHTML(item.size)}">
                                Remove
                            </button>
                        </div>
                    </div>
                </div>
            `).join("");
        }

        renderCheckoutSummary();
    }

    // ========================================================
    // CART DRAWER
    // ========================================================

    function openCart() {
        $("cartDrawer")?.classList.add("active");
        $("screenOverlay")?.classList.add("active");
    }

    function closeCart() {
        $("cartDrawer")?.classList.remove("active");
        $("screenOverlay")?.classList.remove("active");
    }

    $("headerCart")?.addEventListener("click", openCart);
    $("cartClose")?.addEventListener("click", closeCart);
    $("screenOverlay")?.addEventListener("click", closeCart);

    $("continueShopping")?.addEventListener("click", closeCart);

    // ========================================================
    // CHECKOUT SUMMARY
    // ========================================================

    function renderCheckoutSummary() {
        const itemsContainer = $("checkoutItems");
        if (!itemsContainer) return;

        if (!cart.length) {
            itemsContainer.innerHTML = "<p>Your bag is empty.</p>";
        } else {
            itemsContainer.innerHTML = cart.map(item => `
                <div class="summary-line">
                    <span>
                        ${escapeHTML(item.name)}
                        (${escapeHTML(item.size)}) × ${item.quantity}
                    </span>
                    <strong>${money(item.price * item.quantity)}</strong>
                </div>
            `).join("");
        }

        const subtotal = getCartSubtotal();

        if ($("checkoutSubtotal")) {
            $("checkoutSubtotal").textContent = money(subtotal);
        }

        if ($("checkoutTotal")) {
            $("checkoutTotal").textContent = money(subtotal);
        }

        if ($("checkoutDelivery")) {
            $("checkoutDelivery").textContent = "To be confirmed";
        }
    }

    // ========================================================
    // CHECKOUT MODAL
    // ========================================================

    function openCheckout() {
        if (!cart.length) {
            alert("Your shopping bag is empty.");
            return;
        }

        renderCheckoutSummary();
        closeCart();

        $("checkoutModal")?.classList.add("active");
        document.body.classList.add("modal-open");

        const customer = getCustomer();

        if (customer) {
            if ($("customerName")) {
                $("customerName").value =
                    customer.full_name || customer.name || "";
            }

            if ($("customerPhone")) {
                $("customerPhone").value = customer.phone || "";
            }

            if ($("customerEmail")) {
                $("customerEmail").value = customer.email || "";
            }
        }
    }

    function closeCheckout() {
        $("checkoutModal")?.classList.remove("active");
        document.body.classList.remove("modal-open");
    }

    $("checkoutButton")?.addEventListener("click", openCheckout);
    $("checkoutClose")?.addEventListener("click", closeCheckout);

    // ========================================================
    // STOCK VALIDATION BEFORE CHECKOUT
    // ========================================================

    function validateCartStock() {
        for (const item of cart) {
            const product = getProduct(item.product_id);

            if (!product) {
                return `${item.name} is no longer available.`;
            }

            if (product.stock <= 0) {
                return `${product.name} is out of stock.`;
            }

            if (getCartQuantity(product.id) > product.stock) {
                return `There is not enough stock for ${product.name}.`;
            }
        }

        return "";
    }

    // ========================================================
    // SUBMIT ORDER
    // ========================================================

    $("checkoutForm")?.addEventListener("submit", async event => {
        event.preventDefault();

        if (isSubmittingOrder) return;

        if (!cart.length) {
            alert("Your shopping bag is empty.");
            return;
        }

        const stockError = validateCartStock();

        if (stockError) {
            alert(stockError);
            await loadProducts();
            return;
        }

        const name = $("customerName")?.value.trim() || "";
        const phone = $("customerPhone")?.value.trim() || "";
        const email = $("customerEmail")?.value.trim() || "";
        const address = $("customerAddress")?.value.trim() || "";
        const city = $("customerCity")?.value.trim() || "";
        const payment = $("paymentMethod")?.value || "";
        const note = $("customerNote")?.value.trim() || "";

        if (!name || !phone || !address || !city || !payment) {
            alert("Please complete all required checkout fields.");
            return;
        }

        const submitButton =
            $("checkoutForm").querySelector('[type="submit"]');

        const originalButtonText =
            submitButton?.textContent || "Confirm Order";

        isSubmittingOrder = true;

        if (submitButton) {
            submitButton.disabled = true;
            submitButton.textContent = "Submitting Order...";
        }

        try {
            const payload = {
                customer_name: name,
                customer_phone: phone,
                customer_email: email,
                delivery_address: address,
                city: city,
                payment_method: payment,
                customer_note: note,

                // IMPORTANT: Preserve each product size.
                items: cart.map(item => ({
                    product_id: Number(item.product_id),
                    quantity: Number(item.quantity),
                    size: String(item.size || "One Size")
                }))
            };

            const data = await apiRequest(ORDERS_API, {
                method: "POST",
                headers: customerHeaders(),
                body: JSON.stringify(payload)
            });

            const order = data.order || data.data || data;

            const reference =
                order.order_number ||
                order.order_reference ||
                order.reference ||
                order.orderNumber;

            if (!reference) {
                throw new Error(
                    "The server did not return an order reference. Please check the orders section before trying again."
                );
            }

            const orderDate =
                order.created_at || order.order_date || new Date().toISOString();

            selectedOrder = {
                reference,
                date: orderDate,
                name,
                phone,
                email,
                address,
                city,
                payment,
                note,
                subtotal: getCartSubtotal(),
                items: cart.map(item => ({ ...item }))
            };

            const savedOrders = loadStorage(ORDERS_KEY, []);
            savedOrders.push(selectedOrder);
            saveStorage(ORDERS_KEY, savedOrders);

            if ($("orderReference")) {
                $("orderReference").textContent = reference;
            }

            if ($("orderDate")) {
                $("orderDate").textContent = formatDate(orderDate);
            }

            if ($("orderTime")) {
                $("orderTime").textContent = formatTime(orderDate);
            }

            cart = [];
            saveStorage(CART_KEY, cart);
            renderCart();

            closeCheckout();

            $("confirmationModal")?.classList.add("active");
            document.body.classList.add("modal-open");

            // Refresh product stock from the server.
            loadProducts();

        } catch (error) {
            console.error("Checkout error:", error);

            alert(
                `We could not submit your order.\n\n${error.message}\n\nPlease check your connection and try again.`
            );

        } finally {
            isSubmittingOrder = false;

            if (submitButton) {
                submitButton.disabled = false;
                submitButton.textContent = originalButtonText;
            }
        }
    });

    // ========================================================
    // WHATSAPP ORDER CONFIRMATION
    // ========================================================

    $("sendOrderWhatsApp")?.addEventListener("click", () => {
        if (!selectedOrder) return;

        const order = selectedOrder;

        const lines = [
            "*NEW JUSTMI_LUXURIES ORDER*",
            "",
            `Order Reference: ${order.reference}`,
            `Customer: ${order.name}`,
            `Phone: ${order.phone}`,
            `Email: ${order.email || "Not provided"}`,
            `Address: ${order.address}`,
            `City: ${order.city}`,
            `Payment Preference: ${order.payment}`,
            "",
            "*ORDER ITEMS*"
        ];

        order.items.forEach(item => {
            lines.push(
                `${item.name} | Size: ${item.size} | Qty: ${item.quantity} | ${money(item.price * item.quantity)}`
            );
        });

        lines.push(
            "",
            `Subtotal: ${money(order.subtotal)}`,
            "Delivery: To be confirmed",
            "",
            "Please confirm this order and advise on delivery."
        );

        const url =
            `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(lines.join("\n"))}`;

        window.open(url, "_blank", "noopener,noreferrer");
    });

    $("finishOrder")?.addEventListener("click", () => {
        $("confirmationModal")?.classList.remove("active");
        document.body.classList.remove("modal-open");

        selectedOrder = null;
    });

    // ========================================================
    // ORDER TRACKING
    // ========================================================

    const TRACKING_STAGES = [
        "Pending",
        "Confirmed",
        "Processing",
        "Shipped",
        "Delivered"
    ];

    function normalizeStatus(status) {
        return normalizeText(status)
            .replace(/_/g, " ")
            .replace(/-/g, " ");
    }

    function renderTrackingProgress(status) {
        const container = $("trackingProgressSteps");
        if (!container) return;

        const current = normalizeStatus(status);

        const aliases = {
            "pending confirmation": "pending",
            "confirmed": "confirmed",
            "processing": "processing",
            "shipped": "shipped",
            "in transit": "shipped",
            "delivered": "delivered"
        };

        const currentStage = aliases[current] || current;
        const currentIndex = TRACKING_STAGES.findIndex(
            stage => normalizeStatus(stage) === currentStage
        );

        container.innerHTML = TRACKING_STAGES.map((stage, index) => {
            const completed = currentIndex >= 0 && index <= currentIndex;

            return `
                <div class="tracking-step ${completed ? "completed" : ""}">
                    <span class="tracking-step-icon">
                        ${completed ? "✓" : index + 1}
                    </span>
                    <span>${stage}</span>
                </div>
            `;
        }).join("");
    }

    function renderTrackingHistory(history) {
        const container = $("trackingHistory");
        if (!container) return;

        if (!Array.isArray(history) || !history.length) {
            container.innerHTML =
                "<p>No additional order updates yet.</p>";
            return;
        }

        container.innerHTML = history.map(entry => `
            <div class="tracking-history-item">
                <strong>${escapeHTML(
                    entry.status || entry.order_status || "Order update"
                )}</strong>
                <p>${escapeHTML(entry.note || entry.description || "")}</p>
                <small>${escapeHTML(formatDate(entry.created_at || entry.updated_at))}</small>
            </div>
        `).join("");
    }

    function renderTrackingItems(items) {
        const container = $("trackingExtra");
        if (!container) return;

        if (!Array.isArray(items) || !items.length) {
            container.innerHTML = "";
            return;
        }

        container.innerHTML = `
            <h4>Items In This Order</h4>
            ${items.map(item => `
                <div class="summary-line">
                    <span>
                        ${escapeHTML(item.product_name || item.name || "Product")}
                        ${item.size ? ` — Size ${escapeHTML(item.size)}` : ""}
                        × ${Number(item.quantity || 1)}
                    </span>
                    <strong>${money(item.subtotal || item.unit_price || 0)}</strong>
                </div>
            `).join("")}
        `;
    }

    $("orderTrackingForm")?.addEventListener("submit", async event => {
        event.preventDefault();

        const reference =
            $("trackingOrderNumber")?.value.trim() || "";

        const phone =
            $("trackingPhone")?.value.trim() || "";

        const message = $("trackingMessage");
        const button = $("trackOrderButton");

        if (!reference || !phone) {
            showMessage(
                message,
                "Enter your order reference and checkout phone number."
            );
            return;
        }

        if (button) {
            button.disabled = true;
            button.textContent = "Searching...";
        }

        showMessage(message, "Looking up your order...");

        if ($("trackingResult")) {
            $("trackingResult").hidden = true;
        }

        try {
            const data = await apiRequest(`${ORDERS_API}/track`, {
                method: "POST",
                body: JSON.stringify({
                    order_number: reference,
                    order_reference: reference,
                    phone: phone,
                    customer_phone: phone
                })
            });

            const order = data.order || data.data || data;

            if ($("trackingResultTitle")) {
                $("trackingResultTitle").textContent =
                    "Your Order Details";
            }

            if ($("trackingResultReference")) {
                $("trackingResultReference").textContent =
                    order.order_number || order.order_reference || reference;
            }

            if ($("trackingStatus")) {
                $("trackingStatus").textContent =
                    order.order_status || order.status || "Pending";
            }

            if ($("trackingPaymentStatus")) {
                $("trackingPaymentStatus").textContent =
                    order.payment_status || "Awaiting confirmation";
            }

            if ($("trackingTotal")) {
                $("trackingTotal").textContent =
                    money(order.total_amount || order.total || 0);
            }

            if ($("trackingDate")) {
                $("trackingDate").textContent =
                    formatDate(order.created_at || order.order_date);
            }

            renderTrackingProgress(
                order.order_status || order.status || "Pending"
            );

            renderTrackingItems(order.items || order.order_items || []);

            renderTrackingHistory(
                order.history || order.status_history || []
            );

            $("trackingResult").hidden = false;

            showMessage(message, "Order found successfully.");

        } catch (error) {
            console.error("Order tracking error:", error);

            showMessage(
                message,
                error.message || "We could not find this order. Check your reference and phone number."
            );
        } finally {
            if (button) {
                button.disabled = false;
                button.textContent = "Track My Order";
            }
        }
    });

    // ========================================================
    // CUSTOMER TESTIMONIALS
    // ========================================================

    function renderTestimonials(list) {
        const grid = $("testimonialGrid");
        if (!grid) return;

        if (!Array.isArray(list) || !list.length) {
            grid.innerHTML = `
                <div class="empty-state">
                    <p>Be the first to share your JUSTMI experience.</p>
                </div>
            `;
            return;
        }

        grid.innerHTML = list.map(item => {
            const rating = Math.min(
                5,
                Math.max(1, Number(item.rating) || 5)
            );

            return `
                <article class="testimonial-card">
                    <div class="testimonial-stars">
                        ${"★".repeat(rating)}${"☆".repeat(5 - rating)}
                    </div>
                    <p>${escapeHTML(item.message || item.review || "")}</p>
                    <h4>${escapeHTML(item.customer_name || item.name || "JUSTMI Customer")}</h4>
                </article>
            `;
        }).join("");
    }

    async function loadTestimonials() {
        try {
            const data = await apiRequest(TESTIMONIALS_API);

            const list = Array.isArray(data)
                ? data
                : data.testimonials || data.data || [];

            renderTestimonials(list);

        } catch (error) {
            console.error("Testimonials loading error:", error);

            if ($("testimonialGrid")) {
                $("testimonialGrid").innerHTML = `
                    <div class="empty-state">
                        <p>Customer experiences will appear here.</p>
                    </div>
                `;
            }
        }
    }

    $("testimonialForm")?.addEventListener("submit", async event => {
        event.preventDefault();

        const name = $("testimonialName")?.value.trim() || "";
        const rating = Number($("testimonialRating")?.value || 5);
        const message = $("testimonialMessage")?.value.trim() || "";

        if (!name || !message) {
            alert("Please enter your name and experience.");
            return;
        }

        const button =
            $("testimonialForm").querySelector('[type="submit"]');

        const originalText =
            button?.textContent || "Submit Experience";

        if (button) {
            button.disabled = true;
            button.textContent = "Submitting...";
        }

        try {
            await apiRequest(TESTIMONIALS_API, {
                method: "POST",
                body: JSON.stringify({
                    customer_name: name,
                    name,
                    rating,
                    message
                })
            });

            $("testimonialForm").reset();

            alert(
                "Thank you for sharing your experience with JUSTMI_LUXURIES."
            );

            loadTestimonials();

        } catch (error) {
            console.error("Testimonial submission error:", error);
            alert(error.message || "Your experience could not be submitted.");
        } finally {
            if (button) {
                button.disabled = false;
                button.textContent = originalText;
            }
        }
    });

    // ========================================================
    // MOBILE NAVIGATION
    // ========================================================

    const menuToggle = $("menuToggle");
    const mobileMenu = $("mobileMenu");

    menuToggle?.addEventListener("click", () => {
        const isOpen = mobileMenu?.classList.toggle("active");

        menuToggle.setAttribute(
            "aria-expanded",
            String(Boolean(isOpen))
        );
    });

    mobileMenu?.querySelectorAll("a").forEach(link => {
        link.addEventListener("click", () => {
            mobileMenu.classList.remove("active");
            menuToggle?.setAttribute("aria-expanded", "false");
        });
    });

    // ========================================================
    // GLOBAL PRODUCT / CART BUTTON EVENTS
    // ========================================================

    document.addEventListener("click", event => {
        const viewButton = event.target.closest("[data-view-product]");

        if (viewButton) {
            openProductModal(viewButton.dataset.viewProduct);
            return;
        }

        const wishlistButton = event.target.closest("[data-wishlist]");

        if (wishlistButton) {
            toggleWishlist(wishlistButton.dataset.wishlist);
            return;
        }

        const minusButton = event.target.closest("[data-cart-minus]");

        if (minusButton) {
            changeCartQuantity(
                minusButton.dataset.cartMinus,
                minusButton.dataset.size,
                -1
            );
            return;
        }

        const plusButton = event.target.closest("[data-cart-plus]");

        if (plusButton) {
            changeCartQuantity(
                plusButton.dataset.cartPlus,
                plusButton.dataset.size,
                1
            );
            return;
        }

        const removeButton = event.target.closest("[data-cart-remove]");

        if (removeButton) {
            removeCartItem(
                removeButton.dataset.cartRemove,
                removeButton.dataset.size
            );
        }
    });

    // ========================================================
    // CLOSE MODALS WITH ESCAPE
    // ========================================================

    document.addEventListener("keydown", event => {
        if (event.key !== "Escape") return;

        closeProductModal();
        closeCheckout();
        closeCart();

        $("confirmationModal")?.classList.remove("active");
        $("accountModal")?.classList.remove("active");

        document.body.classList.remove("modal-open");
    });

    // ========================================================
    // INITIALIZE STOREFRONT
    // ========================================================

    renderCart();
    renderWishlist();

    loadProducts();
    loadTestimonials();

    console.log("JUSTMI_LUXURIES storefront initialized.");
})();
