
const express = require("express");
const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const rateLimit = require("express-rate-limit");
const { pool } = require("../config/db");

const router = express.Router();

const messageLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        success: false,
        message: "Too many messages. Please try again later."
    }
});

function hashToken(token) {
    return crypto.createHash("sha256").update(token).digest("hex");
}

function getCustomer(req) {
    const header = req.headers.authorization;

    if (!header || !header.startsWith("Bearer ")) {
        return null;
    }

    try {
        const decoded = jwt.verify(
            header.split(" ")[1],
            process.env.JWT_SECRET
        );

        if (decoded.role !== "customer") return null;

        const customerId = decoded.id || decoded.customerId || decoded.sub;

        if (!customerId) return null;

        return {
            id: customerId,
            name: decoded.name || decoded.full_name || "",
            email: decoded.email || ""
        };
    } catch {
        return null;
    }
}

async function authorizeConversation(req, conversationId) {
    const result = await pool.query(
        `SELECT *
         FROM customer_conversations
         WHERE id = $1`,
        [conversationId]
    );

    if (!result.rows.length) return null;

    const conversation = result.rows[0];
    const customer = getCustomer(req);

    if (customer && conversation.customer_id &&
        String(customer.id) === String(conversation.customer_id)) {
        return conversation;
    }

    const suppliedToken = req.headers["x-conversation-token"];

    if (
        suppliedToken &&
        conversation.access_token_hash &&
        hashToken(suppliedToken) === conversation.access_token_hash
    ) {
        return conversation;
    }

    return null;
}

// Start a new customer conversation
router.post("/start", messageLimiter, async (req, res) => {
    try {
        const customer = getCustomer(req);

        const name = String(req.body.name || customer?.name || "").trim();
        const email = String(req.body.email || customer?.email || "").trim().toLowerCase();
        const phone = String(req.body.phone || "").trim();

        if (!name || name.length > 200) {
            return res.status(400).json({
                success: false,
                message: "Please provide your name."
            });
        }

        if (email && email.length > 255) {
            return res.status(400).json({
                success: false,
                message: "Email address is too long."
            });
        }

        if (phone.length > 50) {
            return res.status(400).json({
                success: false,
                message: "Phone number is too long."
            });
        }

        const accessToken = crypto.randomBytes(32).toString("hex");
        const tokenHash = customer ? null : hashToken(accessToken);

        const result = await pool.query(
            `INSERT INTO customer_conversations
                (customer_id, customer_name, customer_email,
                 customer_phone, access_token_hash)
             VALUES ($1, $2, $3, $4, $5)
             RETURNING id, customer_name, status, created_at`,
            [
                customer?.id || null,
                name,
                email || null,
                phone || null,
                tokenHash
            ]
        );

        res.status(201).json({
            success: true,
            conversation: result.rows[0],
            access_token: customer ? null : accessToken
        });
    } catch (error) {
        console.error("Start conversation error:", error.message);
        res.status(500).json({
            success: false,
            message: "Unable to start your conversation."
        });
    }
});

// Retrieve conversation messages
router.get("/:id/messages", async (req, res) => {
    try {
        const conversation = await authorizeConversation(req, req.params.id);

        if (!conversation) {
            return res.status(403).json({
                success: false,
                message: "Conversation access denied."
            });
        }

        await pool.query(
            `UPDATE customer_messages
             SET is_read = TRUE
             WHERE conversation_id = $1
               AND sender_type = 'admin'`,
            [conversation.id]
        );

        const result = await pool.query(
            `SELECT id, sender_type, message, created_at
             FROM customer_messages
             WHERE conversation_id = $1
             ORDER BY created_at ASC
             LIMIT 300`,
            [conversation.id]
        );

        res.json({
            success: true,
            conversation,
            messages: result.rows
        });
    } catch (error) {
        console.error("Load customer messages error:", error.message);
        res.status(500).json({
            success: false,
            message: "Unable to load messages."
        });
    }
});

// Send a customer message
router.post("/:id/messages", messageLimiter, async (req, res) => {
    try {
        const conversation = await authorizeConversation(req, req.params.id);

        if (!conversation) {
            return res.status(403).json({
                success: false,
                message: "Conversation access denied."
            });
        }

        if (conversation.status !== "open") {
            return res.status(400).json({
                success: false,
                message: "This conversation is closed."
            });
        }

        const message = String(req.body.message || "").trim();

        if (!message || message.length > 4000) {
            return res.status(400).json({
                success: false,
                message: "Message must contain between 1 and 4000 characters."
            });
        }

        const client = await pool.connect();

        try {
            await client.query("BEGIN");

            const inserted = await client.query(
                `INSERT INTO customer_messages
                    (conversation_id, sender_type, message)
                 VALUES ($1, 'customer', $2)
                 RETURNING id, sender_type, message, created_at`,
                [conversation.id, message]
            );

            await client.query(
                `UPDATE customer_conversations
                 SET updated_at = NOW(),
                     last_message_at = NOW()
                 WHERE id = $1`,
                [conversation.id]
            );

            await client.query("COMMIT");

            res.status(201).json({
                success: true,
                message: inserted.rows[0]
            });
        } catch (error) {
            await client.query("ROLLBACK");
            throw error;
        } finally {
            client.release();
        }
    } catch (error) {
        console.error("Send customer message error:", error.message);
        res.status(500).json({
            success: false,
            message: "Unable to send your message."
        });
    }
});

module.exports = router;
