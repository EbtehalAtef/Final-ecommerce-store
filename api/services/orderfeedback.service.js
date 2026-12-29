const Feedback = require("../models/orderfeedback.model");
const Order = require("../models/order.model");
const AppError = require("../utils/appError.util");

const round1 = (n) => Math.round(n * 10) / 10;

// A customer can rate an order once, and only after it reached them.
const readBody = (body) => {
  const rating = Number((body && body.rating) || 0);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new AppError("pick a rating from 1 to 5 stars", 400);
  }
  const deliveryRaw = (body && body.deliveryRating) ?? 0;
  const deliveryRating = Number(deliveryRaw) || 0;
  if (
    !Number.isInteger(deliveryRating) ||
    deliveryRating < 0 ||
    deliveryRating > 5
  ) {
    throw new AppError("the delivery rating is from 1 to 5 stars", 400);
  }
  const comment = String((body && body.comment) || "")
    .trim()
    .slice(0, 500);
  return { rating, deliveryRating, comment };
};

const publicFeedback = (row) => ({
  _id: String(row._id),
  order: row.order,
  code: row.code,
  rating: row.rating,
  deliveryRating: row.deliveryRating,
  comment: row.comment,
  customerName: row.customerName,
  guestEmail: row.guestEmail,
  createdAt: row.createdAt,
});

const saveForOrder = async ({
  order,
  user,
  guestEmail,
  customerName,
  body,
}) => {
  if (order.status !== "Delivered") {
    throw new AppError("the feedback opens after the order is delivered", 400);
  }
  const already = await Feedback.findOne({ order: String(order._id) });
  if (already) {
    throw new AppError("you already rated this order, thank you", 409);
  }
  const clean = readBody(body);
  const made = await Feedback.create({
    order: String(order._id),
    code: order.code || "",
    user: user || "",
    guestEmail: guestEmail || "",
    customerName: customerName || "",
    rating: clean.rating,
    deliveryRating: clean.deliveryRating,
    comment: clean.comment,
  });
  return publicFeedback(made);
};

const saveMyFeedback = async ({ userId, orderId, body, customerName }) => {
  const order = await Order.findOne({ _id: orderId, user: String(userId) });
  if (!order) {
    throw new AppError("order not found", 404);
  }
  return saveForOrder({
    order,
    user: String(userId),
    customerName: customerName || "",
    body,
  });
};

const saveGuestFeedback = async ({ code, email, body }) => {
  const wanted = String(code || "")
    .trim()
    .toUpperCase();
  const mail = String(email || "")
    .trim()
    .toLowerCase();
  if (!wanted || !mail) {
    throw new AppError("write the order number and your email", 400);
  }
  const order = await Order.findOne({
    code: wanted,
    guestEmail: mail,
  });
  if (!order) {
    throw new AppError("no order with this number and email", 404);
  }
  return saveForOrder({
    order,
    guestEmail: mail,
    customerName: order.guestName || "",
    body,
  });
};

const myFeedback = async ({ userId, orderId }) => {
  const order = await Order.findOne({ _id: orderId, user: String(userId) });
  if (!order) {
    throw new AppError("order not found", 404);
  }
  const row = await Feedback.findOne({ order: String(order._id) });
  return row ? publicFeedback(row) : null;
};

const listFeedback = async ({ page = 1, limit = 20 }) => {
  const size = Math.min(Math.max(Number(limit) || 20, 1), 50);
  const at = Math.max(Number(page) || 1, 1);
  const total = await Feedback.countDocuments({});
  const rows = await Feedback.find({})
    .sort("-createdAt")
    .skip((at - 1) * size)
    .limit(size);
  const stats = await Feedback.aggregate([
    {
      $group: {
        _id: null,
        count: { $sum: 1 },
        rating: { $avg: "$rating" },
        delivery: { $avg: "$deliveryRating" },
        fiveStars: { $sum: { $cond: [{ $eq: ["$rating", 5] }, 1, 0] } },
      },
    },
  ]);
  const one = stats[0] || { count: 0, rating: 0, delivery: 0, fiveStars: 0 };
  return {
    feedback: rows.map(publicFeedback),
    total,
    page: at,
    pages: Math.max(Math.ceil(total / size), 1),
    summary: {
      count: one.count,
      averageRating: round1(one.rating || 0),
      averageDelivery: round1(one.delivery || 0),
      fiveStars: one.fiveStars || 0,
    },
  };
};

module.exports = {
  saveMyFeedback,
  saveGuestFeedback,
  myFeedback,
  listFeedback,
  readBody,
};
