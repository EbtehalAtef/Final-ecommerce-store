const mongoose = require("mongoose");

const wishlistSchema = new mongoose.Schema(
  {
    user: { type: String, required: true },
    productId: { type: String, required: true },
  },
  {
    timestamps: true,
  },
);
wishlistSchema.index({ user: 1, productId: 1 }, { unique: true });
wishlistSchema.index({ user: 1, createdAt: -1 });
module.exports = mongoose.model("Wishlist", wishlistSchema);
