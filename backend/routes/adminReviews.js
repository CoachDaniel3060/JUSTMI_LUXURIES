
const express = require("express");
const { pool } = require("../config/db");
const protectAdmin = require("../middleware/adminAuth");

const router = express.Router();

router.use(protectAdmin);

// GET PRODUCT REVIEWS AND STORE TESTIMONIALS
router.get("/", async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT *
            FROM (
                SELECT
                    CONCAT('product-', r.id::text) AS id,
                    r.customer_id,
                    r.product_id,
                    r.rating,
                    r.comment,
                    r.status,
                    r.created_at,
                    COALESCE(c.full_name, 'Customer') AS customer_name,
                    COALESCE(p.name, 'Product') AS product_name,
                    'product' AS review_type
                FROM reviews r
                LEFT JOIN customers c ON c.id = r.customer_id
                LEFT JOIN products p ON p.id = r.product_id

                UNION ALL

                SELECT
                    CONCAT('testimonial-', t.id::text) AS id,
                    NULL AS customer_id,
                    NULL AS product_id,
                    t.rating,
                    t.comment,
                    t.status,
                    t.created_at,
                    t.customer_name,
                    'Store Testimonial' AS product_name,
                    'testimonial' AS review_type
                FROM testimonials t
            ) AS all_reviews
            ORDER BY created_at DESC
        `);

        res.json({
            success: true,
            reviews: result.rows
        });

    } catch (error) {
        console.error("Admin reviews error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to load reviews."
        });
    }
});

// UPDATE REVIEW OR TESTIMONIAL STATUS
router.patch("/:id/status", async (req, res) => {
    try {
        const { status } = req.body;
        const { id } = req.params;

        if (!["approved", "pending", "rejected"].includes(status)) {
            return res.status(400).json({
                success: false,
                message: "Invalid review status."
            });
        }

        const match = id.match(/^(product|testimonial)-(\d+)$/);

        if (!match) {
            return res.status(400).json({
                success: false,
                message: "Invalid review ID."
            });
        }

        const type = match[1];
        const recordId = match[2];

        const table = type === "product" ? "reviews" : "testimonials";

        const result = await pool.query(
            `UPDATE ${table}
             SET status = $1
             WHERE id = $2
             RETURNING id, status`,
            [status, recordId]
        );

        if (!result.rows.length) {
            return res.status(404).json({
                success: false,
                message: "Review not found."
            });
        }

        res.json({
            success: true,
            message: "Review status updated.",
            review: result.rows[0]
        });

    } catch (error) {
        console.error("Update review error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to update review."
        });
    }
});

// DELETE PRODUCT REVIEW OR TESTIMONIAL
router.delete("/:id", async (req, res) => {
    try {
        const { id } = req.params;

        const match = id.match(/^(product|testimonial)-(\d+)$/);

        if (!match) {
            return res.status(400).json({
                success: false,
                message: "Invalid review ID."
            });
        }

        const type = match[1];
        const recordId = match[2];

        const table = type === "product" ? "reviews" : "testimonials";

        const result = await pool.query(
            `DELETE FROM ${table}
             WHERE id = $1
             RETURNING id`,
            [recordId]
        );

        if (!result.rows.length) {
            return res.status(404).json({
                success: false,
                message: "Review not found."
            });
        }

        res.json({
            success: true,
            message: "Review deleted successfully."
        });

    } catch (error) {
        console.error("Delete review error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to delete review."
        });
    }
});

module.exports = router;
