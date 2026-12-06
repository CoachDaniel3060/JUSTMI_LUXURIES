const express = require("express");
const router = express.Router();
const { pool } = require("../config/db");
const protectCustomer = require("../middleware/customerAuth");

// PUBLIC: Get approved reviews for a product
router.get("/product/:productId", async (req, res) => {
    try {
        const { productId } = req.params;

        const result = await pool.query(
            `SELECT
                r.id,
                r.rating,
                r.comment,
                r.created_at,
                c.full_name
             FROM reviews r
             JOIN customers c ON c.id = r.customer_id
             WHERE r.product_id = $1
             AND r.status = 'approved'
             ORDER BY r.created_at DESC`,
            [productId]
        );

        res.json({
            success: true,
            reviews: result.rows
        });

    } catch (error) {
        console.error("Public reviews error:", error);

        res.status(500).json({
            success: false,
            message: "Unable to load reviews."
        });
    }
});

// CUSTOMER: Submit a product review
router.post("/", protectCustomer, async (req, res) => {
    try {
        const customerId = req.customer.id;
        const { product_id, rating, comment } = req.body;

        const productId = Number(product_id);
        const reviewRating = Number(rating);

        if (!Number.isSafeInteger(productId) || productId <= 0) {
            return res.status(400).json({
                success: false,
                message: "A valid product is required."
            });
        }

        if (!Number.isInteger(reviewRating) ||
            reviewRating < 1 ||
            reviewRating > 5) {
            return res.status(400).json({
                success: false,
                message: "Rating must be between 1 and 5."
            });
        }

        if (comment !== undefined && typeof comment !== "string") {
            return res.status(400).json({
                success: false,
                message: "Review comment must be text."
            });
        }

        const cleanComment = comment ? comment.trim() : null;

        if (cleanComment && cleanComment.length > 2000) {
            return res.status(400).json({
                success: false,
                message: "Review comment cannot exceed 2000 characters."
            });
        }

        // Confirm that the customer has purchased this product
        const purchase = await pool.query(
            `SELECT oi.id
             FROM order_items oi
             JOIN orders o ON o.id = oi.order_id
             WHERE o.customer_id = $1
             AND oi.product_id = $2
             AND o.status = 'delivered'
             LIMIT 1`,
            [customerId, productId]
        );

        if (purchase.rows.length === 0) {
            return res.status(403).json({
                success: false,
                message: "You can review this product after it has been delivered to you."
            });
        }

        const result = await pool.query(
            `INSERT INTO reviews
                (customer_id, product_id, rating, comment, status)
             VALUES ($1, $2, $3, $4, 'pending')
             RETURNING id, product_id, rating, comment, status, created_at`,
            [customerId, productId, reviewRating, cleanComment]
        );

        res.status(201).json({
            success: true,
            message: "Review submitted. It will appear after admin approval.",
            review: result.rows[0]
        });

    } catch (error) {
        if (error.code === "23505") {
            return res.status(409).json({
                success: false,
                message: "You have already reviewed this product."
            });
        }

        console.error("Submit review error:", error);

        res.status(500).json({
            success: false,
            message: "Unable to submit review."
        });
    }
});

module.exports = router;