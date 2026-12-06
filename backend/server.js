
const express = require("express");
const path = require("path");
const { pool } = require("./database");

const app = express();

app.use(express.json());
app.use(express.static(path.join(__dirname, "..", "public")));

app.get("/api/products", async (req, res) => {
  try {
    let sql = "SELECT * FROM products WHERE 1=1";
    const values = [];

    if (req.query.search) {
      values.push(`%${req.query.search.trim()}%`);
      const n = values.length;
      sql += ` AND (name ILIKE $${n} OR description ILIKE $${n} OR category ILIKE $${n})`;
    }

    if (req.query.size) {
      values.push(req.query.size);
      sql += ` AND size = $${values.length}`;
    }

    if (req.query.category) {
      values.push(req.query.category);
      sql += ` AND category = $${values.length}`;
    }

    if (req.query.sort === "price-low") {
      sql += " ORDER BY price ASC";
    } else if (req.query.sort === "price-high") {
      sql += " ORDER BY price DESC";
    } else if (req.query.sort === "name") {
      sql += " ORDER BY name ASC";
    } else {
      sql += " ORDER BY featured DESC, id ASC";
    }

    const result = await pool.query(sql, values);
    res.json(result.rows);
  } catch (error) {
    console.error("Products error:", error);
    res.status(500).json({ message: "Could not load products." });
  }
});

app.post("/api/orders", async (req, res) => {
  const { customerName, email, address, items } = req.body;

  if (!customerName || !email || !address || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({
      message: "Please enter your details and add plants to the cart."
    });
  }

  let client;

  try {
    client = await pool.connect();
    await client.query("BEGIN");

    let total = 0;
    const validItems = [];

    for (const item of items) {
      const productResult = await client.query(
        "SELECT id, name, price FROM products WHERE id = $1",
        [Number(item.productId)]
      );

      const product = productResult.rows[0];

      if (!product) throw new Error("Product not found.");

      const quantity = Math.max(1, Math.min(50, Number(item.quantity) || 1));
      total += product.price * quantity;
      validItems.push({ product, quantity });
    }

    const orderResult = await client.query(
      `INSERT INTO orders (customer_name, email, address, total)
       VALUES ($1, $2, $3, $4) RETURNING id`,
      [customerName.trim(), email.trim(), address.trim(), total]
    );

    const orderId = orderResult.rows[0].id;

    for (const { product, quantity } of validItems) {
      await client.query(
        `INSERT INTO order_items
         (order_id, product_id, product_name, quantity, unit_price)
         VALUES ($1, $2, $3, $4, $5)`,
        [orderId, product.id, product.name, quantity, product.price]
      );
    }

    await client.query("COMMIT");
    res.status(201).json({ message: "Order saved!", orderId, total });
  } catch (error) {
    if (client) await client.query("ROLLBACK");
    console.error("Order error:", error);
    res.status(400).json({ message: error.message });
  } finally {
    if (client) client.release();
  }
});

app.get("/api/orders/:id", async (req, res) => {
  try {
    const orderResult = await pool.query(
      "SELECT * FROM orders WHERE id = $1",
      [Number(req.params.id)]
    );

    const order = orderResult.rows[0];

    if (!order) {
      return res.status(404).json({ message: "Order not found" });
    }

    const itemsResult = await pool.query(
      `SELECT product_name, quantity, unit_price
       FROM order_items WHERE order_id = $1`,
      [order.id]
    );

    res.json({ ...order, items: itemsResult.rows });
  } catch (error) {
    console.error("Order lookup error:", error);
    res.status(500).json({ message: "Could not load order." });
  }
});

app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "..", "public", "index.html"));
});

module.exports = app;
