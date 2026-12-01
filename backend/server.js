const express = require("express");
const path = require("path");
const db = require("./database");
const app = express();
const PORT = process.env.PORT || 3000;
app.use(express.json());
app.use(express.static(path.join(__dirname, "..", "frontend")));

app.get("/api/products", (req, res) => {
 let sql = "SELECT * FROM products WHERE 1=1";
 const p = {};
 if (req.query.search) { sql += " AND (name LIKE @s OR description LIKE @s OR category LIKE @s)"; p.s = `%${req.query.search.trim()}%`; }
 if (req.query.size) { sql += " AND size=@size"; p.size = req.query.size; }
 if (req.query.category) { sql += " AND category=@category"; p.category = req.query.category; }
 if (req.query.sort === "price-low") sql += " ORDER BY price ASC";
 else if (req.query.sort === "price-high") sql += " ORDER BY price DESC";
 else if (req.query.sort === "name") sql += " ORDER BY name ASC";
 else sql += " ORDER BY featured DESC,id ASC";
 res.json(db.prepare(sql).all(p));
});

app.post("/api/orders", (req, res) => {
 const { customerName, email, address, items } = req.body;
 if (!customerName || !email || !address || !Array.isArray(items) || !items.length)
  return res.status(400).json({message:"Please enter your details and add plants to the cart."});
 try {
  const save = db.transaction(() => {
   let total = 0;
   const valid = items.map(item => {
    const product = db.prepare("SELECT id,name,price FROM products WHERE id=?").get(Number(item.productId));
    const quantity = Math.max(1, Math.min(50, Number(item.quantity)||1));
    if (!product) throw new Error("Product not found.");
    total += product.price * quantity;
    return {product,quantity};
   });
   const result = db.prepare("INSERT INTO orders (customer_name,email,address,total) VALUES (?,?,?,?)")
    .run(customerName.trim(),email.trim(),address.trim(),total);
   const orderId = Number(result.lastInsertRowid);
   const add = db.prepare("INSERT INTO order_items (order_id,product_id,product_name,quantity,unit_price) VALUES (?,?,?,?,?)");
   valid.forEach(({product,quantity}) => add.run(orderId,product.id,product.name,quantity,product.price));
   return {orderId,total};
  });
  const result = save();
  res.status(201).json({message:"Order saved!",...result});
 } catch (e) { res.status(400).json({message:e.message}); }
});

app.get("/api/orders/:id", (req,res) => {
 const order = db.prepare("SELECT * FROM orders WHERE id=?").get(Number(req.params.id));
 if (!order) return res.status(404).json({message:"Order not found"});
 const items = db.prepare("SELECT product_name,quantity,unit_price FROM order_items WHERE order_id=?").all(order.id);
 res.json({...order,items});
});
app.get("*",(req,res)=>res.sendFile(path.join(__dirname,"..","frontend","index.html")));
app.listen(PORT,()=>console.log(`Leafy store: http://localhost:${PORT}`));
