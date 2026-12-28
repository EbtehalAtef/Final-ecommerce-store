const mongoose = require("mongoose");

const productQuestionSchema = new mongoose.Schema(
  {
    product: { type: String, required: true },
    productName: { type: String, default: "" },
    user: { type: String, required: true },
    name: { type: String, required: true, trim: true, maxlength: 60 },
    question: { type: String, required: true, trim: true, maxlength: 500 },
    answer: { type: String, default: "", trim: true, maxlength: 1000 },
    answeredBy: { type: String, default: "" },
    answeredAt: { type: Date, default: null },
    isVisible: { type: Boolean, default: true },
    isDeleted: { type: Boolean, default: false },
  },
  {
    timestamps: true,
  },
);

productQuestionSchema.index({ product: 1, isVisible: 1, createdAt: -1 });
productQuestionSchema.index({ answer: 1, createdAt: -1 });

module.exports = mongoose.model("ProductQuestion", productQuestionSchema);
