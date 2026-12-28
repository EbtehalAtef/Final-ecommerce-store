const asyncError = require("../utils/catchAsync.util");
const service = require("../services/giftcard.service");

exports.create = asyncError(async (req, res) => {
  const card = await service.create({ admin: req.user, body: req.body });
  res.status(201).json({ message: "gift card created", data: card });
});

exports.list = asyncError(async (req, res) => {
  const answer = await service.list(req.query);
  res.status(200).json({ message: "gift cards", ...answer });
});

exports.setActive = asyncError(async (req, res) => {
  const card = await service.setActive({
    admin: req.user,
    id: req.params.id,
    body: req.body,
  });
  res.status(200).json({ message: "gift card updated", data: card });
});

exports.check = asyncError(async (req, res) => {
  const data = await service.check(req.body.code);
  res.status(200).json({ message: "gift card", data });
});
