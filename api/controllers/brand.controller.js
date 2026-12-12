const Brand = require("../models/brand.model");
const Product = require("../models/product.model");
const AppError = require("../utils/appError.util");
const asyncError = require("../utils/catchAsync.util");
const { record } = require("../utils/audit.util");
const cache = require("../utils/memoryCache");
const v = require("../utils/validate.util");

const readBrand = (body) => {
  const name = v.text(body.name, "name", { max: 60 });
  const slug = v.text(
    body.slug ||
      name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, ""),
    "slug",
    { max: 60 },
  );
  if (!/^[a-z0-9-]+$/.test(slug)) {
    throw new AppError(
      "slug can have small letters, numbers and dash only",
      400,
    );
  }
  return { name, slug };
};

exports.getAllBrands = asyncError(async (req, res) => {
  const brands = await Brand.find({ isDeleted: false }).sort("name");
  const counts = await Product.aggregate([
    { $match: { isDeleted: false, brandId: { $ne: null } } },
    { $group: { _id: "$brandId", products: { $sum: 1 } } },
  ]);
  const byId = new Map(counts.map((c) => [String(c._id), c.products]));
  res
    .status(200)
    .json({
      message: "brands",
      data: brands.map((b) => ({
        ...b.toObject(),
        products: byId.get(String(b._id)) || 0,
      })),
    });
});

exports.addBrand = asyncError(async (req, res) => {
  const { name, slug } = readBrand(req.body);
  const brand = await Brand.create({ name, slug });
  cache.del("productsCache");
  await record(req.user, {
    action: "CONTENT_CHANGED",
    entity: "Setting",
    entityName: "brand",
    to: name,
  });
  res.status(201).json({ message: "brand added", data: brand });
});

exports.updateBrand = asyncError(async (req, res) => {
  v.objectId(req.params.id, "brand");
  const brand = await Brand.findOne({ _id: req.params.id, isDeleted: false });
  if (!brand) {
    throw new AppError("brand not found", 404);
  }
  const { name, slug } = readBrand(req.body);
  const oldName = brand.name;
  brand.name = name;
  brand.slug = slug;
  await brand.save();
  await Product.updateMany({ brandId: String(brand._id) }, { brand: name });
  cache.del("productsCache");
  await record(req.user, {
    action: "CONTENT_CHANGED",
    entity: "Setting",
    entityName: "brand",
    from: oldName,
    to: name,
  });
  res.status(200).json({ message: "brand updated", data: brand });
});

exports.deleteBrand = asyncError(async (req, res) => {
  v.objectId(req.params.id, "brand");
  const brand = await Brand.findOne({ _id: req.params.id, isDeleted: false });
  if (!brand) {
    throw new AppError("brand not found", 404);
  }
  const used = await Product.countDocuments({
    brandId: String(brand._id),
    isDeleted: false,
  });
  if (used > 0) {
    throw new AppError(
      "this brand still has " +
        used +
        " products. Move them to another brand first",
      400,
    );
  }
  brand.isDeleted = true;
  await brand.save();
  cache.del("productsCache");
  await record(req.user, {
    action: "CONTENT_CHANGED",
    entity: "Setting",
    entityName: "brand",
    from: brand.name,
    to: "deleted",
  });
  res.status(200).json({ message: "brand deleted", data: brand });
});
