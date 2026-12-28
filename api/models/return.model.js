const mongoose = require("mongoose");

const returnStatuses = ["Requested", "Approved", "Rejected", "Received"];
const returnSchema = new mongoose.Schema(
  {
    order: { type: String, required: true },
    user: { type: String, required: true },
    items: [
      {
        _id: false,
        productId: { type: String, required: true },
        name: String,
        quantity: {
          type: Number,
          required: true,
          min: 1,
          validate: {
            validator: Number.isInteger,
            message: "quantity must be a whole number",
          },
        },
        price: { type: Number, required: true, min: 0 },
        stockBack: { type: Boolean, default: false },
        unitIndexes: [{ type: Number }],
        damaged: { type: Number, default: 0, min: 0 },
      },
    ],
    reason: { type: String, required: true, maxlength: 500 },
    amount: { type: Number, required: true, min: 0 },
    status: { type: String, enum: returnStatuses, default: "Requested" },
    idempotencyKey: { type: String },
    fingerprint: { type: String },
    adminNote: { type: String, default: "", maxlength: 500 },
    pickup: {
      scheduledFor: { type: Date, default: null },
      window: { type: String, default: "", maxlength: 60 },
      note: { type: String, default: "", maxlength: 300 },
      setAt: { type: Date, default: null },
      setBy: { type: String, default: "" },
    },
    history: [
      {
        _id: false,
        status: { type: String, required: true },
        by: { type: String, default: "" },
        byRole: { type: String, default: "" },
        note: { type: String, default: "" },
        at: { type: Date, default: Date.now },
      },
    ],
  },
  {
    timestamps: true,
  },
);
returnSchema.index({ user: 1, createdAt: -1 });
returnSchema.index({ status: 1, createdAt: -1 });
returnSchema.index({ order: 1 });
returnSchema.index(
  { user: 1, idempotencyKey: 1 },
  {
    unique: true,
    partialFilterExpression: { idempotencyKey: { $type: "string" } },
  },
);
returnSchema.statics.statuses = returnStatuses;
module.exports = mongoose.model("Return", returnSchema);
