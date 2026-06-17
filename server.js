require('dotenv').config();
const express = require('express');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const path = require('path');
const db = require('./db');

// Models (will only be used if MongoDB is active)
const User = require('./models/User');
const Product = require('./models/Product');
const Order = require('./models/Order');

const app = express();
const PORT = process.env.PORT || 3003;

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

app.use(session({
  secret: process.env.SESSION_SECRET || 'ecommerce-default-secret-998877',
  resave: false,
  saveUninitialized: false,
  cookie: {
    maxAge: 1000 * 60 * 60 * 24, // 24 hours
    httpOnly: true,
    sameSite: 'lax'
  }
}));

// Connect Database
db.connectDB(process.env.MONGO_URI);

// Auth Middlewares
function requireAuth(req, res, next) {
  if (req.session.userId) {
    next();
  } else {
    res.status(401).json({ error: 'Unauthorized. Please log in.' });
  }
}

function requireAdmin(req, res, next) {
  if (req.session.userId && req.session.role === 'Admin') {
    next();
  } else {
    res.status(403).json({ error: 'Access denied. Administrator privileges required.' });
  }
}

// ==========================================
// AUTHENTICATION ENDPOINTS
// ==========================================

// Get current session user
app.get('/api/auth/me', async (req, res) => {
  if (!req.session.userId) {
    return res.status(401).json({ error: 'Not authenticated' });
  }
  
  try {
    if (db.isMongoDB()) {
      const user = await User.findById(req.session.userId);
      if (!user) return res.status(404).json({ error: 'User not found' });
      return res.json({ id: user._id, username: user.username, email: user.email, role: user.role });
    } else {
      const user = db.getFallbackData().users.find(u => u.id === req.session.userId);
      if (!user) return res.status(404).json({ error: 'User not found' });
      return res.json({ id: user.id, username: user.username, email: user.email, role: user.role });
    }
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Register a new user
app.post('/api/auth/register', async (req, res) => {
  const { username, email, password, role } = req.body;
  if (!username || !email || !password) {
    return res.status(400).json({ error: 'All fields are required' });
  }

  try {
    const salt = bcrypt.genSaltSync(10);
    const passwordHash = bcrypt.hashSync(password, salt);
    // Force role to be User unless we explicitly want to sign up an admin
    const userRole = (role === 'Admin') ? 'Admin' : 'User';

    if (db.isMongoDB()) {
      const existing = await User.findOne({ $or: [{ username }, { email }] });
      if (existing) {
        return res.status(400).json({ error: 'Username or email already exists' });
      }
      const newUser = await User.create({ username, email, passwordHash, role: userRole });
      req.session.userId = newUser._id;
      req.session.role = newUser.role;
      return res.status(201).json({ id: newUser._id, username: newUser.username, role: newUser.role });
    } else {
      const data = db.getFallbackData();
      const existing = data.users.find(u => u.username.toLowerCase() === username.toLowerCase() || u.email.toLowerCase() === email.toLowerCase());
      if (existing) {
        return res.status(400).json({ error: 'Username or email already exists' });
      }
      const newUser = {
        id: 'usr-' + Math.random().toString(36).substr(2, 9),
        username,
        email,
        passwordHash,
        role: userRole
      };
      data.users.push(newUser);
      db.saveFallbackDB();
      req.session.userId = newUser.id;
      req.session.role = newUser.role;
      return res.status(201).json({ id: newUser.id, username: newUser.username, role: newUser.role });
    }
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Login User
app.post('/api/auth/login', async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password are required' });
  }

  try {
    let user;
    if (db.isMongoDB()) {
      user = await User.findOne({ username });
    } else {
      user = db.getFallbackData().users.find(u => u.username === username);
    }

    if (!user || !bcrypt.compareSync(password, user.passwordHash)) {
      return res.status(400).json({ error: 'Invalid credentials' });
    }

    req.session.userId = db.isMongoDB() ? user._id : user.id;
    req.session.role = user.role;
    res.json({ message: 'Login successful', user: { id: req.session.userId, username: user.username, role: user.role } });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Logout User
app.post('/api/auth/logout', (req, res) => {
  req.session.destroy(err => {
    if (err) return res.status(500).json({ error: 'Logout failed' });
    res.clearCookie('connect.sid');
    res.json({ message: 'Logout successful' });
  });
});


// ==========================================
// PRODUCT ENDPOINTS
// ==========================================

// Get all products
app.get('/api/products', async (req, res) => {
  try {
    if (db.isMongoDB()) {
      const products = await Product.find({});
      res.json(products);
    } else {
      res.json(db.getFallbackData().products);
    }
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Add a product (Admin only)
app.post('/api/products', requireAdmin, async (req, res) => {
  const { name, description, price, image, category, stock } = req.body;
  if (!name || !description || price === undefined || !image || !category || stock === undefined) {
    return res.status(400).json({ error: 'All product fields are required' });
  }

  try {
    const productPrice = parseFloat(price);
    const productStock = parseInt(stock);

    if (db.isMongoDB()) {
      const newProduct = await Product.create({ name, description, price: productPrice, image, category, stock: productStock });
      res.status(201).json(newProduct);
    } else {
      const data = db.getFallbackData();
      const newProduct = {
        id: 'prod-' + Math.random().toString(36).substr(2, 9),
        name,
        description,
        price: productPrice,
        image,
        category,
        stock: productStock
      };
      data.products.push(newProduct);
      db.saveFallbackDB();
      res.status(201).json(newProduct);
    }
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Update a product (Admin only)
app.put('/api/products/:id', requireAdmin, async (req, res) => {
  const { id } = req.params;
  const { name, description, price, image, category, stock } = req.body;

  try {
    if (db.isMongoDB()) {
      const updated = await Product.findByIdAndUpdate(id, { name, description, price, image, category, stock }, { new: true });
      if (!updated) return res.status(404).json({ error: 'Product not found' });
      res.json(updated);
    } else {
      const data = db.getFallbackData();
      const idx = data.products.findIndex(p => p.id === id);
      if (idx === -1) return res.status(404).json({ error: 'Product not found' });
      data.products[idx] = {
        ...data.products[idx],
        name: name !== undefined ? name : data.products[idx].name,
        description: description !== undefined ? description : data.products[idx].description,
        price: price !== undefined ? parseFloat(price) : data.products[idx].price,
        image: image !== undefined ? image : data.products[idx].image,
        category: category !== undefined ? category : data.products[idx].category,
        stock: stock !== undefined ? parseInt(stock) : data.products[idx].stock
      };
      db.saveFallbackDB();
      res.json(data.products[idx]);
    }
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Delete a product (Admin only)
app.delete('/api/products/:id', requireAdmin, async (req, res) => {
  const { id } = req.params;

  try {
    if (db.isMongoDB()) {
      const deleted = await Product.findByIdAndDelete(id);
      if (!deleted) return res.status(404).json({ error: 'Product not found' });
      res.json({ message: 'Product deleted successfully' });
    } else {
      const data = db.getFallbackData();
      const idx = data.products.findIndex(p => p.id === id);
      if (idx === -1) return res.status(404).json({ error: 'Product not found' });
      data.products.splice(idx, 1);
      db.saveFallbackDB();
      res.json({ message: 'Product deleted successfully' });
    }
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});


// ==========================================
// ORDER ENDPOINTS
// ==========================================

// Create an order
app.post('/api/orders', requireAuth, async (req, res) => {
  const { items } = req.body;
  if (!items || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Order items are required' });
  }

  try {
    let totalAmount = 0;
    const orderItems = [];

    // Fetch user details for the order
    let username = '';
    if (db.isMongoDB()) {
      const u = await User.findById(req.session.userId);
      username = u.username;
    } else {
      const u = db.getFallbackData().users.find(usr => usr.id === req.session.userId);
      username = u.username;
    }

    // Process and validate stock for items
    for (const item of items) {
      if (db.isMongoDB()) {
        const prod = await Product.findById(item.productId);
        if (!prod) {
          return res.status(404).json({ error: `Product ${item.name} not found` });
        }
        if (prod.stock < item.quantity) {
          return res.status(400).json({ error: `Insufficient stock for product: ${prod.name}` });
        }
        prod.stock -= item.quantity;
        await prod.save();
        totalAmount += prod.price * item.quantity;
        orderItems.push({
          productId: prod._id.toString(),
          name: prod.name,
          price: prod.price,
          quantity: item.quantity
        });
      } else {
        const data = db.getFallbackData();
        const prod = data.products.find(p => p.id === item.productId);
        if (!prod) {
          return res.status(404).json({ error: `Product ${item.name} not found` });
        }
        if (prod.stock < item.quantity) {
          return res.status(400).json({ error: `Insufficient stock for product: ${prod.name}` });
        }
        prod.stock -= item.quantity;
        totalAmount += prod.price * item.quantity;
        orderItems.push({
          productId: prod.id,
          name: prod.name,
          price: prod.price,
          quantity: item.quantity
        });
      }
    }

    // Save order
    if (db.isMongoDB()) {
      const newOrder = await Order.create({
        userId: req.session.userId.toString(),
        username,
        items: orderItems,
        totalAmount: parseFloat(totalAmount.toFixed(2)),
        status: 'Pending'
      });
      res.status(201).json(newOrder);
    } else {
      const data = db.getFallbackData();
      const newOrder = {
        id: 'ord-' + Math.random().toString(36).substr(2, 9).toUpperCase(),
        userId: req.session.userId,
        username,
        items: orderItems,
        totalAmount: parseFloat(totalAmount.toFixed(2)),
        status: 'Pending',
        createdAt: new Date().toISOString()
      };
      data.orders.push(newOrder);
      db.saveFallbackDB();
      res.status(201).json(newOrder);
    }
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get logged-in user's orders
app.get('/api/orders/my', requireAuth, async (req, res) => {
  try {
    if (db.isMongoDB()) {
      const orders = await Order.find({ userId: req.session.userId.toString() }).sort({ createdAt: -1 });
      res.json(orders);
    } else {
      const orders = db.getFallbackData().orders
        .filter(o => o.userId === req.session.userId)
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      res.json(orders);
    }
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Admin endpoints: Get all orders
app.get('/api/orders', requireAdmin, async (req, res) => {
  try {
    if (db.isMongoDB()) {
      const orders = await Order.find({}).sort({ createdAt: -1 });
      res.json(orders);
    } else {
      const orders = [...db.getFallbackData().orders].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      res.json(orders);
    }
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Admin endpoints: Update order status
app.put('/api/orders/:id/status', requireAdmin, async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;
  if (!status) return res.status(400).json({ error: 'Status is required' });

  try {
    if (db.isMongoDB()) {
      const order = await Order.findByIdAndUpdate(id, { status }, { new: true });
      if (!order) return res.status(404).json({ error: 'Order not found' });
      res.json(order);
    } else {
      const data = db.getFallbackData();
      const order = data.orders.find(o => o.id === id);
      if (!order) return res.status(404).json({ error: 'Order not found' });
      order.status = status;
      db.saveFallbackDB();
      res.json(order);
    }
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Admin dashboard analytics route
app.get('/api/admin/stats', requireAdmin, async (req, res) => {
  try {
    let totalSales = 0;
    let ordersCount = 0;
    let usersCount = 0;
    let productsCount = 0;

    if (db.isMongoDB()) {
      ordersCount = await Order.countDocuments();
      usersCount = await User.countDocuments();
      productsCount = await Product.countDocuments();
      
      const orders = await Order.find({ status: { $ne: 'Cancelled' } });
      totalSales = orders.reduce((sum, order) => sum + order.totalAmount, 0);
    } else {
      const data = db.getFallbackData();
      ordersCount = data.orders.length;
      usersCount = data.users.length;
      productsCount = data.products.length;
      totalSales = data.orders
        .filter(o => o.status !== 'Cancelled')
        .reduce((sum, order) => sum + order.totalAmount, 0);
    }

    res.json({
      totalSales: parseFloat(totalSales.toFixed(2)),
      ordersCount,
      usersCount,
      productsCount
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Catch-all to serve index.html
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Task 3: E-Commerce store running at http://localhost:${PORT}`);
});
