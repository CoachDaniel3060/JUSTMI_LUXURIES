
/* =====================================================
   JUSTMI_LUXURIES
   CUSTOMER ORDER TRACKING
===================================================== */

(() => {
    "use strict";

    const TRACKING_API_URL = "https://justmi-luxuries-backend.onrender.com/api/orders/track";
    const CURRENCY = "NGN";
    const TIME_ZONE = "Africa/Lagos";

    const form = document.getElementById("orderTrackingForm");
    const orderInput = document.getElementById("trackingOrderNumber");
    const phoneInput = document.getElementById("trackingPhone");

    const message = document.getElementById("trackingMessage");
    const result = document.getElementById("trackingResult");
    const trackButton = document.getElementById("trackOrderButton");

    const statusElement = document.getElementById("trackingStatus");
    const paymentElement = document.getElementById("trackingPaymentStatus");
    const totalElement = document.getElementById("trackingTotal");
    const dateElement = document.getElementById("trackingDate");

    const referenceElement = document.getElementById("trackingResultReference");
    const titleElement = document.getElementById("trackingResultTitle");

    const progressElement = document.getElementById("trackingProgressSteps");
    const historyElement = document.getElementById("trackingHistory");
    const extraElement = document.getElementById("trackingExtra");

    if (!form) {
        console.error("JUSTMI tracking form was not found.");
        return;
    }

    const ORDER_STEPS = [
        {
            status: "pending",
            title: "Order Received",
            description: "Your order has been received."
        },
        {
            status: "confirmed",
            title: "Order Confirmed",
            description: "Your order has been confirmed."
        },
        {
            status: "processing",
            title: "Preparing Your Order",
            description: "Your items are being prepared."
        },
        {
            status: "shipped",
            title: "Order Dispatched",
            description: "Your order has been dispatched."
        },
        {
            status: "delivered",
            title: "Order Delivered",
            description: "Your order has been delivered."
        }
    ];

    function formatCurrency(amount) {
        const value = Number(amount);

        if (!Number.isFinite(value)) {
            return "Not available";
        }

        return new Intl.NumberFormat("en-NG", {
            style: "currency",
            currency: CURRENCY,
            maximumFractionDigits: 2
        }).format(value);
    }

    function formatDate(dateValue) {
        if (!dateValue) return "Not available";

        const date = new Date(dateValue);

        if (Number.isNaN(date.getTime())) {
            return "Not available";
        }

        return new Intl.DateTimeFormat("en-NG", {
            dateStyle: "medium",
            timeStyle: "short",
            timeZone: TIME_ZONE
        }).format(date);
    }

    function cleanStatus(status) {
        return String(status || "pending")
            .trim()
            .toLowerCase();
    }

    function readableStatus(status) {
        return cleanStatus(status)
            .replace(/_/g, " ")
            .replace(/\b\w/g, character => character.toUpperCase());
    }

    function showMessage(text, type = "info") {
        message.textContent = text;

        if (type === "error") {
            message.style.color = "#a33b3b";
        } else if (type === "success") {
            message.style.color = "#376b36";
        } else {
            message.style.color = "";
        }
    }

    function createElement(tag, className, text) {
        const element = document.createElement(tag);

        if (className) {
            element.className = className;
        }

        if (text !== undefined && text !== null) {
            element.textContent = String(text);
        }

        return element;
    }

    function renderProgress(status) {
        progressElement.replaceChildren();

        const currentStatus = cleanStatus(status);

        if (currentStatus === "cancelled") {
            const cancelled = createElement(
                "div",
                "tracking-cancelled",
                "This order has been cancelled. Please contact JUSTMI_LUXURIES if you need assistance."
            );

            progressElement.appendChild(cancelled);
            return;
        }

        const currentIndex = ORDER_STEPS.findIndex(
            step => step.status === currentStatus
        );

        ORDER_STEPS.forEach((step, index) => {
            const completed = currentIndex >= index && currentIndex !== -1;
            const current = currentIndex === index;

            const row = createElement(
                "div",
                `tracking-step${completed ? " completed" : ""}${current ? " current" : ""}`
            );

            const marker = createElement(
                "div",
                "tracking-step-marker",
                completed ? "✓" : String(index + 1)
            );

            const content = createElement("div", "tracking-step-content");

            const heading = createElement("strong", "", step.title);

            const description = createElement(
                "p",
                "",
                current
                    ? "This is your order's current stage."
                    : step.description
            );

            content.append(heading, description);
            row.append(marker, content);
            progressElement.appendChild(row);
        });
    }

    function renderHistory(history) {
        historyElement.replaceChildren();

        if (!Array.isArray(history) || history.length === 0) {
            historyElement.appendChild(
                createElement(
                    "p",
                    "",
                    "No additional order updates are available yet."
                )
            );
            return;
        }

        const sortedHistory = [...history].sort((a, b) => {
            return new Date(a.created_at || 0) - new Date(b.created_at || 0);
        });

        sortedHistory.forEach(entry => {
            const item = createElement("div", "tracking-history-item");

            const heading = createElement(
                "strong",
                "",
                readableStatus(entry.status)
            );

            const note = createElement(
                "p",
                "",
                entry.note || "Order status updated."
            );

            const date = createElement(
                "time",
                "",
                formatDate(entry.created_at)
            );

            item.append(heading, note, date);
            historyElement.appendChild(item);
        });
    }

    function renderExtraDetails(order) {
        extraElement.replaceChildren();

        if (order.tracking_number) {
            const tracking = createElement("div");
            tracking.appendChild(
                createElement("strong", "", "Delivery Tracking Number")
            );
            tracking.appendChild(
                createElement("p", "", order.tracking_number)
            );
            extraElement.appendChild(tracking);
        }

        if (order.delivery_note) {
            const deliveryNote = createElement("div");
            deliveryNote.appendChild(
                createElement("strong", "", "Delivery Information")
            );
            deliveryNote.appendChild(
                createElement("p", "", order.delivery_note)
            );
            extraElement.appendChild(deliveryNote);
        }

        if (order.shipping_city) {
            const city = createElement("div");
            city.appendChild(
                createElement("strong", "", "Delivery City")
            );
            city.appendChild(
                createElement("p", "", order.shipping_city)
            );
            extraElement.appendChild(city);
        }
    }

    function renderOrder(responseData) {
        const order = responseData.order || responseData.data?.order || responseData;

        const items =
            responseData.items ||
            responseData.data?.items ||
            order.items ||
            [];

        const history =
            responseData.status_history ||
            responseData.data?.status_history ||
            order.status_history ||
            [];

        if (!order || !order.order_number) {
            throw new Error("The server returned an incomplete order record.");
        }

        const status = cleanStatus(order.status);

        titleElement.textContent = "Your Order Status";
        referenceElement.textContent = order.order_number;

        statusElement.textContent = readableStatus(status);
        paymentElement.textContent = readableStatus(order.payment_status);

        totalElement.textContent = formatCurrency(order.total_amount);
        dateElement.textContent = formatDate(order.created_at);

        renderProgress(status);
        renderHistory(history);
        renderExtraDetails(order);

        result.hidden = false;

        result.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });

        showMessage("Your order details have been found.", "success");
    }

    form.addEventListener("submit", async event => {
        event.preventDefault();

        const orderNumber = orderInput.value.trim().toUpperCase();
        const phone = phoneInput.value.trim();

        if (!orderNumber || !phone) {
            showMessage("Please enter your order reference and phone number.", "error");
            return;
        }

        result.hidden = true;
        showMessage("Searching for your order...");

        trackButton.disabled = true;
        trackButton.textContent = "Searching...";

        try {
            const response = await fetch(TRACKING_API_URL, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    order_number: orderNumber,
                    phone: phone
                })
            });

            const data = await response.json();

            if (!response.ok || data.success === false) {
                throw new Error(
                    data.message || "We could not find an order with those details."
                );
            }

            renderOrder(data);

        } catch (error) {
            console.error("Order tracking error:", error);

            result.hidden = true;

            showMessage(
                error.message ||
                "Unable to track your order. Please try again.",
                "error"
            );

        } finally {
            trackButton.disabled = false;
            trackButton.textContent = "Track My Order";
        }
    });

})();
