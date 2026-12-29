const mongoose = require("mongoose");

const feedbackSchema = new mongoose.Schema(
  {
    order: { type: String, required: true, unique: true },
    code: { type: String, default: "", trim: true, maxlength: 20 },
    user: { type: String, default: "" },
    guestEmail: { type: String, default: "", trim: true, maxlength: 120 },
    customerName: { type: String, default: "", trim: true, maxlength: 60 },
    rating: { type: Number, required: true, min: 1, max: 5 },
    deliveryRating: { type: Number, default: 0, min: 0, max: 5 },
    comment: { type: String, default: "", trim: true, maxlength: 500 },
  },
  { timestamps: true },
);

feedbackSchema.index({ createdAt: -1 });

module.exports = mongoose.model("OrderFeedback", feedbackSchema);
