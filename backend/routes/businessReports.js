
const express = require("express");
const { pool } = require("../config/db");
const protectAdmin = require("../middleware/adminAuth");

const router = express.Router();

router.use(protectAdmin);

// ======================================
// DATE RANGE HELPER
// ======================================
function getDateRange(period) {
  const now = new Date();
  const end = new Date(now);
  const start = new Date(now);

  switch (period) {
    case "daily":
      start.setHours(0, 0, 0, 0);
      break;

    case "weekly": {
      const day = (start.getDay() + 6) % 7;
      start.setDate(start.getDate() - day);
      start.setHours(0, 0, 0, 0);
      break;
    }

    case "monthly":
      start.setDate(1);
      start.setHours(0, 0, 0, 0);
      break;

    case "yearly":
      start.setMonth(0, 1);
      start.setHours(0, 0, 0, 0);
      break;

    default:
      return null;
  }

  return { start, end };
}

// ======================================
// BUSINESS PERFORMANCE SUMMARY
// GET /api/admin/business-reports/summary
// ======================================
router.get("/summary", async (req, res) => {
  try {
    const period = String(req.query.period || "monthly").toLowerCase();
    const range = getDateRange(period);

    if (!range) {
      return res.status(400).json({
        success: false,
        message: "Period must be daily, weekly, monthly or yearly."
      });
    }

    const result = await pool.query(
      `SELECT
         COUNT(*)::INTEGER AS total_orders,
         COUNT(*) FILTER (
           WHERE LOWER(status) IN ('completed', 'delivered')
         )::INTEGER AS completed_orders,
         COUNT(*) FILTER (
           WHERE LOWER(status) IN ('pending', 'processing')
         )::INTEGER AS pending_orders,
         COUNT(*) FILTER (
           WHERE LOWER(payment_status) = 'paid'
         )::INTEGER AS paid_orders,
         COUNT(*) FILTER (
           WHERE LOWER(payment_status) IN ('pending', 'unpaid')
         )::INTEGER AS unpaid_orders,
         COALESCE(SUM(total_amount), 0)::NUMERIC AS sales_revenue,
         COALESCE(
           SUM(total_amount) FILTER (
             WHERE LOWER(payment_status) = 'paid'
           ), 0
         )::NUMERIC AS paid_revenue,
         COALESCE(
           AVG(total_amount), 0
         )::NUMERIC AS average_order_value
       FROM orders
       WHERE created_at >= $1 AND created_at <= $2`,
      [range.start, range.end]
    );

    const units = await pool.query(
      `SELECT COALESCE(SUM(oi.quantity), 0)::INTEGER AS units_sold
       FROM order_items oi
       INNER JOIN orders o ON o.id = oi.order_id
       WHERE o.created_at >= $1 AND o.created_at <= $2`,
      [range.start, range.end]
    );

    res.json({
      success: true,
      period,
      start_date: range.start,
      end_date: range.end,
      summary: {
        ...result.rows[0],
        units_sold: units.rows[0].units_sold
      }
    });
  } catch (error) {
    console.error("Business summary error:", error);
    res.status(500).json({
      success: false,
      message: "Unable to load business summary."
    });
  }
});

// ======================================
// SALES PERFORMANCE OVER TIME
// GET /api/admin/business-reports/sales
// ======================================
router.get("/sales", async (req, res) => {
  try {
    const period = String(req.query.period || "monthly").toLowerCase();
    const range = getDateRange(period);

    if (!range) {
      return res.status(400).json({
        success: false,
        message: "Invalid report period."
      });
    }

    const result = await pool.query(
      `SELECT
         DATE(created_at) AS sales_date,
         COUNT(*)::INTEGER AS orders,
         COALESCE(SUM(total_amount), 0)::NUMERIC AS sales_revenue,
         COALESCE(
           SUM(total_amount) FILTER (
             WHERE LOWER(payment_status) = 'paid'
           ), 0
         )::NUMERIC AS paid_revenue
       FROM orders
       WHERE created_at >= $1 AND created_at <= $2
       GROUP BY DATE(created_at)
       ORDER BY sales_date ASC`,
      [range.start, range.end]
    );

    res.json({
      success: true,
      period,
      sales: result.rows
    });
  } catch (error) {
    console.error("Sales report error:", error);
    res.status(500).json({
      success: false,
      message: "Unable to load sales report."
    });
  }
});

// ======================================
// BEST-SELLING PRODUCTS
// GET /api/admin/business-reports/products
// ======================================
router.get("/products", async (req, res) => {
  try {
    const period = String(req.query.period || "monthly").toLowerCase();
    const range = getDateRange(period);

    if (!range) {
      return res.status(400).json({
        success: false,
        message: "Invalid report period."
      });
    }

    const result = await pool.query(
      `SELECT
         oi.product_id,
         oi.product_name,
         COALESCE(SUM(oi.quantity), 0)::INTEGER AS units_sold,
         COALESCE(SUM(oi.subtotal), 0)::NUMERIC AS sales_revenue
       FROM order_items oi
       INNER JOIN orders o ON o.id = oi.order_id
       WHERE o.created_at >= $1 AND o.created_at <= $2
       GROUP BY oi.product_id, oi.product_name
       ORDER BY units_sold DESC, sales_revenue DESC
       LIMIT 20`,
      [range.start, range.end]
    );

    res.json({
      success: true,
      period,
      products: result.rows
    });
  } catch (error) {
    console.error("Best-selling products error:", error);
    res.status(500).json({
      success: false,
      message: "Unable to load product performance."
    });
  }
});

// ======================================
// PAYMENT BREAKDOWN
// GET /api/admin/business-reports/payments
// ======================================
router.get("/payments", async (req, res) => {
  try {
    const period = String(req.query.period || "monthly").toLowerCase();
    const range = getDateRange(period);

    if (!range) {
      return res.status(400).json({
        success: false,
        message: "Invalid report period."
      });
    }

    const result = await pool.query(
      `SELECT
         COALESCE(payment_status, 'unknown') AS payment_status,
         COUNT(*)::INTEGER AS order_count,
         COALESCE(SUM(total_amount), 0)::NUMERIC AS sales_revenue
       FROM orders
       WHERE created_at >= $1 AND created_at <= $2
       GROUP BY payment_status
       ORDER BY order_count DESC`,
      [range.start, range.end]
    );

    res.json({
      success: true,
      period,
      payments: result.rows
    });
  } catch (error) {
    console.error("Payment report error:", error);
    res.status(500).json({
      success: false,
      message: "Unable to load payment breakdown."
    });
  }
});

// ======================================
// BUSINESS ACTIVITY HISTORY
// GET /api/admin/business-reports/activities
// ======================================
router.get("/activities", async (req, res) => {
  try {
    const limit = Math.min(
      Math.max(parseInt(req.query.limit, 10) || 100, 1),
      300
    );

    const result = await pool.query(
      `SELECT
         l.id,
         l.activity_type,
         l.description,
         l.entity_type,
         l.entity_id,
         l.created_at,
         a.name AS admin_name
       FROM business_activity_logs l
       LEFT JOIN admins a ON a.id = l.admin_id
       ORDER BY l.created_at DESC
       LIMIT $1`,
      [limit]
    );

    res.json({
      success: true,
      activities: result.rows
    });
  } catch (error) {
    console.error("Business activity error:", error);
    res.status(500).json({
      success: false,
      message: "Unable to load business activity history."
    });
  }
});

// ======================================
// RECORD AN ADMIN BUSINESS ACTIVITY
// POST /api/admin/business-reports/activities
// ======================================
router.post("/activities", async (req, res) => {
  try {
    const activityType = String(req.body.activity_type || "").trim();
    const description = String(req.body.description || "").trim();
    const entityType = req.body.entity_type
      ? String(req.body.entity_type).trim()
      : null;
    const entityId = req.body.entity_id || null;

    if (!activityType || !description) {
      return res.status(400).json({
        success: false,
        message: "Activity type and description are required."
      });
    }

    if (activityType.length > 100 || description.length > 2000) {
      return res.status(400).json({
        success: false,
        message: "Activity details are too long."
      });
    }

    const adminId = req.admin?.id || req.admin?.adminId || null;

    const result = await pool.query(
      `INSERT INTO business_activity_logs
        (admin_id, activity_type, description, entity_type, entity_id)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [adminId, activityType, description, entityType, entityId]
    );

    res.status(201).json({
      success: true,
      message: "Business activity recorded.",
      activity: result.rows[0]
    });
  } catch (error) {
    console.error("Record business activity error:", error);
    res.status(500).json({
      success: false,
      message: "Unable to record business activity."
    });
  }
});

module.exports = router;
