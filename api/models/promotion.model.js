const mongoose = require("mongoose");

const promotionSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    buy: {
      product: { type: String, required: true },
      quantity: { type: Number, required: true, min: 1 },
    },
    get: {
      product: { type: String, required: true },
      quantity: { type: Number, required: true, min: 1 },
      percentOff: { type: Number, default: 100, min: 1, max: 100 },
    },
    startsAt: { type: Date, default: null },
    endsAt: { type: Date, default: null },
    priority: { type: Number, default: 0, min: 0, max: 9999 },
    isActive: { type: Boolean, default: true },
    stacksWithOthers: { type: Boolean, default: false },
    isDeleted: { type: Boolean, default: false },
  },
  {
    timestamps: true,
  },
);
promotionSchema.index({ isActive: 1, isDeleted: 1 });
promotionSchema.index({ priority: -1, createdAt: 1 });
module.exports = mongoose.model("Promotion", promotionSchema);
