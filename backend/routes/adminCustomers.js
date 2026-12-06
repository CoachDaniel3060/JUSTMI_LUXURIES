
const express = require("express");
const { pool } = require("../config/db");
const protectAdmin = require("../middleware/adminAuth");

const router = express.Router();

router.use(protectAdmin);

// GET ALL CUSTOMERS
router.get("/", async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT
                c.id,
                c.full_name,
                c.email,
                c.phone,
                c.created_at,
                COUNT(o.id)::integer AS total_orders,
                COALESCE(
                    SUM(
                        CASE
                            WHEN o.payment_status = 'paid'
                            THEN o.total_amount
                            ELSE 0
                        END
                    ),
                    0
                ) AS total_spent
            FROM customers c
            LEFT JOIN orders o ON o.customer_id = c.id
            GROUP BY c.id
            ORDER BY c.created_at DESC
        `);

        res.json({
            success: true,
            customers: result.rows
        });
    } catch (error) {
        console.error("Admin customers error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to load customers."
        });
    }
});

module.exports = router;
