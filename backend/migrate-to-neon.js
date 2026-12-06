
require("dotenv").config();

const fs = require("fs");
const path = require("path");
const SQLite = require("better-sqlite3");
const { Pool } = require("pg");

async function main() {
  if (!process.env.DATABASE_URL) {
    throw new Error(
      "DATABASE_URL is missing. Check your .env file."
    );
  }

  const backupPath = path.resolve(
    process.argv[2] ||
    path.join(__dirname, "..", "leafy-backup.sql")
  );

  if (!fs.existsSync(backupPath)) {
    throw new Error(`Backup file not found: ${backupPath}`);
  }

  // Load SQLite backup safely
  const sqlite = new SQLite(":memory:");

  try {
    let backupSQL = fs.readFileSync(backupPath, "utf8");

    // Prevent backup SQL from enabling foreign-key checks
    backupSQL = backupSQL.replace(
      /PRAGMA\s+foreign_keys\s*=\s*ON\s*;?/gi,
      ""
    );

    sqlite.pragma("foreign_keys = OFF");
    sqlite.exec(backupSQL);

    // Read backup records
    const products = sqlite
      .prepare("SELECT * FROM products ORDER BY id")
      .all();

    const orders = sqlite
      .prepare("SELECT * FROM orders ORDER BY id")
      .all();

    const orderItems = sqlite
      .prepare("SELECT * FROM order_items ORDER BY id")
      .all();

    console.log(
      `Backup checked: ${products.length} plants, ${orders.length} orders, ${orderItems.length} order items.`
    );

    // Confirm SQLite relationships
    const foreignKeyProblems = sqlite.pragma("foreign_key_check");

    if (foreignKeyProblems.length > 0) {
      throw new Error(
        "Backup contains foreign-key problems: " +
        JSON.stringify(foreignKeyProblems)
      );
    }

    const pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: {
        rejectUnauthorized: false
      }
    });

    const client = await pool.connect();

    try {
      // Create PostgreSQL tables
      await client.query(`
        CREATE TABLE IF NOT EXISTS products (
          id SERIAL PRIMARY KEY,
          name TEXT NOT NULL,
          category TEXT NOT NULL,
          price INTEGER NOT NULL,
          old_price INTEGER,
          size TEXT,
          description TEXT,
          image TEXT,
          featured INTEGER DEFAULT 0
        );

        CREATE TABLE IF NOT EXISTS orders (
          id SERIAL PRIMARY KEY,
          customer_name TEXT NOT NULL,
          email TEXT NOT NULL,
          address TEXT NOT NULL,
          total INTEGER NOT NULL,
          status TEXT DEFAULT 'Pending',
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS order_items (
          id SERIAL PRIMARY KEY,
          order_id INTEGER NOT NULL REFERENCES orders(id),
          product_id INTEGER NOT NULL REFERENCES products(id),
          product_name TEXT NOT NULL,
          quantity INTEGER NOT NULL,
          unit_price INTEGER NOT NULL
        );
      `);

      await client.query("BEGIN");

      // Insert plants first
      for (const p of products) {
        await client.query(
          `INSERT INTO products
            (id, name, category, price, old_price, size,
             description, image, featured)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
           ON CONFLICT (id) DO UPDATE SET
             name = EXCLUDED.name,
             category = EXCLUDED.category,
             price = EXCLUDED.price,
             old_price = EXCLUDED.old_price,
             size = EXCLUDED.size,
             description = EXCLUDED.description,
             image = EXCLUDED.image,
             featured = EXCLUDED.featured`,
          [
            p.id,
            p.name,
            p.category,
            p.price,
            p.old_price,
            p.size,
            p.description,
            p.image,
            p.featured
          ]
        );
      }

      // Insert orders second
      for (const o of orders) {
        await client.query(
          `INSERT INTO orders
            (id, customer_name, email, address,
             total, status, created_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7)
           ON CONFLICT (id) DO NOTHING`,
          [
            o.id,
            o.customer_name,
            o.email,
            o.address,
            o.total,
            o.status,
            o.created_at
          ]
        );
      }

      // Insert order items last
      for (const item of orderItems) {
        await client.query(
          `INSERT INTO order_items
            (id, order_id, product_id, product_name,
             quantity, unit_price)
           VALUES ($1,$2,$3,$4,$5,$6)
           ON CONFLICT (id) DO NOTHING`,
          [
            item.id,
            item.order_id,
            item.product_id,
            item.product_name,
            item.quantity,
            item.unit_price
          ]
        );
      }

      // Reset auto-increment sequences
      for (const table of [
        "products",
        "orders",
        "order_items"
      ]) {
        await client.query(
          `SELECT setval(
            pg_get_serial_sequence('${table}', 'id'),
            COALESCE((SELECT MAX(id) FROM ${table}), 1),
            EXISTS(SELECT 1 FROM ${table})
          )`
        );
      }

      // Verify final totals
      const counts = await client.query(`
        SELECT
          (SELECT COUNT(*) FROM products) AS plants,
          (SELECT COUNT(*) FROM orders) AS orders,
          (SELECT COUNT(*) FROM order_items) AS order_items
      `);

      await client.query("COMMIT");

      console.log("Neon data totals:", counts.rows[0]);
      console.log("Migration finished successfully!");

    } catch (error) {
      await client.query("ROLLBACK");
      throw error;

    } finally {
      client.release();
      await pool.end();
    }

  } finally {
    sqlite.close();
  }
}

main().catch((error) => {
  console.error("Migration failed:", error.message);
  process.exitCode = 1;
});
