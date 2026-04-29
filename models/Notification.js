const mongoose = require("mongoose");

const notificationSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    message: { type: String, required: true },
    type: {
      type: String,
      enum: ["order", "product", "payment", "system", "announcement"],
      default: "system"
    },
    channel: {
      type: String,
      enum: ["dashboard", "email", "both"],
      default: "dashboard"
    },
    targetEmail: String,
    order: { type: mongoose.Schema.Types.ObjectId, ref: "Order" },
    product: { type: mongoose.Schema.Types.ObjectId, ref: "Product" },
    isRead: { type: Boolean, default: false },
    metadata: mongoose.Schema.Types.Mixed
  },
  { timestamps: true }
);

module.exports = mongoose.model("Notification", notificationSchema);
