const mongoose = require("mongoose");

const stockAlertSchema = new mongoose.Schema(
  {
    product: { type: String, required: true },
    user: { type: String, default: "" },
    email: { type: String, default: "", trim: true, lowercase: true },
    notifiedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
  },
);
stockAlertSchema.index(
  { product: 1, user: 1 },
  { unique: true, partialFilterExpression: { user: { $gt: "" } } },
);
stockAlertSchema.index(
  { product: 1, email: 1 },
  { unique: true, partialFilterExpression: { email: { $gt: "" } } },
);
stockAlertSchema.index({ product: 1, notifiedAt: 1 });
module.exports = mongoose.model("StockAlert", stockAlertSchema);
