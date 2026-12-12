const mongoose = require("mongoose");

const messageSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true },
    message: {
      type: String,
      required: true,
      maxlength: [2000, "message can not be longer than 2000 characters"],
    },
    orderId: { type: String },
    isSeen: { type: Boolean, default: false },
    status: { type: String, enum: ["Pending", "Rejected"], default: "Pending" },
  },
  {
    timestamps: true,
  },
);
messageSchema.index({ isSeen: 1, createdAt: -1 });
messageSchema.index({ status: 1, isSeen: 1 });
module.exports = mongoose.model("Message", messageSchema);
