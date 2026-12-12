const mongoose = require("mongoose");

const refundMethods = [
  "Cash",
  "Bank Transfer",
  "Vodafone Cash",
  "InstaPay",
  "Other",
];
const refundStatuses = ["Pending", "Paid", "Failed"];
const refundSchema = new mongoose.Schema(
  {
    order: { type: String, required: true },
    returnId: { type: String },
    user: { type: String, required: true },
    amount: { type: Number, required: true, min: 0 },
    method: { type: String, enum: refundMethods, default: "Cash" },
    status: { type: String, enum: refundStatuses, default: "Pending" },
    note: { type: String, default: "", maxlength: 500 },
    dueAt: { type: Date, default: null },
    attempts: [
      {
        _id: false,
        at: { type: Date, default: Date.now },
        by: { type: String, default: "" },
        result: { type: String, default: "" },
        method: { type: String, default: "" },
        amount: { type: Number, default: 0 },
        note: { type: String, default: "" },
        reference: { type: String, default: "" },
      },
    ],
  },
  {
    timestamps: true,
  },
);
refundSchema.index({ order: 1 });
refundSchema.index({ status: 1, createdAt: -1 });
refundSchema.index(
  { returnId: 1 },
  { unique: true, partialFilterExpression: { returnId: { $type: "string" } } },
);
refundSchema.index({ status: 1, dueAt: 1 });
refundSchema.virtual("overdue").get(function () {
  return (
    this.status === "Pending" &&
    !!this.dueAt &&
    this.dueAt.getTime() < Date.now()
  );
});
refundSchema.set("toJSON", { virtuals: true });
refundSchema.set("toObject", { virtuals: true });
refundSchema.statics.methods = refundMethods;
refundSchema.statics.statuses = refundStatuses;
module.exports = mongoose.model("Refund", refundSchema);
