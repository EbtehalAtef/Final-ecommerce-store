const mongoose = require("mongoose");

const preferenceSchema = new mongoose.Schema(
  {
    user: { type: String, required: true, unique: true },
    inApp: { type: Boolean, default: true },
    email: { type: Boolean, default: true },
    orderUpdates: { type: Boolean, default: true },
    promotions: { type: Boolean, default: false },
  },
  {
    timestamps: true,
  },
);
module.exports = mongoose.model("NotificationPreference", preferenceSchema);
