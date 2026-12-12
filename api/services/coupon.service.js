const Coupon = require("../models/coupon.model");
const CouponUse = require("../models/couponuse.model");
const Promotion = require("../models/promotion.model");
const AppError = require("../utils/appError.util");

const round2 = (n) => Math.round(n * 100) / 100;

const quoteCoupon = async ({ code, userId, subtotal, items }) => {
  const wanted = String(code || "")
    .trim()
    .toUpperCase();
  if (!wanted) {
    return { discount: 0, coupon: null };
  }
  const coupon = await Coupon.findOne({ code: wanted, isDeleted: false });
  if (!coupon || !coupon.isActive) {
    throw new AppError("this coupon is not available", 400);
  }
  const now = Date.now();
  if (coupon.startsAt && coupon.startsAt.getTime() > now) {
    throw new AppError("this coupon is not open yet", 400);
  }
  if (coupon.endsAt && coupon.endsAt.getTime() < now) {
    throw new AppError("this coupon has ended", 400);
  }
  if (coupon.usageLimit !== null && coupon.usedCount >= coupon.usageLimit) {
    throw new AppError("this coupon has been used up", 400);
  }
  if (coupon.perUserLimit !== null && userId) {
    const mine = await CouponUse.countDocuments({
      coupon: String(coupon._id),
      user: String(userId),
    });
    if (mine >= coupon.perUserLimit) {
      throw new AppError("you have already used this coupon", 400);
    }
  }
  const counted =
    coupon.categories.length === 0
      ? items
      : items.filter(
          (i) =>
            i.category &&
            coupon.categories.map(String).includes(String(i.category)),
        );
  const base = round2(
    counted.reduce((sum, i) => sum + Number(i.price) * Number(i.quantity), 0),
  );
  if (coupon.categories.length > 0 && base === 0) {
    throw new AppError("this coupon is not for the products in your cart", 400);
  }
  if (coupon.minSubtotal > 0 && subtotal < coupon.minSubtotal) {
    throw new AppError(
      `this coupon needs a subtotal of ${coupon.minSubtotal} EGP or more`,
      400,
    );
  }
  let discount =
    coupon.type === "percent"
      ? round2((base * coupon.value) / 100)
      : round2(coupon.value);
  if (coupon.maxDiscount !== null && discount > coupon.maxDiscount) {
    discount = round2(coupon.maxDiscount);
  }
  if (discount > base) {
    discount = round2(base);
  }
  if (discount > subtotal) {
    discount = round2(subtotal);
  }
  return { discount, coupon };
};

const autoDiscount = async ({ items }) => {
  const now = new Date();
  const promotions = await Promotion.find({ isActive: true, isDeleted: false });
  const live = promotions.filter(
    (p) => (!p.startsAt || p.startsAt <= now) && (!p.endsAt || p.endsAt >= now),
  );
  live.sort(
    (a, b) =>
      (Number(b.priority) || 0) - (Number(a.priority) || 0) ||
      new Date(a.createdAt) - new Date(b.createdAt),
  );
  let discount = 0;
  const applied = [];
  const left = new Map();
  for (const line of items) {
    left.set(String(line.productId), Number(line.quantity) || 0);
  }
  const freeLeft = (productId) => left.get(String(productId)) || 0;
  for (const promotion of live) {
    const buyLine = items.find(
      (i) => String(i.productId) === String(promotion.buy.product),
    );
    if (!buyLine) {
      continue;
    }
    const sameProduct =
      String(promotion.buy.product) === String(promotion.get.product);
    const needed = sameProduct
      ? Number(promotion.buy.quantity) + Number(promotion.get.quantity)
      : Number(promotion.buy.quantity);
    const times = Math.floor(Number(buyLine.quantity) / needed);
    if (times < 1) {
      continue;
    }
    const getLine = items.find(
      (i) => String(i.productId) === String(promotion.get.product),
    );
    if (!getLine) {
      continue;
    }
    const freePieces = Math.min(
      times * Number(promotion.get.quantity),
      Number(getLine.quantity),
      freeLeft(promotion.get.product),
    );
    if (freePieces < 1) {
      continue;
    }
    const each = round2(
      (Number(getLine.price) * Number(promotion.get.percentOff)) / 100,
    );
    const saving = round2(each * freePieces);
    if (saving > 0) {
      discount = round2(discount + saving);
      left.set(
        String(promotion.get.product),
        freeLeft(promotion.get.product) - freePieces,
      );
      applied.push({
        promotion: String(promotion._id),
        name: promotion.name,
        saving,
        pieces: freePieces,
      });
      if (!promotion.stacksWithOthers) {
        break;
      }
    }
  }
  return { discount, applied };
};

const recordUse = async ({ coupon, userId, orderId, discount, session }) => {
  if (!coupon) {
    return;
  }
  await CouponUse.create(
    [
      {
        coupon: String(coupon._id),
        code: coupon.code,
        user: String(userId),
        order: String(orderId || ""),
        discount,
      },
    ],
    { session },
  );
  await Coupon.updateOne(
    { _id: coupon._id },
    { $inc: { usedCount: 1 } },
    { session },
  );
};

module.exports = { quoteCoupon, autoDiscount, recordUse };
