const mongoose = require("mongoose");

const testimonialSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    rank: { type: Number, required: true, min: 1, max: 5 },
    message: {
      type: String,
      required: true,
      maxlength: [1000, "the message is too long (1000 letters at most)"],
    },
    status: {
      type: String,
      enum: ["Pending", "Accepted", "Rejected"],
      default: "Pending",
    },
    user: { type: String },
    productId: { type: String },
    productName: String,
    photos: { type: [String], default: [] },
    verifiedPurchase: { type: Boolean, default: false },
  },
  {
    timestamps: true,
  },
);
testimonialSchema.index(
  { user: 1, productId: 1 },
  { unique: true, partialFilterExpression: { productId: { $type: "string" } } },
);
testimonialSchema.index({ productId: 1, status: 1, createdAt: -1 });
module.exports = mongoose.model("Testimonial", testimonialSchema);
