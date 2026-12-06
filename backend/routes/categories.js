
const express = require("express");
const { pool } = require("../config/db");
const protectAdmin = require("../middleware/adminAuth");

const router = express.Router();

// Generate a URL-friendly slug
function makeSlug(name) {
    return name
        .toLowerCase()
        .trim()
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "") || "category";
}

// Generate a unique slug
async function uniqueSlug(name, excludeId = null) {
    const baseSlug = makeSlug(name);
    let slug = baseSlug;
    let counter = 1;

    while (true) {
        const result = await pool.query(
            `SELECT id FROM categories
             WHERE slug = $1
             AND ($2::bigint IS NULL OR id <> $2::bigint)
             LIMIT 1`,
            [slug, excludeId]
        );

        if (!result.rows.length) return slug;

        counter++;
        slug = `${baseSlug}-${counter}`;
    }
}

// Public: Get all categories
router.get("/", async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT id, name, slug, created_at
            FROM categories
            ORDER BY name ASC
        `);

        res.json({
            success: true,
            categories: result.rows
        });

    } catch (error) {
        console.error("Load categories error:", error.message);

        res.status(500).json({
            success: false,
            message: "Unable to load categories."
        });
    }
});

// Protect all management routes
router.use(protectAdmin);

// Admin: Get all categories
router.get("/admin/all", async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT
                c.id,
                c.name,
                c.slug,
                c.created_at,
                COUNT(p.id)::int AS product_count
            FROM categories c
            LEFT JOIN products p ON p.category_id = c.id
            GROUP BY c.id
            ORDER BY c.name ASC
        `);

        res.json({
            success: true,
            categories: result.rows
        });

    } catch (error) {
        console.error("Admin categories error:", error.message);

        res.status(500).json({
            success: false,
            message: "Unable to load categories."
        });
    }
});

// Admin: Add category
router.post("/", async (req, res) => {
    try {
        const name = req.body.name?.trim();

        if (!name) {
            return res.status(400).json({
                success: false,
                message: "Category name is required."
            });
        }

        const duplicate = await pool.query(
            `SELECT id FROM categories
             WHERE LOWER(name) = LOWER($1)`,
            [name]
        );

        if (duplicate.rows.length) {
            return res.status(409).json({
                success: false,
                message: "This category already exists."
            });
        }

        const slug = await uniqueSlug(name);

        const result = await pool.query(`
            INSERT INTO categories (name, slug)
            VALUES ($1, $2)
            RETURNING id, name, slug, created_at
        `, [name, slug]);

        res.status(201).json({
            success: true,
            message: "Category added successfully.",
            category: result.rows[0]
        });

    } catch (error) {
        console.error("Add category error:", error.message);

        res.status(500).json({
            success: false,
            message: "Unable to add category."
        });
    }
});

// Admin: Update category
router.put("/:id", async (req, res) => {
    try {
        const { id } = req.params;
        const name = req.body.name?.trim();

        if (!/^[1-9]\d*$/.test(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid category ID."
            });
        }

        if (!name) {
            return res.status(400).json({
                success: false,
                message: "Category name is required."
            });
        }

        const duplicate = await pool.query(
            `SELECT id FROM categories
             WHERE LOWER(name) = LOWER($1)
             AND id <> $2::bigint`,
            [name, id]
        );

        if (duplicate.rows.length) {
            return res.status(409).json({
                success: false,
                message: "Another category already uses this name."
            });
        }

        const slug = await uniqueSlug(name, id);

        const result = await pool.query(`
            UPDATE categories
            SET name = $1, slug = $2
            WHERE id = $3::bigint
            RETURNING id, name, slug, created_at
        `, [name, slug, id]);

        if (!result.rows.length) {
            return res.status(404).json({
                success: false,
                message: "Category not found."
            });
        }

        res.json({
            success: true,
            message: "Category updated successfully.",
            category: result.rows[0]
        });

    } catch (error) {
        console.error("Update category error:", error.message);

        res.status(500).json({
            success: false,
            message: "Unable to update category."
        });
    }
});

// Admin: Delete category only when it has no products
router.delete("/:id", async (req, res) => {
    try {
        const { id } = req.params;

        if (!/^[1-9]\d*$/.test(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid category ID."
            });
        }

        const category = await pool.query(
            "SELECT id, name FROM categories WHERE id = $1::bigint",
            [id]
        );

        if (!category.rows.length) {
            return res.status(404).json({
                success: false,
                message: "Category not found."
            });
        }

        const products = await pool.query(
            "SELECT COUNT(*)::int AS total FROM products WHERE category_id = $1::bigint",
            [id]
        );

        if (products.rows[0].total > 0) {
            return res.status(409).json({
                success: false,
                message: "This category contains products. Move or remove those products before deleting it."
            });
        }

        await pool.query(
            "DELETE FROM categories WHERE id = $1::bigint",
            [id]
        );

        res.json({
            success: true,
            message: "Category deleted successfully."
        });

    } catch (error) {
        console.error("Delete category error:", error.message);

        res.status(500).json({
            success: false,
            message: "Unable to delete category."
        });
    }
});

module.exports = router;
