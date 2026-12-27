const mongoose = require("mongoose");

const homeSectionSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    slug: { type: String, required: true, unique: true },
    products: [String],
    season: {
      type: String,
      enum: ["summer", "winter", "all"],
      default: "all",
    },
    sortOrder: { type: Number, default: 0 },
    isVisible: { type: Boolean, default: true },
    isDeleted: { type: Boolean, default: false },
  },
  {
    timestamps: true,
  },
);
module.exports = mongoose.model("HomeSection", homeSectionSchema);
