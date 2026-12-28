const service = require("../services/newsletter.service");
const asyncError = require("../utils/catchAsync.util");

exports.list = asyncError(async (req, res) => {
  const answer = await service.list({ query: req.query });
  res.status(200).json({ message: "campaigns", ...answer });
});

exports.saveDraft = asyncError(async (req, res) => {
  const campaign = await service.saveDraft({ body: req.body, admin: req.user });
  res.status(201).json({ message: "campaign saved", data: campaign });
});

exports.updateDraft = asyncError(async (req, res) => {
  const campaign = await service.updateDraft({
    id: req.params.id,
    body: req.body,
  });
  res.status(200).json({ message: "campaign updated", data: campaign });
});

exports.remove = asyncError(async (req, res) => {
  const answer = await service.remove({ id: req.params.id });
  res.status(200).json({ message: "campaign removed", data: answer });
});

exports.send = asyncError(async (req, res) => {
  const campaign = await service.send({ id: req.params.id });
  res
    .status(200)
    .json({ message: "the campaign is going out now", data: campaign });
});

exports.unsubscribe = asyncError(async (req, res) => {
  const answer = await service.unsubscribe({ token: req.params.token });
  res.status(200).json({ message: "you are off the list", data: answer });
});

exports.setMine = asyncError(async (req, res) => {
  const answer = await service.setMine({
    userId: req.user._id,
    value: req.body && req.body.newsletter,
  });
  res.status(200).json({ message: "saved", data: answer });
});
