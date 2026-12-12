const mongoose = require("mongoose");
const Wishlist = require("../models/wishlist.model");
const User = require("../models/user.model");
const Product = require("../models/product.model");
const { getCurrentSeason } = require("../config/season");
const { hiddenCategoryIds } = require("../utils/categoryTree.util");
const { publicProduct } = require("./product.controller");
const { getPaging } = require("../config/paging");
const AppError = require("../utils/appError.util");
const asyncError = require("../utils/catchAsync.util");

const maxItems = 200;
const checkId = (id) => {
  if (typeof id !== "string" || !/^[a-f0-9]{24}$/.test(id)) {
    throw new AppError("productId is not valid", 400);
  }
};

const shownProducts = async (ids) => {
  if (ids.length === 0) {
    return new Map();
  }
  const hiddenIds = await hiddenCategoryIds();
  const found = await Product.find({
    _id: { $in: ids },
    isDeleted: false,
    ...(hiddenIds.length ? { category: { $nin: hiddenIds } } : {}),
  });
  return new Map(found.map((p) => [String(p._id), p]));
};

const dropHiddenRows = async (user, rows, byId) => {
  const dead = rows
    .filter((r) => !byId.has(String(r.productId)))
    .map((r) => String(r.productId));
  if (dead.length === 0) {
    return;
  }
  await Wishlist.deleteMany({ user, productId: { $in: dead } });
};

exports.getWishlist = asyncError(async (req, res) => {
  const user = String(req.user._id);
  const paging = getPaging(req.query, 12, 50);
  const rows = await Wishlist.find({ user }).sort("-createdAt _id");
  const ids = rows.map((r) => r.productId);
  const byId = await shownProducts(ids);
  const visible = ids.filter((id) => byId.has(id));
  const season = await getCurrentSeason();
  const total = visible.length;
  const pageIds = visible.slice(paging.skip, paging.skip + paging.limit);
  const data = pageIds.map((id) => publicProduct(byId.get(id), season));
  res
    .status(200)
    .json({
      message: "my wishlist",
      data,
      page: paging.page,
      pages: Math.max(1, Math.ceil(total / paging.limit)),
      total,
    });
});

exports.getWishlistIds = asyncError(async (req, res) => {
  const rows = await Wishlist.find({ user: String(req.user._id) }).select(
    "productId -_id",
  );
  res
    .status(200)
    .json({ message: "my wishlist ids", data: rows.map((r) => r.productId) });
});

exports.addToWishlist = asyncError(async (req, res) => {
  const user = String(req.user._id);
  const { productId } = req.params;
  checkId(productId);
  const myProduct = await Product.findOne({ _id: productId, isDeleted: false });
  if (!myProduct) {
    throw new AppError("product not found", 404);
  }
  const rows = await Wishlist.find({ user });
  const byId = await shownProducts(rows.map((r) => r.productId));
  if (byId.has(productId)) {
    return res
      .status(200)
      .json({ message: "already in the wishlist", data: { productId } });
  }
  await dropHiddenRows(user, rows, byId);
  if (byId.size >= maxItems) {
    throw new AppError(`the wishlist is full (${maxItems} products)`, 400);
  }
  try {
    await mongoose.connection.transaction(async (session) => {
      const now = await Wishlist.countDocuments({ user }).session(session);
      if (now >= maxItems) {
        throw new AppError(`the wishlist is full (${maxItems} products)`, 400);
      }
      await User.updateOne(
        { _id: user },
        { $inc: { wishlistChanges: 1 } },
        { session },
      );
      await Wishlist.create([{ user, productId }], { session });
    });
  } catch (err) {
    if (err.code !== 11000) {
      throw err;
    }
  }
  res
    .status(201)
    .json({ message: "added to the wishlist", data: { productId } });
});

exports.removeFromWishlist = asyncError(async (req, res) => {
  checkId(req.params.productId);
  await Wishlist.deleteOne({
    user: String(req.user._id),
    productId: req.params.productId,
  });
  res
    .status(200)
    .json({
      message: "removed from the wishlist",
      data: { productId: req.params.productId },
    });
});
