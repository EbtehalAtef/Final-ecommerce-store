const mongoose = require("mongoose");

const notificationSchema = new mongoose.Schema(
  {
    user: { type: String, required: true },
    type: {
      type: String,
      required: true,
      enum: [
        "ORDER_STATUS",
        "NEW_ORDER",
        "NEW_MESSAGE",
        "NEW_REVIEW",
        "NEW_RETURN",
        "DAILY_REPORT",
        "BACK_IN_STOCK",
        "PROMOTION",
        "PRICE_DROP",
      ],
    },
    title: { type: String, required: true },
    body: { type: String, default: "" },
    link: { type: String, default: "" },
    isRead: { type: Boolean, default: false },
  },
  {
    timestamps: true,
  },
);
notificationSchema.index({ user: 1, createdAt: -1 });
notificationSchema.index({ user: 1, isRead: 1 });
notificationSchema.index(
  { createdAt: 1 },
  { expireAfterSeconds: 90 * 24 * 60 * 60 },
);
module.exports = mongoose.model("Notification", notificationSchema);
