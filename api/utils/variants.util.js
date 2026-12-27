const AppError = require("./appError.util");

const MAX_VARIANTS = 60;
const SKU_SHAPE = /^[A-Za-z0-9._-]+$/;

const hasVariants = (product) =>
  !!product && Array.isArray(product.variants) && product.variants.length > 0;

const totalStock = (product) =>
  hasVariants(product)
    ? product.variants.reduce((sum, row) => sum + Number(row.stock || 0), 0)
    : Number(product.stock || 0);

const findVariant = (product, variantId) => {
  if (!hasVariants(product) || !variantId) {
    return null;
  }
  return (
    product.variants.find((row) => String(row._id) === String(variantId)) ||
    null
  );
};

const stockOf = (product, variantId) => {
  if (!hasVariants(product)) {
    return Number(product.stock || 0);
  }
  const row = findVariant(product, variantId);
  return row ? Number(row.stock || 0) : 0;
};

const labelOf = (variant) => {
  if (!variant) {
    return "";
  }
  return [variant.size, variant.color].filter(Boolean).join(" / ");
};

const readText = (value, name, max) => {
  if (value === undefined || value === null) {
    return "";
  }
  if (typeof value !== "string") {
    throw new AppError(name + " must be text", 400);
  }
  const clean = value.trim();
  if (clean.length > max) {
    throw new AppError(
      name + " is too long (" + max + " letters at most)",
      400,
    );
  }
  return clean;
};

const readVariants = (body) => {
  const raw = body.variants;
  if (raw === undefined) {
    return undefined;
  }
  let list = raw;
  if (typeof raw === "string") {
    try {
      list = raw.trim() === "" ? [] : JSON.parse(raw);
    } catch (err) {
      throw new AppError(
        "variants must be a list of {size, color, sku, stock}",
        400,
      );
    }
  }
  if (!Array.isArray(list)) {
    throw new AppError(
      "variants must be a list of {size, color, sku, stock}",
      400,
    );
  }
  if (list.length > MAX_VARIANTS) {
    throw new AppError(
      "a product can have " + MAX_VARIANTS + " size and colour rows at most",
      400,
    );
  }
  const seen = new Set();
  const skus = new Set();
  return list.map((row) => {
    if (!row || typeof row !== "object") {
      throw new AppError(
        "every variant needs a size or a colour and a stock",
        400,
      );
    }
    const size = readText(row.size, "size", 20);
    const color = readText(row.color, "colour", 30);
    if (!size && !color) {
      throw new AppError(
        "every variant needs a size or a colour (or both)",
        400,
      );
    }
    if (row.stock === undefined || row.stock === null || row.stock === "") {
      throw new AppError("every variant needs a stock", 400);
    }
    const stock = Number(row.stock);
    if (!Number.isInteger(stock) || stock < 0) {
      throw new AppError(
        "the stock of a variant must be a whole number, 0 or more",
        400,
      );
    }
    let sku = "";
    if (
      row.sku !== undefined &&
      row.sku !== null &&
      String(row.sku).trim() !== ""
    ) {
      sku = readText(String(row.sku), "variant sku", 40);
      if (!SKU_SHAPE.test(sku)) {
        throw new AppError(
          "a variant sku can have letters, numbers, dot, dash and underscore only",
          400,
        );
      }
      if (skus.has(sku.toLowerCase())) {
        throw new AppError(
          "two variants can not have the same sku (" + sku + ")",
          400,
        );
      }
      skus.add(sku.toLowerCase());
    }
    const key = (size + "|" + color).toLowerCase();
    if (seen.has(key)) {
      throw new AppError(
        "the same size and colour is written twice" +
          (size || color
            ? " (" + [size, color].filter(Boolean).join(" / ") + ")"
            : ""),
        400,
      );
    }
    seen.add(key);
    const out = { size, color, stock };
    if (sku) {
      out.sku = sku;
    }
    return out;
  });
};

const publicVariants = (product) => {
  if (!hasVariants(product)) {
    return [];
  }
  return product.variants.map((row) => ({
    _id: String(row._id),
    size: row.size || "",
    color: row.color || "",
    sku: row.sku || "",
    stock: Number(row.stock || 0),
  }));
};

module.exports = {
  hasVariants,
  totalStock,
  findVariant,
  stockOf,
  labelOf,
  readVariants,
  publicVariants,
  MAX_VARIANTS,
};
