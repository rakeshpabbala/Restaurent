// models/tableBookingModel.js
import mongoose from "mongoose";

const tableBookingSchema = new mongoose.Schema({
    userId: { type: String, required: true },
    userName: { type: String, required: true },
    userEmail: { type: String, required: true },
    userPhone: { type: String, required: true },
    guests: { type: Number, required: true },
    date: { type: Date, required: true },
    time: { type: String, required: true },
    specialRequests: { type: String, default: "" },
    status: { 
        type: String, 
        enum: ["Pending", "Confirmed", "Rejected", "Completed", "Cancelled"],
        default: "Pending" 
    },
    tableNumber: { type: Number, default: null },
    duration: { type: Number, default: 2 }, // in hours
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now }
});

const tableBookingModel = mongoose.models.tablebooking || mongoose.model("tablebooking", tableBookingSchema);
export default tableBookingModel;