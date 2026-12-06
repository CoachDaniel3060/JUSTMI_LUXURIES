
const express = require("express");
const { pool } = require("../config/db");
const protectAdmin = require("../middleware/adminAuth");
const upload = require("../middleware/upload");
const cloudinary = require("../config/cloudinary");

const router = express.Router();

// PUBLIC: Get all active products
router.get("/", async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT
                p.id,
                p.name,
                p.description,
                p.price,
                p.image_url,
                p.tag,
                p.sizes,
                p.stock_quantity,
                p.is_featured,
                p.is_active,
                p.category_id,
                c.name AS category_name,
                c.slug AS category_slug
            FROM products p
            LEFT JOIN categories c ON c.id = p.category_id
            WHERE p.is_active = TRUE
            ORDER BY p.created_at DESC
        `);

        res.json({
            success: true,
            products: result.rows
        });

    } catch (error) {
        console.error("Public products error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to load products"
        });
    }
});

// ADMIN ROUTES REQUIRE AUTHENTICATION
router.use(protectAdmin);

// ADMIN: Upload product image to Cloudinary
router.post("/upload-image", (req, res) => {

    upload.single("image")(req, res, async (error) => {

        if (error) {
            return res.status(400).json({
                success: false,
                message: error.message
            });
        }

        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: "Please select an image to upload."
            });
        }

        try {
            const imageUrl = await new Promise((resolve, reject) => {

                const stream = cloudinary.uploader.upload_stream(
                    {
                        folder: "justmi-luxuries/products",
                        resource_type: "image"
                    },
                    (uploadError, result) => {
                        if (uploadError) {
                            return reject(uploadError);
                        }

                        resolve(result.secure_url);
                    }
                );

                stream.end(req.file.buffer);
            });

            res.status(200).json({
                success: true,
                message: "Image uploaded successfully.",
                image_url: imageUrl
            });

        } catch (uploadError) {
            console.error("Cloudinary upload error:", uploadError);

            res.status(500).json({
                success: false,
                message: "Image upload failed. Please try again."
            });
        }
    });
});

// ADMIN: Get all products, including inactive products
router.get("/admin/all", async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT
                p.*,
                c.name AS category_name,
                c.slug AS category_slug
            FROM products p
            LEFT JOIN categories c ON c.id = p.category_id
            ORDER BY p.created_at DESC
        `);

        res.json({
            success: true,
            products: result.rows
        });

    } catch (error) {
        console.error("Admin products error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to load admin products"
        });
    }
});

// ADMIN: Add a new product
router.post("/", async (req, res) => {
    try {
        const {
            name,
            description,
            price,
            category_id,
            image_url,
            tag,
            sizes,
            stock_quantity,
            is_featured,
            is_active
        } = req.body;

        if (!name || price === undefined || price === null || price === "") {
            return res.status(400).json({
                success: false,
                message: "Product name and price are required"
            });
        }

        const result = await pool.query(`
            INSERT INTO products (
                name,
                description,
                price,
                category_id,
                image_url,
                tag,
                sizes,
                stock_quantity,
                is_featured,
                is_active
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
            RETURNING *
        `, [
            name,
            description || "",
            price,
            category_id || null,
            image_url || "",
            tag || "JUSTMI LUXURIES",
            Array.isArray(sizes) && sizes.length ? sizes : ["One Size"],
            stock_quantity ?? 0,
            is_featured ?? false,
            is_active ?? true
        ]);

        res.status(201).json({
            success: true,
            message: "Product added successfully",
            product: result.rows[0]
        });

    } catch (error) {
        console.error("Add product error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to add product"
        });
    }
});

// ADMIN: Update an existing product
router.put("/:id", async (req, res) => {
    try {
        const {
            name,
            description,
            price,
            category_id,
            image_url,
            tag,
            sizes,
            stock_quantity,
            is_featured,
            is_active
        } = req.body;

        if (!name || price === undefined || price === null || price === "") {
            return res.status(400).json({
                success: false,
                message: "Product name and price are required"
            });
        }

        const result = await pool.query(`
            UPDATE products
            SET
                name = $1,
                description = $2,
                price = $3,
                category_id = $4,
                image_url = $5,
                tag = $6,
                sizes = $7,
                stock_quantity = $8,
                is_featured = $9,
                is_active = $10,
                updated_at = NOW()
            WHERE id = $11
            RETURNING *
        `, [
            name,
            description || "",
            price,
            category_id || null,
            image_url || "",
            tag || "JUSTMI LUXURIES",
            Array.isArray(sizes) && sizes.length ? sizes : ["One Size"],
            stock_quantity ?? 0,
            is_featured ?? false,
            is_active ?? true,
            req.params.id
        ]);

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Product not found"
            });
        }

        res.json({
            success: true,
            message: "Product updated successfully",
            product: result.rows[0]
        });

    } catch (error) {
        console.error("Update product error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to update product"
        });
    }
});

// ADMIN: Delete a product
router.delete("/:id", async (req, res) => {
    try {
        const result = await pool.query(
            "DELETE FROM products WHERE id = $1 RETURNING id",
            [req.params.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Product not found"
            });
        }

        res.json({
            success: true,
            message: "Product deleted successfully"
        });

    } catch (error) {
        console.error("Delete product error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to delete product"
        });
    }
});

module.exports = router;
