const Faq = require("../models/faq.model");
const AppError = require("../utils/appError.util");
const { record } = require("../utils/audit.util");
const asyncError = require("../utils/catchAsync.util");

exports.getAllFaqs = asyncError(async (req, res) => {
  const myFaqs = await Faq.find().sort("order createdAt _id");
  res.status(200).json({ message: "list all faqs", data: myFaqs });
});

const readOrder = (value) => {
  if (value === undefined || value === null || value === "") {
    return undefined;
  }
  const number = Number(value);
  if (!Number.isInteger(number) || number < 0 || number > 9999) {
    throw new AppError("order must be a whole number, 0 to 9999", 400);
  }
  return number;
};

exports.addFaq = asyncError(async (req, res) => {
  const { question, answer } = req.body;
  const myFaq = await Faq.create({
    question,
    answer,
    order: readOrder(req.body.order) ?? 0,
  });
  await record(req.user, {
    action: "CONTENT_CHANGED",
    entity: "Faq",
    entityId: myFaq._id,
    entityName: String(myFaq.question || ""),
    note: "added",
  });
  res.status(201).json({ message: "faq added", data: myFaq });
});

exports.updateFaq = asyncError(async (req, res) => {
  const { question, answer } = req.body;
  const myFaq = await Faq.findById(req.params.id);
  if (!myFaq) {
    throw new AppError("faq not found", 404);
  }
  if (question !== undefined) {
    myFaq.question = question;
  }
  if (answer !== undefined) {
    myFaq.answer = answer;
  }
  const wantedOrder = readOrder(req.body.order);
  if (wantedOrder !== undefined) {
    myFaq.order = wantedOrder;
  }
  await myFaq.save();
  await record(req.user, {
    action: "CONTENT_CHANGED",
    entity: "Faq",
    entityId: myFaq._id,
    entityName: String(myFaq.question || ""),
    note: "updated",
  });
  res.status(200).json({ message: "faq updated", data: myFaq });
});

exports.deleteFaq = asyncError(async (req, res) => {
  const myFaq = await Faq.findByIdAndDelete(req.params.id);
  if (!myFaq) {
    throw new AppError("faq not found", 404);
  }
  await record(req.user, {
    action: "CONTENT_CHANGED",
    entity: "Faq",
    entityId: myFaq._id,
    entityName: String(myFaq.question || ""),
    note: "deleted",
  });
  res.status(200).json({ message: "faq deleted", data: myFaq });
});
