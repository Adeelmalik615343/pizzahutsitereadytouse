const mongoose = require("mongoose");

const settingSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, default: "store" },
    storeName: { type: String, default: "Pizza Hut" },
    phone: { type: String, default: "1-800-PIZZA-HUT" },
    supportEmail: String,
    bannerText: { type: String, default: "Large pizzas from $9.99 today only." },
    storeOpen: { type: Boolean, default: true },
    deliveryFee: { type: Number, default: 2.99 },
    taxRate: { type: Number, default: 0.08 },
    minDeliveryAmount: { type: Number, default: 10 },
    currency: { type: String, default: "usd" },
    deliveryMinutes: { type: Number, default: 30 }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Setting", settingSchema);
