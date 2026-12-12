const mongoose = require("mongoose");

const types = [
  "PURCHASE",
  "SALE",
  "CANCELLATION",
  "RETURN",
  "ADJUSTMENT",
  "DAMAGED",
];
const inventorySchema = new mongoose.Schema(
  {
    product: { type: String, required: true },
    productName: String,
    type: { type: String, enum: types, required: true },
    quantity: {
      type: Number,
      required: true,
      validate: {
        validator: (v) => Number.isInteger(v) && v !== 0,
        message: "quantity must be a whole number and not 0",
      },
    },
    stockAfter: { type: Number, required: true, min: 0 },
    referenceType: { type: String, enum: ["ORDER", "ADMIN"], required: true },
    referenceId: String,
    reason: { type: String, default: "", maxlength: 200 },
    by: { type: String, default: "" },
    idempotencyKey: { type: String },
    fingerprint: { type: String },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  },
);
inventorySchema.index({ product: 1, createdAt: -1 });
inventorySchema.index({ type: 1, createdAt: -1 });
inventorySchema.index({ createdAt: -1 });
inventorySchema.index(
  { by: 1, idempotencyKey: 1 },
  {
    unique: true,
    partialFilterExpression: { idempotencyKey: { $type: "string" } },
  },
);
inventorySchema.statics.types = types;
module.exports = mongoose.model("InventoryMovement", inventorySchema);
