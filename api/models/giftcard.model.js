const mongoose = require("mongoose");

const giftCardSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    amount: { type: Number, required: true, min: 1 },
    balance: { type: Number, required: true, min: 0 },
    isActive: { type: Boolean, default: true },
    expiresAt: { type: Date, default: null },
    note: { type: String, default: "", maxlength: 200 },
    createdBy: { type: String, default: "" },
    uses: [
      {
        _id: false,
        order: { type: String, required: true },
        user: { type: String, default: "" },
        amount: { type: Number, required: true, min: 0 },
        at: { type: Date, default: Date.now },
        refunded: { type: Boolean, default: false },
      },
    ],
  },
  { timestamps: true },
);

giftCardSchema.index({ isActive: 1, createdAt: -1 });

module.exports = mongoose.model("GiftCard", giftCardSchema);
