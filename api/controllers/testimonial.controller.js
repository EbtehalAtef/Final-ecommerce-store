const Testimonial = require("../models/testimonial.model");
const Product = require("../models/product.model");
const Order = require("../models/order.model");
const AppError = require("../utils/appError.util");
const { record } = require("../utils/audit.util");
const asyncError = require("../utils/catchAsync.util");
const { notifyAdmins } = require("../utils/notify.util");
const { getPaging } = require("../config/paging");
const ratingService = require("../services/rating.service");

exports.addTestimonial = asyncError(async (req, res) => {
  const { name, rank, message, productId } = req.body;
  if (typeof message !== "string" || !message.trim()) {
    throw new AppError("message is required (text)", 400);
  }
  if (name !== undefined && typeof name !== "string") {
    throw new AppError("name must be text", 400);
  }
  if (
    rank === undefined ||
    !Number.isInteger(Number(rank)) ||
    Number(rank) < 1 ||
    Number(rank) > 5
  ) {
    throw new AppError("rank must be a whole number from 1 to 5", 400);
  }
  const photos = Array.isArray(req.body.photos)
    ? req.body.photos
        .map((one) => String(one || "").trim())
        .filter((one) => /^[a-zA-Z0-9._-]+\.(jpg|jpeg|png|webp)$/i.test(one))
        .slice(0, 3)
    : [];
  const data = {
    name: name || req.user.name,
    photos,
    rank,
    message: message.trim(),
    user: String(req.user._id),
  };
  if (productId !== undefined && productId !== null && productId !== "") {
    if (typeof productId !== "string" || !/^[a-f0-9]{24}$/.test(productId)) {
      throw new AppError("productId is not valid", 400);
    }
    const myProduct = await Product.findOne({
      _id: productId,
      isDeleted: false,
    });
    if (!myProduct) {
      throw new AppError("product not found", 404);
    }
    if (await Testimonial.exists({ user: data.user, productId })) {
      throw new AppError("you already wrote a review for this product", 409);
    }
    data.productId = productId;
    data.productName = myProduct.name;
    data.verifiedPurchase = !!(await Order.exists({
      user: data.user,
      status: "Delivered",
      "items.productId": productId,
    }));
  } else if (
    await Testimonial.exists({ user: data.user, productId: { $exists: false } })
  ) {
    throw new AppError("you already wrote a review about the store", 409);
  }
  let myTestimonial;
  try {
    myTestimonial = await Testimonial.create(data);
  } catch (err) {
    if (err.code === 11000) {
      throw new AppError("you already wrote a review for this product", 409);
    }
    throw err;
  }
  await notifyAdmins({
    type: "NEW_REVIEW",
    title: "New review waiting for approval",
    body: data.productName ? `About ${data.productName}` : "About the store",
    link: "/admin/reviews",
  });
  res.status(201).json({
    message: "testimonial sent, waiting for approval",
    data: myTestimonial,
  });
});

exports.uploadPhoto = asyncError(async (req, res) => {
  if (!req.file) {
    throw new AppError("choose a picture first", 400);
  }
  res.status(201).json({
    message: "picture added",
    data: { name: req.file.filename },
  });
});

exports.getAcceptedTestimonials = asyncError(async (req, res) => {
  const filter = { status: "Accepted" };
  if (req.query.productId !== undefined) {
    if (
      typeof req.query.productId !== "string" ||
      !/^[a-f0-9]{24}$/.test(req.query.productId)
    ) {
      throw new AppError("productId is not valid", 400);
    }
    filter.productId = req.query.productId;
  } else {
    filter.productId = { $exists: false };
  }
  const paging = getPaging(req.query, 20, 50);
  const total = await Testimonial.countDocuments(filter);
  const myTestimonials = await Testimonial.find(filter)
    .select("-user")
    .sort("-createdAt _id")
    .skip(paging.skip)
    .limit(paging.limit);
  res.status(200).json({
    message: "testimonials",
    data: myTestimonials,
    page: paging.page,
    pages: Math.max(1, Math.ceil(total / paging.limit)),
    total,
  });
});

exports.getAllTestimonials = asyncError(async (req, res) => {
  const filter = {};
  if (req.query.status) {
    filter.status = req.query.status;
  }
  const paging = getPaging(req.query, 10, 50);
  const total = await Testimonial.countDocuments(filter);
  const myTestimonials = await Testimonial.find(filter)
    .sort("-createdAt _id")
    .skip(paging.skip)
    .limit(paging.limit);
  res.status(200).json({
    message: "all testimonials",
    data: myTestimonials,
    page: paging.page,
    pages: Math.max(1, Math.ceil(total / paging.limit)),
    total,
  });
});

exports.updateStatus = asyncError(async (req, res) => {
  const { status } = req.body;
  if (status !== "Accepted" && status !== "Rejected") {
    throw new AppError("status must be Accepted or Rejected", 400);
  }
  const myTestimonial = await Testimonial.findByIdAndUpdate(
    req.params.id,
    { status },
    { new: true },
  );
  if (!myTestimonial) {
    throw new AppError("testimonial not found", 404);
  }
  if (myTestimonial.productId) {
    await ratingService.refreshProductRating(myTestimonial.productId);
  }
  await record(req.user, {
    action: "REVIEW_DECIDED",
    entity: "Testimonial",
    entityId: myTestimonial._id,
    entityName: String(myTestimonial.productName || ""),
    note: "set to " + myTestimonial.status,
  });
  res.status(200).json({ message: "status updated", data: myTestimonial });
});
