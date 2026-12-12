const mongoose = require("mongoose");

const socialSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    url: {
      type: String,
      required: true,
      trim: true,
      validate: {
        validator: (v) => {
          try {
            return new URL(v).protocol === "https:";
          } catch {
            return false;
          }
        },
        message: "url must be a valid https link",
      },
    },
  },
  {
    timestamps: true,
  },
);
module.exports = mongoose.model("Social", socialSchema);
