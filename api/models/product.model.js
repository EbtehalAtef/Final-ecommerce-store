const mongoose = require("mongoose");

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    slug: { type: String, required: true, unique: true },
    desc: String,
    price: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: (v) => Math.abs(v * 100 - Math.round(v * 100)) < 1e-6,
        message: "price can have 2 decimals at most",
      },
    },
    sku: {
      type: String,
      trim: true,
      maxlength: [40, "sku is too long (40 at most)"],
      match: [
        /^[A-Za-z0-9._-]+$/,
        "sku can have letters, numbers, dot, dash and underscore only",
      ],
    },
    brand: {
      type: String,
      trim: true,
      maxlength: [60, "brand is too long (60 at most)"],
    },
    brandId: { type: String, default: null },
    weight: {
      type: Number,
      default: 0,
      min: [0, "the weight can not be less than 0"],
      max: [100000, "the weight is too big (100000 grams at most)"],
    },
    ratingAvg: { type: Number, default: 0, min: 0, max: 5 },
    ratingCount: { type: Number, default: 0, min: 0 },
    costPrice: {
      type: Number,
      min: 0,
      default: null,
      validate: {
        validator: (v) =>
          v === undefined ||
          v === null ||
          Math.abs(v * 100 - Math.round(v * 100)) < 1e-6,
        message: "costPrice can have 2 decimals at most",
      },
    },
    attributes: [
      {
        _id: false,
        name: { type: String, required: true, trim: true, maxlength: 40 },
        value: { type: String, required: true, trim: true, maxlength: 120 },
      },
    ],
    compareAtPrice: {
      type: Number,
      min: 0,
      validate: {
        validator: (v) =>
          v === undefined ||
          v === null ||
          Math.abs(v * 100 - Math.round(v * 100)) < 1e-6,
        message: "compareAtPrice can have 2 decimals at most",
      },
    },
    imgURL: String,
    images: { type: [String], default: [] },
    stock: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: "stock must be a whole number",
      },
    },
    variants: [
      {
        size: { type: String, trim: true, maxlength: 20, default: "" },
        color: { type: String, trim: true, maxlength: 30, default: "" },
        sku: {
          type: String,
          trim: true,
          maxlength: [40, "variant sku is too long (40 at most)"],
          match: [
            /^[A-Za-z0-9._-]+$/,
            "variant sku can have letters, numbers, dot, dash and underscore only",
          ],
        },
        stock: {
          type: Number,
          required: true,
          min: 0,
          validate: {
            validator: Number.isInteger,
            message: "variant stock must be a whole number",
          },
        },
      },
    ],
    isAvailable: { type: Boolean, default: true },
    season: { type: String, enum: ["Winter", "Summer"] },
    category: String,
    isDeleted: { type: Boolean, default: false },
  },
  {
    timestamps: true,
    optimisticConcurrency: true,
  },
);
productSchema.index(
  { sku: 1 },
  { unique: true, partialFilterExpression: { sku: { $type: "string" } } },
);
productSchema.index({ isDeleted: 1, category: 1, createdAt: -1 });
productSchema.index({ isDeleted: 1, "variants.size": 1 });
productSchema.index({ isDeleted: 1, "variants.color": 1 });
productSchema.index({ isDeleted: 1, createdAt: -1 });
productSchema.index(
  { isDeleted: 1, price: 1, _id: 1 },
  { collation: { locale: "en" } },
);
productSchema.index(
  { isDeleted: 1, name: 1, _id: 1 },
  { collation: { locale: "en" } },
);
module.exports = mongoose.model("Product", productSchema);
