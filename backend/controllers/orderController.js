import orderModel from "../models/orderModel.js";
import userModel from "../models/userModel.js";
import Razorpay from 'razorpay';
import crypto from 'crypto';

// Initialize Razorpay with better error handling
let razorpay;
let razorpayInitialized = false;

const initializeRazorpay = () => {
    try {
        console.log('🔧 Initializing Razorpay...');
        console.log('🔑 Key ID present:', !!process.env.RAZORPAY_KEY_ID);
        console.log('🔑 Key Secret present:', !!process.env.RAZORPAY_KEY_SECRET);
        
        if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
            console.error('❌ Razorpay environment variables missing');
            console.error('   RAZORPAY_KEY_ID:', process.env.RAZORPAY_KEY_ID || 'MISSING');
            console.error('   RAZORPAY_KEY_SECRET:', process.env.RAZORPAY_KEY_SECRET ? '***' + process.env.RAZORPAY_KEY_SECRET.slice(-4) : 'MISSING');
            razorpayInitialized = false;
            return false;
        }

        // Validate key format
        if (!process.env.RAZORPAY_KEY_ID.startsWith('rzp_')) {
            console.error('❌ Invalid Razorpay Key ID format');
            razorpayInitialized = false;
            return false;
        }

        razorpay = new Razorpay({
            key_id: process.env.RAZORPAY_KEY_ID.trim(),
            key_secret: process.env.RAZORPAY_KEY_SECRET.trim()
        });
        
        razorpayInitialized = true;
        console.log('✅ Razorpay initialized successfully');
        console.log('💰 Razorpay Key ID:', process.env.RAZORPAY_KEY_ID);
        return true;
    } catch (error) {
        console.error('❌ Razorpay initialization failed:', error.message);
        razorpayInitialized = false;
        return false;
    }
};

// DON'T initialize immediately on import anymore
// initializeRazorpay();

// Add a function to check and initialize if needed
const ensureRazorpayInitialized = () => {
    if (!razorpayInitialized) {
        return initializeRazorpay();
    }
    return true;
};

// Create Razorpay Order - FIXED VERSION
const razorpayCreateOrder = async (req, res) => {
   try {
      console.log('🔄 Starting Razorpay order creation...');
      
      // Ensure Razorpay is initialized
      if (!ensureRazorpayInitialized()) {
         console.error('❌ Razorpay not initialized');
         return res.status(500).json({ 
            success: false, 
            message: "Payment gateway not configured properly",
            error: "RAZORPAY_NOT_INITIALIZED"
         });
      }

      const { amount, currency = "INR" } = req.body;

      console.log('📦 Received order request:', { amount, currency });

      if (!amount) {
         return res.status(400).json({ 
            success: false, 
            message: "Amount is required" 
         });
      }

      // Ensure amount is integer and valid
      const amountInPaise = parseInt(amount);
      
      if (isNaN(amountInPaise)) {
         return res.status(400).json({ 
            success: false, 
            message: "Invalid amount format" 
         });
      }

      // Validate amount (minimum 100 paise = 1 INR, maximum 10000000 paise = 100,000 INR)
      if (amountInPaise < 100) {
         return res.status(400).json({ 
            success: false, 
            message: "Amount must be at least 1 INR" 
         });
      }

      if (amountInPaise > 10000000) {
         return res.status(400).json({ 
            success: false, 
            message: "Amount exceeds maximum limit" 
         });
      }

      console.log('💰 Creating Razorpay order for amount:', amountInPaise, 'paise');

      // Generate a proper receipt ID
      const receiptId = `receipt_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

      const options = {
         amount: amountInPaise,
         currency: currency,
         receipt: receiptId,
         payment_capture: 1, // Auto capture payment
         notes: {
            description: "Food Order Payment",
            source: "tomato_food_delivery"
         }
      };

      console.log('🎯 Razorpay order options:', options);

      try {
         const order = await razorpay.orders.create(options);
         
         console.log('✅ Razorpay order created successfully:', {
            id: order.id,
            amount: order.amount,
            currency: order.currency
         });

         res.json({ 
            success: true, 
            order: {
               id: order.id,
               amount: order.amount,
               currency: order.currency,
               receipt: order.receipt
            },
            message: "Payment order created successfully"
         });

      } catch (razorpayError) {
         console.error('❌ Razorpay API error:', razorpayError);
         
         let errorMessage = "Payment gateway error";
         let errorCode = "RAZORPAY_API_ERROR";
         
         if (razorpayError.error && razorpayError.error.description) {
            errorMessage = razorpayError.error.description;
         } else if (razorpayError.message) {
            errorMessage = razorpayError.message;
         }
         
         // Specific error handling
         if (errorMessage.includes("key_id") || errorMessage.includes("authentication")) {
            errorMessage = "Payment gateway configuration error";
            errorCode = "RAZORPAY_CONFIG_ERROR";
         }
         
         res.status(500).json({ 
            success: false, 
            message: errorMessage,
            error: errorCode,
            details: razorpayError.error || razorpayError.message
         });
      }

   } catch (error) {
      console.error('❌ Order creation error:', error);
      
      res.status(500).json({ 
         success: false, 
         message: "Internal server error while creating payment order",
         error: "INTERNAL_SERVER_ERROR"
      });
   }
}

// Verify Razorpay Payment
const razorpayVerifyPayment = async (req, res) => {
   try {
      // Ensure Razorpay is initialized (needed for signature verification)
      if (!ensureRazorpayInitialized()) {
         console.error('❌ Razorpay not initialized');
         return res.status(500).json({ 
            success: false, 
            message: "Payment gateway not configured properly",
            error: "RAZORPAY_NOT_INITIALIZED"
         });
      }

      const { 
         razorpay_payment_id, 
         razorpay_order_id, 
         razorpay_signature,
         orderData 
      } = req.body;

      console.log('🔍 Verifying payment:', {
         razorpay_payment_id: razorpay_payment_id ? 'present' : 'missing',
         razorpay_order_id: razorpay_order_id ? 'present' : 'missing',
         razorpay_signature: razorpay_signature ? 'present' : 'missing',
         orderData: orderData ? 'present' : 'missing'
      });

      // Validate required fields
      if (!razorpay_payment_id || !razorpay_order_id || !razorpay_signature) {
         return res.status(400).json({ 
            success: false, 
            message: "Payment verification data is incomplete" 
         });
      }

      if (!orderData || !orderData.userId || !orderData.items || !orderData.amount) {
         return res.status(400).json({ 
            success: false, 
            message: "Order data is incomplete" 
         });
      }

      const { userId, items, amount, address } = orderData;

      // Verify payment signature
      const body = razorpay_order_id + "|" + razorpay_payment_id;
      const expectedSignature = crypto
         .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
         .update(body.toString())
         .digest('hex');

      const isSignatureValid = expectedSignature === razorpay_signature;

      console.log('🔐 Signature verification:', {
         expected: expectedSignature.substring(0, 10) + '...',
         received: razorpay_signature.substring(0, 10) + '...',
         valid: isSignatureValid
      });

      if (isSignatureValid) {
         // Payment verified successfully - Create order
         const newOrder = new orderModel({
            userId: userId,
            items: items,
            amount: amount,
            address: address,
            payment: true,
            status: "Food Processing",
            paymentMethod: "razorpay",
            razorpayPaymentId: razorpay_payment_id,
            razorpayOrderId: razorpay_order_id,
            razorpaySignature: razorpay_signature
         });

         await newOrder.save();
         
         // Clear user's cart
         await userModel.findByIdAndUpdate(userId, { cartData: {} });

         console.log('✅ Order created after successful payment:', newOrder._id);

         res.json({ 
            success: true, 
            message: "Payment verified and order placed successfully",
            orderId: newOrder._id,
            paymentId: razorpay_payment_id
         });
      } else {
         console.error('❌ Payment signature verification failed');
         res.status(400).json({ 
            success: false, 
            message: "Payment verification failed: Invalid signature" 
         });
      }

   } catch (error) {
      console.error('❌ Payment verification error:', error);
      res.status(500).json({ 
         success: false, 
         message: "Error verifying payment",
         error: error.message
      });
   }
}

// Place COD Order
const placeOrderCod = async (req, res) => {
   try {
      console.log('📦 Received COD order request');
      
      const { userId, items, amount, address, paymentMethod = "cod" } = req.body;

      // Validate required fields
      if (!userId) {
         return res.status(400).json({ 
            success: false, 
            message: "User ID is required" 
         });
      }

      if (!items || !Array.isArray(items) || items.length === 0) {
         return res.status(400).json({ 
            success: false, 
            message: "Order items are required" 
         });
      }

      if (!amount || amount <= 0) {
         return res.status(400).json({ 
            success: false, 
            message: "Valid amount is required" 
         });
      }

      console.log('💾 Creating order for user:', userId);
      
      // Create new order
      const newOrder = new orderModel({
         userId: userId,
         items: items,
         amount: amount,
         address: address,
         payment: paymentMethod === "cod" ? false : true,
         status: "Food Processing",
         paymentMethod: paymentMethod
      });

      await newOrder.save();
      
      // Clear user's cart
      await userModel.findByIdAndUpdate(userId, { cartData: {} });

      console.log('✅ Order placed successfully:', newOrder._id);

      res.json({ 
         success: true, 
         message: "Order Placed Successfully",
         orderId: newOrder._id 
      });

   } catch (error) {
      console.error('❌ Order placement error:', error);
      res.status(500).json({ 
         success: false, 
         message: "Error placing order",
         error: error.message
      });
   }
}

// List All Orders (Admin)
const listOrders = async (req, res) => {
   try {
      const orders = await orderModel.find({}).sort({ createdAt: -1 });
      res.json({ 
         success: true, 
         data: orders 
      });
   } catch (error) {
      console.error('List orders error:', error);
      res.status(500).json({ 
         success: false, 
         message: "Error fetching orders",
         error: error.message
      });
   }
}

// Get User Orders
const userOrders = async (req, res) => {
   try {
      const { userId } = req.body;

      if (!userId) {
         return res.status(400).json({ 
            success: false, 
            message: "User ID is required" 
         });
      }

      console.log('📋 Fetching orders for user:', userId);

      const orders = await orderModel.find({ userId: userId }).sort({ createdAt: -1 });
      
      console.log('✅ Found orders:', orders.length);

      res.json({ 
         success: true, 
         data: orders 
      });

   } catch (error) {
      console.error('❌ User orders error:', error);
      res.status(500).json({ 
         success: false, 
         message: "Error fetching orders",
         error: error.message
      });
   }
}

// Update Order Status
const updateOrderStatus = async (req, res) => {
   try {
      const { orderId, status } = req.body;

      if (!orderId || !status) {
         return res.status(400).json({ 
            success: false, 
            message: "Order ID and status are required" 
         });
      }

      const order = await orderModel.findByIdAndUpdate(
         orderId,
         { status: status },
         { new: true }
      );

      if (!order) {
         return res.status(404).json({ 
            success: false, 
            message: "Order not found" 
         });
      }

      res.json({ 
         success: true, 
         message: "Order status updated successfully",
         data: order
      });

   } catch (error) {
      console.error('Update order status error:', error);
      res.status(500).json({ 
         success: false, 
         message: "Error updating order status",
         error: error.message
      });
   }
}

// Get Razorpay status
const getRazorpayStatus = async (req, res) => {
   // Always try to initialize when checking status
   ensureRazorpayInitialized();
   
   res.json({
      success: true,
      razorpay: {
         initialized: razorpayInitialized,
         key_id: process.env.RAZORPAY_KEY_ID ? "✅ Set" : "❌ Missing",
         key_secret: process.env.RAZORPAY_KEY_SECRET ? "✅ Set" : "❌ Missing"
      }
   });
}

// Check Razorpay configuration
const checkRazorpayConfig = async (req, res) => {
    // Always try to initialize when checking config
    ensureRazorpayInitialized();
    
    const config = {
        key_id: process.env.RAZORPAY_KEY_ID,
        key_secret: process.env.RAZORPAY_KEY_SECRET ? '***' + process.env.RAZORPAY_KEY_SECRET.slice(-4) : 'MISSING',
        key_id_length: process.env.RAZORPAY_KEY_ID?.length || 0,
        key_secret_length: process.env.RAZORPAY_KEY_SECRET?.length || 0,
        key_id_valid: process.env.RAZORPAY_KEY_ID?.startsWith('rzp_') || false,
        razorpay_initialized: razorpayInitialized
    };
    
    console.log('🔍 Razorpay Config Check:', config);
    
    res.json({
        success: true,
        config: config,
        status: razorpayInitialized ? 'READY' : 'NOT_READY'
    });
}

// Manual initialization endpoint (for testing)
const manualInitializeRazorpay = async (req, res) => {
    console.log('🔄 Manual Razorpay initialization requested...');
    const success = initializeRazorpay();
    
    res.json({
        success: success,
        message: success ? "Razorpay initialized successfully" : "Razorpay initialization failed",
        initialized: razorpayInitialized
    });
}

export { 
   placeOrderCod, 
   razorpayCreateOrder, 
   razorpayVerifyPayment, 
   userOrders,
   listOrders,
   updateOrderStatus,
   getRazorpayStatus,
   checkRazorpayConfig,
   manualInitializeRazorpay
}