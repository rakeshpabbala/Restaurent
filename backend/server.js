import express from "express";
import cors from "cors";
import { connectDB } from "./config/db.js";
import userRouter from "./routes/userRoute.js";
import foodRouter from "./routes/foodRoute.js";
import cartRouter from "./routes/cartRoute.js";
import orderRouter from "./routes/orderRoute.js";
import dotenv from 'dotenv';
import tableBookingRouter from "./routes/tableBookingRoute.js";
// Load environment variables FIRST
dotenv.config();

// Debug environment variables
console.log('🔍 Environment Variables Check:');
console.log('   RAZORPAY_KEY_ID:', process.env.RAZORPAY_KEY_ID ? '✅ Present' : '❌ Missing');
console.log('   RAZORPAY_KEY_SECRET:', process.env.RAZORPAY_KEY_SECRET ? '✅ Present' : '❌ Missing');
console.log('   NODE_ENV:', process.env.NODE_ENV || 'not set');
console.log('   PORT:', process.env.PORT || '4000 (default)');

// App config
const app = express();
const port = process.env.PORT || 4000;

// Middlewares
app.use(express.json());
app.use(cors());

// DB connection
connectDB();

// API endpoints
app.use("/api/user", userRouter);
app.use("/api/food", foodRouter);
app.use("/api/cart", cartRouter);
app.use("/api/order", orderRouter);
app.use("/images", express.static('uploads'));
app.use("/api/table-booking", tableBookingRouter);
// Health check
app.get("/", (req, res) => {
    res.json({ 
        success: true, 
        message: "🍕 Food Delivery API Running",
        razorpay: process.env.RAZORPAY_KEY_ID ? "✅ Configured" : "❌ Not Configured",
        timestamp: new Date().toISOString()
    });
});

// Razorpay status check
app.get("/api/razorpay-status", (req, res) => {
    const razorpayConfig = {
        configured: !!process.env.RAZORPAY_KEY_ID && !!process.env.RAZORPAY_KEY_SECRET,
        key_id: process.env.RAZORPAY_KEY_ID ? "✅ Set" : "❌ Missing",
        key_secret: process.env.RAZORPAY_KEY_SECRET ? "✅ Set" : "❌ Missing",
        key_id_length: process.env.RAZORPAY_KEY_ID?.length || 0,
        key_secret_length: process.env.RAZORPAY_KEY_SECRET?.length || 0
    };
    
    res.json({
        success: true,
        razorpay: razorpayConfig,
        node_env: process.env.NODE_ENV
    });
});

// Debug endpoint for Razorpay
app.get("/api/debug-razorpay", (req, res) => {
    const razorpayConfig = {
        key_id: process.env.RAZORPAY_KEY_ID,
        key_secret: process.env.RAZORPAY_KEY_SECRET ? "***" + process.env.RAZORPAY_KEY_SECRET.slice(-4) : "Not set",
        key_id_length: process.env.RAZORPAY_KEY_ID?.length || 0,
        key_secret_length: process.env.RAZORPAY_KEY_SECRET?.length || 0,
        key_id_valid: process.env.RAZORPAY_KEY_ID?.startsWith('rzp_') || false
    };
    
    res.json({
        success: true,
        razorpay: razorpayConfig,
        node_env: process.env.NODE_ENV,
        timestamp: new Date().toISOString(),
        env_file_loaded: !!process.env.RAZORPAY_KEY_ID
    });
});

// Test Razorpay initialization endpoint
app.get("/api/test-razorpay", async (req, res) => {
    try {
        // Re-import the order controller to trigger fresh initialization
        const { getRazorpayStatus } = await import('./controllers/orderController.js');
        return getRazorpayStatus(req, res);
    } catch (error) {
        res.json({
            success: false,
            message: "Error testing Razorpay",
            error: error.message
        });
    }
});

app.listen(port, () => {
    console.log(`🚀 Server started on http://localhost:${port}`);
    console.log(`💰 Razorpay Integration: ${process.env.RAZORPAY_KEY_ID ? '✅ Configured' : '❌ Not Configured'}`);
    console.log(`🍕 Food Delivery Backend Ready!`);
    
    // Log Razorpay status
    if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
        console.log(`⚠️  WARNING: Razorpay keys not configured in environment variables`);
        console.log(`   Current working directory: ${process.cwd()}`);
        console.log(`   Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET to your .env file`);
    } else {
        console.log(`✅ Razorpay Key ID: ${process.env.RAZORPAY_KEY_ID}`);
        console.log(`✅ Razorpay Key Secret: ***${process.env.RAZORPAY_KEY_SECRET.slice(-4)}`);
    }
});