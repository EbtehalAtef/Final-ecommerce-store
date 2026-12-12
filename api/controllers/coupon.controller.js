const Coupon = require("../models/coupon.model");
const Promotion = require("../models/promotion.model");
const CouponUse = require("../models/couponuse.model");
const couponService = require("../services/coupon.service");
const { calcPrice, getTaxRate, round2 } = require("../config/tax");
const asyncError = require("../utils/catchAsync.util");
const AppError = require("../utils/appError.util");

const readPage = (query) => {
  const page = query.page === undefined ? 1 : Number(query.page);
  const limit = query.limit === undefined ? 10 : Number(query.limit);
  if (!Number.isInteger(page) || page < 1) {
    throw new AppError("page must be a whole number, 1 or more", 400);
  }
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw new AppError("limit must be a whole number from 1 to 100", 400);
  }
  if (query.search !== undefined && typeof query.search !== "string") {
    throw new AppError("search must be a single text value", 400);
  }
  const search = String(query.search || "")
    .trim()
    .slice(0, 80);
  return { page, limit, search };
};

const searchWord = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const readCoupon = (body, partial) => {
  const out = {};
  if (body.code !== undefined || !partial) {
    const code = String(body.code || "")
      .trim()
      .toUpperCase();
    if (!/^[A-Z0-9_-]{3,20}$/.test(code)) {
      throw new AppError(
        "code must be 3 to 20 letters, numbers, dash or underscore",
        400,
      );
    }
    out.code = code;
  }
  if (body.type !== undefined || !partial) {
    if (!["percent", "fixed"].includes(body.type)) {
      throw new AppError("type must be percent or fixed", 400);
    }
    out.type = body.type;
  }
  if (body.value !== undefined || !partial) {
    const value = Number(body.value);
    if (!isFinite(value) || value <= 0) {
      throw new AppError("value must be more than 0", 400);
    }
    if (out.type === "percent" && value > 100) {
      throw new AppError("a percentage can not be more than 100", 400);
    }
    out.value = value;
  }
  for (const key of ["minSubtotal", "maxDiscount"]) {
    if (body[key] === undefined) {
      continue;
    }
    if (body[key] === null || body[key] === "") {
      out[key] = null;
      continue;
    }
    const num = Number(body[key]);
    if (!isFinite(num) || num < 0) {
      throw new AppError(key + " must be a number, 0 or more", 400);
    }
    out[key] = num;
  }
  if (body.categories !== undefined) {
    if (!Array.isArray(body.categories)) {
      throw new AppError("categories must be a list", 400);
    }
    out.categories = body.categories.map(String);
  }
  for (const key of ["usageLimit", "perUserLimit"]) {
    if (body[key] === undefined) {
      continue;
    }
    if (body[key] === null || body[key] === "") {
      out[key] = null;
      continue;
    }
    const num = Number(body[key]);
    if (!Number.isInteger(num) || num < 1) {
      throw new AppError(key + " must be a whole number, 1 or more", 400);
    }
    out[key] = num;
  }
  for (const key of ["startsAt", "endsAt"]) {
    if (body[key] === undefined) {
      continue;
    }
    if (body[key] === null || body[key] === "") {
      out[key] = null;
      continue;
    }
    const date = new Date(body[key]);
    if (isNaN(date.getTime())) {
      throw new AppError(key + " must be a real date", 400);
    }
    out[key] = date;
  }
  if (body.isActive !== undefined) {
    out.isActive = !!body.isActive;
  }
  return out;
};

exports.getAllCoupons = asyncError(async (req, res) => {
  const { page, limit, search } = readPage(req.query);
  const filter = { isDeleted: false };
  if (search) {
    filter.code = new RegExp(searchWord(search), "i");
  }
  const total = await Coupon.countDocuments(filter);
  const pages = Math.max(1, Math.ceil(total / limit));
  const coupons = await Coupon.find(filter)
    .sort("-createdAt")
    .skip((page - 1) * limit)
    .limit(limit);
  res
    .status(200)
    .json({
      message: "coupons",
      count: coupons.length,
      data: coupons,
      page,
      pages,
      total,
    });
});

exports.addCoupon = asyncError(async (req, res) => {
  const data = readCoupon(req.body || {}, false);
  const exists = await Coupon.findOne({ code: data.code, isDeleted: false });
  if (exists) {
    throw new AppError("this code is already used", 409);
  }
  const coupon = await Coupon.create(data);
  res.status(201).json({ message: "coupon created", data: coupon });
});

exports.updateCoupon = asyncError(async (req, res) => {
  const coupon = await Coupon.findOne({
    _id: req.params.id,
    isDeleted: false,
  }).catch(() => null);
  if (!coupon) {
    throw new AppError("coupon not found", 404);
  }
  Object.assign(coupon, readCoupon(req.body || {}, true));
  await coupon.save();
  res.status(200).json({ message: "coupon saved", data: coupon });
});

exports.deleteCoupon = asyncError(async (req, res) => {
  const coupon = await Coupon.findOne({
    _id: req.params.id,
    isDeleted: false,
  }).catch(() => null);
  if (!coupon) {
    throw new AppError("coupon not found", 404);
  }
  coupon.isDeleted = true;
  await coupon.save();
  res
    .status(200)
    .json({ message: "coupon deleted", data: { _id: String(coupon._id) } });
});

exports.checkCoupon = asyncError(async (req, res) => {
  const subtotal = Number(req.body.subtotal);
  if (!isFinite(subtotal) || subtotal < 0) {
    throw new AppError("subtotal must be a number, 0 or more", 400);
  }
  const items = Array.isArray(req.body.items)
    ? req.body.items.map((i) => ({
        productId: String(i.productId || ""),
        price: Number(i.price) || 0,
        quantity: Number(i.quantity) || 1,
        category: i.category ? String(i.category) : "",
      }))
    : [];
  const bundleSaving = round2(
    (Array.isArray(req.body.items) ? req.body.items : []).reduce(
      (sum, i) => sum + Number((i && i.bundleSaving) || 0),
      0,
    ),
  );
  const price = calcPrice(subtotal, await getTaxRate());
  const automatic = await couponService.autoDiscount({ items });
  const { discount, coupon } = await couponService.quoteCoupon({
    code: req.body.code,
    userId: req.user._id,
    subtotal,
    items,
  });
  let discountNow = round2(automatic.discount + discount + bundleSaving);
  if (discountNow > price.grandTotal) {
    discountNow = price.grandTotal;
  }
  res.status(200).json({
    message: "coupon checked",
    data: {
      code: coupon ? coupon.code : "",
      type: coupon ? coupon.type : "",
      value: coupon ? coupon.value : 0,
      discount,
      couponDiscount: discount,
      autoDiscount: automatic.discount,
      bundleSaving,
      applied: automatic.applied,
      subtotal: price.subtotal,
      taxRate: price.taxRate,
      tax: price.tax,
      total: price.grandTotal,
      finalTotal: round2(price.grandTotal - discountNow),
    },
  });
});

exports.myCouponHistory = asyncError(async (req, res) => {
  const uses = await CouponUse.find({ user: String(req.user._id) })
    .sort("-createdAt")
    .limit(50);
  res
    .status(200)
    .json({ message: "coupons you used", count: uses.length, data: uses });
});

const readPromotion = (body) => {
  const out = {};
  if (body.name !== undefined) {
    out.name = String(body.name).trim();
  }
  for (const side of ["buy", "get"]) {
    if (body[side] === undefined) {
      continue;
    }
    const row = body[side] || {};
    const product = String(row.product || "");
    if (!/^[0-9a-fA-F]{24}$/.test(product)) {
      throw new AppError(side + ".product must be a real product", 400);
    }
    const quantity = Number(row.quantity);
    if (!Number.isInteger(quantity) || quantity < 1) {
      throw new AppError(
        side + ".quantity must be a whole number, 1 or more",
        400,
      );
    }
    out[side] = { product, quantity };
    if (side === "get") {
      const percentOff =
        row.percentOff === undefined ? 100 : Number(row.percentOff);
      if (!isFinite(percentOff) || percentOff < 1 || percentOff > 100) {
        throw new AppError("get.percentOff must be from 1 to 100", 400);
      }
      out.get.percentOff = percentOff;
    }
  }
  for (const key of ["startsAt", "endsAt"]) {
    if (body[key] === undefined) {
      continue;
    }
    if (body[key] === null || body[key] === "") {
      out[key] = null;
      continue;
    }
    const date = new Date(body[key]);
    if (isNaN(date.getTime())) {
      throw new AppError(key + " must be a real date", 400);
    }
    out[key] = date;
  }
  if (body.isActive !== undefined) {
    out.isActive = !!body.isActive;
  }
  if (body.priority !== undefined) {
    const priority = Number(body.priority);
    if (!Number.isInteger(priority) || priority < 0 || priority > 9999) {
      throw new AppError("priority must be a whole number from 0 to 9999", 400);
    }
    out.priority = priority;
  }
  return out;
};

exports.getAllPromotions = asyncError(async (req, res) => {
  const { page, limit, search } = readPage(req.query);
  const filter = { isDeleted: false };
  if (search) {
    filter.name = new RegExp(searchWord(search), "i");
  }
  const total = await Promotion.countDocuments(filter);
  const pages = Math.max(1, Math.ceil(total / limit));
  const promotions = await Promotion.find(filter)
    .sort({ priority: -1, createdAt: 1 })
    .skip((page - 1) * limit)
    .limit(limit);
  res
    .status(200)
    .json({
      message: "promotions",
      count: promotions.length,
      data: promotions,
      page,
      pages,
      total,
    });
});

exports.addPromotion = asyncError(async (req, res) => {
  const data = readPromotion(req.body || {});
  if (!data.name || !data.buy || !data.get) {
    throw new AppError(
      "a promotion needs a name, what the customer buys and what they get",
      400,
    );
  }
  const promotion = await Promotion.create(data);
  res.status(201).json({ message: "promotion created", data: promotion });
});

exports.updatePromotion = asyncError(async (req, res) => {
  const promotion = await Promotion.findOne({
    _id: req.params.id,
    isDeleted: false,
  }).catch(() => null);
  if (!promotion) {
    throw new AppError("promotion not found", 404);
  }
  Object.assign(promotion, readPromotion(req.body || {}));
  await promotion.save();
  res.status(200).json({ message: "promotion saved", data: promotion });
});

exports.deletePromotion = asyncError(async (req, res) => {
  const promotion = await Promotion.findOne({
    _id: req.params.id,
    isDeleted: false,
  }).catch(() => null);
  if (!promotion) {
    throw new AppError("promotion not found", 404);
  }
  promotion.isDeleted = true;
  await promotion.save();
  res
    .status(200)
    .json({
      message: "promotion deleted",
      data: { _id: String(promotion._id) },
    });
});
