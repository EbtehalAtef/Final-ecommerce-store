const Product = require("../models/product.model");
const Order = require("../models/order.model");
const Category = require("../models/category.model");
const HomeSection = require("../models/homesection.model");
const Wishlist = require("../models/wishlist.model");
const User = require("../models/user.model");
const mongoose = require("mongoose");
const { getPaging } = require("../config/paging");
const {
  getCurrentSeason,
  seasonFilter,
  isInSeason,
} = require("../config/season");
const fs = require("fs");
const path = require("path");
const AppError = require("../utils/appError.util");
const asyncError = require("../utils/catchAsync.util");
const v = require("../utils/validate.util");
const variantsUtil = require("../utils/variants.util");
const {
  descendantIds,
  hiddenCategoryIds,
} = require("../utils/categoryTree.util");
const Movement = require("../models/inventory.model");
const cache = require("../utils/memoryCache");
const { record } = require("../utils/audit.util");
const logger = require("../utils/logger.util");
const PriceHistory = require("../models/pricehistory.model");
const SearchHistory = require("../models/searchhistory.model");
const StockAlert = require("../models/stockalert.model");
const crypto = require("crypto");

const alertSignature = (id) =>
  crypto
    .createHmac("sha256", process.env.SECRET_KEY)
    .update("stock-alert:" + String(id))
    .digest("hex");

const siteBase = () =>
  (
    process.env.FRONTEND_URL ||
    (process.env.ALLOWED_ORIGINS || "").split(",")[0] ||
    ""
  )
    .trim()
    .replace(/\/+$/, "");

const unsubscribeLink = (id) => {
  const base = siteBase();
  if (!base) {
    return "";
  }
  return (
    base + "/unsubscribe?alert=" + String(id) + "&sig=" + alertSignature(id)
  );
};

exports.unsubscribeStockAlert = asyncError(async (req, res) => {
  const { id, sig } = req.body || {};
  if (
    typeof id !== "string" ||
    !/^[a-f0-9]{24}$/.test(id) ||
    typeof sig !== "string" ||
    sig.length !== 64
  ) {
    throw new AppError("this unsubscribe link is not valid", 400);
  }
  const wanted = alertSignature(id);
  const same =
    sig.length === wanted.length &&
    crypto.timingSafeEqual(
      Buffer.from(sig, "utf8"),
      Buffer.from(wanted, "utf8"),
    );
  if (!same) {
    throw new AppError("this unsubscribe link is not valid", 400);
  }
  const gone = await StockAlert.deleteOne({ _id: id });
  res.status(200).json({
    message:
      gone.deletedCount === 1
        ? "you will not hear from us about this product again"
        : "this product alert is already off",
    data: { removed: gone.deletedCount === 1 },
  });
});

const cacheKey = "productsCache";

const removeImage = (name) => {
  if (name) {
    fs.unlink(
      path.join(__dirname, "..", "uploads", path.basename(name)),
      () => {},
    );
  }
};

const plainUploadName = (name) =>
  typeof name === "string" &&
  name.length > 0 &&
  name.length <= 200 &&
  name === path.basename(name) &&
  !name.includes("..") &&
  /^[A-Za-z0-9._-]+$/.test(name);

const imageStillUsed = async (name, exceptId) => {
  const found = await Product.exists({
    _id: { $ne: exceptId },
    isDeleted: false,
    $or: [{ imgURL: name }, { images: name }],
  });
  return !!found;
};

const removeImageIfUnused = async (name, exceptId) => {
  if (!plainUploadName(name)) {
    return;
  }
  if (await imageStillUsed(name, exceptId)) {
    return;
  }
  removeImage(name);
};

const categoryProblem = async (category) => {
  if (category === undefined || category === null || category === "") {
    return null;
  }
  if (typeof category !== "string" || !mongoose.isValidObjectId(category)) {
    return "category is not valid";
  }
  const found = await Category.findOne({ _id: category, isDeleted: false });
  return found ? null : "category not found";
};

const readAttributes = (body) => {
  const raw = body.attributes;
  if (raw === undefined) {
    return undefined;
  }
  let list = raw;
  if (typeof raw === "string") {
    try {
      list = raw.trim() === "" ? [] : JSON.parse(raw);
    } catch (err) {
      throw new AppError("attributes must be a list of {name, value}", 400);
    }
  }
  if (!Array.isArray(list)) {
    throw new AppError("attributes must be a list of {name, value}", 400);
  }
  if (list.length > 20) {
    throw new AppError("a product can have 20 specs at most", 400);
  }
  return list.map((row) => ({
    name: v.text(row && row.name, "spec name", { max: 40 }),
    value: v.text(row && row.value, "spec value", { max: 120 }),
  }));
};

const readExtras = (body) => {
  const out = {};
  for (const key of [
    "sku",
    "brand",
    "compareAtPrice",
    "costPrice",
    "brandId",
    "images",
    "weight",
  ]) {
    const v = body[key];
    if (v === undefined) {
      continue;
    }
    if (v === null || v === "") {
      out[key] = null;
      continue;
    }
    if (key === "costPrice") {
      if (typeof v !== "string" && typeof v !== "number") {
        throw new AppError("costPrice must be a number", 400);
      }
      if (isNaN(Number(v)) || Number(v) < 0) {
        throw new AppError("costPrice must be a number, 0 or more", 400);
      }
      out[key] = Number(v);
    } else if (key === "images") {
      const list = Array.isArray(v) ? v : String(v).split(",");
      out[key] = list
        .map((one) => String(one).trim())
        .filter((one) => one !== "");
    } else if (key === "weight") {
      if (typeof v !== "string" && typeof v !== "number") {
        throw new AppError("weight must be a number of grams", 400);
      }
      if (isNaN(Number(v)) || Number(v) < 0) {
        throw new AppError("weight must be a number of grams, 0 or more", 400);
      }
      out[key] = Number(v);
    } else if (key === "brandId") {
      if (!mongoose.isValidObjectId(v)) {
        throw new AppError("brandId is not valid", 400);
      }
      out[key] = String(v);
    } else if (key === "compareAtPrice") {
      if (typeof v !== "string" && typeof v !== "number") {
        throw new AppError("compareAtPrice must be a number", 400);
      }
      if (isNaN(Number(v))) {
        throw new AppError("compareAtPrice must be a number", 400);
      }
      out[key] = Number(v);
    } else {
      if (typeof v !== "string") {
        throw new AppError(key + " must be text", 400);
      }
      out[key] = v.trim() === "" ? null : v.trim();
    }
  }
  return out;
};
const checkCompare = (price, compareAtPrice) => {
  if (
    compareAtPrice !== undefined &&
    compareAtPrice !== null &&
    !(Number(compareAtPrice) > Number(price))
  ) {
    throw new AppError("compareAtPrice must be bigger than the price", 400);
  }
};

const publicProduct = (p, currentSeason) => ({
  _id: p._id,
  name: p.name,
  slug: p.slug,
  desc: p.desc,
  price: p.price,
  sku: p.sku,
  brand: p.brand,
  weight: Number(p.weight || 0),
  compareAtPrice: p.compareAtPrice,
  discountPercent:
    p.compareAtPrice > p.price
      ? Math.round((1 - p.price / p.compareAtPrice) * 100)
      : null,
  imgURL: p.imgURL,
  images: [p.imgURL, ...(p.images && p.images.length ? p.images : [])].filter(
    (one, index, all) => one && all.indexOf(one) === index,
  ),
  attributes: (p.attributes || []).map((a) => ({
    name: a.name,
    value: a.value,
  })),
  brandId: p.brandId || null,
  ratingAvg: Number(p.ratingAvg) || 0,
  ratingCount: Number(p.ratingCount) || 0,
  season: p.season,
  category: p.category,
  isAvailable:
    p.isAvailable && p.stock > 0 && isInSeason(p, currentSeason || null),
  outOfStock: p.stock <= 0,
  stockLeft: p.stock > 0 && p.stock <= 3 ? p.stock : null,
  hasVariants: variantsUtil.hasVariants(p),
  variants: variantsUtil.publicVariants(p),
});
exports.publicProduct = publicProduct;

const arabicPattern = (text) => {
  const escaped = String(text)
    .trim()
    .replace(/[\u064B-\u0652\u0640]/g, "")
    .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  let out = "";
  for (const ch of escaped) {
    if (ch === "ا" || ch === "أ" || ch === "إ" || ch === "آ") {
      out += "[اأإآ]";
    } else if (ch === "ه" || ch === "ة") {
      out += "[هة]";
    } else if (ch === "ي" || ch === "ى") {
      out += "[يى]";
    } else if (ch === " ") {
      out += "\\s+";
    } else {
      out += ch;
    }
  }
  return out;
};

exports.getAllProducts = asyncError(async (req, res) => {
  const {
    search,
    category,
    minPrice,
    maxPrice,
    available,
    ids,
    section,
    size,
    color,
    brand,
  } = req.query;
  const filter = { isDeleted: false };
  const conditions = [];
  const isAdmin = req.user?.role === "admin";

  for (const v of [
    search,
    category,
    minPrice,
    maxPrice,
    available,
    ids,
    section,
    size,
    color,
    brand,
    req.query.page,
    req.query.limit,
  ]) {
    if (v !== undefined && typeof v !== "string") {
      throw new AppError("filters must be single text values", 400);
    }
  }
  if (
    (minPrice && isNaN(Number(minPrice))) ||
    (maxPrice && isNaN(Number(maxPrice)))
  ) {
    throw new AppError("minPrice and maxPrice must be numbers", 400);
  }
  if (minPrice && maxPrice && Number(minPrice) > Number(maxPrice)) {
    throw new AppError("minPrice can not be bigger than maxPrice", 400);
  }

  const noFilters =
    !isAdmin &&
    !search &&
    !category &&
    !minPrice &&
    !maxPrice &&
    available === undefined &&
    !ids &&
    !section &&
    !size &&
    !color &&
    !req.query.page &&
    !req.query.limit &&
    !req.query.sort;
  if (noFilters) {
    const cachedProducts = cache.get(cacheKey);
    if (cachedProducts) {
      logger.info(`cached products listed ${cachedProducts.data.length}`);
      return res
        .status(200)
        .json({ ...cachedProducts, message: "list all cached products" });
    }
  }

  if (ids) {
    const list = ids
      .split(",")
      .filter((id) => mongoose.isValidObjectId(id))
      .slice(0, 100);
    const seasonNow = await getCurrentSeason();
    const hiddenIds = isAdmin ? [] : await hiddenCategoryIds();
    const found = await Product.find({
      _id: { $in: list },
      isDeleted: false,
      ...(hiddenIds.length ? { category: { $nin: hiddenIds } } : {}),
      ...(isAdmin ? {} : seasonFilter(seasonNow)),
    });
    return res.status(200).json({
      message: "list products",
      data: found.map((p) => publicProduct(p, seasonNow)),
      page: 1,
      pages: 1,
      total: found.length,
    });
  }
  if (search) {
    const pattern = arabicPattern(String(search));
    conditions.push({
      $or: [
        { name: new RegExp(pattern, "i") },
        { desc: new RegExp(pattern, "i") },
        { brand: new RegExp(pattern, "i") },
        { sku: new RegExp(pattern, "i") },
      ],
    });
  }
  if (brand) {
    const myBrand = String(brand).trim();
    conditions.push({
      $or: [
        { brand: new RegExp(arabicPattern(myBrand), "i") },
        { brandId: myBrand },
      ],
    });
  }
  if (category) {
    const myCategory = await Category.findOne({
      slug: category,
      isDeleted: false,
      ...(isAdmin
        ? {}
        : { isVisible: true, _id: { $nin: await hiddenCategoryIds() } }),
    });
    if (!myCategory) {
      return res.status(200).json({
        message: "list all products",
        data: [],
        page: 1,
        pages: 1,
        total: 0,
      });
    }
    const catIds = [
      String(myCategory._id),
      ...(await descendantIds(myCategory._id, !isAdmin)),
    ];
    conditions.push({ category: { $in: catIds } });
  }
  if (section) {
    const mySection = await HomeSection.findOne({
      slug: String(section),
      isDeleted: false,
      ...(isAdmin ? {} : { isVisible: true }),
    });
    if (!mySection || mySection.products.length === 0) {
      return res.status(200).json({
        message: "list products",
        data: [],
        page: 1,
        pages: 1,
        total: 0,
      });
    }
    conditions.push({ _id: { $in: mySection.products } });
  }
  if (minPrice !== undefined || maxPrice !== undefined) {
    filter.price = {};
    if (minPrice !== undefined && minPrice !== "") {
      filter.price.$gte = Number(minPrice);
    }
    if (maxPrice !== undefined && maxPrice !== "") {
      filter.price.$lte = Number(maxPrice);
    }
  }
  if (size) {
    conditions.push({ "variants.size": String(size) });
  }
  if (color) {
    conditions.push({ "variants.color": String(color) });
  }
  if (available === "true") {
    filter.isAvailable = true;
    filter.stock = { $gt: 0 };
  } else if (available === "false") {
    conditions.push({ $or: [{ isAvailable: false }, { stock: { $lte: 0 } }] });
  }

  if (!isAdmin) {
    const hiddenIds = await hiddenCategoryIds();
    if (hiddenIds.length > 0) {
      conditions.push({ category: { $nin: hiddenIds } });
    }
  }
  if (!isAdmin) {
    const sf = seasonFilter(await getCurrentSeason());
    if (sf.$or) {
      conditions.push(sf);
    }
  }
  if (conditions.length > 0) {
    filter.$and = conditions;
  }
  const total = await Product.countDocuments(filter);
  if (search) {
    SearchHistory.create({
      term: String(search).slice(0, 80),
      user: req.user ? String(req.user._id) : "",
      results: total,
    }).catch(() => {});
  }
  const sortFields = ["createdAt", "price", "name"];
  let sortBy = "-createdAt";
  if (req.query.sort !== undefined && req.query.sort !== "") {
    if (!sortFields.includes(String(req.query.sort))) {
      throw new AppError("sort must be one of: " + sortFields.join(", "), 400);
    }
    const order = String(req.query.order || "asc").toLowerCase();
    if (order !== "asc" && order !== "desc") {
      throw new AppError("order must be asc or desc", 400);
    }
    sortBy = { [String(req.query.sort)]: order === "desc" ? -1 : 1, _id: 1 };
  }
  let myProducts;
  let page = 1;
  let pages = 1;
  if (isAdmin && req.query.limit === "all") {
    myProducts = await Product.find(filter).sort(sortBy);
  } else {
    const paging = getPaging(req.query, 12, 100);
    page = paging.page;
    pages = Math.max(1, Math.ceil(total / paging.limit));
    myProducts = await Product.find(filter)
      .sort(sortBy)
      .collation({ locale: "en" })
      .skip(paging.skip)
      .limit(paging.limit);
  }
  if (search && !req.query.sort) {
    const wanted = String(search).trim().toLowerCase();
    const weight = (p) => {
      const name = String(p.name || "").toLowerCase();
      if (name === wanted) {
        return 0;
      }
      if (name.startsWith(wanted)) {
        return 1;
      }
      if (name.includes(wanted)) {
        return 2;
      }
      return String(p.brand || "")
        .toLowerCase()
        .includes(wanted)
        ? 3
        : 4;
    };
    myProducts = [...myProducts].sort((a, b) => weight(a) - weight(b));
  }
  const seasonNow = isAdmin ? null : await getCurrentSeason();
  const data = isAdmin
    ? myProducts
    : myProducts.map((p) => publicProduct(p, seasonNow));
  const body = { message: "list all products", data, page, pages, total };
  if (noFilters) {
    cache.set(cacheKey, body);
  }
  res.status(200).json(body);
});

exports.variantOptions = asyncError(async (req, res) => {
  const isAdmin = req.user?.role === "admin";
  const filter = { isDeleted: false, "variants.0": { $exists: true } };
  if (!isAdmin) {
    filter.isAvailable = true;
    const hiddenIds = await hiddenCategoryIds();
    if (hiddenIds.length > 0) {
      filter.category = { $nin: hiddenIds };
    }
    const sf = seasonFilter(await getCurrentSeason());
    if (sf.$or) {
      filter.$and = [{ $or: sf.$or }];
    }
  }
  const rows = await Product.find(filter).select(
    "variants.size variants.color",
  );
  const sizes = new Set();
  const colors = new Set();
  for (const product of rows) {
    for (const row of product.variants || []) {
      if (row.size) {
        sizes.add(row.size);
      }
      if (row.color) {
        colors.add(row.color);
      }
    }
  }
  const brandFilter = {
    isDeleted: false,
    brand: { $nin: ["", null] },
  };
  if (!isAdmin) {
    brandFilter.isAvailable = true;
    const hidden = await hiddenCategoryIds();
    if (hidden.length > 0) {
      brandFilter.category = { $nin: hidden };
    }
    const seasonNow = seasonFilter(await getCurrentSeason());
    if (seasonNow.$or) {
      brandFilter.$and = [{ $or: seasonNow.$or }];
    }
  }
  const brandRows = await Product.distinct("brand", brandFilter);
  res.status(200).json({
    message: "sizes and colours",
    data: {
      sizes: [...sizes].sort((a, b) => a.localeCompare(b)),
      colors: [...colors].sort((a, b) => a.localeCompare(b)),
      brands: brandRows.filter(Boolean).sort((a, b) => a.localeCompare(b)),
    },
  });
});

exports.watchPrice = asyncError(async (req, res) => {
  const service = require("../services/pricewatch.service");
  const data = await service.watch(req.params.id, req.body, req.user);
  res
    .status(200)
    .json({ message: "we will tell you when the price drops", data });
});

exports.priceWatchState = asyncError(async (req, res) => {
  const service = require("../services/pricewatch.service");
  const watching = await service.isWatching(req.params.id, req.user);
  res.status(200).json({ message: "price alert", data: { watching } });
});

exports.unwatchPrice = asyncError(async (req, res) => {
  const service = require("../services/pricewatch.service");
  const data = await service.unwatch(req.params.id, req.user);
  res.status(200).json({ message: "price alert stopped", data });
});

exports.suggestOutfit = asyncError(async (req, res) => {
  const outfit = require("../services/outfit.service");
  const data = await outfit.suggest(req.query);
  res.status(200).json({ message: "a look built from the catalogue", data });
});

exports.getProductBySlug = asyncError(async (req, res) => {
  const myProduct = await Product.findOne({
    slug: req.params.slug,
    isDeleted: false,
  });
  if (!myProduct) {
    throw new AppError("product not found", 404);
  }
  const isAdmin = req.user?.role === "admin";
  if (!isAdmin && !isInSeason(myProduct, await getCurrentSeason())) {
    throw new AppError("product not found", 404);
  }
  if (
    !isAdmin &&
    myProduct.category &&
    (await hiddenCategoryIds()).includes(String(myProduct.category))
  ) {
    throw new AppError("product not found", 404);
  }
  const data = isAdmin
    ? myProduct
    : publicProduct(myProduct, await getCurrentSeason());
  res.status(200).json({ message: "product", data });
});

exports.relatedProducts = asyncError(async (req, res) => {
  const isAdmin = req.user?.role === "admin";
  const seasonNow = isAdmin ? null : await getCurrentSeason();
  const current = await Product.findOne({
    slug: req.params.slug,
    isDeleted: false,
  });
  const hiddenIds = isAdmin ? [] : await hiddenCategoryIds();
  if (
    !current ||
    (!isAdmin && !isInSeason(current, seasonNow)) ||
    (current.category && hiddenIds.includes(String(current.category)))
  ) {
    throw new AppError("product not found", 404);
  }
  let data = [];
  if (current.category) {
    const filter = {
      _id: { $ne: current._id },
      category: current.category,
      isDeleted: false,
    };
    if (!isAdmin) {
      Object.assign(filter, seasonFilter(seasonNow));
    }
    const myProducts = await Product.find(filter).sort("-createdAt").limit(6);
    data = isAdmin
      ? myProducts
      : myProducts.map((p) => publicProduct(p, seasonNow));
  }
  res.status(200).json({ message: "related products", data });
});

const checkVariantSkus = async (variants, exceptId) => {
  if (!variants || variants.length === 0) {
    return;
  }
  const skus = variants.map((row) => row.sku).filter(Boolean);
  if (skus.length === 0) {
    return;
  }
  const taken = await Product.findOne({
    "variants.sku": { $in: skus },
    ...(exceptId ? { _id: { $ne: exceptId } } : {}),
  }).select("name variants.sku");
  if (!taken) {
    return;
  }
  const used = new Set(
    (taken.variants || []).map((row) => String(row.sku || "").toLowerCase()),
  );
  const clash = skus.find((sku) => used.has(sku.toLowerCase()));
  if (clash) {
    throw new AppError(
      "the sku " + clash + " is already used by " + taken.name,
      400,
    );
  }
};

exports.addProduct = asyncError(async (req, res) => {
  try {
    const { name, slug, desc, price, stock, isAvailable, season, category } =
      req.body;
    if (!req.file) {
      throw new AppError("product image is required", 400);
    }
    const imgURL = req.file.filename;
    const extras = readExtras(req.body);
    for (const k of Object.keys(extras)) {
      if (extras[k] === null) {
        delete extras[k];
      }
    }
    const variants = variantsUtil.readVariants(req.body);
    await checkVariantSkus(variants);
    checkCompare(price, extras.compareAtPrice);
    const catProblem = await categoryProblem(category);
    if (catProblem) {
      throw new AppError(catProblem, 400);
    }
    let myProduct;
    await mongoose.connection.transaction(async (session) => {
      if (category) {
        const stillThere = await Category.findOneAndUpdate(
          { _id: category, isDeleted: false },
          { $inc: { __v: 1 } },
          { session, new: true },
        );
        if (!stillThere) {
          throw new AppError(
            "the category was deleted at the same moment. Choose another one",
            400,
          );
        }
      }
      const fresh = {
        name,
        slug,
        desc,
        price,
        stock:
          variants && variants.length > 0
            ? variants.reduce((sum, row) => sum + Number(row.stock || 0), 0)
            : stock,
        ...(variants && variants.length > 0 ? { variants } : {}),
        isAvailable,
        season,
        category,
        imgURL,
        ...extras,
        ...(readAttributes(req.body)
          ? { attributes: readAttributes(req.body) }
          : {}),
      };
      if (!season || season === "All") {
        delete fresh.season;
      }
      const made = await Product.create([fresh], { session });
      myProduct = made[0];
      if (myProduct.stock > 0) {
        await Movement.create(
          [
            {
              product: String(myProduct._id),
              productName: myProduct.name,
              type: "PURCHASE",
              quantity: myProduct.stock,
              stockAfter: myProduct.stock,
              referenceType: "ADMIN",
              referenceId: String(req.user._id),
              reason: "first stock when the product was added",
              by: String(req.user._id),
            },
          ],
          { session },
        );
      }
      await record(
        req.user,
        {
          action: "PRODUCT_CREATED",
          entity: "Product",
          entityId: myProduct._id,
          entityName: myProduct.name,
          to: `price ${myProduct.price}, stock ${myProduct.stock}`,
        },
        session,
      );
    });
    cache.del(cacheKey);
    require("./sitemap.controller").clearSitemapCache();
    res.status(201).json({ message: "product added", data: myProduct });
  } catch (err) {
    if (req.file) {
      removeImage(req.file.filename);
    }
    throw err;
  }
});

exports.addProductImage = asyncError(async (req, res) => {
  if (!req.file) {
    throw new AppError("choose an image file", 400);
  }
  const myProduct = await Product.findOne({
    _id: req.params.id,
    isDeleted: false,
  });
  if (!myProduct) {
    throw new AppError("product not found", 404);
  }
  const list = Array.isArray(myProduct.images)
    ? myProduct.images.filter(Boolean)
    : [];
  if (list.length >= 8) {
    throw new AppError("a product can have 8 extra pictures at most", 400);
  }
  if (!list.includes(req.file.filename)) {
    list.push(req.file.filename);
  }
  myProduct.images = list;
  await myProduct.save();
  cache.del(cacheKey);
  require("./sitemap.controller").clearSitemapCache();
  await record(req.user, {
    action: "PRODUCT_UPDATED",
    entity: "Product",
    entityId: myProduct._id,
    entityName: myProduct.name,
    note: "extra picture",
  });
  res.status(200).json({ message: "picture added", data: myProduct });
});

exports.updateProduct = asyncError(async (req, res) => {
  let saved = false;
  try {
    const {
      name,
      slug,
      desc,
      price,
      stock,
      expectedStock,
      stockReason,
      isAvailable,
      season,
      category,
      expectedVersion,
    } = req.body;
    const myProduct = await Product.findOne({
      _id: req.params.id,
      isDeleted: false,
    });
    if (!myProduct) {
      throw new AppError("product not found", 404);
    }
    const categoryBefore = myProduct.category ? String(myProduct.category) : "";
    const wantsNewStock =
      stock !== undefined &&
      stock !== "" &&
      expectedStock !== undefined &&
      expectedStock !== "" &&
      Number(stock) !== Number(expectedStock);
    if (
      stock !== undefined &&
      stock !== "" &&
      (expectedStock === undefined || expectedStock === "")
    ) {
      throw new AppError(
        "expectedStock (the stock you saw) is required with stock",
        400,
      );
    }
    if (
      wantsNewStock &&
      (!Number.isInteger(Number(stock)) || Number(stock) < 0)
    ) {
      throw new AppError("stock must be a whole number, 0 or more", 400);
    }
    const catProblem =
      category !== undefined && String(category) !== String(myProduct.category)
        ? await categoryProblem(category)
        : null;
    if (catProblem) {
      throw new AppError(catProblem, 400);
    }
    if (name !== undefined) {
      myProduct.name = name;
    }
    if (slug !== undefined) {
      myProduct.slug = slug;
    }
    if (desc !== undefined) {
      myProduct.desc = desc;
    }
    const extras = readExtras(req.body);
    const variants = variantsUtil.readVariants(req.body);
    await checkVariantSkus(variants, myProduct._id);
    const hasStockEdit = stock !== undefined && stock !== "";
    if (
      hasStockEdit &&
      (variants ? variants.length > 0 : variantsUtil.hasVariants(myProduct))
    ) {
      throw new AppError(
        "this product has sizes and colours, so its stock is the stock of every size and colour. Change the stock inside the size and colour rows instead.",
        400,
      );
    }
    if (variants !== undefined) {
      myProduct.variants = variants;
      myProduct.stock =
        variants.length > 0
          ? variants.reduce((sum, row) => sum + Number(row.stock || 0), 0)
          : myProduct.stock;
    }
    const imagesBefore = Array.isArray(myProduct.images)
      ? myProduct.images.filter(Boolean)
      : [];
    const oldPrice = myProduct.price;
    if (price !== undefined) {
      myProduct.price = price;
    }
    for (const k of Object.keys(extras)) {
      myProduct[k] = extras[k] === null ? undefined : extras[k];
    }
    const specs = readAttributes(req.body);
    if (specs !== undefined) {
      myProduct.attributes = specs;
    }
    checkCompare(myProduct.price, myProduct.compareAtPrice);
    if (isAvailable !== undefined) {
      myProduct.isAvailable = isAvailable;
    }
    if (season !== undefined) {
      myProduct.season = !season || season === "All" ? undefined : season;
    }
    if (category !== undefined) {
      myProduct.category = category;
    }
    const oldImage = myProduct.imgURL;
    if (req.file) {
      myProduct.imgURL = req.file.filename;
    }
    await mongoose.connection.transaction(async (session) => {
      const fresh = await Product.findById(myProduct._id)
        .session(session)
        .select("__v");
      if (
        expectedVersion !== undefined &&
        expectedVersion !== "" &&
        Number(expectedVersion) !== Number(fresh.__v)
      ) {
        throw new AppError(
          "this product was changed after you opened it (by you in another tab, or by another admin). Nothing was saved. Reload and try again.",
          409,
        );
      }
      if (category !== undefined && String(category) !== categoryBefore) {
        const stillThere = await Category.findOneAndUpdate(
          { _id: category, isDeleted: false },
          { $inc: { __v: 1 } },
          { session, new: true },
        );
        if (!stillThere) {
          throw new AppError(
            "the category was deleted at the same moment. Choose another one",
            400,
          );
        }
      }
      const changedFields = myProduct
        .modifiedPaths()
        .filter((k) => k !== "price" && k !== "updatedAt");
      await myProduct.save({ session });
      if (changedFields.length > 0) {
        await record(
          req.user,
          {
            action: "PRODUCT_UPDATED",
            entity: "Product",
            entityId: myProduct._id,
            entityName: myProduct.name,
            note: "fields: " + changedFields.join(", "),
          },
          session,
        );
      }
      if (myProduct.price !== oldPrice) {
        await record(
          req.user,
          {
            action: "PRICE_CHANGED",
            entity: "Product",
            entityId: myProduct._id,
            entityName: myProduct.name,
            from: oldPrice,
            to: myProduct.price,
          },
          session,
        );
        await PriceHistory.create(
          [
            {
              product: String(myProduct._id),
              productName: myProduct.name,
              from: oldPrice,
              to: myProduct.price,
              by: String(req.user._id),
            },
          ],
          { session },
        );
      }
      if (wantsNewStock) {
        const result = await Product.updateOne(
          { _id: myProduct._id, stock: Number(expectedStock) },
          { stock: Number(stock) },
          { session },
        );
        if (result.matchedCount === 0) {
          const now = await Product.findById(myProduct._id).session(session);
          const conflict = new AppError(
            "stock changed since you opened this product (now " +
              now.stock +
              "). Nothing was saved. Reload and try again.",
            409,
          );
          conflict.currentStock = now.stock;
          throw conflict;
        }
        await Movement.create(
          [
            {
              product: String(myProduct._id),
              productName: myProduct.name,
              type: "ADJUSTMENT",
              quantity: Number(stock) - Number(expectedStock),
              stockAfter: Number(stock),
              referenceType: "ADMIN",
              referenceId: String(req.user._id),
              reason:
                typeof stockReason === "string" && stockReason.trim()
                  ? stockReason.trim().slice(0, 200)
                  : "edited in the product form",
              by: String(req.user._id),
            },
          ],
          { session },
        );
        await record(
          req.user,
          {
            action: "STOCK_CHANGED",
            entity: "Product",
            entityId: myProduct._id,
            entityName: myProduct.name,
            from: expectedStock,
            to: stock,
            note:
              typeof stockReason === "string" && stockReason.trim()
                ? stockReason.trim().slice(0, 200)
                : "edited in the product form",
          },
          session,
        );
        await alertRestock({
          productId: myProduct._id,
          productName: myProduct.name,
          stockBefore: Number(expectedStock),
          stockAfter: Number(stock),
        });
      }
    });
    saved = true;
    cache.del(cacheKey);
    require("./sitemap.controller").clearSitemapCache();
    if (req.file) {
      removeImage(oldImage);
    }
    const imagesAfter = Array.isArray(myProduct.images)
      ? myProduct.images.filter(Boolean)
      : [];
    for (const name of imagesBefore) {
      if (!imagesAfter.includes(name)) {
        await removeImageIfUnused(name, myProduct._id);
      }
    }
    const updated = await Product.findById(myProduct._id);
    if (updated && Number(updated.price) < Number(oldPrice)) {
      require("../services/pricewatch.service")
        .notifyDrop(updated._id, updated.price)
        .catch((err) =>
          require("../utils/logger.util").error(
            `price drop notice failed: ${err.message}`,
          ),
        );
    }
    res.status(200).json({ message: "product updated", data: updated });
  } catch (err) {
    if (req.file && !saved) {
      removeImage(req.file.filename);
    }
    throw err;
  } finally {
    if (saved) {
      cache.del(cacheKey);
      require("./sitemap.controller").clearSitemapCache();
    }
  }
});

exports.deleteProduct = asyncError(async (req, res) => {
  const myProduct = await Product.findOne({
    _id: req.params.id,
    isDeleted: false,
  });
  if (!myProduct) {
    throw new AppError("product not found", 404);
  }
  await mongoose.connection.transaction(async (session) => {
    myProduct.slug = myProduct.slug + "-deleted-" + myProduct._id;
    myProduct.sku = undefined;
    myProduct.isDeleted = true;
    await myProduct.save({ session });
    await HomeSection.updateMany(
      { products: String(myProduct._id) },
      { $pull: { products: String(myProduct._id) } },
      { session },
    );
    await Wishlist.deleteMany(
      { productId: String(myProduct._id) },
      { session },
    );
  });
  await record(req.user, {
    action: "PRODUCT_DELETED",
    entity: "Product",
    entityId: myProduct._id,
    entityName: myProduct.name,
    from: myProduct.price,
  });
  cache.del(cacheKey);
  require("./sitemap.controller").clearSitemapCache();
  for (const name of [
    myProduct.imgURL,
    ...(Array.isArray(myProduct.images) ? myProduct.images : []),
  ]) {
    await removeImageIfUnused(name, myProduct._id);
  }
  res.status(200).json({ message: "product deleted", data: myProduct });
});

exports.getPriceHistory = asyncError(async (req, res) => {
  v.objectId(req.params.id, "product");
  const rows = await PriceHistory.find({ product: String(req.params.id) })
    .sort("-createdAt")
    .limit(50);
  res.status(200).json({ message: "price history", data: rows });
});

exports.subscribeStockAlert = asyncError(async (req, res) => {
  const myProduct = await Product.findOne({
    _id: req.params.id,
    isDeleted: false,
  });
  if (!myProduct) {
    throw new AppError("product not found", 404);
  }
  if (myProduct.stock > 0) {
    throw new AppError("this product is in stock now, you can order it", 400);
  }
  const email = req.user
    ? req.user.email || ""
    : v.text(req.body.email, "email", { max: 80 });
  if (!req.user && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    throw new AppError("email is not valid", 400);
  }
  const user = req.user ? String(req.user._id) : "";
  const filter = user
    ? { product: String(myProduct._id), user }
    : { product: String(myProduct._id), user: "", email };
  const answer = await StockAlert.findOneAndUpdate(
    filter,
    { $set: { notifiedAt: null } },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );
  res.status(200).json({
    message: "we will tell you when it is back",
    data: {
      product: myProduct.name,
      email: email || undefined,
      id: answer._id,
    },
  });
});

exports.tellWaitingCustomers = async (productId, productName, stock) => {
  const waiting = await StockAlert.find({
    product: String(productId),
    notifiedAt: null,
  }).select("_id");
  if (waiting.length === 0) {
    return 0;
  }
  const mail = require("../utils/mail.util");
  const { notifyUser, sendUserMail } = require("../utils/notify.util");
  let sent = 0;
  for (const row of waiting) {
    const claimed = await StockAlert.findOneAndUpdate(
      { _id: row._id, notifiedAt: null },
      { $set: { notifiedAt: new Date() } },
      { new: false },
    );
    if (!claimed) {
      continue;
    }
    sent = sent + 1;
    const link = unsubscribeLink(claimed._id);
    const tail = link
      ? `\n\nIf you do not want these messages, open this link and the alert is removed:\n${link}\n`
      : "";
    const letter = {
      subject: `${productName} is back in stock`,
      text: `Hello,\n\n${productName} is back in the store (${stock} in stock). You asked us to tell you.\n${tail}`,
    };
    if (claimed.user) {
      await notifyUser(claimed.user, {
        type: "BACK_IN_STOCK",
        title: `${productName} is back`,
        body: `${stock} in stock now`,
        link: "/products",
      });
      const account = await User.findById(claimed.user).select("email");
      if (account && account.email) {
        sendUserMail({
          userId: claimed.user,
          type: "BACK_IN_STOCK",
          to: account.email,
          ...letter,
        }).catch(() => {});
      }
    }
    if (claimed.email) {
      mail.sendMailWithRetry({ to: claimed.email, ...letter }).catch(() => {});
    }
  }
  return sent;
};

const alertRestock = async ({
  productId,
  productName,
  stockBefore,
  stockAfter,
}) => {
  const after = Number(stockAfter);
  const before = Number(stockBefore);
  if (!(after > 0)) {
    return 0;
  }
  if (Number.isFinite(before) && after <= before) {
    return 0;
  }
  return exports.tellWaitingCustomers(productId, productName, after);
};
exports.alertRestock = alertRestock;

exports.frequentlyBought = asyncError(async (req, res) => {
  const id = String(req.params.id);
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError("product id is not valid", 400);
  }
  const orders = await Order.find({
    "items.productId": id,
    status: { $in: ["Delivered", "Returned"] },
  })
    .select("items")
    .sort("-createdAt")
    .limit(400);
  const counts = new Map();
  for (const order of orders) {
    for (const item of order.items) {
      if (String(item.productId) === id) {
        continue;
      }
      counts.set(
        String(item.productId),
        (counts.get(String(item.productId)) || 0) + 1,
      );
    }
  }
  const ranked = [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map((e) => e[0]);
  if (ranked.length === 0) {
    return res
      .status(200)
      .json({ message: "frequently bought together", count: 0, data: [] });
  }
  const currentSeason = await getCurrentSeason();
  const products = await Product.find({
    _id: { $in: ranked },
    isDeleted: false,
  }).select("name slug imgURL price compareAtPrice stock isAvailable season");
  const byId = new Map(products.map((p) => [String(p._id), p]));
  const data = ranked
    .map((pid) => byId.get(pid))
    .filter(
      (p) =>
        p &&
        p.isAvailable &&
        (!p.season || p.season === "all" || p.season === currentSeason),
    )
    .map((p) => ({
      _id: String(p._id),
      name: p.name,
      slug: p.slug,
      imageCover: p.imgURL || "",
      price: p.price,
      compareAtPrice: p.compareAtPrice,
      stock: p.stock,
      boughtTogether: counts.get(String(p._id)),
    }));
  res
    .status(200)
    .json({ message: "frequently bought together", count: data.length, data });
});

const RECENT_MAX = 20;

exports.recordView = asyncError(async (req, res) => {
  if (!req.user) {
    return res
      .status(200)
      .json({ message: "not recorded for a guest", data: null });
  }
  v.objectId(req.params.id, "product");
  const id = String(req.params.id);
  await User.updateOne(
    { _id: String(req.user._id) },
    { $pull: { recentlyViewed: id } },
  );
  await User.updateOne(
    { _id: String(req.user._id) },
    {
      $push: {
        recentlyViewed: { $each: [id], $position: 0, $slice: RECENT_MAX },
      },
    },
  );
  res.status(200).json({ message: "view recorded", data: null });
});

exports.recentlyViewed = asyncError(async (req, res) => {
  const exclude = req.query.exclude ? String(req.query.exclude) : "";
  const sent =
    typeof req.query.ids === "string" && req.query.ids.trim()
      ? req.query.ids
          .split(",")
          .map((one) => one.trim())
          .filter(Boolean)
      : [];
  let fromAccount = [];
  if (req.user) {
    const me = await User.findById(String(req.user._id)).select(
      "recentlyViewed",
    );
    fromAccount =
      me && Array.isArray(me.recentlyViewed)
        ? me.recentlyViewed.map(String)
        : [];
  }
  const seen = [];
  for (const pid of [...fromAccount, ...sent]) {
    if (
      pid === exclude ||
      seen.includes(pid) ||
      !mongoose.isValidObjectId(pid)
    ) {
      continue;
    }
    seen.push(pid);
  }
  const ids = seen.slice(0, RECENT_MAX);
  if (ids.length === 0) {
    return res
      .status(200)
      .json({ message: "recently viewed", count: 0, data: [] });
  }
  const currentSeason = await getCurrentSeason();
  const products = await Product.find({
    _id: { $in: ids },
    isDeleted: false,
  }).select("name slug imgURL price compareAtPrice stock isAvailable season");
  const byId = new Map(products.map((p) => [String(p._id), p]));
  const data = ids
    .map((pid) => byId.get(pid))
    .filter(
      (p) =>
        p &&
        p.isAvailable &&
        (!p.season || p.season === "all" || p.season === currentSeason),
    )
    .slice(0, 8)
    .map((p) => ({
      _id: String(p._id),
      name: p.name,
      slug: p.slug,
      imageCover: p.imgURL || "",
      price: p.price,
      compareAtPrice: p.compareAtPrice,
      stock: p.stock,
    }));
  res
    .status(200)
    .json({ message: "recently viewed", count: data.length, data });
});

exports.importProducts = asyncError(async (req, res) => {
  if (!req.file) {
    throw new AppError("choose a CSV file first", 400);
  }
  const buffer = req.file.buffer;
  const answer = await require("../services/productimport.service").importCsv({
    admin: { id: String(req.user._id), name: req.user.name },
    buffer,
  });
  res.status(200).json({ message: "products imported", data: answer });
});
