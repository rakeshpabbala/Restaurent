// controllers/tableBookingController.js
import tableBookingModel from "../models/tableBookingModel.js";
import userModel from "../models/userModel.js";

// Book a table
const bookTable = async (req, res) => {
   try {
      console.log('📅 Received table booking request');
      
      const { 
         userId, 
         guests, 
         date, 
         time, 
         specialRequests = "",
         duration = 2 
      } = req.body;

      // Validate required fields
      if (!userId || !guests || !date || !time) {
         return res.status(400).json({ 
            success: false, 
            message: "User ID, guests, date, and time are required" 
         });
      }

      // Validate guests count
      if (guests < 1 || guests > 20) {
         return res.status(400).json({ 
            success: false, 
            message: "Number of guests must be between 1 and 20" 
         });
      }

      // Get user details
      const user = await userModel.findById(userId);
      if (!user) {
         return res.status(404).json({ 
            success: false, 
            message: "User not found" 
         });
      }

      // Validate date (should be in future)
      const bookingDate = new Date(date);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      
      if (bookingDate < today) {
         return res.status(400).json({ 
            success: false, 
            message: "Booking date must be in the future" 
         });
      }

      // Check for existing bookings at same time
      const existingBooking = await tableBookingModel.findOne({
         date: bookingDate,
         time: time,
         status: { $in: ["Pending", "Confirmed"] }
      });

      if (existingBooking) {
         return res.status(400).json({ 
            success: false, 
            message: "Table already booked for this time slot" 
         });
      }

      // Create new booking
      const newBooking = new tableBookingModel({
         userId: userId,
         userName: user.name,
         userEmail: user.email,
         userPhone: req.body.userPhone || "Not provided",
         guests: guests,
         date: bookingDate,
         time: time,
         specialRequests: specialRequests,
         duration: duration
      });

      await newBooking.save();

      console.log('✅ Table booked successfully:', newBooking._id);

      res.json({ 
         success: true, 
         message: "Table booking request submitted successfully",
         bookingId: newBooking._id,
         booking: newBooking
      });

   } catch (error) {
      console.error('❌ Table booking error:', error);
      res.status(500).json({ 
         success: false, 
         message: "Error booking table",
         error: error.message
      });
   }
}

// Get user's table bookings
const getUserBookings = async (req, res) => {
   try {
      const { userId } = req.body;

      if (!userId) {
         return res.status(400).json({ 
            success: false, 
            message: "User ID is required" 
         });
      }

      console.log('📋 Fetching table bookings for user:', userId);

      const bookings = await tableBookingModel.find({ userId: userId })
         .sort({ date: -1, time: -1 });

      console.log('✅ Found bookings:', bookings.length);

      res.json({ 
         success: true, 
         data: bookings 
      });

   } catch (error) {
      console.error('❌ Get user bookings error:', error);
      res.status(500).json({ 
         success: false, 
         message: "Error fetching bookings",
         error: error.message
      });
   }
}

// Get all table bookings (Admin)
const getAllBookings = async (req, res) => {
   try {
      const bookings = await tableBookingModel.find({})
         .sort({ date: 1, time: 1 });
      
      res.json({ 
         success: true, 
         data: bookings 
      });
   } catch (error) {
      console.error('List bookings error:', error);
      res.status(500).json({ 
         success: false, 
         message: "Error fetching bookings",
         error: error.message
      });
   }
}

// Update booking status (Admin)
const updateBookingStatus = async (req, res) => {
   try {
      const { bookingId, status, tableNumber = null } = req.body;

      if (!bookingId || !status) {
         return res.status(400).json({ 
            success: false, 
            message: "Booking ID and status are required" 
         });
      }

      const validStatuses = ["Pending", "Confirmed", "Rejected", "Completed", "Cancelled"];
      if (!validStatuses.includes(status)) {
         return res.status(400).json({ 
            success: false, 
            message: "Invalid status" 
         });
      }

      const updateData = { 
         status: status,
         updatedAt: new Date()
      };

      if (tableNumber !== null) {
         updateData.tableNumber = tableNumber;
      }

      const booking = await tableBookingModel.findByIdAndUpdate(
         bookingId,
         updateData,
         { new: true }
      );

      if (!booking) {
         return res.status(404).json({ 
            success: false, 
            message: "Booking not found" 
         });
      }

      console.log('✅ Booking status updated:', bookingId, '->', status);

      res.json({ 
         success: true, 
         message: "Booking status updated successfully",
         data: booking
      });

   } catch (error) {
      console.error('Update booking status error:', error);
      res.status(500).json({ 
         success: false, 
         message: "Error updating booking status",
         error: error.message
      });
   }
}

// Cancel booking (User)
const cancelBooking = async (req, res) => {
   try {
      const { bookingId, userId } = req.body;

      if (!bookingId || !userId) {
         return res.status(400).json({ 
            success: false, 
            message: "Booking ID and User ID are required" 
         });
      }

      const booking = await tableBookingModel.findOne({ 
         _id: bookingId, 
         userId: userId 
      });

      if (!booking) {
         return res.status(404).json({ 
            success: false, 
            message: "Booking not found" 
         });
      }

      if (booking.status === "Cancelled") {
         return res.status(400).json({ 
            success: false, 
            message: "Booking is already cancelled" 
         });
      }

      if (booking.status === "Completed") {
         return res.status(400).json({ 
            success: false, 
            message: "Cannot cancel completed booking" 
         });
      }

      booking.status = "Cancelled";
      booking.updatedAt = new Date();
      await booking.save();

      console.log('✅ Booking cancelled:', bookingId);

      res.json({ 
         success: true, 
         message: "Booking cancelled successfully",
         data: booking
      });

   } catch (error) {
      console.error('Cancel booking error:', error);
      res.status(500).json({ 
         success: false, 
         message: "Error cancelling booking",
         error: error.message
      });
   }
}

// Get booking statistics (Admin)
const getBookingStats = async (req, res) => {
   try {
      const totalBookings = await tableBookingModel.countDocuments();
      const pendingBookings = await tableBookingModel.countDocuments({ status: "Pending" });
      const confirmedBookings = await tableBookingModel.countDocuments({ status: "Confirmed" });
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const todayBookings = await tableBookingModel.countDocuments({ 
         date: { $gte: today } 
      });

      res.json({
         success: true,
         data: {
            total: totalBookings,
            pending: pendingBookings,
            confirmed: confirmedBookings,
            today: todayBookings
         }
      });

   } catch (error) {
      console.error('Get booking stats error:', error);
      res.status(500).json({ 
         success: false, 
         message: "Error fetching booking statistics",
         error: error.message
      });
   }
}

export { 
   bookTable, 
   getUserBookings, 
   getAllBookings, 
   updateBookingStatus, 
   cancelBooking,
   getBookingStats 
};