const mongoose = require("mongoose");

const priceWatchSchema = new mongoose.Schema(
  {
    product: { type: String, required: true },
    user: { type: String, default: "" },
    email: { type: String, default: "", trim: true, lowercase: true },
    priceAtWatch: { type: Number, required: true, min: 0 },
    notifiedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
  },
);

priceWatchSchema.index(
  { product: 1, user: 1 },
  { unique: true, partialFilterExpression: { user: { $gt: "" } } },
);
priceWatchSchema.index(
  { product: 1, email: 1 },
  { unique: true, partialFilterExpression: { email: { $gt: "" } } },
);
priceWatchSchema.index({ product: 1, notifiedAt: 1 });

module.exports = mongoose.model("PriceWatch", priceWatchSchema);
