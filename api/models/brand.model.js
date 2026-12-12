const mongoose = require("mongoose");

const brandSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: [60, "brand name is too long (60 at most)"],
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      match: [
        /^[a-z0-9-]+$/,
        "slug can have small letters, numbers and dash only",
      ],
    },
    isDeleted: { type: Boolean, default: false },
  },
  {
    timestamps: true,
  },
);
brandSchema.index({ isDeleted: 1, name: 1 });
module.exports = mongoose.model("Brand", brandSchema);
