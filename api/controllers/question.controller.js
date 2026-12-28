const Question = require("../models/productquestion.model");
const Product = require("../models/product.model");
const AppError = require("../utils/appError.util");
const asyncError = require("../utils/catchAsync.util");
const { record } = require("../utils/audit.util");
const { getPaging } = require("../config/paging");
const { notifyUser, notifyAdmins } = require("../utils/notify.util");

const clean = (value, name, max) => {
  if (typeof value !== "string") {
    throw new AppError(name + " must be text", 400);
  }
  const text = value.trim();
  if (!text) {
    throw new AppError(name + " is required", 400);
  }
  if (text.length > max) {
    throw new AppError(name + " is too long", 400);
  }
  return text;
};

exports.listForProduct = asyncError(async (req, res) => {
  const productId = String(req.query.product || "");
  if (!/^[a-f0-9]{24}$/.test(productId)) {
    throw new AppError("product is not valid", 400);
  }
  const rows = await Question.find({
    product: productId,
    isVisible: true,
    isDeleted: false,
  })
    .select("name question answer answeredAt createdAt")
    .sort("-createdAt")
    .limit(50);
  res.status(200).json({ message: "questions", data: rows });
});

exports.ask = asyncError(async (req, res) => {
  const productId = String(req.body.productId || "");
  if (!/^[a-f0-9]{24}$/.test(productId)) {
    throw new AppError("product is not valid", 400);
  }
  const myProduct = await Product.findOne({
    _id: productId,
    isDeleted: false,
  }).select("name");
  if (!myProduct) {
    throw new AppError("product not found", 404);
  }
  const question = clean(req.body.question, "the question", 500);
  const row = await Question.create({
    product: productId,
    productName: myProduct.name,
    user: String(req.user._id),
    name: req.user.name || "customer",
    question,
  });
  await notifyAdmins({
    type: "NEW_MESSAGE",
    title: `A new question about ${myProduct.name}`,
    link: "/admin/questions",
  });
  res.status(201).json({ message: "your question is with us", data: row });
});

exports.listAll = asyncError(async (req, res) => {
  const paging = getPaging(req.query, 20, 100);
  const filter = { isDeleted: false };
  if (req.query.only === "unanswered") {
    filter.answer = "";
  }
  const total = await Question.countDocuments(filter);
  const rows = await Question.find(filter)
    .sort({ answer: 1, createdAt: -1 })
    .skip(paging.skip)
    .limit(paging.limit);
  res.status(200).json({
    message: "questions",
    data: rows,
    page: paging.page,
    pages: Math.max(1, Math.ceil(total / paging.limit)),
    total,
  });
});

exports.answer = asyncError(async (req, res) => {
  const row = await Question.findOne({
    _id: req.params.id,
    isDeleted: false,
  });
  if (!row) {
    throw new AppError("question not found", 404);
  }
  const answer = clean(req.body.answer, "the answer", 1000);
  row.answer = answer;
  row.answeredBy = String(req.user.name || req.user._id);
  row.answeredAt = new Date();
  await row.save();
  await record(req.user, {
    action: "QUESTION_ANSWERED",
    entity: "ProductQuestion",
    entityId: row._id,
    entityName: row.productName,
  });
  await notifyUser(row.user, {
    type: "NEW_MESSAGE",
    title: `We answered your question about ${row.productName}`,
    link: "/product/" + row.product,
  });
  res.status(200).json({ message: "answer saved", data: row });
});

exports.hide = asyncError(async (req, res) => {
  const row = await Question.findOneAndUpdate(
    { _id: req.params.id, isDeleted: false },
    { isVisible: false },
    { new: true },
  );
  if (!row) {
    throw new AppError("question not found", 404);
  }
  await record(req.user, {
    action: "QUESTION_HIDDEN",
    entity: "ProductQuestion",
    entityId: row._id,
    entityName: row.productName,
  });
  res.status(200).json({ message: "question hidden", data: row });
});

exports.remove = asyncError(async (req, res) => {
  const row = await Question.findOneAndUpdate(
    { _id: req.params.id, isDeleted: false },
    { isDeleted: true, isVisible: false },
    { new: true },
  );
  if (!row) {
    throw new AppError("question not found", 404);
  }
  await record(req.user, {
    action: "QUESTION_DELETED",
    entity: "ProductQuestion",
    entityId: row._id,
    entityName: row.productName,
  });
  res.status(200).json({ message: "question deleted", data: row });
});
