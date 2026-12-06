
const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");

dotenv.config();

// ======================================
// DATABASE
// ======================================
const { pool, connectDB } = require("./config/db");

// ======================================
// EXISTING ROUTES
// ======================================
const adminAuthRoutes = require("./routes/adminAuth");
const adminDashboardRoutes = require("./routes/adminDashboard");
const productRoutes = require("./routes/products");
const categoryRoutes = require("./routes/categories");
const customerAuthRoutes = require("./routes/customerAuth");
const orderRoutes = require("./routes/orders");
const adminOrderRoutes = require("./routes/adminOrders");
const inventoryRoutes = require("./routes/inventory");
const reviewRoutes = require("./routes/reviews");
const adminReviewRoutes = require("./routes/adminReviews");
const adminCustomersRoutes = require("./routes/adminCustomers");
const testimonialRoutes = require("./routes/testimonials");

// ======================================
// NEW BUSINESS MANAGEMENT ROUTES
// ======================================
const customerMessagesRoutes = require("./routes/customerMessages");
const adminMessagesRoutes = require("./routes/adminMessages");
const businessReportsRoutes = require("./routes/businessReports");

// ======================================
// APP CONFIGURATION
// ======================================
const app = express();
const PORT = process.env.PORT || 5000;

app.use(helmet());
app.use(cors());

app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));

// ======================================
// API RATE LIMIT
// ======================================
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false
});

app.use("/api/", limiter);

// ======================================
// ADMIN AUTHENTICATION
// ======================================
app.use("/api/admin/auth", adminAuthRoutes);

// ======================================
// ADMIN DASHBOARD
// ======================================
app.use("/api/admin", adminDashboardRoutes);

// ======================================
// PRODUCTS AND CATEGORIES
// ======================================
app.use("/api/products", productRoutes);
app.use("/api/categories", categoryRoutes);

// ======================================
// CUSTOMER AUTHENTICATION AND ORDERS
// ======================================
app.use("/api/customer/auth", customerAuthRoutes);
app.use("/api/orders", orderRoutes);

// ======================================
// ADMIN ORDERS AND INVENTORY
// ======================================
app.use("/api/admin/orders", adminOrderRoutes);
app.use("/api/admin/inventory", inventoryRoutes);

// ======================================
// REVIEWS AND TESTIMONIALS
// ======================================
app.use("/api/reviews", reviewRoutes);
app.use("/api/admin/reviews", adminReviewRoutes);
app.use("/api/admin/customers", adminCustomersRoutes);
app.use("/api/testimonials", testimonialRoutes);

// ======================================
// CUSTOMER AND ADMIN MESSAGING
// ======================================
app.use("/api/customer/messages", customerMessagesRoutes);
app.use("/api/admin/messages", adminMessagesRoutes);

// ======================================
// BUSINESS TRACKER AND REPORTS
// ======================================
app.use("/api/admin/business-reports", businessReportsRoutes);

// ======================================
// ROOT ROUTE
// ======================================
app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "JUSTMI LUXURIES backend is running."
  });
});

// ======================================
// API HEALTH CHECK
// ======================================
app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    message: "JUSTMI LUXURIES API is healthy.",
    timestamp: new Date().toISOString()
  });
});

// ======================================
// DATABASE HEALTH CHECK
// ======================================
app.get("/api/db-health", async (req, res) => {
  try {
    await pool.query("SELECT 1");

    res.json({
      success: true,
      message: "Neon PostgreSQL database connected successfully."
    });
  } catch (error) {
    console.error("Database health check failed:", error);

    res.status(500).json({
      success: false,
      message: "Database connection failed."
    });
  }
});

// ======================================
// NOT FOUND HANDLER
// ======================================
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "API route not found."
  });
});

// ======================================
// GLOBAL ERROR HANDLER
// ======================================
app.use((error, req, res, next) => {
  console.error("Server error:", error);

  res.status(500).json({
    success: false,
    message: "An unexpected server error occurred."
  });
});

// ======================================
// START SERVER
// ======================================
const startServer = async () => {
  try {
    await connectDB();

    app.listen(PORT, () => {
      console.log("-----------------------------------");
      console.log("JUSTMI LUXURIES BACKEND");
      console.log("-----------------------------------");
      console.log(`Server running on port ${PORT}`);
      console.log("Neon PostgreSQL connected.");
      console.log("Customer messaging routes ready.");
      console.log("Admin messaging routes ready.");
      console.log("Business reports routes ready.");
      console.log("-----------------------------------");
    });
  } catch (error) {
    console.error("Unable to start JUSTMI LUXURIES backend:", error);
    process.exit(1);
  }
};

startServer();
