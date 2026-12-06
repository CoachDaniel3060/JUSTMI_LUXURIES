
const express = require("express");
const { pool } = require("../config/db");
const protectAdmin = require("../middleware/adminAuth");

const router = express.Router();

router.use(protectAdmin);

// ======================================
// GET ALL CUSTOMER CONVERSATIONS
// ======================================
router.get("/conversations", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        c.id,
        c.customer_id,
        c.customer_name,
        c.customer_email,
        c.customer_phone,
        c.status,
        c.created_at,
        c.updated_at,
        c.last_message_at,
        (
          SELECT message
          FROM customer_messages
          WHERE conversation_id = c.id
          ORDER BY created_at DESC
          LIMIT 1
        ) AS last_message,
        (
          SELECT COUNT(*)
          FROM customer_messages
          WHERE conversation_id = c.id
            AND sender_type = 'customer'
            AND is_read = FALSE
        ) AS unread_count
      FROM customer_conversations c
      ORDER BY c.last_message_at DESC
    `);

    res.json({
      success: true,
      conversations: result.rows
    });
  } catch (error) {
    console.error("Load conversations error:", error);
    res.status(500).json({
      success: false,
      message: "Unable to load customer conversations."
    });
  }
});

// ======================================
// GET MESSAGES IN A CONVERSATION
// ======================================
router.get("/conversations/:id/messages", async (req, res) => {
  try {
    const conversationId = Number(req.params.id);

    if (!Number.isInteger(conversationId) || conversationId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid conversation ID."
      });
    }

    const conversation = await pool.query(
      `SELECT * FROM customer_conversations WHERE id = $1`,
      [conversationId]
    );

    if (!conversation.rows.length) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found."
      });
    }

    const messages = await pool.query(
      `SELECT id, conversation_id, sender_type, message, is_read, created_at
       FROM customer_messages
       WHERE conversation_id = $1
       ORDER BY created_at ASC`,
      [conversationId]
    );

    // Mark customer messages as read by the admin.
    await pool.query(
      `UPDATE customer_messages
       SET is_read = TRUE
       WHERE conversation_id = $1
         AND sender_type = 'customer'`,
      [conversationId]
    );

    res.json({
      success: true,
      conversation: conversation.rows[0],
      messages: messages.rows
    });
  } catch (error) {
    console.error("Load conversation messages error:", error);
    res.status(500).json({
      success: false,
      message: "Unable to load conversation messages."
    });
  }
});

// ======================================
// ADMIN REPLIES TO A CUSTOMER
// ======================================
router.post("/conversations/:id/reply", async (req, res) => {
  const client = await pool.connect();

  try {
    const conversationId = Number(req.params.id);
    const message = String(req.body.message || "").trim();

    if (!Number.isInteger(conversationId) || conversationId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid conversation ID."
      });
    }

    if (!message || message.length > 4000) {
      return res.status(400).json({
        success: false,
        message: "Your reply must contain between 1 and 4000 characters."
      });
    }

    await client.query("BEGIN");

    const conversation = await client.query(
      `SELECT id, status
       FROM customer_conversations
       WHERE id = $1
       FOR UPDATE`,
      [conversationId]
    );

    if (!conversation.rows.length) {
      await client.query("ROLLBACK");
      return res.status(404).json({
        success: false,
        message: "Conversation not found."
      });
    }

    if (conversation.rows[0].status !== "open") {
      await client.query("ROLLBACK");
      return res.status(400).json({
        success: false,
        message: "This conversation is closed. Reopen it before replying."
      });
    }

    const inserted = await client.query(
      `INSERT INTO customer_messages
        (conversation_id, sender_type, message, is_read)
       VALUES ($1, 'admin', $2, FALSE)
       RETURNING id, conversation_id, sender_type, message, is_read, created_at`,
      [conversationId, message]
    );

    await client.query(
      `UPDATE customer_conversations
       SET updated_at = NOW(),
           last_message_at = NOW()
       WHERE id = $1`,
      [conversationId]
    );

    const adminId = req.admin?.id || req.admin?.adminId || null;

    await client.query(
      `INSERT INTO business_activity_logs
        (admin_id, activity_type, description, entity_type, entity_id)
       VALUES ($1, $2, $3, $4, $5)`,
      [
        adminId,
        "customer_message_reply",
        "Replied to customer conversation #" + conversationId,
        "customer_conversation",
        conversationId
      ]
    );

    await client.query("COMMIT");

    res.status(201).json({
      success: true,
      message: "Reply sent successfully.",
      reply: inserted.rows[0]
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Admin reply error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to send your reply."
    });
  } finally {
    client.release();
  }
});

// ======================================
// CLOSE OR REOPEN A CONVERSATION
// ======================================
router.patch("/conversations/:id/status", async (req, res) => {
  try {
    const conversationId = Number(req.params.id);
    const status = String(req.body.status || "").toLowerCase();

    if (!Number.isInteger(conversationId) || conversationId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid conversation ID."
      });
    }

    if (!["open", "closed"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Status must be open or closed."
      });
    }

    const result = await pool.query(
      `UPDATE customer_conversations
       SET status = $1,
           updated_at = NOW()
       WHERE id = $2
       RETURNING id, status, updated_at`,
      [status, conversationId]
    );

    if (!result.rows.length) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found."
      });
    }

    res.json({
      success: true,
      message: "Conversation status updated.",
      conversation: result.rows[0]
    });
  } catch (error) {
    console.error("Update conversation status error:", error);
    res.status(500).json({
      success: false,
      message: "Unable to update conversation status."
    });
  }
});

module.exports = router;
