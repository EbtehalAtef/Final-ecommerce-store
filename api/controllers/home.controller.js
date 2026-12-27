const HomeSection = require("../models/homesection.model");
const Product = require("../models/product.model");
const { publicProduct } = require("./product.controller");
const { getCurrentSeason, isInSeason } = require("../config/season");
const mongoose = require("mongoose");
const { hiddenCategoryIds } = require("../utils/categoryTree.util");
const AppError = require("../utils/appError.util");
const { record } = require("../utils/audit.util");
const asyncError = require("../utils/catchAsync.util");

const cleanSeason = (value) => {
  if (value === undefined || value === null || value === "") {
    return undefined;
  }
  const season = String(value).toLowerCase();
  if (!["summer", "winter", "all"].includes(season)) {
    throw new AppError("season must be summer, winter or all", 400);
  }
  return season;
};

const cleanProducts = async (products) => {
  if (
    !Array.isArray(products) ||
    products.some(
      (id) => typeof id !== "string" || !mongoose.isValidObjectId(id),
    )
  ) {
    return { problem: "products must be a list of product ids" };
  }
  const unique = [...new Set(products)];
  const existing = await Product.find({ _id: { $in: unique } }).select(
    "_id isDeleted",
  );
  if (existing.length !== unique.length) {
    return { problem: "some of the products do not exist" };
  }
  const alive = new Set(
    existing.filter((p) => !p.isDeleted).map((p) => String(p._id)),
  );
  return { list: unique.filter((id) => alive.has(String(id))) };
};

exports.getHome = asyncError(async (req, res) => {
  const currentSeason = await getCurrentSeason();
  const activeSeason =
    currentSeason === "Winter"
      ? "winter"
      : currentSeason === "Summer"
        ? "summer"
        : null;
  const foundSections = await HomeSection.find({
    isDeleted: false,
    isVisible: true,
  }).sort({ sortOrder: 1, createdAt: 1 });
  const mySections = foundSections.filter(
    (sec) =>
      !activeSeason ||
      !sec.season ||
      sec.season === "all" ||
      sec.season === activeSeason,
  );
  const data = [];
  const wanted = [
    ...new Set(
      mySections
        .flatMap((sec) => sec.products)
        .filter((id) => mongoose.isValidObjectId(id)),
    ),
  ];
  const hiddenIds = await hiddenCategoryIds();
  const found =
    wanted.length > 0
      ? await Product.find({
          _id: { $in: wanted },
          isDeleted: false,
          ...(hiddenIds.length ? { category: { $nin: hiddenIds } } : {}),
        })
      : [];
  const byId = new Map(found.map((p) => [String(p._id), p]));
  for (const section of mySections) {
    const goodIds = section.products.filter((id) =>
      mongoose.isValidObjectId(id),
    );
    const shown = goodIds
      .map((id) => byId.get(String(id)))
      .filter((p) => p && isInSeason(p, currentSeason))
      .map((p) => publicProduct(p, currentSeason));
    if (shown.length > 0) {
      data.push({
        _id: section._id,
        title: section.title,
        slug: section.slug,
        season: section.season || "all",
        products: shown,
      });
    }
  }
  res.status(200).json({ message: "home page", data });
});

exports.getAllSections = asyncError(async (req, res) => {
  const mySections = await HomeSection.find({ isDeleted: false }).sort({
    sortOrder: 1,
    createdAt: 1,
  });
  const wanted = [
    ...new Set(
      mySections
        .flatMap((sec) => sec.products)
        .filter((id) => mongoose.isValidObjectId(id)),
    ),
  ];
  const alive = new Set(
    (
      await Product.find({ _id: { $in: wanted }, isDeleted: false }).select(
        "_id",
      )
    ).map((p) => String(p._id)),
  );
  const data = mySections.map((sec) => ({
    ...sec.toObject(),
    products: sec.products.filter((id) => alive.has(String(id))),
  }));
  res.status(200).json({ message: "list all sections", data });
});

exports.addSection = asyncError(async (req, res) => {
  const { title, slug, products, isVisible, sortOrder } = req.body;
  const season = cleanSeason(req.body.season);
  if (
    sortOrder !== undefined &&
    sortOrder !== "" &&
    (!Number.isInteger(Number(sortOrder)) || Number(sortOrder) < 0)
  ) {
    throw new AppError("sortOrder must be a whole number, 0 or more", 400);
  }
  let cleaned;
  if (products !== undefined) {
    cleaned = await cleanProducts(products);
    if (cleaned.problem) {
      throw new AppError(cleaned.problem, 400);
    }
  }
  const mySection = await HomeSection.create({
    title,
    slug,
    products: cleaned ? cleaned.list : undefined,
    season: season === undefined ? "all" : season,
    isVisible,
    sortOrder:
      sortOrder === undefined || sortOrder === "" ? 0 : Number(sortOrder),
  });
  await record(req.user, {
    action: "CONTENT_CHANGED",
    entity: "HomeSection",
    entityId: mySection._id,
    entityName: String(mySection.title || ""),
    note: "added",
  });
  res.status(201).json({ message: "section added", data: mySection });
});

exports.updateSection = asyncError(async (req, res) => {
  const { title, slug, products, isVisible, sortOrder } = req.body;
  const season = cleanSeason(req.body.season);
  if (
    sortOrder !== undefined &&
    sortOrder !== "" &&
    (!Number.isInteger(Number(sortOrder)) || Number(sortOrder) < 0)
  ) {
    throw new AppError("sortOrder must be a whole number, 0 or more", 400);
  }
  const mySection = await HomeSection.findOne({
    _id: req.params.id,
    isDeleted: false,
  });
  if (!mySection) {
    throw new AppError("section not found", 404);
  }
  let cleaned;
  if (products !== undefined) {
    cleaned = await cleanProducts(products);
    if (cleaned.problem) {
      throw new AppError(cleaned.problem, 400);
    }
  }
  if (title !== undefined) {
    mySection.title = title;
  }
  if (slug !== undefined) {
    mySection.slug = slug;
  }
  if (cleaned) {
    mySection.products = cleaned.list;
  }
  if (season !== undefined) {
    mySection.season = season;
  }
  if (isVisible !== undefined) {
    mySection.isVisible = isVisible;
  }
  if (sortOrder !== undefined && sortOrder !== "") {
    mySection.sortOrder = Number(sortOrder);
  }
  await mySection.save();
  await record(req.user, {
    action: "CONTENT_CHANGED",
    entity: "HomeSection",
    entityId: mySection._id,
    entityName: String(mySection.title || ""),
    note: "updated",
  });
  res.status(200).json({ message: "section updated", data: mySection });
});

exports.deleteSection = asyncError(async (req, res) => {
  const mySection = await HomeSection.findOne({
    _id: req.params.id,
    isDeleted: false,
  });
  if (!mySection) {
    throw new AppError("section not found", 404);
  }
  mySection.slug = mySection.slug + "-deleted-" + mySection._id;
  mySection.isDeleted = true;
  await mySection.save();
  await record(req.user, {
    action: "CONTENT_CHANGED",
    entity: "HomeSection",
    entityId: mySection._id,
    entityName: String(mySection.title || ""),
    note: "deleted",
  });
  res.status(200).json({ message: "section deleted", data: mySection });
});
