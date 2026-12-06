
const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { pool } = require("../config/db");

const router = express.Router();

// CUSTOMER REGISTRATION
router.post("/register", async (req, res) => {
    try {
        const { full_name, email, phone, password } = req.body;

        if (!full_name || !email || !password) {
            return res.status(400).json({
                success: false,
                message: "Full name, email and password are required."
            });
        }

        if (password.length < 8) {
            return res.status(400).json({
                success: false,
                message: "Password must be at least 8 characters."
            });
        }

        const cleanName = full_name.trim();
        const cleanEmail = email.trim().toLowerCase();

        if (!cleanName || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
            return res.status(400).json({
                success: false,
                message: "Please provide a valid name and email address."
            });
        }

        const existingCustomer = await pool.query(
            "SELECT id FROM customers WHERE email = $1",
            [cleanEmail]
        );

        if (existingCustomer.rows.length > 0) {
            return res.status(409).json({
                success: false,
                message: "An account with this email already exists."
            });
        }

        const passwordHash = await bcrypt.hash(password, 12);

        const result = await pool.query(
            `INSERT INTO customers (full_name, email, phone, password_hash)
             VALUES ($1, $2, $3, $4)
             RETURNING id, full_name, email, phone, created_at`,
            [
                cleanName,
                cleanEmail,
                phone ? phone.trim() : null,
                passwordHash
            ]
        );

        const customer = result.rows[0];

        if (!process.env.JWT_SECRET) {
            throw new Error("JWT_SECRET is not configured.");
        }

        const token = jwt.sign(
            {
                id: customer.id,
                email: customer.email,
                role: "customer"
            },
            process.env.JWT_SECRET,
            { expiresIn: "7d" }
        );

        return res.status(201).json({
            success: true,
            message: "Customer account created successfully.",
            token,
            customer
        });

    } catch (error) {
        console.error("Customer registration error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to create customer account."
        });
    }
});


// CUSTOMER LOGIN
router.post("/login", async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                success: false,
                message: "Email and password are required."
            });
        }

        const cleanEmail = email.trim().toLowerCase();

        const result = await pool.query(
            `SELECT id, full_name, email, phone, password_hash, created_at
             FROM customers
             WHERE email = $1`,
            [cleanEmail]
        );

        if (result.rows.length === 0) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password."
            });
        }

        const customer = result.rows[0];

        const passwordMatches = await bcrypt.compare(
            password,
            customer.password_hash
        );

        if (!passwordMatches) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password."
            });
        }

        if (!process.env.JWT_SECRET) {
            throw new Error("JWT_SECRET is not configured.");
        }

        const token = jwt.sign(
            {
                id: customer.id,
                email: customer.email,
                role: "customer"
            },
            process.env.JWT_SECRET,
            { expiresIn: "7d" }
        );

        delete customer.password_hash;

        return res.status(200).json({
            success: true,
            message: "Login successful.",
            token,
            customer
        });

    } catch (error) {
        console.error("Customer login error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to log in."
        });
    }
});


// GET LOGGED-IN CUSTOMER
const protectCustomer = require("../middleware/customerAuth");

router.get("/me", protectCustomer, async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT id, full_name, email, phone, created_at
             FROM customers
             WHERE id = $1`,
            [req.customer.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Customer account not found."
            });
        }

        return res.json({
            success: true,
            customer: result.rows[0]
        });

    } catch (error) {
        console.error("Customer profile error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to load customer profile."
        });
    }
});

module.exports = router;
