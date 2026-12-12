const mongoose = require("mongoose");
const crypto = require("crypto");
const Product = require("../models/product.model");
const Movement = require("../models/inventory.model");
const {
  getPaging,
  getCursorPaging,
  readCursor,
  cursorCondition,
  totalOf,
} = require("../config/paging");
const AppError = require("../utils/appError.util");
const cache = require("../utils/memoryCache");
const { record } = require("../utils/audit.util");
const v = require("../utils/validate.util");

const addMovement = async ({ admin, body, key }) => {
  const { productId, type, quantity, reason } = body;
  v.objectId(productId, "product");
  v.oneOf(type, "type", ["PURCHASE", "DAMAGED", "ADJUSTMENT"], {
    message: "type must be PURCHASE, DAMAGED or ADJUSTMENT",
  });
  if (
    typeof quantity !== "number" ||
    !Number.isInteger(quantity) ||
    quantity === 0
  ) {
    throw new AppError("quantity must be a whole number and not 0", 400);
  }
  if (type !== "ADJUSTMENT" && quantity < 0) {
    throw new AppError(`quantity for ${type} must be more than 0`, 400);
  }
  const cleanReason = v.text(reason, "reason", { max: 200 });
  const safeKey = v.idempotencyKey(key);
  const fingerprint = crypto
    .createHash("sha256")
    .update(
      JSON.stringify({
        productId: String(productId),
        type,
        quantity,
        reason: cleanReason,
      }),
    )
    .digest("hex");
  if (safeKey) {
    const old = await Movement.findOne({
      by: String(admin._id),
      idempotencyKey: safeKey,
    });
    if (old) {
      if (old.fingerprint !== fingerprint) {
        throw new AppError(
          "this key was already used for another adjustment. Reload the page and try again",
          409,
        );
      }
      return { movement: old, repeated: true };
    }
  }
  const change = type === "DAMAGED" ? -quantity : quantity;
  let row;
  try {
    await mongoose.connection.transaction(async (session) => {
      const myProduct = await Product.findOne({
        _id: productId,
        isDeleted: false,
      }).session(session);
      if (!myProduct) {
        throw new AppError("product not found", 404);
      }
      const updated = await Product.findOneAndUpdate(
        { _id: myProduct._id, stock: { $gte: change < 0 ? -change : 0 } },
        { $inc: { stock: change } },
        { session, new: true },
      );
      if (!updated) {
        const err = new AppError(
          `not enough stock: ${myProduct.name} has ${myProduct.stock}, you want to take out ${-change}`,
          409,
        );
        err.currentStock = myProduct.stock;
        throw err;
      }
      const made = await Movement.create(
        [
          {
            product: String(myProduct._id),
            productName: myProduct.name,
            type,
            quantity: change,
            stockAfter: updated.stock,
            referenceType: "ADMIN",
            referenceId: String(admin._id),
            reason: cleanReason,
            by: String(admin._id),
            idempotencyKey: safeKey,
            fingerprint,
          },
        ],
        { session },
      );
      row = made[0];
      await record(
        admin,
        {
          action: "STOCK_CHANGED",
          entity: "Product",
          entityId: myProduct._id,
          entityName: myProduct.name,
          from: updated.stock - change,
          to: updated.stock,
          note: `${type}: ${cleanReason}`,
        },
        session,
      );
    });
  } catch (err) {
    if (safeKey && err && err.code === 11000) {
      const old = await Movement.findOne({
        by: String(admin._id),
        idempotencyKey: safeKey,
      });
      if (old && old.fingerprint !== fingerprint) {
        throw new AppError(
          "this key was already used for another adjustment. Reload the page and try again",
          409,
        );
      }
      if (old) {
        return { movement: old, repeated: true };
      }
    }
    throw err;
  }
  cache.del("productsCache");
  if (row && row.quantity > 0) {
    try {
      const productController = require("../controllers/product.controller");
      await productController.alertRestock({
        productId: row.product,
        productName: row.productName,
        stockBefore: row.stockAfter - row.quantity,
        stockAfter: row.stockAfter,
      });
    } catch (err) {}
  }
  return { movement: row, repeated: false };
};

const movements = async (query) => {
  const filter = {};
  if (query.product) {
    v.objectId(query.product, "product", {
      status: 400,
      message: "product is not valid",
    });
    filter.product = String(query.product);
  }
  if (query.type) {
    v.oneOf(query.type, "type", Movement.types, {
      message: "type is not valid",
    });
    filter.type = String(query.type);
  }
  const cursor = readCursor(query);
  if (cursor) {
    filter._id = cursorCondition(cursor)._id;
  }
  const paging = cursor
    ? getCursorPaging(query, 20, 100)
    : getPaging(query, 20, 100);
  const find = Movement.find(filter)
    .sort(cursor ? "-_id" : "-createdAt -_id")
    .limit(paging.limit);
  if (!cursor) {
    find.skip(paging.skip);
  }
  const data = await find;
  const total = await totalOf({
    query,
    skip: paging.skip || 0,
    rows: data,
    limit: paging.limit,
    count: () => Movement.countDocuments(filter),
  });
  return {
    data,
    page: paging.page || 1,
    pages: Math.max(1, Math.ceil((total || data.length) / paging.limit)),
    total,
    nextCursor:
      data.length === paging.limit ? String(data[data.length - 1]._id) : null,
  };
};

const lowStock = async (query) => {
  let threshold = Number(query.threshold);
  if (
    query.threshold !== undefined &&
    (!Number.isInteger(threshold) || threshold < 0 || threshold > 1000)
  ) {
    throw new AppError("threshold must be a whole number, 0 to 1000", 400);
  }
  if (query.threshold === undefined) {
    threshold = 3;
  }
  const paging = getPaging(query, 20, 100);
  const filter = { isDeleted: false, stock: { $lte: threshold } };
  const total = await Product.countDocuments(filter);
  const data = await Product.find(filter, {
    name: true,
    slug: true,
    stock: true,
    isAvailable: true,
  })
    .sort("stock name _id")
    .skip(paging.skip)
    .limit(paging.limit);
  return {
    data,
    threshold,
    page: paging.page,
    pages: Math.max(1, Math.ceil(total / paging.limit)),
    total,
  };
};

const reconciliation = async () => {
  const rows = await Movement.aggregate([
    { $sort: { createdAt: 1, _id: 1 } },
    {
      $group: {
        _id: "$product",
        productName: { $last: "$productName" },
        movements: { $sum: 1 },
        total: { $sum: "$quantity" },
        firstStockAfter: { $first: "$stockAfter" },
        firstQuantity: { $first: "$quantity" },
        lastStockAfter: { $last: "$stockAfter" },
        lastAt: { $last: "$createdAt" },
      },
    },
  ]);
  const ids = rows
    .map((r) => r._id)
    .filter((id) => mongoose.isValidObjectId(id));
  const products = await Product.find({ _id: { $in: ids } }).select(
    "name stock sku isDeleted",
  );
  const byId = new Map(products.map((p) => [String(p._id), p]));
  const mismatches = [];
  let checked = 0;
  for (const row of rows) {
    const myProduct = byId.get(String(row._id));
    if (!myProduct) {
      continue;
    }
    checked++;
    const expected = row.firstStockAfter - row.firstQuantity + row.total;
    if (myProduct.stock !== expected || row.lastStockAfter !== expected) {
      mismatches.push({
        productId: String(row._id),
        name: myProduct.name || row.productName,
        sku: myProduct.sku || "",
        stock: myProduct.stock,
        expected,
        lastStockAfter: row.lastStockAfter,
        difference: myProduct.stock - expected,
        movements: row.movements,
        lastMovementAt: row.lastAt,
      });
    }
  }
  const withoutMovements = await Product.countDocuments({
    isDeleted: false,
    _id: { $nin: ids },
  });
  const productsWithMovements = await Product.countDocuments({
    isDeleted: false,
    _id: { $in: ids },
  });
  return {
    checked: productsWithMovements,
    matched: checked - mismatches.length,
    mismatches,
    productsWithoutMovements: withoutMovements,
    ok: mismatches.length === 0,
  };
};

module.exports = { addMovement, movements, lowStock, reconciliation };
