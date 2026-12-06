
const express = require("express");
const { pool } = require("../config/db");
const protectAdmin = require("../middleware/adminAuth");

const router = express.Router();

router.use(protectAdmin);

// GET ALL ORDERS — REGISTERED AND GUEST CUSTOMERS
router.get("/", async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT
                o.*,
                COALESCE(o.customer_name, c.full_name) AS customer_name,
                COALESCE(o.customer_email, c.email) AS customer_email,
                COUNT(oi.id)::integer AS item_count
             FROM orders o
             LEFT JOIN customers c ON c.id = o.customer_id
             LEFT JOIN order_items oi ON oi.order_id = o.id
             GROUP BY o.id, c.full_name, c.email
             ORDER BY o.created_at DESC`
        );

        return res.json({
            success: true,
            orders: result.rows
        });

    } catch (error) {
        console.error("Admin orders error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to load orders."
        });
    }
});


// GET ONE ORDER WITH ITEMS AND STATUS HISTORY
router.get("/:id", async (req, res) => {
    try {
        const orderResult = await pool.query(
            `SELECT
                o.*,
                COALESCE(o.customer_name, c.full_name) AS customer_name,
                COALESCE(o.customer_email, c.email) AS customer_email
             FROM orders o
             LEFT JOIN customers c ON c.id = o.customer_id
             WHERE o.id = $1`,
            [req.params.id]
        );

        if (orderResult.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Order not found."
            });
        }

        const order = orderResult.rows[0];

        const itemsResult = await pool.query(
            `SELECT *
             FROM order_items
             WHERE order_id = $1
             ORDER BY id`,
            [order.id]
        );

        const historyResult = await pool.query(
            `SELECT
                h.*,
                a.name AS admin_name
             FROM order_status_history h
             LEFT JOIN admins a ON a.id = h.changed_by
             WHERE h.order_id = $1
             ORDER BY h.created_at ASC`,
            [order.id]
        );

        return res.json({
            success: true,
            order,
            items: itemsResult.rows,
            status_history: historyResult.rows
        });

    } catch (error) {
        console.error("Admin order details error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to load order details."
        });
    }
});


// UPDATE ORDER STATUS, PAYMENT AND DELIVERY INFORMATION
router.patch("/:id", async (req, res) => {
    let client;
    let transactionStarted = false;

    try {
        const {
            status,
            payment_status,
            tracking_number,
            delivery_note,
            note
        } = req.body;

        const validStatuses = [
            "pending",
            "confirmed",
            "processing",
            "shipped",
            "delivered",
            "cancelled"
        ];

        const validPaymentStatuses = [
            "pending",
            "paid",
            "failed",
            "refunded"
        ];

        if (
            status === undefined &&
            payment_status === undefined &&
            tracking_number === undefined &&
            delivery_note === undefined
        ) {
            return res.status(400).json({
                success: false,
                message: "No order updates were provided."
            });
        }

        if (
            status !== undefined &&
            !validStatuses.includes(status)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid order status."
            });
        }

        if (
            payment_status !== undefined &&
            !validPaymentStatuses.includes(payment_status)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid payment status."
            });
        }

        if (
            tracking_number !== undefined &&
            tracking_number !== null &&
            typeof tracking_number !== "string"
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid tracking number."
            });
        }

        if (
            delivery_note !== undefined &&
            delivery_note !== null &&
            typeof delivery_note !== "string"
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid delivery note."
            });
        }

        client = await pool.connect();

        await client.query("BEGIN");
        transactionStarted = true;

        const orderResult = await client.query(
            `SELECT *
             FROM orders
             WHERE id = $1
             FOR UPDATE`,
            [req.params.id]
        );

        if (orderResult.rows.length === 0) {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return res.status(404).json({
                success: false,
                message: "Order not found."
            });
        }

        const order = orderResult.rows[0];
        const previousStatus = order.status;
        const newStatus =
            status !== undefined ? status : previousStatus;

        if (
            previousStatus === "cancelled" &&
            newStatus !== "cancelled"
        ) {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return res.status(400).json({
                success: false,
                message: "A cancelled order cannot be reopened."
            });
        }

        if (
            previousStatus === "delivered" &&
            newStatus !== "delivered"
        ) {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return res.status(400).json({
                success: false,
                message: "A delivered order cannot change status here."
            });
        }

        if (
            newStatus === "cancelled" &&
            order.payment_status === "paid" &&
            payment_status !== "refunded"
        ) {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return res.status(400).json({
                success: false,
                message: "Mark the payment as refunded before cancelling this paid order."
            });
        }

        // RESTORE STOCK WHEN AN ORDER IS CANCELLED
        if (
            previousStatus !== "cancelled" &&
            newStatus === "cancelled"
        ) {
            const itemsResult = await client.query(
                `SELECT product_id, product_name, quantity
                 FROM order_items
                 WHERE order_id = $1
                 ORDER BY product_id`,
                [order.id]
            );

            for (const item of itemsResult.rows) {
                if (!item.product_id) {
                    continue;
                }

                const productResult = await client.query(
                    `SELECT id, stock_quantity
                     FROM products
                     WHERE id = $1
                     FOR UPDATE`,
                    [item.product_id]
                );

                if (productResult.rows.length === 0) {
                    throw new Error(
                        `Product ${item.product_name} was not found.`
                    );
                }

                const previousStock =
                    Number(productResult.rows[0].stock_quantity);

                const newStock =
                    previousStock + item.quantity;

                await client.query(
                    `UPDATE products
                     SET stock_quantity = $1,
                         updated_at = NOW()
                     WHERE id = $2`,
                    [newStock, item.product_id]
                );

                await client.query(
                    `INSERT INTO inventory_movements (
                        product_id,
                        movement_type,
                        quantity_change,
                        previous_stock,
                        new_stock,
                        order_id,
                        note,
                        changed_by
                    )
                    VALUES (
                        $1, 'order_cancelled', $2, $3, $4, $5, $6, $7
                    )`,
                    [
                        item.product_id,
                        item.quantity,
                        previousStock,
                        newStock,
                        order.id,
                        `Stock restored after cancellation of order ${order.order_number}`,
                        req.admin.id
                    ]
                );
            }
        }

        const updatedOrderResult = await client.query(
            `UPDATE orders
             SET
                status = $1,
                payment_status = $2,
                tracking_number = $3,
                delivery_note = $4,
                updated_at = NOW()
             WHERE id = $5
             RETURNING *`,
            [
                newStatus,
                payment_status !== undefined
                    ? payment_status
                    : order.payment_status,
                tracking_number !== undefined
                    ? tracking_number
                    : order.tracking_number,
                delivery_note !== undefined
                    ? delivery_note
                    : order.delivery_note,
                order.id
            ]
        );

        if (newStatus !== previousStatus) {
            await client.query(
                `INSERT INTO order_status_history (
                    order_id,
                    previous_status,
                    new_status,
                    note,
                    changed_by
                )
                VALUES ($1, $2, $3, $4, $5)`,
                [
                    order.id,
                    previousStatus,
                    newStatus,
                    note || `Order status changed to ${newStatus}`,
                    req.admin.id
                ]
            );
        }

        await client.query("COMMIT");
        transactionStarted = false;

        return res.json({
            success: true,
            message: "Order updated successfully.",
            order: updatedOrderResult.rows[0]
        });

    } catch (error) {
        if (client && transactionStarted) {
            await client.query("ROLLBACK").catch(() => {});
        }

        console.error("Order update error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to update order."
        });

    } finally {
        if (client) {
            client.release();
        }
    }
});

module.exports = router;
