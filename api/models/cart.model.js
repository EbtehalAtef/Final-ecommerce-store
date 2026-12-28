const mongoose = require("mongoose");
const { maxQuantity } = require("../config/limits");

const cartSchema = new mongoose.Schema(
  {
    user: { type: String, required: true, unique: true },
    reminderSentAt: { type: Date, default: null },
    items: [
      {
        productId: { type: String, required: true },
        quantity: {
          type: Number,
          required: true,
          min: 1,
          max: maxQuantity,
          validate: {
            validator: Number.isInteger,
            message: "quantity must be a whole number",
          },
        },
        variantId: { type: String, default: "" },
        size: { type: String, default: "" },
        color: { type: String, default: "" },
        price: { type: Number, required: true, min: 0 },
        bundleSaving: { type: Number, default: 0, min: 0 },
        savedForLater: { type: Boolean, default: false },
      },
    ],
    bundles: [
      {
        bundle: { type: String, default: "" },
        saving: { type: Number, default: 0, min: 0 },
        pieces: [
          {
            product: { type: String, required: true },
            quantity: { type: Number, required: true, min: 1 },
          },
        ],
      },
    ],
  },
  {
    timestamps: true,
    optimisticConcurrency: true,
  },
);
module.exports = mongoose.model("Cart", cartSchema);
