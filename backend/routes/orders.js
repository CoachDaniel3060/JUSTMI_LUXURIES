
const express = require("express");
const { randomBytes } = require("crypto");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { pool } = require("../config/db");
const protectCustomer = require("../middleware/customerAuth");

const router = express.Router();

// =====================================================
// HELPERS
// =====================================================

function cleanPhone(value) {
    return String(value || "").replace(/\D/g, "");
}

function validEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

// Optional customer authentication for checkout.
// No token = guest checkout.
// Valid customer token = order linked to customer account.
// Invalid supplied token = reject checkout.
function getOptionalCustomer(req) {
    const authHeader = req.headers.authorization;

    if (!authHeader) {
        return null;
    }

    if (!authHeader.startsWith("Bearer ")) {
        const error = new Error("Invalid customer authorization.");
        error.status = 401;
        throw error;
    }

    const token = authHeader.split(" ")[1];

    if (!token || !process.env.JWT_SECRET) {
        const error = new Error("Invalid customer session.");
        error.status = 401;
        throw error;
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        if (
            decoded.role !== "customer" ||
            !decoded.id ||
            !Number.isSafeInteger(Number(decoded.id)) ||
            Number(decoded.id) <= 0
        ) {
            const error = new Error("Invalid customer session.");
            error.status = 401;
            throw error;
        }

        return decoded;
    } catch (error) {
        if (error.status) throw error;

        const authError = new Error(
            "Your customer session has expired. Please log in again."
        );
        authError.status = 401;
        throw authError;
    }
}

// =====================================================
// CHECKOUT
// POST /api/orders
// Supports both guest and registered customers.
// =====================================================

router.post("/", async (req, res) => {
    let client;
    let transactionStarted = false;

    try {
        const customerToken = getOptionalCustomer(req);

        const {
            items,
            customer_name,
            customer_email,
            customer_phone,
            shipping_address,
            delivery_address,
            shipping_city,
            city,
            customer_note,
            payment_method
        } = req.body;

        const name = String(customer_name || "").trim();
        const email = String(customer_email || "").trim().toLowerCase();
        const phone = String(customer_phone || "").trim();

        // Accept both old and current storefront field names.
        const address = String(
            delivery_address || shipping_address || ""
        ).trim();

        const deliveryCity = String(
            city || shipping_city || ""
        ).trim();

        if (!name || !phone || !address || !deliveryCity) {
            return res.status(400).json({
                success: false,
                message: "Name, phone, delivery address and city are required."
            });
        }

        if (
            name.length > 255 ||
            phone.length > 40 ||
            address.length > 1000 ||
            deliveryCity.length > 150
        ) {
            return res.status(400).json({
                success: false,
                message: "Please check your delivery details."
            });
        }

        if (email && !validEmail(email)) {
            return res.status(400).json({
                success: false,
                message: "Please provide a valid email address."
            });
        }

        if (!Array.isArray(items) || items.length === 0) {
            return res.status(400).json({
                success: false,
                message: "Your cart is empty."
            });
        }

        if (items.length > 50) {
            return res.status(400).json({
                success: false,
                message: "Your cart contains too many items."
            });
        }

        const allowedPaymentMethods = [
            "cash_on_delivery",
            "pay_on_delivery",
            "bank_transfer",
            "card"
        ];

        const selectedPayment = String(
            payment_method || "cash_on_delivery"
        ).trim().toLowerCase();

        if (!allowedPaymentMethods.includes(selectedPayment)) {
            return res.status(400).json({
                success: false,
                message: "Please select a valid payment method."
            });
        }

        // Validate requested products and quantities.
        const requestedItems = [];
        const quantitiesByProduct = new Map();

        for (const item of items) {
            if (!item || typeof item !== "object") {
                return res.status(400).json({
                    success: false,
                    message: "One or more cart items are invalid."
                });
            }

            const productId = String(item.product_id || "");
            const quantity = Number(item.quantity);
            const size = String(item.size || "").trim();

            if (
                !/^\d+$/.test(productId) ||
                !Number.isSafeInteger(quantity) ||
                quantity < 1 ||
                quantity > 100 ||
                size.length > 50
            ) {
                return res.status(400).json({
                    success: false,
                    message: "One or more cart items are invalid."
                });
            }

            requestedItems.push({
                product_id: productId,
                quantity,
                size: size || null
            });

            quantitiesByProduct.set(
                productId,
                (quantitiesByProduct.get(productId) || 0) + quantity
            );
        }

        if ([...quantitiesByProduct.values()].some(qty => qty > 100)) {
            return res.status(400).json({
                success: false,
                message: "Maximum quantity per product is 100."
            });
        }

        client = await pool.connect();

        await client.query("BEGIN");
        transactionStarted = true;

        // Confirm registered customer still exists.
        let customerId = null;

        if (customerToken) {
            const customerResult = await client.query(
                `SELECT id
                 FROM customers
                 WHERE id = $1`,
                [customerToken.id]
            );

            if (customerResult.rows.length === 0) {
                const error = new Error(
                    "Your customer account could not be found. Please log in again."
                );
                error.status = 401;
                throw error;
            }

            customerId = customerResult.rows[0].id;
        }

        const productIds = [...quantitiesByProduct.keys()];

        // Lock products to prevent overselling.
        const productResult = await client.query(
            `SELECT id, name, price, stock_quantity, is_active
             FROM products
             WHERE id = ANY($1::bigint[])
             ORDER BY id
             FOR UPDATE`,
            [productIds]
        );

        if (productResult.rows.length !== productIds.length) {
            const error = new Error(
                "One or more products could not be found."
            );
            error.status = 400;
            throw error;
        }

        const productsById = new Map(
            productResult.rows.map(product => [
                String(product.id),
                product
            ])
        );

        // Validate product availability and combined quantities.
        for (const [productId, quantity] of quantitiesByProduct) {
            const product = productsById.get(productId);

            if (!product.is_active) {
                const error = new Error(
                    `${product.name} is no longer available.`
                );
                error.status = 400;
                throw error;
            }

            if (Number(product.stock_quantity) < quantity) {
                const error = new Error(
                    `Insufficient stock for ${product.name}. Available: ${product.stock_quantity}.`
                );
                error.status = 400;
                throw error;
            }
        }

        // Calculate prices from the database, never from browser prices.
        let totalAmount = 0;
        const orderItems = [];

        for (const requestedItem of requestedItems) {
            const product = productsById.get(
                requestedItem.product_id
            );

            const unitPrice = Number(product.price);
            const subtotal = unitPrice * requestedItem.quantity;

            if (
                !Number.isFinite(unitPrice) ||
                unitPrice < 0 ||
                !Number.isFinite(subtotal)
            ) {
                throw new Error("Invalid product price.");
            }

            totalAmount += subtotal;

            orderItems.push({
                product_id: product.id,
                product_name: product.name,
                quantity: requestedItem.quantity,
                size: requestedItem.size,
                unit_price: unitPrice,
                subtotal
            });
        }

        // Create a guest customer only when no registered
        // customer is logged in.
        if (!customerId) {
            const guestEmail =
                `guest-${randomBytes(16).toString("hex")}@guest.justmi.invalid`;

            const randomPassword = randomBytes(32).toString("hex");
            const passwordHash = await bcrypt.hash(randomPassword, 12);

            const guestResult = await client.query(
                `INSERT INTO customers (
                    full_name,
                    email,
                    phone,
                    password_hash
                )
                VALUES ($1, $2, $3, $4)
                RETURNING id`,
                [name, guestEmail, phone, passwordHash]
            );

            customerId = guestResult.rows[0].id;
        }

        const orderNumber =
            "JML-" +
            Date.now() +
            "-" +
            randomBytes(3).toString("hex").toUpperCase();

        const orderResult = await client.query(
            `INSERT INTO orders (
                customer_id,
                customer_name,
                customer_email,
                order_number,
                total_amount,
                currency,
                status,
                payment_status,
                shipping_address,
                payment_method,
                customer_phone,
                shipping_city,
                customer_note
            )
            VALUES (
                $1, $2, $3, $4, $5, 'NGN',
                'pending', 'pending', $6, $7, $8, $9, $10
            )
            RETURNING *`,
            [
                customerId,
                name,
                email || null,
                orderNumber,
                totalAmount,
                address,
                selectedPayment,
                phone,
                deliveryCity,
                customer_note
                    ? String(customer_note).trim().slice(0, 2000)
                    : null
            ]
        );

        const order = orderResult.rows[0];

        // Save every product and size combination separately.
        for (const item of orderItems) {
            await client.query(
                `INSERT INTO order_items (
                    order_id,
                    product_id,
                    product_name,
                    quantity,
                    unit_price,
                    subtotal,
                    size
                )
                VALUES ($1, $2, $3, $4, $5, $6, $7)`,
                [
                    order.id,
                    item.product_id,
                    item.product_name,
                    item.quantity,
                    item.unit_price,
                    item.subtotal,
                    item.size
                ]
            );
        }

        // Deduct stock once per product.
        for (const [productId, quantity] of quantitiesByProduct) {
            const stockResult = await client.query(
                `UPDATE products
                 SET stock_quantity = stock_quantity - $1,
                     updated_at = NOW()
                 WHERE id = $2
                 RETURNING stock_quantity`,
                [quantity, productId]
            );

            const newStock = Number(
                stockResult.rows[0].stock_quantity
            );

            const previousStock = newStock + quantity;

            await client.query(
                `INSERT INTO inventory_movements (
                    product_id,
                    movement_type,
                    quantity_change,
                    previous_stock,
                    new_stock,
                    order_id,
                    note
                )
                VALUES ($1, 'stock_sold', $2, $3, $4, $5, $6)`,
                [
                    productId,
                    -quantity,
                    previousStock,
                    newStock,
                    order.id,
                    `Stock deducted for order ${orderNumber}`
                ]
            );
        }

        await client.query(
            `INSERT INTO order_status_history (
                order_id,
                previous_status,
                new_status,
                note
            )
            VALUES ($1, NULL, 'pending', $2)`,
            [
                order.id,
                customerToken
                    ? "Registered customer placed the order"
                    : "Guest customer placed the order"
            ]
        );

        await client.query("COMMIT");
        transactionStarted = false;

        return res.status(201).json({
            success: true,
            message: "Your order has been placed successfully.",
            order,
            items: orderItems
        });

    } catch (error) {
        if (client && transactionStarted) {
            await client.query("ROLLBACK").catch(() => {});
        }

        console.error("Order checkout error:", error);

        return res.status(error.status || 500).json({
            success: false,
            message: error.status
                ? error.message
                : "Unable to place your order. Please try again."
        });

    } finally {
        if (client) {
            client.release();
        }
    }
});

// =====================================================
// REGISTERED CUSTOMER ORDER HISTORY
// GET /api/orders/my-orders
// =====================================================

router.get("/my-orders", protectCustomer, async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT
                o.*,
                COUNT(oi.id)::integer AS item_count
             FROM orders o
             LEFT JOIN order_items oi
                ON oi.order_id = o.id
             WHERE o.customer_id = $1
             GROUP BY o.id
             ORDER BY o.created_at DESC`,
            [req.customer.id]
        );

        return res.json({
            success: true,
            orders: result.rows
        });

    } catch (error) {
        console.error("Order history error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to load your orders."
        });
    }
});

// =====================================================
// PUBLIC ORDER TRACKING
// POST /api/orders/track
// =====================================================

router.post("/track", async (req, res) => {
    try {
        const orderNumber = String(
            req.body.order_number ||
            req.body.order_reference ||
            ""
        ).trim().toUpperCase();

        const phone = cleanPhone(
            req.body.phone || req.body.customer_phone
        );

        if (!orderNumber || !phone) {
            return res.status(400).json({
                success: false,
                message: "Order number and phone number are required."
            });
        }

        const orderResult = await pool.query(
            `SELECT
                id,
                order_number,
                total_amount,
                currency,
                status,
                payment_status,
                shipping_city,
                created_at
             FROM orders
             WHERE UPPER(order_number) = $1
             AND regexp_replace(
                COALESCE(customer_phone, ''),
                '[^0-9]',
                '',
                'g'
             ) = $2
             LIMIT 1`,
            [orderNumber, phone]
        );

        if (orderResult.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "We could not find an order matching those details."
            });
        }

        const order = orderResult.rows[0];

        const itemsResult = await pool.query(
            `SELECT
                product_name,
                quantity,
                size,
                unit_price,
                subtotal
             FROM order_items
             WHERE order_id = $1
             ORDER BY id`,
            [order.id]
        );

        const historyResult = await pool.query(
            `SELECT
                previous_status,
                new_status,
                note,
                created_at
             FROM order_status_history
             WHERE order_id = $1
             ORDER BY created_at ASC`,
            [order.id]
        );

        return res.json({
            success: true,
            order,
            items: itemsResult.rows,
            status_history: historyResult.rows
        });

    } catch (error) {
        console.error("Public order tracking error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to track your order right now."
        });
    }
});

// =====================================================
// REGISTERED CUSTOMER ORDER DETAILS
// GET /api/orders/:id
// =====================================================

router.get("/:id", protectCustomer, async (req, res) => {
    try {
        const orderId = String(req.params.id);

        if (!/^\d+$/.test(orderId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid order ID."
            });
        }

        const orderResult = await pool.query(
            `SELECT *
             FROM orders
             WHERE id = $1
             AND customer_id = $2`,
            [orderId, req.customer.id]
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
                previous_status,
                new_status,
                note,
                created_at
             FROM order_status_history
             WHERE order_id = $1
             ORDER BY created_at ASC`,
            [order.id]
        );

        return res.json({
            success: true,
            order,
            items: itemsResult.rows,
            status_history: historyResult.rows
        });

    } catch (error) {
        console.error("Order details error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to load order details."
        });
    }
});

module.exports = router;
