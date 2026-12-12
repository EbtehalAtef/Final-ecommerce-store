const mongoose = require("mongoose");

const actions = [
  "PRODUCT_CREATED",
  "PRICE_CHANGED",
  "STOCK_CHANGED",
  "PRODUCT_DELETED",
  "ORDER_STATUS_CHANGED",
  "BACKUP_CREATED",
  "DATABASE_RESTORED",
  "TAX_RATE_CHANGED",
  "SEASON_CHANGED",
  "CATEGORY_CHANGED",
  "CONTENT_CHANGED",
  "REVIEW_DECIDED",
  "PRODUCT_UPDATED",
  "RETURN_STATUS_CHANGED",
  "REFUND_CHANGED",
  "LOGO_CHANGED",
  "HERO_IMAGE_CHANGED",
  "STORE_SETTINGS_CHANGED",
  "RETURN_WINDOW_CHANGED",
];

const auditSchema = new mongoose.Schema(
  {
    admin: { type: String, required: true },
    adminName: { type: String, default: "" },
    action: { type: String, required: true, enum: actions },
    entity: {
      type: String,
      required: true,
      enum: [
        "Product",
        "Order",
        "Return",
        "Refund",
        "Database",
        "Setting",
        "Category",
        "Faq",
        "Page",
        "Social",
        "HomeSection",
        "Testimonial",
      ],
    },
    entityId: { type: String, default: "" },
    entityName: { type: String, default: "" },
    from: { type: String, default: "" },
    to: { type: String, default: "" },
    note: { type: String, default: "" },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  },
);
auditSchema.index({ createdAt: -1 });
auditSchema.index({ action: 1, createdAt: -1 });
auditSchema.index({ entityId: 1, createdAt: -1 });
auditSchema.statics.actions = actions;
module.exports = mongoose.model("AuditLog", auditSchema);
