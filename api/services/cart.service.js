const mongoose = require("mongoose");
const { getTaxRate, splitMoney, round2 } = require("../config/tax");
const Cart = require("../models/cart.model");
const Product = require("../models/product.model");
const { getCurrentSeason, isInSeason } = require("../config/season");
const AppError = require("../utils/appError.util");
const { hiddenCategoryIds } = require("../utils/categoryTree.util");
const { maxQuantity } = require("../config/limits");

const retryOnConflict =
  (work) =>
  async (...args) => {
    for (let attempt = 1; ; attempt++) {
      try {
        return await work(...args);
      } catch (err) {
        if (err.name === "VersionError" && attempt < 15) {
          await new Promise((r) => setTimeout(r, Math.random() * 15 * attempt));
          continue;
        }
        throw err;
      }
    }
  };

const getOrCreateCart = async (userId) => {
  let myCart = await Cart.findOne({ user: userId });
  if (!myCart) {
    try {
      myCart = await Cart.create({ user: userId, items: [] });
    } catch (err) {
      myCart = await Cart.findOne({ user: userId });
      if (!myCart) {
        throw err;
      }
    }
  }
  return myCart;
};

const buildCart = async (cart) => {
  const items = [];
  const savedItems = [];
  let hasPriceChanges = false;
  const currentSeason = await getCurrentSeason();
  const hiddenIds = await hiddenCategoryIds();
  const ids = cart.items
    .map((i) => i.productId)
    .filter((id) => mongoose.isValidObjectId(id));
  const found = ids.length > 0 ? await Product.find({ _id: { $in: ids } }) : [];
  const byId = new Map(found.map((p) => [String(p._id), p]));
  for (const item of cart.items) {
    const saved = byId.get(String(item.productId));
    const myProduct = saved && !saved.isDeleted ? saved : null;
    if (!myProduct) {
      const old = saved;
      items.push({
        productId: item.productId,
        name: old ? old.name : "Product not available anymore",
        slug: "",
        imgURL: "",
        reason: "deleted",
        quantity: item.quantity,
        priceWhenAdded: item.price,
        currentPrice: item.price,
        isUnavailable: true,
        isPriceChanged: false,
        priceChange: null,
      });
      continue;
    }
    const inSeason = isInSeason(myProduct, currentSeason);
    const reason = !inSeason
      ? "season"
      : !myProduct.isAvailable ||
          (myProduct.category && hiddenIds.includes(String(myProduct.category)))
        ? "hidden"
        : myProduct.stock <= 0
          ? "stock"
          : null;
    const isPriceChanged = myProduct.price !== item.price;
    if (isPriceChanged) {
      hasPriceChanges = true;
    }
    (item.savedForLater ? savedItems : items).push({
      productId: item.productId,
      name: myProduct.name,
      slug: myProduct.slug,
      imgURL: myProduct.imgURL,
      category: myProduct.category ? String(myProduct.category) : "",
      bundleSaving: round2(Number(item.bundleSaving || 0)),
      quantity: item.quantity,
      priceWhenAdded: item.price,
      currentPrice: myProduct.price,
      isPriceChanged,
      priceChange: isPriceChanged
        ? myProduct.price > item.price
          ? "up"
          : "down"
        : null,
      isUnavailable: reason !== null,
      reason,
      overStock: reason === null && item.quantity > myProduct.stock,
      stockLeft:
        myProduct.stock > 0 &&
        (myProduct.stock <= 3 || item.quantity > myProduct.stock)
          ? myProduct.stock
          : null,
    });
  }
  return { items, savedItems, hasPriceChanges, taxRate: await getTaxRate() };
};

const recomputeBundleSaving = (myCart) => {
  const kept = [];
  for (const applied of myCart.bundles || []) {
    const pieces = applied.pieces || [];
    const stillThere =
      pieces.length > 0 &&
      pieces.every((piece) => {
        const row = myCart.items.find(
          (i) => i.productId === String(piece.product) && !i.savedForLater,
        );
        return !!row && row.quantity >= Number(piece.quantity);
      });
    if (stillThere) {
      kept.push(applied);
    }
  }
  myCart.bundles = kept;
  for (const row of myCart.items) {
    row.bundleSaving = 0;
  }
  for (const applied of kept) {
    const saving = round2(Number(applied.saving) || 0);
    if (saving <= 0) {
      continue;
    }
    const weights = applied.pieces.map((piece) => {
      const row = myCart.items.find(
        (i) => i.productId === String(piece.product),
      );
      return row ? Math.round(row.price * Number(piece.quantity) * 100) : 0;
    });
    if (!weights.some((weight) => weight > 0)) {
      continue;
    }
    const parts = splitMoney(Math.round(saving * 100), weights);
    applied.pieces.forEach((piece, index) => {
      const row = myCart.items.find(
        (i) => i.productId === String(piece.product),
      );
      if (row) {
        row.bundleSaving = round2(
          Number(row.bundleSaving || 0) + parts[index] / 100,
        );
      }
    });
  }
};

const addToCart = async (
  myCart,
  productId,
  quantity,
  savedPrice,
  clamp,
  notes,
) => {
  if (!mongoose.isValidObjectId(productId)) {
    return "product not found";
  }
  const myProduct = await Product.findOne({ _id: productId, isDeleted: false });
  if (!myProduct) {
    return "product not found";
  }
  if (
    !myProduct.isAvailable ||
    myProduct.stock <= 0 ||
    !isInSeason(myProduct, await getCurrentSeason()) ||
    (myProduct.category &&
      (await hiddenCategoryIds()).includes(String(myProduct.category)))
  ) {
    return myProduct.name + ": not available";
  }
  const found = myCart.items.find((i) => i.productId === String(productId));
  let newQuantity = (found ? found.quantity : 0) + quantity;
  if (newQuantity > maxQuantity) {
    if (!clamp) {
      return (
        myProduct.name +
        ": you can not have more than " +
        maxQuantity +
        " pieces in the cart"
      );
    }
    newQuantity = maxQuantity;
    if (notes) {
      notes.push(
        myProduct.name +
          ": the quantity was reduced to " +
          maxQuantity +
          " (the most allowed)",
      );
    }
  }
  if (newQuantity > myProduct.stock) {
    if (!clamp) {
      return myProduct.name + ": only " + myProduct.stock + " in stock";
    }
    newQuantity = myProduct.stock;
    if (notes) {
      notes.push(
        myProduct.name +
          ": the quantity was reduced to " +
          myProduct.stock +
          " (all that is in stock)",
      );
    }
  }
  if (found) {
    found.quantity = newQuantity;
  } else {
    myCart.items.push({
      productId: String(productId),
      quantity: newQuantity,
      price:
        typeof savedPrice === "number" && savedPrice >= 0
          ? savedPrice
          : myProduct.price,
    });
  }
  return null;
};

const readQuantity = (value) => {
  const quantity = value === undefined ? 1 : Number(value);
  if (!Number.isInteger(quantity) || quantity < 1) {
    throw new AppError("quantity must be a whole number, 1 or more", 400);
  }
  if (quantity > maxQuantity) {
    throw new AppError(
      "you can not have more than " +
        maxQuantity +
        " pieces of one product in the cart",
      400,
    );
  }
  return quantity;
};

const getMyCart = retryOnConflict(async ({ userId }) => {
  const myCart = await getOrCreateCart(String(userId));
  return buildCart(myCart);
});

const addItem = retryOnConflict(async ({ userId, body }) => {
  const { productId } = body;
  const quantity = readQuantity(body.quantity);
  const myCart = await getOrCreateCart(String(userId));
  const problem = await addToCart(myCart, productId, quantity);
  if (problem) {
    throw new AppError(problem, problem === "product not found" ? 404 : 400);
  }
  recomputeBundleSaving(myCart);
  await myCart.save();
  return buildCart(myCart);
});

const addBundle = retryOnConflict(
  async ({ userId, bundleId, pieces, saving }) => {
    const myCart = await getOrCreateCart(String(userId));
    for (const piece of pieces) {
      const problem = await addToCart(myCart, piece.product, piece.quantity);
      if (problem) {
        throw new AppError(problem, 400);
      }
    }
    const wholeSaving = round2(Number(saving) || 0);
    if (wholeSaving > 0) {
      myCart.bundles.push({
        bundle: String(bundleId || ""),
        saving: wholeSaving,
        pieces: pieces.map((piece) => ({
          product: String(piece.product),
          quantity: Number(piece.quantity),
        })),
      });
    }
    recomputeBundleSaving(myCart);
    await myCart.save();
    return buildCart(myCart);
  },
);

const mergeCart = retryOnConflict(async ({ userId, items }) => {
  if (!Array.isArray(items)) {
    throw new AppError("items must be a list", 400);
  }
  const myCart = await getOrCreateCart(String(userId));
  const notes = [];
  const merged = [];
  const failed = [];
  for (const g of items) {
    if (!g || typeof g !== "object" || typeof g.productId !== "string") {
      continue;
    }
    const quantity = Number(g.quantity);
    if (!Number.isInteger(quantity) || quantity < 1) {
      failed.push(String(g.productId));
      notes.push(
        "One of the pieces in your saved cart had a quantity that could not be used and was not added",
      );
      continue;
    }
    try {
      const problem = await addToCart(
        myCart,
        g.productId,
        quantity,
        g.price,
        true,
        notes,
      );
      if (problem) {
        failed.push(String(g.productId));
        notes.push(
          problem === "product not found"
            ? "A product in your saved cart is not available anymore and was not added"
            : problem + " (not added)",
        );
        continue;
      }
      merged.push(String(g.productId));
    } catch (err) {
      failed.push(String(g.productId));
      notes.push(
        "One of the pieces in your saved cart could not be added now, it is still in this browser so you can try again",
      );
    }
  }
  recomputeBundleSaving(myCart);
  await myCart.save();
  return { ...(await buildCart(myCart)), notes, merged, failed };
});

const updateItem = retryOnConflict(async ({ userId, productId, body }) => {
  const quantity = readQuantity(body.quantity);
  const myCart = await getOrCreateCart(String(userId));
  const found = myCart.items.find((i) => i.productId === productId);
  if (!found) {
    throw new AppError("item not in cart", 404);
  }
  const myProduct = await Product.findOne({
    _id: found.productId,
    isDeleted: false,
  });
  if (
    !myProduct ||
    !myProduct.isAvailable ||
    myProduct.stock <= 0 ||
    !isInSeason(myProduct, await getCurrentSeason()) ||
    (myProduct.category &&
      (await hiddenCategoryIds()).includes(String(myProduct.category)))
  ) {
    throw new AppError(
      "this product is not available, remove it from the cart",
      400,
    );
  }
  if (quantity > myProduct.stock) {
    throw new AppError(
      myProduct.name + ": only " + myProduct.stock + " in stock",
      400,
    );
  }
  found.quantity = quantity;
  recomputeBundleSaving(myCart);
  await myCart.save();
  return buildCart(myCart);
});

const deleteItem = retryOnConflict(async ({ userId, productId }) => {
  const myCart = await getOrCreateCart(String(userId));
  myCart.items = myCart.items.filter((i) => i.productId !== productId);
  recomputeBundleSaving(myCart);
  await myCart.save();
  return buildCart(myCart);
});

const setSaved = retryOnConflict(async ({ userId, productId, body }) => {
  if (typeof body.saved !== "boolean") {
    throw new AppError("saved must be true or false", 400);
  }
  const myCart = await getOrCreateCart(String(userId));
  const found = myCart.items.find((i) => i.productId === productId);
  if (!found) {
    throw new AppError("item not in cart", 404);
  }
  found.savedForLater = body.saved;
  recomputeBundleSaving(myCart);
  await myCart.save();
  return buildCart(myCart);
});

const acceptPrices = retryOnConflict(async ({ userId, body }) => {
  const myCart = await getOrCreateCart(String(userId));
  const { productId } = body;
  if (!productId) {
    throw new AppError("productId is required", 400);
  }
  for (const item of myCart.items) {
    if (item.productId !== String(productId)) {
      continue;
    }
    const myProduct = await Product.findOne({
      _id: item.productId,
      isDeleted: false,
    });
    if (myProduct) {
      item.price = myProduct.price;
    }
  }
  await myCart.save();
  return buildCart(myCart);
});

module.exports = {
  getMyCart,
  addItem,
  addBundle,
  mergeCart,
  updateItem,
  deleteItem,
  acceptPrices,
  setSaved,
  buildCart,
  getOrCreateCart,
};
