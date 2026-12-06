
const express = require("express");
const { pool } = require("../config/db");
const protectAdmin = require("../middleware/adminAuth");

const router = express.Router();

// Protect all dashboard routes
router.use(protectAdmin);

/* =====================================================
   DASHBOARD STATISTICS
===================================================== */

router.get("/stats", async (req, res) => {
    try {
        const [
            products,
            categories,
            customers,
            orders,
            reviews,
            orderValue
        ] = await Promise.all([
            pool.query(`
                SELECT COUNT(*) AS total
                FROM products
            `),

            pool.query(`
                SELECT COUNT(*) AS total
                FROM categories
            `),

            pool.query(`
                SELECT COUNT(*) AS total
                FROM customers
            `),

            pool.query(`
                SELECT COUNT(*) AS total
                FROM orders
            `),

            // Count product reviews and store testimonials
            pool.query(`
                SELECT
                    (
                        SELECT COUNT(*) FROM reviews
                    ) +
                    (
                        SELECT COUNT(*) FROM testimonials
                    ) AS total
            `),

            pool.query(`
                SELECT COALESCE(SUM(total_amount), 0) AS total
                FROM orders
            `)
        ]);

        res.json({
            success: true,
            stats: {
                products: Number(products.rows[0].total),
                categories: Number(categories.rows[0].total),
                customers: Number(customers.rows[0].total),
                orders: Number(orders.rows[0].total),
                reviews: Number(reviews.rows[0].total),
                totalOrderValue: Number(orderValue.rows[0].total)
            }
        });

    } catch (error) {
        console.error("Dashboard stats error:", error);

        res.status(500).json({
            success: false,
            message: "Unable to load dashboard statistics."
        });
    }
});

/* =====================================================
   BUSINESS ANALYTICS
===================================================== */

router.get("/analytics", async (req, res) => {
    try {
        const [
            revenueResult,
            pendingResult,
            averageResult,
            orderStatusResult,
            paymentStatusResult,
            topProductsResult
        ] = await Promise.all([

            // Revenue from orders marked as paid
            pool.query(`
                SELECT COALESCE(SUM(total_amount), 0) AS paid_revenue
                FROM orders
                WHERE payment_status = 'paid'
            `),

            // Pending orders
            pool.query(`
                SELECT COUNT(*) AS total
                FROM orders
                WHERE status = 'pending'
            `),

            // Average order value
            pool.query(`
                SELECT COALESCE(AVG(total_amount), 0) AS average_value
                FROM orders
            `),

            // Orders grouped by status
            pool.query(`
                SELECT
                    status,
                    COUNT(*)::integer AS total
                FROM orders
                GROUP BY status
                ORDER BY status
            `),

            // Payments grouped by status
            pool.query(`
                SELECT
                    payment_status,
                    COUNT(*)::integer AS total
                FROM orders
                GROUP BY payment_status
                ORDER BY payment_status
            `),

            // Best-selling products
            pool.query(`
                SELECT
                    product_name,
                    COALESCE(SUM(quantity), 0)::integer AS units_sold,
                    COALESCE(SUM(subtotal), 0) AS sales_value
                FROM order_items
                GROUP BY product_name
                ORDER BY units_sold DESC, sales_value DESC
                LIMIT 10
            `)
        ]);

        const orderStatuses = {};

        for (const row of orderStatusResult.rows) {
            orderStatuses[row.status] = Number(row.total);
        }

        const paymentStatuses = {};

        for (const row of paymentStatusResult.rows) {
            paymentStatuses[row.payment_status] = Number(row.total);
        }

        res.json({
            success: true,
            analytics: {
                paidRevenue: Number(
                    revenueResult.rows[0].paid_revenue
                ),

                pendingOrders: Number(
                    pendingResult.rows[0].total
                ),

                averageOrderValue: Number(
                    averageResult.rows[0].average_value
                ),

                orderStatuses,
                paymentStatuses,

                topProducts: topProductsResult.rows.map(row => ({
                    product_name: row.product_name,
                    units_sold: Number(row.units_sold),
                    sales_value: Number(row.sales_value)
                }))
            }
        });

    } catch (error) {
        console.error("Dashboard analytics error:", error);

        res.status(500).json({
            success: false,
            message: "Unable to load business analytics."
        });
    }
});

module.exports = router;
