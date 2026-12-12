const mongoose = require("mongoose");

const sessionSchema = new mongoose.Schema(
  {
    user: { type: String, required: true, index: true },
    tokenHash: { type: String, required: true },
    previousHash: { type: String, default: "" },
    rotatedAt: { type: Date, default: null },
    device: { type: String, default: "" },
    lastUsedAt: { type: Date, default: Date.now },
    expiresAt: { type: Date, required: true },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  },
);
sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
module.exports = mongoose.model("Session", sessionSchema);
