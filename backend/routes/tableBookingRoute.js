// routes/tableBookingRoute.js
import express from 'express';
import { 
   bookTable, 
   getUserBookings, 
   getAllBookings, 
   updateBookingStatus, 
   cancelBooking,
   getBookingStats
} from '../controllers/tableBookingController.js';
import authMiddleware from '../middleware/auth.js';

const router = express.Router();

// User routes
router.post('/book', authMiddleware, bookTable);
router.post('/user-bookings', authMiddleware, getUserBookings);
router.post('/cancel', authMiddleware, cancelBooking);

// Admin routes
router.get('/all', getAllBookings);
router.post('/status', updateBookingStatus);
router.get('/stats', getBookingStats);

export default router;