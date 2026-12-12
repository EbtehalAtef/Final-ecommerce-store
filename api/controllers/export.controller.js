const Order = require("../models/order.model");
const Product = require("../models/product.model");
const Category = require("../models/category.model");
const User = require("../models/user.model");
const { toCsv, sendCsv } = require("../utils/csv.util");
const { cairoMidnight } = require("../utils/cairoTime.util");
const asyncError = require("../utils/catchAsync.util");
const AppError = require("../utils/appError.util");

const dayOf = (date) => (date ? new Date(date).toISOString().slice(0, 10) : "");

exports.ordersCsv = asyncError(async (req, res) => {
  const filter = {};
  if (req.query.status) {
    filter.status = String(req.query.status);
  }
  if (req.query.from || req.query.to) {
    filter.createdAt = {};
    if (req.query.from) {
      const start = cairoMidnight(String(req.query.from));
      if (isNaN(start)) {
        throw new AppError("from must be a real date like 2026-12-31", 400);
      }
      filter.createdAt.$gte = start;
    }
    if (req.query.to) {
      const end = cairoMidnight(String(req.query.to));
      if (isNaN(end)) {
        throw new AppError("to must be a real date like 2026-12-31", 400);
      }
      filter.createdAt.$lt = new Date(end.getTime() + 24 * 3600 * 1000);
    }
  }
  const orders = await Order.find(filter).sort("-createdAt");
  const users = await User.find({
    _id: {
      $in: orders.map((o) => o.user).filter((id) => String(id).length === 24),
    },
  }).select("name email");
  const byId = new Map(users.map((u) => [String(u._id), u]));
  const csv = toCsv(
    [
      { title: "order", value: (o) => String(o._id) },
      { title: "day", value: (o) => dayOf(o.createdAt) },
      {
        title: "customer",
        value: (o) => (byId.get(String(o.user)) || {}).name || "",
      },
      {
        title: "email",
        value: (o) => (byId.get(String(o.user)) || {}).email || "",
      },
      { title: "status", value: (o) => o.status },
      {
        title: "pieces",
        value: (o) =>
          o.items.reduce((sum, i) => sum + Number(i.quantity || 0), 0),
      },
      {
        title: "items",
        value: (o) =>
          o.items.map((i) => i.quantity + " x " + i.name).join(" | "),
      },
      { title: "subtotal", value: (o) => o.subtotal },
      {
        title: "taxRate",
        value: (o) =>
          o.taxRate === null || o.taxRate === undefined ? "" : o.taxRate,
      },
      { title: "tax", value: (o) => o.tax },
      { title: "discountTotal", value: (o) => Number(o.discount || 0) },
      { title: "couponCode", value: (o) => o.couponCode || "" },
      {
        title: "couponSaving",
        value: (o) =>
          Math.max(
            0,
            Math.round(
              (Number(o.discount || 0) -
                Number(o.promotionSaving || 0) -
                Number(o.bundleSaving || 0)) *
                100,
            ) / 100,
          ),
      },
      {
        title: "promotionSaving",
        value: (o) => Number(o.promotionSaving || 0),
      },
      { title: "bundleSaving", value: (o) => Number(o.bundleSaving || 0) },
      { title: "total", value: (o) => o.total },
      { title: "phone", value: (o) => o.phoneSnapshot },
      { title: "address", value: (o) => o.addressText },
    ],
    orders,
  );
  sendCsv(res, "orders.csv", csv);
});

exports.productsCsv = asyncError(async (req, res) => {
  const products = await Product.find({ isDeleted: false }).sort("name");
  const categories = await Category.find({ isDeleted: false }).select("name");
  const byId = new Map(categories.map((c) => [String(c._id), c.name]));
  const csv = toCsv(
    [
      { title: "id", value: (p) => String(p._id) },
      { title: "name", value: (p) => p.name },
      { title: "slug", value: (p) => p.slug },
      { title: "sku", value: (p) => p.sku || "" },
      { title: "brand", value: (p) => p.brand || "" },
      { title: "category", value: (p) => byId.get(String(p.category)) || "" },
      { title: "price", value: (p) => p.price },
      { title: "compareAtPrice", value: (p) => p.compareAtPrice || "" },
      { title: "stock", value: (p) => p.stock },
      { title: "available", value: (p) => (p.isAvailable ? "yes" : "no") },
      { title: "season", value: (p) => p.season || "" },
    ],
    products,
  );
  sendCsv(res, "products.csv", csv);
});
