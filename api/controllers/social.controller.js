const Social = require("../models/social.model");
const AppError = require("../utils/appError.util");
const { record } = require("../utils/audit.util");
const asyncError = require("../utils/catchAsync.util");

exports.getAllSocials = asyncError(async (req, res) => {
  const mySocials = await Social.find();
  res.status(200).json({ message: "list all social links", data: mySocials });
});

exports.addSocial = asyncError(async (req, res) => {
  const { name, url } = req.body;
  const mySocial = await Social.create({ name, url });
  await record(req.user, {
    action: "CONTENT_CHANGED",
    entity: "Social",
    entityId: mySocial._id,
    entityName: String(mySocial.name || ""),
    note: "added",
  });
  res.status(201).json({ message: "social link added", data: mySocial });
});

exports.updateSocial = asyncError(async (req, res) => {
  const { name, url } = req.body;
  const mySocial = await Social.findById(req.params.id);
  if (!mySocial) {
    throw new AppError("social link not found", 404);
  }
  if (name !== undefined) {
    mySocial.name = name;
  }
  if (url !== undefined) {
    mySocial.url = url;
  }
  await mySocial.save();
  await record(req.user, {
    action: "CONTENT_CHANGED",
    entity: "Social",
    entityId: mySocial._id,
    entityName: String(mySocial.name || ""),
    note: "updated",
  });
  res.status(200).json({ message: "social link updated", data: mySocial });
});

exports.deleteSocial = asyncError(async (req, res) => {
  const mySocial = await Social.findByIdAndDelete(req.params.id);
  if (!mySocial) {
    throw new AppError("social link not found", 404);
  }
  await record(req.user, {
    action: "CONTENT_CHANGED",
    entity: "Social",
    entityId: mySocial._id,
    entityName: String(mySocial.name || ""),
    note: "deleted",
  });
  res.status(200).json({ message: "social link deleted", data: mySocial });
});
