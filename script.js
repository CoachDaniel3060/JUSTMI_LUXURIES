/* =====================================================
   JUSTMI_LUXURIES
   SCRIPT PART 1: PRODUCTS AND NIGERIA DATE/TIME
===================================================== */

(() => {
    "use strict";

    const WHATSAPP_NUMBER = "2348129422499";
    const CURRENCY = "NGN";

    const money = (amount) =>
        new Intl.NumberFormat("en-NG", {
            style: "currency",
            currency: CURRENCY,
            maximumFractionDigits: 0
        }).format(amount);

    const nigeriaDateTime = () => {
        const now = new Date();

        const date = new Intl.DateTimeFormat("en-NG", {
            timeZone: "Africa/Lagos",
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric"
        }).format(now);

        const time = new Intl.DateTimeFormat("en-NG", {
            timeZone: "Africa/Lagos",
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
            hour12: true
        }).format(now);

        const dateElement = document.getElementById("nigeriaDate");
        const timeElement = document.getElementById("nigeriaTime");

        if (dateElement) dateElement.textContent = date;
        if (timeElement) timeElement.textContent = time;
    };

    nigeriaDateTime();
    setInterval(nigeriaDateTime, 1000);

    const products = [
        {
            id: 1,
            name: "Elegant Evening Gown",
            category: "women",
            price: 85000,
            description: "An elegant statement gown for special occasions and memorable evenings.",
            image: "https://images.unsplash.com/photo-1566174053879-31528523f8ae?w=700",
            sizes: ["S", "M", "L", "XL"]
        },
        {
            id: 2,
            name: "Classic Women's Dress",
            category: "women",
            price: 65000,
            description: "A beautifully styled dress for a refined everyday look.",
            image: "https://images.unsplash.com/photo-1595777457583-95e059d581b8?w=700",
            sizes: ["S", "M", "L", "XL"]
        },
        {
            id: 3,
            name: "Men's Smart Shirt",
            category: "men",
            price: 45000,
            description: "A smart and versatile shirt suitable for work and social occasions.",
            image: "https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=700",
            sizes: ["S", "M", "L", "XL", "XXL"]
        },
        {
            id: 4,
            name: "Men's Casual Outfit",
            category: "men",
            price: 55000,
            description: "A relaxed outfit designed for effortless everyday style.",
            image: "https://images.unsplash.com/photo-1618354691373-d851c5c3a990?w=700",
            sizes: ["S", "M", "L", "XL"]
        },
        {
            id: 5,
            name: "Luxury Handbag",
            category: "bags",
            price: 70000,
            description: "A stylish handbag to complement your favourite outfits.",
            image: "https://images.unsplash.com/photo-1584917865442-de89df76afd3?w=700",
            sizes: ["One Size"]
        },
        {
            id: 6,
            name: "Classic Shoulder Bag",
            category: "bags",
            price: 60000,
            description: "A timeless shoulder bag for everyday elegance.",
            image: "https://images.unsplash.com/photo-1590874103328-eac38a683ce7?w=700",
            sizes: ["One Size"]
        },
        {
            id: 7,
            name: "Elegant Women's Heels",
            category: "shoes",
            price: 48000,
            description: "Elegant heels designed to complete your occasion look.",
            image: "https://images.unsplash.com/photo-1543163521-1bf539c55dd2?w=700",
            sizes: ["36", "37", "38", "39", "40", "41"]
        },
        {
            id: 8,
            name: "Classic Fashion Sneakers",
            category: "shoes",
            price: 52000,
            description: "Comfortable and stylish sneakers for everyday wear.",
            image: "https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=700",
            sizes: ["36", "37", "38", "39", "40", "41", "42"]
        },
        {
            id: 9,
            name: "Fashion Accessories Set",
            category: "accessories",
            price: 25000,
            description: "A versatile accessory set to add a finishing touch to your style.",
            image: "https://images.unsplash.com/photo-1611652022419-a9419f74343d?w=700",
            sizes: ["One Size"]
        },
        {
            id: 10,
            name: "Elegant Wristwatch",
            category: "accessories",
            price: 38000,
            description: "A classic timepiece for a polished and sophisticated look.",
            image: "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=700",
            sizes: ["One Size"]
        }
    ];

    window.justmiProducts = products;
    window.justmiMoney = money;
    window.justmiWhatsApp = WHATSAPP_NUMBER;

})();
/* =====================================================
   SCRIPT PART 2: PRODUCT DISPLAY AND PRODUCT DETAILS
===================================================== */

(() => {
    "use strict";

    const products = window.justmiProducts;
    const money = window.justmiMoney;

    const productGrid = document.getElementById("productGrid");
    const productCount = document.getElementById("productCount");
    const searchInput = document.getElementById("productSearch");

    const modal = document.getElementById("productModal");
    const modalImage = document.getElementById("modalProductImage");
    const modalName = document.getElementById("modalProductName");
    const modalPrice = document.getElementById("modalProductPrice");
    const modalDescription = document.getElementById("modalProductDescription");
    const modalSize = document.getElementById("modalSize");
    const modalAdd = document.getElementById("modalAddToCart");
    const modalOrder = document.getElementById("modalOrder");
    const modalReviews = document.getElementById("productReviews");

    let activeFilter = "all";
    let currentProduct = null;

    const fallbackImage =
        "https://images.unsplash.com/photo-1483985988355-763728e1935b?w=700";

    function safeImage(image) {
        return image || fallbackImage;
    }

    function renderProducts() {
        if (!productGrid) return;

        const searchTerm = searchInput
            ? searchInput.value.trim().toLowerCase()
            : "";

        const filtered = products.filter(product => {
            const matchesFilter =
                activeFilter === "all" ||
                product.category === activeFilter;

            const matchesSearch =
                product.name.toLowerCase().includes(searchTerm) ||
                product.description.toLowerCase().includes(searchTerm);

            return matchesFilter && matchesSearch;
        });

        if (productCount) {
            productCount.textContent =
                `${filtered.length} item${filtered.length === 1 ? "" : "s"}`;
        }

        if (!filtered.length) {
            productGrid.innerHTML = `
                <div class="empty-state">
                    <h3>No products found</h3>
                    <p>Try another search or category.</p>
                </div>
            `;
            return;
        }

        productGrid.innerHTML = filtered.map(product => `
            <article class="product-card">
                <div class="product-image-wrap">
                    <img
                        class="product-image"
                        src="${safeImage(product.image)}"
                        alt="${product.name}"
                        loading="lazy"
                    >
                </div>

                <div class="product-info">
                    <span class="product-category">
                        ${product.category}
                    </span>

                    <h3>${product.name}</h3>

                    <p class="product-price">
                        ${money(product.price)}
                    </p>

                    <div class="product-actions">
                        <button
                            type="button"
                            class="view-product"
                            data-product-id="${product.id}"
                        >
                            VIEW DETAILS
                        </button>

                        <button
                            type="button"
                            class="add-product"
                            data-product-id="${product.id}"
                        >
                            ADD TO BAG
                        </button>
                    </div>
                </div>
            </article>
        `).join("");

        productGrid.querySelectorAll(".product-image").forEach(image => {
            image.addEventListener("error", () => {
                image.onerror = null;
                image.src = fallbackImage;
            });
        });
    }

    function openProduct(product) {
        if (!product || !modal) return;

        currentProduct = product;
        window.currentJustmiProduct = product;

        if (modalImage) {
            modalImage.src = safeImage(product.image);
            modalImage.alt = product.name;

            modalImage.onerror = () => {
                modalImage.onerror = null;
                modalImage.src = fallbackImage;
            };
        }

        if (modalName) modalName.textContent = product.name;
        if (modalPrice) modalPrice.textContent = money(product.price);
        if (modalDescription) {
            modalDescription.textContent = product.description;
        }

        if (modalSize) {
            modalSize.innerHTML = product.sizes.map(size =>
                `<option value="${size}">${size}</option>`
            ).join("");
        }

        if (modalReviews) {
            modalReviews.innerHTML = `
                <h3>Customer Reviews</h3>
                <p>No reviews have been submitted for this product yet.</p>
            `;
        }

        modal.classList.add("active");
        document.body.style.overflow = "hidden";
    }

    function closeProduct() {
        if (modal) modal.classList.remove("active");
        document.body.style.overflow = "";
        currentProduct = null;
        window.currentJustmiProduct = null;
    }

    if (productGrid) {
        productGrid.addEventListener("click", event => {
            const viewButton = event.target.closest(".view-product");
            const addButton = event.target.closest(".add-product");

            if (viewButton) {
                const product = products.find(
                    item => item.id === Number(viewButton.dataset.productId)
                );

                openProduct(product);
            }

            if (addButton) {
                const product = products.find(
                    item => item.id === Number(addButton.dataset.productId)
                );

                if (product && window.justmiAddToCart) {
                    window.justmiAddToCart(product);
                } else if (product) {
                    openProduct(product);
                }
            }
        });
    }

    if (searchInput) {
        searchInput.addEventListener("input", renderProducts);
    }

    document.querySelectorAll(".filter-button").forEach(button => {
        button.addEventListener("click", () => {
            activeFilter = button.dataset.filter || "all";

            document.querySelectorAll(".filter-button").forEach(item => {
                item.classList.remove("active");
            });

            button.classList.add("active");
            renderProducts();
        });
    });

    document.querySelectorAll(".filter-link").forEach(button => {
        button.addEventListener("click", () => {
            activeFilter = button.dataset.filter || "all";

            document.querySelectorAll(".filter-button").forEach(item => {
                item.classList.toggle(
                    "active",
                    item.dataset.filter === activeFilter
                );
            });

            renderProducts();

            document.getElementById("shop")?.scrollIntoView({
                behavior: "smooth"
            });
        });
    });

    if (modalAdd) {
        modalAdd.addEventListener("click", () => {
            if (currentProduct && window.justmiAddToCart) {
                window.justmiAddToCart(
                    currentProduct,
                    modalSize ? modalSize.value : "One Size"
                );

                closeProduct();
            }
        });
    }

    if (modalOrder) {
        modalOrder.addEventListener("click", () => {
            if (!currentProduct) return;

            if (window.justmiAddToCart) {
                window.justmiAddToCart(
                    currentProduct,
                    modalSize ? modalSize.value : "One Size"
                );

                closeProduct();

                window.justmiOpenCart?.();
            }
        });
    }

    document.getElementById("productModalClose")
        ?.addEventListener("click", closeProduct);

    modal?.addEventListener("click", event => {
        if (event.target === modal) closeProduct();
    });

    renderProducts();

})();
/* =====================================================
   SCRIPT PART 3: SHOPPING BAG AND CART CALCULATIONS
===================================================== */

(() => {
    "use strict";

    const money = window.justmiMoney;

    const cartDrawer = document.getElementById("cartDrawer");
    const cartItems = document.getElementById("cartItems");
    const cartCount = document.getElementById("cartCount");
    const cartItemCount = document.getElementById("cartItemCount");

    const subtotalElement = document.getElementById("cartSubtotal");
    const deliveryElement = document.getElementById("cartDelivery");
    const totalElement = document.getElementById("cartTotal");

    const overlay = document.getElementById("screenOverlay");

    let cart = [];

    try {
        const savedCart = JSON.parse(localStorage.getItem("justmiCart"));
        if (Array.isArray(savedCart)) cart = savedCart;
    } catch (error) {
        cart = [];
    }

    function saveCart() {
        localStorage.setItem("justmiCart", JSON.stringify(cart));
    }

    function getItemCount() {
        return cart.reduce((total, item) => total + item.quantity, 0);
    }

    function getSubtotal() {
        return cart.reduce(
            (total, item) => total + item.price * item.quantity,
            0
        );
    }

    function renderCart() {
        const count = getItemCount();
        const subtotal = getSubtotal();

        if (cartCount) cartCount.textContent = count;
        if (cartItemCount) {
            cartItemCount.textContent = `${count} item${count === 1 ? "" : "s"}`;
        }

        if (subtotalElement) {
            subtotalElement.textContent = money(subtotal);
        }

        if (deliveryElement) {
            deliveryElement.textContent = "To be confirmed";
        }

        if (totalElement) {
            totalElement.textContent = money(subtotal);
        }

        if (!cartItems) return;

        if (!cart.length) {
            cartItems.innerHTML = `
                <div class="empty-state">
                    <h3>Your bag is empty</h3>
                    <p>Add something beautiful to get started.</p>
                </div>
            `;
            return;
        }

        cartItems.innerHTML = cart.map(item => `
            <div class="cart-item">
                <img src="${item.image}" alt="${item.name}">

                <div>
                    <h3>${item.name}</h3>

                    <p class="cart-item-price">
                        ${money(item.price)}
                    </p>

                    <p>Size: ${item.size || "One Size"}</p>

                    <div class="cart-quantity">
                        <button
                            type="button"
                            data-action="decrease"
                            data-id="${item.id}"
                            data-size="${item.size}"
                        >−</button>

                        <span>${item.quantity}</span>

                        <button
                            type="button"
                            data-action="increase"
                            data-id="${item.id}"
                            data-size="${item.size}"
                        >+</button>
                    </div>

                    <button
                        type="button"
                        class="cart-remove"
                        data-action="remove"
                        data-id="${item.id}"
                        data-size="${item.size}"
                    >Remove</button>
                </div>
            </div>
        `).join("");

        cartItems.querySelectorAll("img").forEach(image => {
            image.addEventListener("error", () => {
                image.onerror = null;
                image.src =
                    "https://images.unsplash.com/photo-1483985988355-763728e1935b?w=700";
            });
        });
    }

    function addToCart(product, size = "One Size") {
        if (!product) return;

        const existing = cart.find(
            item => item.id === product.id && item.size === size
        );

        if (existing) {
            existing.quantity += 1;
        } else {
            cart.push({
                id: product.id,
                name: product.name,
                price: product.price,
                image: product.image,
                size: size,
                quantity: 1
            });
        }

        saveCart();
        renderCart();
        openCart();
    }

    function updateQuantity(id, size, change) {
        const item = cart.find(
            product => product.id === id && product.size === size
        );

        if (!item) return;

        item.quantity += change;

        if (item.quantity <= 0) {
            cart = cart.filter(
                product => !(product.id === id && product.size === size)
            );
        }

        saveCart();
        renderCart();
    }

    function removeItem(id, size) {
        cart = cart.filter(
            product => !(product.id === id && product.size === size)
        );

        saveCart();
        renderCart();
    }

    function openCart() {
        cartDrawer?.classList.add("active");
        overlay?.classList.add("active");
        document.body.style.overflow = "hidden";
    }

    function closeCart() {
        cartDrawer?.classList.remove("active");
        overlay?.classList.remove("active");
        document.body.style.overflow = "";
    }

    if (cartItems) {
        cartItems.addEventListener("click", event => {
            const button = event.target.closest("button[data-action]");
            if (!button) return;

            const id = Number(button.dataset.id);
            const size = button.dataset.size || "One Size";
            const action = button.dataset.action;

            if (action === "increase") updateQuantity(id, size, 1);
            if (action === "decrease") updateQuantity(id, size, -1);
            if (action === "remove") removeItem(id, size);
        });
    }

    document.getElementById("headerCart")
        ?.addEventListener("click", openCart);

    document.getElementById("cartClose")
        ?.addEventListener("click", closeCart);

    document.getElementById("continueShopping")
        ?.addEventListener("click", closeCart);

    overlay?.addEventListener("click", closeCart);

    document.getElementById("checkoutButton")
        ?.addEventListener("click", () => {
            if (!cart.length) {
                alert("Your shopping bag is empty.");
                return;
            }

            closeCart();
            window.justmiOpenCheckout?.();
        });

    window.justmiAddToCart = addToCart;
    window.justmiOpenCart = openCart;
    window.justmiCloseCart = closeCart;
    window.justmiGetCart = () => cart;
    window.justmiGetSubtotal = getSubtotal;
    window.justmiClearCart = () => {
        cart = [];
        saveCart();
        renderCart();
    };

    renderCart();

})();
/* =====================================================
   SCRIPT PART 4: CHECKOUT AND WHATSAPP ORDERS
===================================================== */

(() => {
    "use strict";

    const money = window.justmiMoney;
    const cart = window.justmiGetCart;

    const checkoutModal = document.getElementById("checkoutModal");
    const checkoutForm = document.getElementById("checkoutForm");

    const checkoutItems = document.getElementById("checkoutItems");
    const checkoutSubtotal = document.getElementById("checkoutSubtotal");
    const checkoutDelivery = document.getElementById("checkoutDelivery");
    const checkoutTotal = document.getElementById("checkoutTotal");

    const confirmationModal =
        document.getElementById("confirmationModal");

    let latestOrderMessage = "";
    let latestOrderReference = "";

    function openCheckout() {
        if (!cart || !cart().length) {
            alert("Please add products to your shopping bag first.");
            return;
        }

        renderCheckout();
        checkoutModal?.classList.add("active");
        document.body.style.overflow = "hidden";
    }

    function closeCheckout() {
        checkoutModal?.classList.remove("active");
        document.body.style.overflow = "";
    }

    function renderCheckout() {
        const items = cart();
        const subtotal = window.justmiGetSubtotal();

        if (checkoutItems) {
            checkoutItems.innerHTML = items.map(item => `
                <div class="checkout-item">
                    <span>
                        ${item.name} × ${item.quantity}
                        (Size: ${item.size})
                    </span>
                    <strong>${money(item.price * item.quantity)}</strong>
                </div>
            `).join("");
        }

        if (checkoutSubtotal) {
            checkoutSubtotal.textContent = money(subtotal);
        }

        if (checkoutDelivery) {
            checkoutDelivery.textContent = "To be confirmed";
        }

        if (checkoutTotal) {
            checkoutTotal.textContent = money(subtotal);
        }
    }

    function generateReference() {
        const date = new Date();
        const datePart = new Intl.DateTimeFormat("en-CA", {
            timeZone: "Africa/Lagos",
            year: "numeric",
            month: "2-digit",
            day: "2-digit"
        }).format(date).replace(/-/g, "");

        const randomPart = Math.floor(1000 + Math.random() * 9000);

        return `JML-${datePart}-${randomPart}`;
    }

    function nigeriaDate() {
        return new Intl.DateTimeFormat("en-NG", {
            timeZone: "Africa/Lagos",
            dateStyle: "full"
        }).format(new Date());
    }

    function nigeriaTime() {
        return new Intl.DateTimeFormat("en-NG", {
            timeZone: "Africa/Lagos",
            hour: "2-digit",
            minute: "2-digit",
            hour12: true
        }).format(new Date());
    }

    function handleCheckout(event) {
        event.preventDefault();

        if (!cart().length) {
            alert("Your shopping bag is empty.");
            closeCheckout();
            return;
        }

        if (!checkoutForm.reportValidity()) return;

        const name = document.getElementById("customerName").value.trim();
        const phone = document.getElementById("customerPhone").value.trim();
        const email = document.getElementById("customerEmail").value.trim();
        const address = document.getElementById("customerAddress").value.trim();
        const city = document.getElementById("customerCity").value.trim();
        const payment = document.getElementById("paymentMethod").value;
        const note = document.getElementById("customerNote").value.trim();

        const items = cart();
        const subtotal = window.justmiGetSubtotal();

        const reference = generateReference();
        const date = nigeriaDate();
        const time = nigeriaTime();

        const itemLines = items.map(item =>
            `• ${item.name} | Size: ${item.size} | Qty: ${item.quantity} | ${money(item.price * item.quantity)}`
        );

        latestOrderReference = reference;

        latestOrderMessage = [
            "HELLO JUSTMI_LUXURIES, I WOULD LIKE TO PLACE AN ORDER.",
            "",
            `Order Reference: ${reference}`,
            `Date: ${date}`,
            `Time: ${time} (Nigeria time)`,
            "",
            "CUSTOMER DETAILS",
            `Name: ${name}`,
            `Phone: ${phone}`,
            `Email: ${email || "Not provided"}`,
            `Address: ${address}`,
            `City: ${city}`,
            "",
            "ORDER ITEMS",
            ...itemLines,
            "",
            `Subtotal: ${money(subtotal)}`,
            "Delivery: To be confirmed by the store",
            `Total before delivery: ${money(subtotal)}`,
            `Payment preference: ${payment}`,
            `Additional note: ${note || "None"}`,
            "",
            "Please confirm availability, delivery fee and payment instructions."
        ].join("\n");

        const order = {
            reference,
            date,
            time,
            customer: { name, phone, email, address, city },
            payment,
            note,
            items,
            subtotal,
            status: "Awaiting store confirmation"
        };

        try {
            const previousOrders = JSON.parse(
                localStorage.getItem("justmiOrders") || "[]"
            );

            const orders = Array.isArray(previousOrders)
                ? previousOrders
                : [];

            orders.push(order);

            localStorage.setItem(
                "justmiOrders",
                JSON.stringify(orders)
            );
        } catch (error) {
            console.error("Could not save order locally:", error);
        }

        const referenceElement =
            document.getElementById("orderReference");

        const dateElement = document.getElementById("orderDate");
        const timeElement = document.getElementById("orderTime");

        if (referenceElement) {
            referenceElement.textContent = reference;
        }

        if (dateElement) dateElement.textContent = date;
        if (timeElement) timeElement.textContent = `${time} WAT`;

        closeCheckout();

        confirmationModal?.classList.add("active");
        document.body.style.overflow = "hidden";

        window.justmiClearCart();
        checkoutForm.reset();
    }

    document.getElementById("checkoutClose")
        ?.addEventListener("click", closeCheckout);

    checkoutModal?.addEventListener("click", event => {
        if (event.target === checkoutModal) closeCheckout();
    });

    checkoutForm?.addEventListener("submit", handleCheckout);

    document.getElementById("sendOrderWhatsApp")
        ?.addEventListener("click", () => {
            if (!latestOrderMessage) return;

            const url =
                `https://wa.me/${window.justmiWhatsApp}?text=${encodeURIComponent(latestOrderMessage)}`;

            window.open(url, "_blank", "noopener,noreferrer");
        });

    document.getElementById("finishOrder")
        ?.addEventListener("click", () => {
            confirmationModal?.classList.remove("active");
            document.body.style.overflow = "";
        });

    window.justmiOpenCheckout = openCheckout;

})();
/* =====================================================
   SCRIPT PART 5: EXPERIENCES, NAVIGATION AND FINAL SETUP
===================================================== */

(() => {
    "use strict";

    const testimonialGrid = document.getElementById("testimonialGrid");
    const testimonialForm = document.getElementById("testimonialForm");

    function escapeHTML(value) {
        return String(value).replace(/[&<>"']/g, character => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[character]);
    }

    function getExperiences() {
        try {
            const saved = JSON.parse(
                localStorage.getItem("justmiExperiences") || "[]"
            );

            return Array.isArray(saved) ? saved : [];
        } catch (error) {
            return [];
        }
    }

    function renderExperiences() {
        if (!testimonialGrid) return;

        const experiences = getExperiences();

        if (!experiences.length) {
            testimonialGrid.innerHTML = `
                <div class="empty-state">
                    <h3>Your experience matters to us.</h3>
                    <p>Be among the first customers to share an experience.</p>
                </div>
            `;
            return;
        }

        testimonialGrid.innerHTML = experiences.map(experience => `
            <article class="testimonial-card">
                <div class="testimonial-stars">
                    ${"★".repeat(experience.rating)}
                    ${"☆".repeat(5 - experience.rating)}
                </div>

                <p>${escapeHTML(experience.message)}</p>

                <h3>${escapeHTML(experience.name)}</h3>
            </article>
        `).join("");
    }

    if (testimonialForm) {
        testimonialForm.addEventListener("submit", event => {
            event.preventDefault();

            const nameInput = testimonialForm.querySelector("input");
            const ratingInput = testimonialForm.querySelector("select");
            const messageInput = testimonialForm.querySelector("textarea");

            const name = nameInput?.value.trim();
            const rating = Number(ratingInput?.value);
            const message = messageInput?.value.trim();

            if (!name || !message || rating < 1 || rating > 5) {
                alert("Please complete all experience fields.");
                return;
            }

            const experiences = getExperiences();

            experiences.unshift({
                name,
                rating,
                message,
                date: new Date().toISOString()
            });

            try {
                localStorage.setItem(
                    "justmiExperiences",
                    JSON.stringify(experiences)
                );

                testimonialForm.reset();
                renderExperiences();

                alert("Thank you for sharing your experience!");
            } catch (error) {
                alert("We could not save your experience. Please try again.");
            }
        });
    }

    renderExperiences();


    /* MOBILE NAVIGATION */

    const menuToggle = document.getElementById("menuToggle");
    const mobileMenu = document.getElementById("mobileMenu");

    function closeMobileMenu() {
        mobileMenu?.classList.remove("active");

        if (mobileMenu) {
            mobileMenu.style.display = "none";
        }

        menuToggle?.setAttribute("aria-expanded", "false");
    }

    if (mobileMenu) {
        mobileMenu.style.display = "none";
    }

    if (menuToggle && mobileMenu) {
        menuToggle.setAttribute("aria-expanded", "false");

        menuToggle.addEventListener("click", () => {
            const isOpen = mobileMenu.classList.toggle("active");

            mobileMenu.style.display = isOpen ? "flex" : "none";

            menuToggle.setAttribute(
                "aria-expanded",
                String(isOpen)
            );
        });

        mobileMenu.querySelectorAll("a").forEach(link => {
            link.addEventListener("click", closeMobileMenu);
        });
    }


    /* FOOTER YEAR */

    const yearElement = document.getElementById("currentYear");

    if (yearElement) {
        yearElement.textContent = new Date().getFullYear();
    }


    /* KEYBOARD AND WINDOW CONTROLS */

    document.addEventListener("keydown", event => {
        if (event.key !== "Escape") return;

        document.querySelectorAll(".modal.active").forEach(modal => {
            modal.classList.remove("active");
        });

        window.justmiCloseCart?.();
        closeMobileMenu();

        document.body.style.overflow = "";
    });

    window.addEventListener("resize", () => {
        if (window.innerWidth > 700) {
            closeMobileMenu();
        }
    });

})();