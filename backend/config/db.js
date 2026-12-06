
const { Pool } = require("pg");

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: {
    rejectUnauthorized: false
  },
  connectionTimeoutMillis: 15000,
  idleTimeoutMillis: 30000,
  max: 10
});

const connectDB = async () => {
  let client;

  try {
    console.log("Connecting to Neon PostgreSQL...");

    client = await pool.connect();

    console.log("Neon PostgreSQL connected successfully");
  } catch (error) {
    console.error("Database connection failed:", error.message);
    throw error;
  } finally {
    if (client) {
      client.release();
    }
  }
};

module.exports = {
  pool,
  connectDB
};
