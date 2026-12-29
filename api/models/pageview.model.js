const mongoose = require("mongoose");

const pageViewSchema = new mongoose.Schema(
  {
    day: { type: String, required: true, maxlength: 10 },
    path: { type: String, required: true, maxlength: 200 },
    views: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true },
);

pageViewSchema.index({ day: 1, path: 1 }, { unique: true });
pageViewSchema.index({ day: -1 });

module.exports = mongoose.model("PageView", pageViewSchema);
