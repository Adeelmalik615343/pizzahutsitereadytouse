const mongoose = require("mongoose");

const imageSchema = new mongoose.Schema(
  {
    url: { type: String, required: true },
    publicId: String
  },
  { _id: false }
);

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true },
    description: { type: String, required: true, trim: true },
    price: { type: Number, required: true, min: 0 },
    compareAtPrice: { type: Number, min: 0 },
    category: {
      type: String,
      enum: ["pizza", "side", "drink", "dessert", "deal"],
      default: "pizza"
    },
    image: imageSchema,
    badges: [{ type: String, trim: true }],
    sizes: [{ type: String, trim: true }],
    crusts: [{ type: String, trim: true }],
    toppings: [{ type: String, trim: true }],
    calories: Number,
    prepTime: { type: Number, default: 25 },
    isFeatured: { type: Boolean, default: false },
    isAvailable: { type: Boolean, default: true },
    sortOrder: { type: Number, default: 0 }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Product", productSchema);
