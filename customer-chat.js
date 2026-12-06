
/* =====================================================
   JUSTMI LUXURIES
   CUSTOMER LIVE CHAT
   Guest and registered customer support
===================================================== */

(() => {
    "use strict";

    const API_BASE =
        window.JUSTMI_API_BASE || "https://justmi-luxuries-backend.onrender.com/api"
        .replace(/\/$/, "");

    const CHAT_API = `${API_BASE}/customer/messages`;

    const STORAGE_PREFIX = "justmiCustomerChat_";

    let conversation = null;
    let accessToken = null;
    let pollingTimer = null;
    let isLoading = false;

    const styles = `
        #justmiChatButton {
            position: fixed;
            right: 24px;
            bottom: 24px;
            z-index: 99990;
            width: 62px;
            height: 62px;
            border: none;
            border-radius: 50%;
            background: #b58a45;
            color: #160e10;
            font-size: 27px;
            cursor: pointer;
            box-shadow: 0 8px 25px rgba(0,0,0,.25);
        }

        #justmiChatPanel {
            position: fixed;
            right: 24px;
            bottom: 100px;
            z-index: 99991;
            width: 360px;
            max-width: calc(100vw - 30px);
            height: 510px;
            max-height: calc(100vh - 130px);
            background: #fffaf4;
            border: 1px solid #d8bd91;
            border-radius: 15px;
            overflow: hidden;
            box-shadow: 0 15px 45px rgba(0,0,0,.25);
            display: none;
            flex-direction: column;
            font-family: Arial, sans-serif;
        }

        #justmiChatPanel.open {
            display: flex;
        }

        .jchat-header {
            background: #241217;
            color: #fff;
            padding: 17px;
            display: flex;
            justify-content: space-between;
            align-items: center;
        }

        .jchat-header strong {
            display: block;
            color: #d8b16d;
            font-size: 16px;
            letter-spacing: .5px;
        }

        .jchat-header small {
            display: block;
            color: #e8d8c5;
            margin-top: 4px;
            font-size: 11px;
        }

        #jchatClose {
            border: none;
            background: transparent;
            color: white;
            font-size: 25px;
            cursor: pointer;
        }

        #jchatContent {
            flex: 1;
            overflow-y: auto;
            padding: 15px;
        }

        .jchat-intro {
            color: #65545a;
            font-size: 13px;
            line-height: 1.6;
            margin-bottom: 15px;
        }

        .jchat-field {
            margin-bottom: 12px;
        }

        .jchat-field label {
            display: block;
            color: #342329;
            font-size: 12px;
            font-weight: bold;
            margin-bottom: 5px;
        }

        .jchat-field input,
        .jchat-compose textarea {
            box-sizing: border-box;
            width: 100%;
            padding: 11px;
            border: 1px solid #d9c8b5;
            border-radius: 7px;
            background: white;
            color: #241217;
            font-size: 13px;
        }

        .jchat-primary {
            width: 100%;
            padding: 12px;
            border: none;
            border-radius: 7px;
            background: #b58a45;
            color: #211419;
            font-weight: bold;
            cursor: pointer;
        }

        .jchat-primary:disabled {
            opacity: .6;
            cursor: not-allowed;
        }

        #jchatMessages {
            display: flex;
            flex-direction: column;
            gap: 10px;
        }

        .jchat-message {
            max-width: 85%;
            padding: 10px 12px;
            border-radius: 10px;
            font-size: 13px;
            line-height: 1.5;
            overflow-wrap: anywhere;
        }

        .jchat-message.customer {
            align-self: flex-end;
            background: #241217;
            color: white;
            border-bottom-right-radius: 2px;
        }

        .jchat-message.admin {
            align-self: flex-start;
            background: #eee3d4;
            color: #241217;
            border-bottom-left-radius: 2px;
        }

        .jchat-message time {
            display: block;
            opacity: .65;
            font-size: 10px;
            margin-top: 5px;
        }

        .jchat-status {
            color: #76666a;
            font-size: 12px;
            text-align: center;
            margin: 10px 0;
        }

        .jchat-compose {
            display: flex;
            gap: 8px;
            padding: 12px;
            border-top: 1px solid #e4d6c5;
            background: white;
        }

        .jchat-compose textarea {
            resize: none;
            height: 43px;
            min-height: 43px;
        }

        .jchat-send {
            width: 48px;
            border: none;
            border-radius: 7px;
            background: #241217;
            color: #d8b16d;
            font-size: 19px;
            cursor: pointer;
        }

        .jchat-compose[hidden] {
            display: none;
        }

        @media (max-width: 480px) {
            #justmiChatButton {
                right: 16px;
                bottom: 16px;
            }

            #justmiChatPanel {
                right: 10px;
                bottom: 88px;
                width: calc(100vw - 20px);
                height: min(520px, calc(100vh - 110px));
            }
        }
    `;

    function getCustomer() {
        try {
            return typeof window.justmiCustomer === "function"
                ? window.justmiCustomer()
                : null;
        } catch {
            return null;
        }
    }

    function getCustomerToken() {
        try {
            return typeof window.justmiCustomerToken === "function"
                ? window.justmiCustomerToken()
                : null;
        } catch {
            return null;
        }
    }

    function storageKey() {
        const customer = getCustomer();
        return STORAGE_PREFIX +
            (customer?.id ? String(customer.id) : "guest");
    }

    function savedConversation() {
        try {
            const saved = JSON.parse(
                localStorage.getItem(storageKey()) || "null"
            );

            if (!saved || !saved.id) return null;

            return saved;
        } catch {
            return null;
        }
    }

    function saveConversation(data) {
        try {
            localStorage.setItem(
                storageKey(),
                JSON.stringify(data)
            );
        } catch (error) {
            console.warn("Could not save chat session:", error);
        }
    }

    function clearConversation() {
        try {
            localStorage.removeItem(storageKey());
        } catch {}
        conversation = null;
        accessToken = null;
    }

    async function request(url, options = {}) {
        const headers = {
            "Content-Type": "application/json",
            ...(options.headers || {})
        };

        const token = getCustomerToken();

        if (token) {
            headers.Authorization = `Bearer ${token}`;
        }

        if (accessToken) {
            headers["x-conversation-token"] = accessToken;
        }

        const response = await fetch(url, {
            ...options,
            headers
        });

        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
            throw new Error(
                data.message || "Something went wrong. Please try again."
            );
        }

        return data;
    }

    function createInterface() {
        if (document.getElementById("justmiChatPanel")) return;

        const style = document.createElement("style");
        style.textContent = styles;
        document.head.appendChild(style);

        const button = document.createElement("button");
        button.id = "justmiChatButton";
        button.type = "button";
        button.setAttribute("aria-label", "Open customer support chat");
        button.textContent = "✉";

        const panel = document.createElement("section");
        panel.id = "justmiChatPanel";
        panel.setAttribute("aria-label", "JUSTMI customer support");

        panel.innerHTML = `
            <div class="jchat-header">
                <div>
                    <strong>JUSTMI LUXURIES</strong>
                    <small>Customer Support</small>
                </div>
                <button id="jchatClose" type="button"
                    aria-label="Close chat">&times;</button>
            </div>

            <div id="jchatContent">
                <div id="jchatStart"></div>
                <div id="jchatMessages"></div>
            </div>

            <div id="jchatCompose" class="jchat-compose" hidden>
                <textarea id="jchatInput"
                    maxlength="4000"
                    placeholder="Write your message..."
                    aria-label="Your message"></textarea>
                <button id="jchatSend" class="jchat-send"
                    type="button" aria-label="Send message">➤</button>
            </div>
        `;

        document.body.append(button, panel);

        button.addEventListener("click", openChat);

        document.getElementById("jchatClose")
            .addEventListener("click", closeChat);

        document.getElementById("jchatSend")
            .addEventListener("click", sendMessage);

        document.getElementById("jchatInput")
            .addEventListener("keydown", event => {
                if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    sendMessage();
                }
            });
    }

    function openChat() {
        const panel = document.getElementById("justmiChatPanel");
        panel.classList.add("open");

        if (pollingTimer) clearInterval(pollingTimer);

        const saved = savedConversation();

        if (saved) {
            conversation = saved;
            accessToken = saved.access_token || null;
            loadMessages();
        } else {
            showStartForm();
        }
    }

    function closeChat() {
        document.getElementById("justmiChatPanel")
            .classList.remove("open");

        if (pollingTimer) {
            clearInterval(pollingTimer);
            pollingTimer = null;
        }
    }

    function showStartForm() {
        const customer = getCustomer();
        const start = document.getElementById("jchatStart");
        const messages = document.getElementById("jchatMessages");
        const compose = document.getElementById("jchatCompose");

        messages.replaceChildren();
        compose.hidden = true;

        if (customer) {
            start.innerHTML = `
                <p class="jchat-intro">
                    Welcome back. Start a conversation with our
                    customer support team.
                </p>
                <button class="jchat-primary" id="jchatStartButton"
                    type="button">Start Conversation</button>
                <p class="jchat-status" id="jchatStatus"></p>
            `;

            document.getElementById("jchatStartButton")
                .addEventListener("click", () => {
                    startConversation({
                        name: customer.full_name || customer.name || "",
                        email: customer.email || "",
                        phone: customer.phone || ""
                    });
                });

            return;
        }

        start.innerHTML = `
            <p class="jchat-intro">
                Welcome to JUSTMI LUXURIES. Please enter your
                contact details to chat with our support team.
            </p>

            <form id="jchatStartForm">
                <div class="jchat-field">
                    <label for="jchatName">Full name *</label>
                    <input id="jchatName" required maxlength="200"
                        autocomplete="name">
                </div>

                <div class="jchat-field">
                    <label for="jchatEmail">Email address</label>
                    <input id="jchatEmail" type="email"
                        maxlength="255" autocomplete="email">
                </div>

                <div class="jchat-field">
                    <label for="jchatPhone">Phone number</label>
                    <input id="jchatPhone" maxlength="50"
                        autocomplete="tel">
                </div>

                <button class="jchat-primary" type="submit">
                    Start Chat
                </button>

                <p class="jchat-status" id="jchatStatus"></p>
            </form>
        `;

        document.getElementById("jchatStartForm")
            .addEventListener("submit", event => {
                event.preventDefault();

                startConversation({
                    name: document.getElementById("jchatName").value,
                    email: document.getElementById("jchatEmail").value,
                    phone: document.getElementById("jchatPhone").value
                });
            });
    }

    async function startConversation(details) {
        const status = document.getElementById("jchatStatus");
        const button = document.querySelector(
            "#jchatStartForm button, #jchatStartButton"
        );

        if (button) button.disabled = true;
        if (status) status.textContent = "Connecting...";

        try {
            const data = await request(`${CHAT_API}/start`, {
                method: "POST",
                body: JSON.stringify(details)
            });

            conversation = data.conversation;
            accessToken = data.access_token || null;

            saveConversation({
                ...conversation,
                access_token: accessToken
            });

            await loadMessages();

        } catch (error) {
            if (status) status.textContent = error.message;
            if (button) button.disabled = false;
        }
    }

    function addMessage(message) {
        const container = document.getElementById("jchatMessages");

        const bubble = document.createElement("div");
        bubble.className =
            `jchat-message ${message.sender_type === "admin"
                ? "admin"
                : "customer"}`;

        const text = document.createElement("div");
        text.textContent = message.message || "";

        const time = document.createElement("time");
        const date = new Date(message.created_at);

        time.textContent = Number.isNaN(date.getTime())
            ? ""
            : date.toLocaleString("en-NG", {
                timeZone: "Africa/Lagos",
                hour: "numeric",
                minute: "2-digit"
            });

        bubble.append(text, time);
        container.appendChild(bubble);
    }

    async function loadMessages() {
        if (!conversation || isLoading) return;

        isLoading = true;

        try {
            const data = await request(
                `${CHAT_API}/${encodeURIComponent(conversation.id)}/messages`
            );

            const container =
                document.getElementById("jchatMessages");

            const start = document.getElementById("jchatStart");
            const compose = document.getElementById("jchatCompose");

            start.replaceChildren();
            container.replaceChildren();

            if (data.messages && data.messages.length) {
                data.messages.forEach(addMessage);
            } else {
                const empty = document.createElement("p");
                empty.className = "jchat-status";
                empty.textContent =
                    "Your conversation has started. Send us a message.";
                container.appendChild(empty);
            }

            if (data.conversation) {
                conversation = data.conversation;
            }

            if (conversation.status !== "open") {
                const closed = document.createElement("p");
                closed.className = "jchat-status";
                closed.textContent = "This conversation has been closed.";
                container.appendChild(closed);
                compose.hidden = true;
            } else {
                compose.hidden = false;
            }

            container.scrollTop = container.scrollHeight;

            if (!pollingTimer && conversation.status === "open") {
                pollingTimer = setInterval(() => {
                    if (
                        document.getElementById("justmiChatPanel")
                            .classList.contains("open")
                    ) {
                        loadMessages();
                    }
                }, 5000);
            }

        } catch (error) {
            const container =
                document.getElementById("jchatMessages");

            container.replaceChildren();

            const message = document.createElement("p");
            message.className = "jchat-status";
            message.textContent =
                error.message +
                " You may need to start a new conversation.";

            container.appendChild(message);

        } finally {
            isLoading = false;
        }
    }

    async function sendMessage() {
        if (!conversation) return;

        const input = document.getElementById("jchatInput");
        const button = document.getElementById("jchatSend");
        const message = input.value.trim();

        if (!message) return;

        button.disabled = true;

        try {
            await request(
                `${CHAT_API}/${encodeURIComponent(conversation.id)}/messages`,
                {
                    method: "POST",
                    body: JSON.stringify({ message })
                }
            );

            input.value = "";
            await loadMessages();

        } catch (error) {
            alert(error.message);

        } finally {
            button.disabled = false;
            input.focus();
        }
    }

    function initialize() {
        createInterface();
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", initialize);
    } else {
        initialize();
    }

})();
