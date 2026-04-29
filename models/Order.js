const mongoose = require("mongoose");

const orderItemSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: "Product" },
    name: { type: String, required: true },
    price: { type: Number, required: true },
    quantity: { type: Number, required: true, min: 1 },
    image: String,
    size: String,
    crust: String
  },
  { _id: false }
);

const statusHistorySchema = new mongoose.Schema(
  {
    status: String,
    note: String,
    at: { type: Date, default: Date.now }
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    trackingId: { type: String, required: true, unique: true },
    customer: {
      name: { type: String, required: true },
      email: { type: String, required: true },
      phone: String
    },
    address: {
      line1: { type: String, required: true },
      city: String,
      notes: String,
      lat: Number,
      lng: Number
    },
    items: [orderItemSchema],
    subtotal: { type: Number, required: true, min: 0 },
    tax: { type: Number, default: 0 },
    deliveryFee: { type: Number, default: 0 },
    total: { type: Number, required: true, min: 0 },
    paymentMethod: {
      type: String,
      enum: ["cod", "stripe"],
      default: "cod"
    },
    paymentStatus: {
      type: String,
      enum: ["pending", "paid", "failed", "refunded"],
      default: "pending"
    },
    stripeSessionId: String,
    status: {
      type: String,
      enum: ["received", "preparing", "quality-check", "out-for-delivery", "delivered", "cancelled"],
      default: "received"
    },
    statusHistory: [statusHistorySchema],
    adminNote: String
  },
  { timestamps: true }
);

module.exports = mongoose.model("Order", orderSchema);
