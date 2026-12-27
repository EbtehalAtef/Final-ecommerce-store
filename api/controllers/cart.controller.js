const service = require("../services/cart.service");
const asyncError = require("../utils/catchAsync.util");

exports.getMyCart = asyncError(async (req, res) => {
  const data = await service.getMyCart({ userId: req.user._id });
  res.status(200).json({ message: "my cart", data });
});

exports.addItem = asyncError(async (req, res) => {
  const data = await service.addItem({ userId: req.user._id, body: req.body });
  res.status(200).json({ message: "item added", data });
});

exports.mergeCart = asyncError(async (req, res) => {
  const { notes, ...data } = await service.mergeCart({
    userId: req.user._id,
    items: req.body.items,
  });
  res.status(200).json({ message: "cart merged", data, notes });
});

exports.updateItem = asyncError(async (req, res) => {
  const data = await service.updateItem({
    userId: req.user._id,
    productId: req.params.productId,
    body: req.body,
  });
  res.status(200).json({ message: "item updated", data });
});

exports.deleteItem = asyncError(async (req, res) => {
  const data = await service.deleteItem({
    userId: req.user._id,
    productId: req.params.productId,
    variantId: (req.body && req.body.variantId) || req.query.variantId || "",
  });
  res.status(200).json({ message: "item removed", data });
});

exports.setSaved = asyncError(async (req, res) => {
  const data = await service.setSaved({
    userId: req.user._id,
    productId: req.params.productId,
    body: req.body,
  });
  res.status(200).json({
    message: req.body.saved ? "kept for later" : "moved back to the cart",
    data,
  });
});

exports.acceptPrices = asyncError(async (req, res) => {
  const data = await service.acceptPrices({
    userId: req.user._id,
    body: req.body,
  });
  res.status(200).json({ message: "prices updated", data });
});
