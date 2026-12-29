const mongoose = require("mongoose");

const { allowedNext } = require("../utils/orderTransitions.util");
const statuses = [
  "Pending",
  "Preparing",
  "Shipped",
  "Delivered",
  "Failed Delivery",
  "Returned",
  "Rejected",
  "Cancelled by Admin",
  "Cancelled by User",
  "Refund",
];

const orderSchema = new mongoose.Schema(
  {
    user: { type: String, default: "" },
    code: { type: String, default: "", uppercase: true, trim: true },
    note: { type: String, default: "", trim: true, maxlength: 300 },
    giftMessage: { type: String, default: "", trim: true, maxlength: 200 },
    changeRequests: [
      {
        kind: {
          type: String,
          enum: ["address", "size", "other"],
          default: "other",
        },
        text: { type: String, required: true, trim: true, maxlength: 300 },
        status: {
          type: String,
          enum: ["pending", "accepted", "refused"],
          default: "pending",
        },
        answer: { type: String, default: "", trim: true, maxlength: 200 },
        at: { type: Date, default: Date.now },
        answeredAt: Date,
      },
    ],
    guestName: { type: String, default: "", trim: true, maxlength: 60 },
    customerName: { type: String, default: "", trim: true, maxlength: 60 },
    guestEmail: {
      type: String,
      default: "",
      trim: true,
      lowercase: true,
      maxlength: 120,
    },
    items: [
      {
        productId: { type: String, required: true },
        variantId: { type: String, default: "" },
        size: { type: String, default: "" },
        color: { type: String, default: "" },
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
        unitCost: { type: Number, default: null, min: 0 },
        lineSubtotal: { type: Number, min: 0 },
        allocatedTax: { type: Number, min: 0 },
        lineTotal: { type: Number, min: 0 },
        lineDiscount: { type: Number, min: 0 },
        unitTotals: [{ type: Number, min: 0 }],
        unitDiscounts: [{ type: Number, min: 0 }],
      },
    ],
    addressId: String,
    addressLabel: String,
    addressText: String,
    deliveredAt: { type: Date, default: null },
    everShipped: { type: Boolean, default: false },
    stockReturned: { type: Boolean, default: false },
    phoneSnapshot: { type: String, required: true },
    subtotal: { type: Number, min: 0 },
    taxRate: { type: Number, min: 0, max: 100 },
    tax: { type: Number, min: 0 },
    discount: { type: Number, default: 0, min: 0 },
    couponCode: { type: String, default: "" },
    pointsUsed: { type: Number, default: 0, min: 0 },
    pointsDiscount: { type: Number, default: 0, min: 0 },
    pointsEarned: { type: Number, default: 0, min: 0 },
    giftCardCode: { type: String, default: "" },
    giftCardAmount: { type: Number, default: 0, min: 0 },
    giftCardReturned: { type: Boolean, default: false },
    pointsReturned: { type: Boolean, default: false },
    pointsTakenBack: { type: Boolean, default: false },
    promotionSaving: { type: Number, default: 0, min: 0 },
    bundleSaving: { type: Number, default: 0, min: 0 },
    total: { type: Number, required: true, min: 0 },
    shippingFee: { type: Number, default: 0, min: 0 },
    shippingZone: { type: String, default: "", trim: true, maxlength: 60 },
    shippingWeightKg: { type: Number, default: 0, min: 0 },
    shippingCountry: { type: String, default: "", trim: true, maxlength: 100 },
    estimatedDeliveryFrom: { type: Date, default: null },
    estimatedDeliveryTo: { type: Date, default: null },
    idempotencyKey: { type: String },
    idempotencyFingerprint: { type: String },
    returnRequests: { type: Number, default: 0 },
    refundMoves: { type: Number, default: 0 },
    status: { type: String, enum: statuses, default: "Pending" },
    payment: {
      method: { type: String, enum: ["cod", "card", "wallet"], default: "cod" },
      status: {
        type: String,
        enum: ["", "cod", "pending", "awaiting", "paid", "failed", "cancelled"],
        default: "cod",
      },
      provider: { type: String, default: "" },
      walletType: {
        type: String,
        enum: ["", "vodafone", "instapay"],
        default: "",
      },
      reference: { type: String, default: "" },
      mode: { type: String, default: "" },
      paidAt: Date,
      lastError: { type: String, default: "" },
    },
    shipping: {
      company: { type: String, default: "", trim: true, maxlength: 60 },
      trackingNumber: { type: String, default: "", trim: true, maxlength: 60 },
      status: {
        type: String,
        enum: ["", "Prepared", "Shipped", "In Transit", "Delivered"],
        default: "",
      },
      history: [
        {
          _id: false,
          status: { type: String, required: true },
          at: { type: Date, default: Date.now },
          by: { type: String, default: "" },
        },
      ],
    },
    statusHistory: [
      {
        _id: false,
        from: { type: String, default: null },
        to: { type: String, required: true },
        by: { type: String, default: "" },
        byRole: { type: String, default: "" },
        at: { type: Date, default: Date.now },
      },
    ],
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
    id: false,
  },
);
orderSchema.virtual("allowedNext").get(function () {
  return allowedNext(this.status);
});
orderSchema.index({ user: 1, createdAt: -1 });
orderSchema.index(
  { code: 1 },
  { unique: true, partialFilterExpression: { code: { $gt: "" } } },
);
orderSchema.index({ status: 1, createdAt: -1 });
orderSchema.index(
  { user: 1, idempotencyKey: 1 },
  {
    unique: true,
    partialFilterExpression: { idempotencyKey: { $type: "string" } },
  },
);
orderSchema.index({ deliveredAt: 1 });
orderSchema.statics.statuses = statuses;
module.exports = mongoose.model("Order", orderSchema);
