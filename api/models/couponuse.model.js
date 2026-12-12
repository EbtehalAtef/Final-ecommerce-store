const mongoose = require("mongoose");

const couponUseSchema = new mongoose.Schema(
  {
    coupon: { type: String, required: true },
    code: { type: String, required: true },
    user: { type: String, required: true },
    order: { type: String, default: "" },
    discount: { type: Number, required: true, min: 0 },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  },
);
couponUseSchema.index({ coupon: 1, user: 1 });
couponUseSchema.index({ user: 1, createdAt: -1 });
module.exports = mongoose.model("CouponUse", couponUseSchema);
