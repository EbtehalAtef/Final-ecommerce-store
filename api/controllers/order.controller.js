const Order = require("../models/order.model");
const service = require("../services/order.service");
const AppError = require("../utils/appError.util");
const asyncError = require("../utils/catchAsync.util");

exports.checkout = asyncError(async (req, res) => {
  const { order, repeated } = await service.checkout({
    user: req.user,
    body: req.body,
    key: req.get("Idempotency-Key"),
  });
  if (repeated) {
    return res
      .status(200)
      .json({ message: "order already created", data: order, repeated: true });
  }
  res.status(201).json({ message: "order created", data: order });
});

exports.getMyOrders = asyncError(async (req, res) => {
  const answer = await service.myOrders({
    userId: req.user._id,
    query: req.query,
  });
  res.status(200).json({ message: "my orders", ...answer });
});

exports.getMyOrder = asyncError(async (req, res) => {
  const myOrder = await service.myOrder({
    userId: req.user._id,
    orderId: req.params.id,
  });
  res.status(200).json({ message: "order", data: myOrder });
});

exports.cancelMyOrder = asyncError(async (req, res) => {
  const myOrder = await service.changeStatus(
    req.params.id,
    "Cancelled by User",
    { id: String(req.user._id), role: "customer" },
  );
  res.status(200).json({ message: "order cancelled", data: myOrder });
});

exports.getAllOrders = asyncError(async (req, res) => {
  const answer = await service.allOrders(req.query);
  res.status(200).json({ message: "all orders", ...answer });
});

exports.updateStatus = asyncError(async (req, res) => {
  const { status } = req.body;
  if (!Order.statuses.includes(status)) {
    const err = new AppError("status is not valid", 400);
    err.data = Order.statuses;
    throw err;
  }
  const myOrder = await service.changeStatus(req.params.id, status, {
    id: String(req.user._id),
    name: req.user.name,
    role: "admin",
  });
  res.status(200).json({ message: "status updated", data: myOrder });
});

exports.updateShipping = asyncError(async (req, res) => {
  const myOrder = await service.updateShipping({
    orderId: req.params.id,
    body: req.body,
    admin: { id: String(req.user._id), name: req.user.name },
  });
  res.status(200).json({ message: "shipping updated", data: myOrder });
});

exports.updatePayment = asyncError(async (req, res) => {
  const myOrder = await service.updatePayment(req.params.id, req.body, {
    id: String(req.user._id),
    name: req.user.name,
  });
  res.status(200).json({ message: "payment updated", data: myOrder });
});

exports.guestCheckout = asyncError(async (req, res) => {
  const myOrder = await service.guestCheckout({
    body: req.body,
    key: req.headers["idempotency-key"] || "",
  });
  res.status(201).json({ message: "order created", data: myOrder });
});

exports.trackOrder = asyncError(async (req, res) => {
  const data = await service.trackOrder({
    code: req.query.code || req.query.number || "",
    phone: req.query.phone || "",
  });
  res.status(200).json({ message: "order status", data });
});

exports.requestChange = asyncError(async (req, res) => {
  const data = await service.requestChange({
    userId: req.user._id,
    orderId: req.params.id,
    body: req.body,
  });
  res.status(201).json({ message: "the store will look at it", data });
});

exports.answerChange = asyncError(async (req, res) => {
  const data = await service.answerChange({
    admin: { id: String(req.user._id), name: req.user.name },
    orderId: req.params.id,
    requestId: req.params.requestId,
    body: req.body,
  });
  res.status(200).json({ message: "request answered", data });
});

exports.getOneOrder = asyncError(async (req, res) => {
  const data = await service.oneOrderForStaff({ orderId: req.params.id });
  res.status(200).json({ message: "order", data });
});

const feedbackService = require("../services/orderfeedback.service");

exports.rateMyOrder = asyncError(async (req, res) => {
  const data = await feedbackService.saveMyFeedback({
    userId: String(req.user._id),
    orderId: req.params.id,
    customerName: req.user.name,
    body: req.body,
  });
  res.status(201).json({ message: "thank you for the feedback", data });
});

exports.getMyOrderFeedback = asyncError(async (req, res) => {
  const data = await feedbackService.myFeedback({
    userId: String(req.user._id),
    orderId: req.params.id,
  });
  res.status(200).json({ message: "feedback", data });
});

exports.rateGuestOrder = asyncError(async (req, res) => {
  const data = await feedbackService.saveGuestFeedback({
    code: req.body && req.body.code,
    email: req.body && req.body.email,
    body: req.body,
  });
  res.status(201).json({ message: "thank you for the feedback", data });
});

exports.getAllFeedback = asyncError(async (req, res) => {
  const data = await feedbackService.listFeedback({
    page: req.query.page,
    limit: req.query.limit,
  });
  res.status(200).json({
    message: "order feedback",
    data: data.feedback,
    total: data.total,
    page: data.page,
    pages: data.pages,
    summary: data.summary,
  });
});
