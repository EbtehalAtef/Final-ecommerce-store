const mongoose = require("mongoose");
const Product = require("../models/product.model");
const Category = require("../models/category.model");
const { getCurrentSeason, seasonFilter } = require("../config/season");
const {
  hiddenCategoryIds,
  descendantIds,
} = require("../utils/categoryTree.util");
const AppError = require("../utils/appError.util");
const variantsUtil = require("../utils/variants.util");

const OCCASIONS = {
  casual: { pieces: 2, note: "everyday pieces that are easy to wear" },
  work: { pieces: 2, note: "clean pieces for a work day" },
  evening: { pieces: 3, note: "a fuller look for the evening" },
  event: { pieces: 3, note: "a complete look for an occasion" },
};

const ROLE_ORDER = ["base", "outer", "accessory"];

const clean = (value, name, max) => {
  if (value === undefined || value === null) {
    return "";
  }
  if (typeof value !== "string") {
    throw new AppError(name + " must be text", 400);
  }
  const text = value.trim();
  if (text.length > max) {
    throw new AppError(name + " is too long", 400);
  }
  return text;
};

const available = (product) =>
  !product.isDeleted &&
  product.isAvailable &&
  variantsUtil.totalStock(product) > 0;

const priceOf = (product) => Number(product.price || 0);

const suggest = async (query) => {
  const occasionKey = clean(query.occasion, "occasion", 20).toLowerCase();
  const occasion = OCCASIONS[occasionKey] ? occasionKey : "casual";
  const budget = Number(query.budget);
  if (!Number.isFinite(budget) || budget <= 0) {
    throw new AppError("budget must be a number bigger than 0", 400);
  }
  const colour = clean(query.color, "colour", 30).toLowerCase();
  const categorySlug = clean(query.category, "category", 60);
  const season = clean(query.season, "season", 10).toLowerCase();

  const currentSeason = await getCurrentSeason();
  const filter = { isDeleted: false, isAvailable: true };
  const hiddenIds = await hiddenCategoryIds();
  if (hiddenIds.length > 0) {
    filter.category = { $nin: hiddenIds };
  }
  const sf = seasonFilter(currentSeason);
  if (sf.$or) {
    filter.$and = [{ $or: sf.$or }];
  }
  if (season === "summer" || season === "winter") {
    filter.$and = (filter.$and || []).concat([
      {
        $or: [
          { season: season === "summer" ? "Summer" : "Winter" },
          { season: null },
        ],
      },
    ]);
  }
  let wantedCategory = null;
  if (categorySlug) {
    wantedCategory = await Category.findOne({
      slug: categorySlug,
      isDeleted: false,
    }).select("_id name slug");
  }

  const rows = await Product.find(filter).limit(400);
  let candidates = rows.filter(available);
  if (colour) {
    candidates = candidates.filter((product) => {
      const inVariants = (product.variants || []).some(
        (row) => String(row.color || "").toLowerCase() === colour,
      );
      const inSpecs = (product.attributes || []).some(
        (row) =>
          String(row.name || "")
            .toLowerCase()
            .includes("colour") &&
          String(row.value || "")
            .toLowerCase()
            .includes(colour),
      );
      return inVariants || inSpecs;
    });
  }
  if (wantedCategory) {
    const treeIds = [
      String(wantedCategory._id),
      ...(await descendantIds(wantedCategory._id, true)),
    ];
    const inside = candidates.filter((product) =>
      treeIds.includes(String(product.category || "")),
    );
    if (inside.length > 0) {
      candidates = inside;
    }
  }
  if (candidates.length === 0) {
    return {
      occasion,
      budget,
      pieces: [],
      total: 0,
      rules: ["no product in the catalogue matches these choices right now"],
    };
  }

  const wanted = OCCASIONS[occasion].pieces;
  const picked = [];
  const usedCategories = new Set();
  const byPrice = [...candidates].sort((a, b) => priceOf(a) - priceOf(b));
  let left = budget;

  for (const role of ROLE_ORDER.slice(0, wanted)) {
    const share = role === "base" ? 0.6 : role === "outer" ? 0.5 : 0.4;
    const limit = left * share;
    const fits = byPrice.filter(
      (product) =>
        !picked.some(
          (row) => String(row.product._id) === String(product._id),
        ) && priceOf(product) <= limit,
    );
    const otherCategory = fits.filter(
      (product) => !usedCategories.has(String(product.category || "")),
    );
    const pool = otherCategory.length > 0 ? otherCategory : fits;
    const chosen = pool.length > 0 ? pool[pool.length - 1] : null;
    if (!chosen) {
      continue;
    }
    picked.push({ role, product: chosen });
    usedCategories.add(String(chosen.category || ""));
    left = Math.round((left - priceOf(chosen)) * 100) / 100;
  }

  const total =
    Math.round(
      picked.reduce((sum, row) => sum + priceOf(row.product), 0) * 100,
    ) / 100;

  const why = {
    base: "the main piece, from the category you picked or the cheapest one that fits",
    outer:
      "a second piece from another category, so the look is not one piece only",
    accessory: "the cheapest remaining piece that still fits the budget",
  };

  return {
    occasion,
    occasionNote: OCCASIONS[occasion].note,
    budget,
    total,
    left: Math.round((budget - total) * 100) / 100,
    pieces: picked.map((row) => ({
      role: row.role,
      why: why[row.role],
      product: {
        _id: row.product._id,
        name: row.product.name,
        slug: row.product.slug,
        price: row.product.price,
        imgURL: row.product.imgURL,
        category: row.product.category,
        season: row.product.season || "",
      },
    })),
    rules: [
      "only products that are in the catalogue, in season and in stock",
      "the main piece takes at most 60% of the budget",
      "every next piece comes from another category",
      "a piece is only added if it still fits what is left of the budget",
      "no AI: these are fixed rules on the products you sell",
    ],
  };
};

module.exports = { suggest, OCCASIONS };
