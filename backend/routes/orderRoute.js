import express from 'express';
import { 
   placeOrderCod, 
   razorpayCreateOrder, 
   razorpayVerifyPayment, 
   userOrders, 
   listOrders, 
   updateOrderStatus,
   getRazorpayStatus,
   checkRazorpayConfig
} from '../controllers/orderController.js';

const router = express.Router();

// Order routes
router.post('/placecod', placeOrderCod);
router.post('/razorpay-create-order', razorpayCreateOrder);
router.post('/razorpay-verify-payment', razorpayVerifyPayment);
router.post('/userorders', userOrders);
router.get('/list', listOrders);
router.post('/status', updateOrderStatus);
router.get('/razorpay-status', getRazorpayStatus);
router.get('/razorpay-config', checkRazorpayConfig);

export default router;