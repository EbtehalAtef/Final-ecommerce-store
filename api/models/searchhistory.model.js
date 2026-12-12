const mongoose = require("mongoose");

const searchHistorySchema = new mongoose.Schema(
  {
    term: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 80,
    },
    user: { type: String, default: "" },
    results: { type: Number, default: 0 },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  },
);
searchHistorySchema.index({ createdAt: -1 });
searchHistorySchema.index({ term: 1, createdAt: -1 });
module.exports = mongoose.model("SearchHistory", searchHistorySchema);
