const mongoose = require("mongoose");

const categorySchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    slug: { type: String, required: true, unique: true },
    parent: { type: String, default: null },
    isVisible: { type: Boolean, default: true },
    imgURL: String,
    isDeleted: { type: Boolean, default: false },
  },
  {
    timestamps: true,
  },
);
categorySchema.index({ parent: 1, isDeleted: 1 });
module.exports = mongoose.model("Category", categorySchema);
