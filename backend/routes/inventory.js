
const express = require("express");
const { pool } = require("../config/db");
const protectAdmin = require("../middleware/adminAuth");

const router = express.Router();

router.use(protectAdmin);


// GET INVENTORY OVERVIEW
router.get("/", async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT
                id,
                name,
                price,
                stock_quantity,
                image_url,
                is_active,
                CASE
                    WHEN stock_quantity = 0 THEN 'out_of_stock'
                    WHEN stock_quantity <= 5 THEN 'low_stock'
                    ELSE 'in_stock'
                END AS stock_status
             FROM products
             ORDER BY stock_quantity ASC, name ASC`
        );

        const summary = await pool.query(
            `SELECT
                COUNT(*)::integer AS total_products,
                COUNT(*) FILTER (
                    WHERE stock_quantity = 0
                )::integer AS out_of_stock,
                COUNT(*) FILTER (
                    WHERE stock_quantity BETWEEN 1 AND 5
                )::integer AS low_stock,
                COALESCE(SUM(stock_quantity), 0)::integer AS total_units
             FROM products`
        );

        return res.json({
            success: true,
            summary: summary.rows[0],
            inventory: result.rows
        });

    } catch (error) {
        console.error("Inventory overview error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to load inventory."
        });
    }
});


// GET INVENTORY MOVEMENT HISTORY
router.get("/movements", async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT
                m.*,
                p.name AS product_name,
                a.name AS admin_name,
                o.order_number
             FROM inventory_movements m
             JOIN products p ON p.id = m.product_id
             LEFT JOIN admins a ON a.id = m.changed_by
             LEFT JOIN orders o ON o.id = m.order_id
             ORDER BY m.created_at DESC
             LIMIT 200`
        );

        return res.json({
            success: true,
            movements: result.rows
        });

    } catch (error) {
        console.error("Inventory history error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to load inventory history."
        });
    }
});


// ADD OR ADJUST PRODUCT STOCK
router.post("/:id/adjust", async (req, res) => {
    const client = await pool.connect();

    try {
        const { quantity_change, note } = req.body;

        if (
            !Number.isSafeInteger(quantity_change) ||
            quantity_change === 0
        ) {
            return res.status(400).json({
                success: false,
                message: "Enter a valid non-zero whole number for the stock change."
            });
        }

        if (Math.abs(quantity_change) > 100000) {
            return res.status(400).json({
                success: false,
                message: "Stock adjustment is too large."
            });
        }

        if (
            note !== undefined &&
            note !== null &&
            typeof note !== "string"
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid adjustment note."
            });
        }

        await client.query("BEGIN");

        const productResult = await client.query(
            `SELECT id, name, stock_quantity
             FROM products
             WHERE id = $1
             FOR UPDATE`,
            [req.params.id]
        );

        if (productResult.rows.length === 0) {
            await client.query("ROLLBACK");

            return res.status(404).json({
                success: false,
                message: "Product not found."
            });
        }

        const product = productResult.rows[0];

        const previousStock = product.stock_quantity;
        const newStock = previousStock + quantity_change;

        if (newStock < 0) {
            await client.query("ROLLBACK");

            return res.status(400).json({
                success: false,
                message: "Stock cannot be reduced below zero.",
                available_stock: previousStock
            });
        }

        await client.query(
            `UPDATE products
             SET stock_quantity = $1,
                 updated_at = NOW()
             WHERE id = $2`,
            [newStock, product.id]
        );

        const movementType =
            quantity_change > 0
                ? "stock_added"
                : "stock_adjusted";

        await client.query(
            `INSERT INTO inventory_movements (
                product_id,
                movement_type,
                quantity_change,
                previous_stock,
                new_stock,
                note,
                changed_by
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7)`,
            [
                product.id,
                movementType,
                quantity_change,
                previousStock,
                newStock,
                note
                    ? note.trim()
                    : "Manual inventory adjustment",
                req.admin.id
            ]
        );

        await client.query("COMMIT");

        return res.json({
            success: true,
            message: "Inventory updated successfully.",
            product: {
                id: product.id,
                name: product.name,
                previous_stock: previousStock,
                quantity_change,
                new_stock: newStock
            }
        });

    } catch (error) {
        await client.query("ROLLBACK");

        console.error("Stock adjustment error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to update stock."
        });

    } finally {
        client.release();
    }
});

module.exports = router;
