const mongoose = require("mongoose");
const Category = require("../models/category.model");
const Product = require("../models/product.model");
const {
  descendantIds,
  hiddenCategoryIds,
} = require("../utils/categoryTree.util");
const cache = require("../utils/memoryCache");
const AppError = require("../utils/appError.util");
const { record } = require("../utils/audit.util");
const fs = require("fs");
const path = require("path");
const asyncError = require("../utils/catchAsync.util");

const removeUploadedFile = (name) => {
  if (!name) {
    return;
  }
  fs.unlink(
    path.join(__dirname, "..", "uploads", path.basename(name)),
    () => {},
  );
};

exports.getAllCategories = asyncError(async (req, res) => {
  const filter = { isDeleted: false };
  if (req.user?.role !== "admin") {
    filter.isVisible = true;
    filter._id = { $nin: await hiddenCategoryIds() };
  }
  const myCategories = await Category.find(filter).sort("name");
  res.status(200).json({ message: "list all categories", data: myCategories });
});

exports.getCategoryBySlug = asyncError(async (req, res) => {
  const filter = { slug: req.params.slug, isDeleted: false };
  if (req.user?.role !== "admin") {
    filter.isVisible = true;
    filter._id = { $nin: await hiddenCategoryIds() };
  }
  const myCategory = await Category.findOne(filter);
  if (!myCategory) {
    throw new AppError("category not found", 404);
  }
  const subFilter = { parent: String(myCategory._id), isDeleted: false };
  if (req.user?.role !== "admin") {
    subFilter.isVisible = true;
    subFilter._id = { $nin: await hiddenCategoryIds() };
  }
  const subcategories = await Category.find(subFilter);
  res
    .status(200)
    .json({
      message: "category",
      data: { category: myCategory, subcategories },
    });
});

exports.addCategory = asyncError(async (req, res) => {
  const { name, slug, parent, isVisible } = req.body;
  if (parent) {
    if (typeof parent !== "string" || !mongoose.isValidObjectId(parent)) {
      throw new AppError("parent category is not valid", 400);
    }
    const myParent = await Category.findOne({ _id: parent, isDeleted: false });
    if (!myParent) {
      throw new AppError("parent category not found", 404);
    }
    if (myParent.parent) {
      throw new AppError(
        "a subcategory can not have subcategories (main category, then subcategory only)",
        400,
      );
    }
  }
  const myCategory = await Category.create({
    name,
    slug,
    parent: parent || null,
    isVisible,
  });
  cache.del("productsCache");
  require("./sitemap.controller").clearSitemapCache();
  await record(req.user, {
    action: "CATEGORY_CHANGED",
    entity: "Category",
    entityId: myCategory._id,
    entityName: String(myCategory.name || ""),
    note: "added",
  });
  res.status(201).json({ message: "category added", data: myCategory });
});

exports.updateCategory = asyncError(async (req, res) => {
  const { name, slug, parent, isVisible } = req.body;
  const myCategory = await Category.findOne({
    _id: req.params.id,
    isDeleted: false,
  });
  if (!myCategory) {
    throw new AppError("category not found", 404);
  }
  if (name !== undefined) {
    myCategory.name = name;
  }
  if (slug !== undefined) {
    myCategory.slug = slug;
  }
  if (isVisible !== undefined) {
    myCategory.isVisible = isVisible;
  }
  if (parent !== undefined) {
    if (
      parent &&
      (typeof parent !== "string" || !mongoose.isValidObjectId(parent))
    ) {
      throw new AppError("parent category is not valid", 400);
    }
    if (parent && String(parent) === String(myCategory._id)) {
      throw new AppError("category can not be its own parent", 400);
    }
    if (parent) {
      const myParent = await Category.findOne({
        _id: parent,
        isDeleted: false,
      });
      if (!myParent) {
        throw new AppError("parent category not found", 404);
      }
      if (
        (await descendantIds(myCategory._id)).includes(String(myParent._id))
      ) {
        throw new AppError(
          "a category can not be moved under its own subcategory",
          400,
        );
      }
      if (myParent.parent) {
        throw new AppError(
          "a subcategory can not have subcategories (main category, then subcategory only)",
          400,
        );
      }
      const hasChildren = await Category.countDocuments({
        parent: String(myCategory._id),
        isDeleted: false,
      });
      if (hasChildren > 0) {
        throw new AppError(
          "this category has subcategories, so it can not become a subcategory",
          400,
        );
      }
    }
    myCategory.parent = parent || null;
  }
  await myCategory.save();
  cache.del("productsCache");
  require("./sitemap.controller").clearSitemapCache();
  await record(req.user, {
    action: "CATEGORY_CHANGED",
    entity: "Category",
    entityId: myCategory._id,
    entityName: String(myCategory.name || ""),
    note: "updated",
  });
  res.status(200).json({ message: "category updated", data: myCategory });
});

exports.setCategoryImage = asyncError(async (req, res) => {
  if (!req.file) {
    throw new AppError("choose an image file", 400);
  }
  const myCategory = await Category.findOne({
    _id: req.params.id,
    isDeleted: false,
  });
  if (!myCategory) {
    throw new AppError("category not found", 404);
  }
  const before = myCategory.imgURL || "";
  myCategory.imgURL = req.file.filename;
  await myCategory.save();
  if (before && before !== req.file.filename) {
    removeUploadedFile(before);
  }
  cache.del("productsCache");
  require("./sitemap.controller").clearSitemapCache();
  await record(req.user, {
    action: "CATEGORY_CHANGED",
    entity: "Category",
    entityId: myCategory._id,
    entityName: String(myCategory.name || ""),
    from: before,
    to: req.file.filename,
    note: "picture",
  });
  res
    .status(200)
    .json({ message: "category picture updated", data: myCategory });
});

exports.deleteCategory = asyncError(async (req, res) => {
  const myCategory = await Category.findOne({
    _id: req.params.id,
    isDeleted: false,
  });
  if (!myCategory) {
    throw new AppError("category not found", 404);
  }
  const subIds = await descendantIds(myCategory._id);
  const used = await Product.countDocuments({
    isDeleted: false,
    category: { $in: [String(myCategory._id), ...subIds] },
  });
  if (used > 0) {
    throw new AppError(
      "this category (or its subcategories) still has " +
        used +
        " product(s). Move or delete them first",
      409,
    );
  }
  await mongoose.connection.transaction(async (session) => {
    const marked = await Category.findOneAndUpdate(
      { _id: myCategory._id, isDeleted: false, __v: myCategory.__v },
      {
        $set: {
          isDeleted: true,
          slug: myCategory.slug + "-deleted-" + myCategory._id,
        },
        $inc: { __v: 1 },
      },
      { session, new: true },
    );
    if (!marked) {
      throw new AppError(
        "this category changed at the same moment. Reload and try again",
        409,
      );
    }
    const usedNow = await Product.countDocuments({
      isDeleted: false,
      category: { $in: [String(myCategory._id), ...subIds] },
    }).session(session);
    if (usedNow > 0) {
      throw new AppError(
        "this category (or its subcategories) still has " +
          usedNow +
          " product(s). Move or delete them first",
        409,
      );
    }
    const subs = await Category.find({
      _id: { $in: subIds },
      isDeleted: false,
    }).session(session);
    for (const s of subs) {
      s.slug = s.slug + "-deleted-" + s._id;
      s.isDeleted = true;
      await s.save({ session });
    }
  });
  cache.del("productsCache");
  require("./sitemap.controller").clearSitemapCache();
  await record(req.user, {
    action: "CATEGORY_CHANGED",
    entity: "Category",
    entityId: myCategory._id,
    entityName: String(myCategory.name || ""),
    note: "deleted",
  });
  res.status(200).json({ message: "category deleted", data: myCategory });
});
