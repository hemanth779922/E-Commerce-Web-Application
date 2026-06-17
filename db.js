const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');

const FALLBACK_DB_PATH = path.join(__dirname, 'db-fallback.json');
let isUsingMongoDB = false;

// Mock database storage if MongoDB is not available
let fallbackData = {
  users: [
    // Pre-populate an admin user: admin / admin123
    // password hash for "admin123" using bcryptjs (can be validated on auth)
    {
      id: "usr-admin",
      username: "admin",
      email: "admin@aether.com",
      passwordHash: "$2a$10$i2tMtcZcQ.8z1G2F1x.FWOu0hGkR/lJg.N1XzO2qP9.E55R4TxehC", // bcrypt hash for admin123
      role: "Admin"
    },
    // Pre-populate a standard user: user / user123
    {
      id: "usr-user",
      username: "user",
      email: "user@aether.com",
      passwordHash: "$2a$10$tZ2R8B2qGv2V.f.yC7pWku5G9TzPjQ2HkQ37b3K6q1JzWjXhK6a1a", // bcrypt hash for user123
      role: "User"
    }
  ],
  products: [
    {
      id: "prod-1",
      name: "Nebula Mechanical Keyboard",
      description: "Compact 75% wireless mechanical keyboard with hot-swappable switches, dynamic RGB backlighting, and a premium aluminum case.",
      price: 129.99,
      image: "https://images.unsplash.com/photo-1618384887929-16ec33fab9ef?w=500&auto=format&fit=crop&q=60",
      category: "Peripherals",
      stock: 15
    },
    {
      id: "prod-2",
      name: "Eclipse Wireless Headset",
      description: "High-fidelity spatial audio headset with hybrid active noise cancellation, memory foam earcups, and 40-hour battery life.",
      price: 189.99,
      image: "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=500&auto=format&fit=crop&q=60",
      category: "Audio",
      stock: 8
    },
    {
      id: "prod-3",
      name: "Apex Precision Gaming Mouse",
      description: "Ultra-lightweight ergonomic gaming mouse with 26K DPI optical sensor, optical switches, and lag-free wireless connectivity.",
      price: 79.99,
      image: "https://images.unsplash.com/photo-1615663245857-ac93bb7c39e7?w=500&auto=format&fit=crop&q=60",
      category: "Peripherals",
      stock: 25
    },
    {
      id: "prod-4",
      name: "Aura RGB Desk Mat",
      description: "Extra large water-resistant desk mat featuring edge-to-edge customizable RGB lighting and a high-density micro-woven surface.",
      price: 34.99,
      image: "https://images.unsplash.com/photo-1625842268584-8f329044697c?w=500&auto=format&fit=crop&q=60",
      category: "Accessories",
      stock: 30
    },
    {
      id: "prod-5",
      name: "Solaris Monitor Light Bar",
      description: "Symmetrical screenbar light featuring auto-dimming sensor, adjustable color temperature, and touch control layout to reduce eye strain.",
      price: 59.99,
      image: "https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?w=500&auto=format&fit=crop&q=60",
      category: "Accessories",
      stock: 12
    }
  ],
  orders: []
};

// Initialise fallback file
function initFallbackDB() {
  if (fs.existsSync(FALLBACK_DB_PATH)) {
    try {
      const content = fs.readFileSync(FALLBACK_DB_PATH, 'utf8');
      fallbackData = JSON.parse(content);
    } catch (err) {
      console.error("Error reading fallback JSON DB:", err);
    }
  } else {
    saveFallbackDB();
  }
}

function saveFallbackDB() {
  try {
    fs.writeFileSync(FALLBACK_DB_PATH, JSON.stringify(fallbackData, null, 2), 'utf8');
  } catch (err) {
    console.error("Error saving fallback JSON DB:", err);
  }
}

// Connect to MongoDB
async function connectDB(mongoUri) {
  try {
    console.log("Connecting to MongoDB...");
    await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 3000 // Timeout after 3 seconds
    });
    isUsingMongoDB = true;
    console.log("Successfully connected to MongoDB!");
    
    // Seed default products if database is empty
    const Product = require('./models/Product');
    const User = require('./models/User');
    const count = await Product.countDocuments();
    if (count === 0) {
      console.log("Seeding default products in MongoDB...");
      await Product.insertMany(fallbackData.products.map(p => {
        const { id, ...prod } = p;
        return prod;
      }));
    }
    const userCount = await User.countDocuments();
    if (userCount === 0) {
      console.log("Seeding default users in MongoDB...");
      // Add admin and user
      await User.create({
        username: "admin",
        email: "admin@aether.com",
        passwordHash: "$2a$10$i2tMtcZcQ.8z1G2F1x.FWOu0hGkR/lJg.N1XzO2qP9.E55R4TxehC",
        role: "Admin"
      });
      await User.create({
        username: "user",
        email: "user@aether.com",
        passwordHash: "$2a$10$tZ2R8B2qGv2V.f.yC7pWku5G9TzPjQ2HkQ37b3K6q1JzWjXhK6a1a",
        role: "User"
      });
    }
  } catch (err) {
    console.warn("MongoDB connection failed. Falling back to local JSON database storage.");
    console.warn("Reason:", err.message);
    isUsingMongoDB = false;
    initFallbackDB();
  }
}

module.exports = {
  connectDB,
  isMongoDB: () => isUsingMongoDB,
  getFallbackData: () => fallbackData,
  saveFallbackDB
};
