const Bundle = require("../models/bundle.model");
const Product = require("../models/product.model");
const Cart = require("../models/cart.model");
const asyncError = require("../utils/catchAsync.util");
const AppError = require("../utils/appError.util");
const { getCurrentSeason, isInSeason } = require("../config/season");
const cartService = require("../services/cart.service");

const slugify = (text) =>
  String(text || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\u0600-\u06FF]+/g, "-")
    .replace(/^-+|-+$/g, "");

const readBundle = (body) => {
  const data = {};
  for (const key of ["name", "description", "imageCover"]) {
    if (body[key] !== undefined) {
      data[key] = String(body[key]).trim();
    }
  }
  if (body.price !== undefined && body.price !== null && body.price !== "") {
    const price = Number(body.price);
    if (!isFinite(price) || price < 0) {
      throw new AppError("price must be a number of 0 or more", 400);
    }
    data.price = price;
  }
  if (body.isActive !== undefined) {
    data.isActive = !!body.isActive;
  }
  if (body.products !== undefined) {
    if (!Array.isArray(body.products) || body.products.length === 0) {
      throw new AppError("a bundle needs at least one product", 400);
    }
    data.products = body.products.map((row) => ({
      product: row.product || row.productId || row._id,
      quantity: Number(row.quantity || 1),
    }));
    const seen = new Set();
    for (const row of data.products) {
      if (!row.product || !/^[0-9a-fA-F]{24}$/.test(String(row.product))) {
        throw new AppError(
          "every piece of the bundle needs a real product",
          400,
        );
      }
      if (!isFinite(row.quantity) || row.quantity < 1) {
        throw new AppError("quantity must be 1 or more", 400);
      }
      const key = String(row.product).toLowerCase();
      if (seen.has(key)) {
        throw new AppError(
          "the same product is in this bundle twice. Change its quantity instead",
          400,
        );
      }
      seen.add(key);
    }
  }
  return data;
};

const withPieces = async (bundle) => {
  const ids = bundle.products.map((p) => p.product);
  const products = await Product.find({ _id: { $in: ids }, isDeleted: false });
  const byId = new Map(products.map((p) => [String(p._id), p]));
  const currentSeason = await getCurrentSeason();
  let sum = 0;
  let inStock = true;
  const needed = new Map();
  for (const row of bundle.products) {
    const key = String(row.product);
    needed.set(key, (needed.get(key) || 0) + Number(row.quantity || 0));
  }
  const pieces = bundle.products.map((row) => {
    const myProduct = byId.get(String(row.product));
    if (!myProduct) {
      inStock = false;
      return {
        product: String(row.product),
        name: "",
        quantity: row.quantity,
        missing: true,
      };
    }
    const visible =
      myProduct.isAvailable && isInSeason(myProduct, currentSeason);
    if (
      !visible ||
      myProduct.stock < (needed.get(String(myProduct._id)) || 0)
    ) {
      inStock = false;
    }
    sum += myProduct.price * row.quantity;
    return {
      product: String(myProduct._id),
      name: myProduct.name,
      slug: myProduct.slug,
      imageCover: myProduct.imgURL || "",
      price: myProduct.price,
      quantity: row.quantity,
      stock: myProduct.stock,
    };
  });
  const price =
    bundle.price === null || bundle.price === undefined ? sum : bundle.price;
  return {
    _id: String(bundle._id),
    name: bundle.name,
    slug: bundle.slug,
    description: bundle.description,
    imageCover: bundle.imageCover || (pieces[0] || {}).imageCover || "",
    price,
    piecesSum: sum,
    saving: sum - price > 0 ? Math.round((sum - price) * 100) / 100 : 0,
    inStock,
    pieces,
  };
};

exports.createBundle = asyncError(async (req, res) => {
  const data = readBundle(req.body || {});
  if (!data.name) {
    throw new AppError("name is required", 400);
  }
  if (!data.products) {
    throw new AppError("a bundle needs at least one product", 400);
  }
  const slug = req.body.slug ? slugify(req.body.slug) : slugify(data.name);
  const exists = await Bundle.findOne({ slug, isDeleted: false });
  if (exists) {
    throw new AppError("a bundle with this name already exists", 409);
  }
  const bundle = await Bundle.create({ ...data, slug });
  res
    .status(201)
    .json({ message: "bundle created", data: await withPieces(bundle) });
});

exports.getAllBundles = asyncError(async (req, res) => {
  const filter = { isDeleted: false };
  if (req.user && req.user.role === "admin" && req.query.all === "true") {
  } else {
    filter.isActive = true;
  }
  const bundles = await Bundle.find(filter).sort("name").limit(100);
  const data = [];
  for (const bundle of bundles) {
    data.push(await withPieces(bundle));
  }
  res.status(200).json({ message: "bundles", count: data.length, data });
});

exports.getBundle = asyncError(async (req, res) => {
  const bundle = await Bundle.findOne({
    _id: req.params.id,
    isDeleted: false,
  }).catch(() => null);
  if (!bundle) {
    throw new AppError("bundle not found", 404);
  }
  res.status(200).json({ message: "bundle", data: await withPieces(bundle) });
});

exports.updateBundle = asyncError(async (req, res) => {
  const bundle = await Bundle.findOne({
    _id: req.params.id,
    isDeleted: false,
  }).catch(() => null);
  if (!bundle) {
    throw new AppError("bundle not found", 404);
  }
  const data = readBundle(req.body || {});
  Object.assign(bundle, data);
  if (req.body.slug) {
    bundle.slug = slugify(req.body.slug);
  }
  await bundle.save();
  res
    .status(200)
    .json({ message: "bundle saved", data: await withPieces(bundle) });
});

exports.deleteBundle = asyncError(async (req, res) => {
  const bundle = await Bundle.findOne({
    _id: req.params.id,
    isDeleted: false,
  }).catch(() => null);
  if (!bundle) {
    throw new AppError("bundle not found", 404);
  }
  bundle.isDeleted = true;
  await bundle.save();
  res
    .status(200)
    .json({ message: "bundle deleted", data: { _id: String(bundle._id) } });
});

exports.addBundleToCart = asyncError(async (req, res) => {
  const bundle = await Bundle.findOne({
    _id: req.params.id,
    isDeleted: false,
    isActive: true,
  }).catch(() => null);
  if (!bundle) {
    throw new AppError("bundle not found", 404);
  }
  const full = await withPieces(bundle);
  if (!full.inStock) {
    throw new AppError(
      "one of the pieces of this bundle is out of stock right now",
      400,
    );
  }
  const data = await cartService.addBundle({
    userId: req.user._id,
    bundleId: req.params.id,
    pieces: full.pieces,
    saving: full.saving,
  });
  res.status(200).json({ message: "bundle added to cart", data });
});
