
const express = require("express");
const { pool } = require("../config/db");

const router = express.Router();

// SUBMIT A STORE TESTIMONIAL
router.post("/", async (req, res) => {
    try {
        const { customer_name, rating, comment } = req.body;

        const name = String(customer_name || "").trim();
        const message = String(comment || "").trim();
        const stars = Number(rating);

        if (!name || name.length > 150) {
            return res.status(400).json({
                success: false,
                message: "Please enter your name (maximum 150 characters)."
            });
        }

        if (!Number.isInteger(stars) || stars < 1 || stars > 5) {
            return res.status(400).json({
                success: false,
                message: "Please select a rating between 1 and 5."
            });
        }

        if (!message || message.length > 3000) {
            return res.status(400).json({
                success: false,
                message: "Please enter feedback (maximum 3000 characters)."
            });
        }

        const result = await pool.query(
            `INSERT INTO testimonials
                (customer_name, rating, comment)
             VALUES ($1, $2, $3)
             RETURNING id, customer_name, rating, comment, status, created_at`,
            [name, stars, message]
        );

        res.status(201).json({
            success: true,
            message: "Thank you! Your testimonial has been submitted for approval.",
            testimonial: result.rows[0]
        });

    } catch (error) {
        console.error("Submit testimonial error:", error);

        res.status(500).json({
            success: false,
            message: "Unable to submit your testimonial. Please try again."
        });
    }
});

// GET APPROVED STORE TESTIMONIALS
router.get("/", async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT
                id,
                customer_name,
                rating,
                comment,
                created_at
             FROM testimonials
             WHERE status = 'approved'
             ORDER BY created_at DESC`
        );

        res.json({
            success: true,
            testimonials: result.rows
        });

    } catch (error) {
        console.error("Load testimonials error:", error);

        res.status(500).json({
            success: false,
            message: "Unable to load testimonials."
        });
    }
});

module.exports = router;
