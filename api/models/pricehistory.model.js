const mongoose = require("mongoose");

const priceHistorySchema = new mongoose.Schema(
  {
    product: { type: String, required: true },
    productName: { type: String, default: "" },
    from: { type: Number, required: true, min: 0 },
    to: { type: Number, required: true, min: 0 },
    by: { type: String, default: "" },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  },
);
priceHistorySchema.index({ product: 1, createdAt: -1 });
priceHistorySchema.index({ createdAt: -1 });
module.exports = mongoose.model("PriceHistory", priceHistorySchema);
