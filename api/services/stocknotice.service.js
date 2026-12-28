const Product = require("../models/product.model");
const Setting = require("../models/setting.model");
const { notifyAdmins } = require("../utils/notify.util");
const logger = require("../utils/logger.util");

const KEY = "lastLowStockNotice";
const THRESHOLD_KEY = "lowStockThreshold";
const DEFAULT_THRESHOLD = 3;
const EVERY_MS = 6 * 60 * 60 * 1000;

const threshold = async () => {
  const row = await Setting.findOne({ key: THRESHOLD_KEY });
  const value = row ? Number(row.value) : DEFAULT_THRESHOLD;
  return Number.isInteger(value) && value >= 0 && value <= 1000
    ? value
    : DEFAULT_THRESHOLD;
};

const checkOnce = async () => {
  const last = await Setting.findOne({ key: KEY });
  const lastAt = last ? new Date(last.value) : null;
  if (lastAt && Date.now() - lastAt.getTime() < 20 * 60 * 60 * 1000) {
    return { skipped: true };
  }
  const limit = await threshold();
  const rows = await Product.find({
    isDeleted: false,
    isAvailable: true,
    stock: { $lte: limit },
  })
    .select("name stock")
    .sort({ stock: 1 })
    .limit(50);
  if (rows.length === 0) {
    await Setting.updateOne(
      { key: KEY },
      { value: new Date().toISOString() },
      { upsert: true },
    );
    return { skipped: false, low: 0 };
  }
  const names = rows
    .slice(0, 5)
    .map((p) => `${p.name} (${p.stock})`)
    .join(", ");
  await notifyAdmins({
    type: "ORDER_STATUS",
    title:
      rows.length === 1
        ? `1 product is low on stock: ${names}`
        : `${rows.length} products are low on stock: ${names}`,
    link: "/admin/inventory",
  });
  await Setting.updateOne(
    { key: KEY },
    { value: new Date().toISOString() },
    { upsert: true },
  );
  logger.info(`low stock notice sent for ${rows.length} products`);
  return { skipped: false, low: rows.length };
};

const start = () => {
  const tick = () =>
    checkOnce().catch((err) =>
      logger.error(`low stock check failed: ${err.message}`),
    );
  const timer = setTimeout(tick, 60 * 1000);
  if (timer.unref) {
    timer.unref();
  }
  const repeat = setInterval(tick, EVERY_MS);
  if (repeat.unref) {
    repeat.unref();
  }
};

module.exports = { start, checkOnce, threshold, KEY, THRESHOLD_KEY };
