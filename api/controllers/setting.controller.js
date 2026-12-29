const Setting = require("../models/setting.model");
const Store = require("../models/store.model");
const { getCurrentSeason } = require("../config/season");
const AppError = require("../utils/appError.util");
const asyncError = require("../utils/catchAsync.util");
const { getTaxRate } = require("../config/tax");
const {
  getReturnWindowDays,
  KEY: RETURN_WINDOW_KEY,
  DEFAULT_DAYS,
} = require("../config/returnPolicy");
const cache = require("../utils/memoryCache");
const shippingConfig = require("../config/shipping");
const backupConfig = require("../config/backupSchedule");
const backupSchedule = require("../services/backupschedule.service");
const walletConfig = require("../config/wallet");
const sizeGuideConfig = require("../config/sizeguide");
const cartReminder = require("../services/cartreminder.service");
const loyaltyConfig = require("../config/loyalty");
const minOrderConfig = require("../config/minorder");
const { record } = require("../utils/audit.util");
const fs = require("fs");
const path = require("path");

const STORE_KEYS = [
  "logo",
  "storeName",
  "contactEmail",
  "contactPhone",
  "contactAddress",
  "heroTitle",
  "heroText",
  "heroImage",
  "heroImageSummer",
  "heroImageWinter",
];

const removeUploadedFile = (name) => {
  if (!name) {
    return;
  }
  fs.unlink(
    path.join(__dirname, "..", "uploads", path.basename(name)),
    () => {},
  );
};

const ensureStore = async () => {
  let doc = await Store.findById("store");
  if (doc) {
    return doc;
  }
  const rows = await Setting.find({ key: { $in: STORE_KEYS } });
  const seed = {};
  for (const row of rows) {
    seed[row.key] = row.value || "";
  }
  try {
    doc = await Store.create({ _id: "store", ...seed });
  } catch (err) {
    doc = await Store.findById("store");
    if (!doc) {
      throw err;
    }
  }
  return doc;
};

const readStore = async () => {
  const doc = await ensureStore();
  const out = {};
  for (const key of STORE_KEYS) {
    out[key] = doc[key] || "";
  }
  return out;
};

const readSettings = async (keys) => {
  const rows = await Setting.find({ key: { $in: keys } });
  const map = {};
  for (const row of rows) {
    map[row.key] = row.value || "";
  }
  for (const key of keys) {
    if (map[key] === undefined) {
      map[key] = "";
    }
  }
  return map;
};

const saveImage = (key, action) =>
  asyncError(async (req, res) => {
    if (!req.file) {
      throw new AppError("choose an image file", 400);
    }
    let old = "";
    let committed = false;
    try {
      const before = await ensureStore();
      old = before[key] || "";
      await Store.findOneAndUpdate(
        { _id: "store" },
        { $set: { [key]: req.file.filename } },
        { upsert: true, new: true },
      );
      committed = true;
      await record(req.user, {
        action,
        entity: "Setting",
        entityName: key,
        from: old,
        to: req.file.filename,
      });
      if (old && old !== req.file.filename) {
        removeUploadedFile(old);
      }
      res
        .status(200)
        .json({ message: "image updated", data: await readStore() });
    } catch (err) {
      if (!committed) {
        removeUploadedFile(req.file.filename);
      }
      throw err;
    }
  });

exports.getSeason = asyncError(async (req, res) => {
  const season = await getCurrentSeason();
  res.status(200).json({ message: "current season", data: { season } });
});

exports.setSeason = asyncError(async (req, res) => {
  const { season } = req.body;
  if (season !== "Winter" && season !== "Summer" && season !== "All") {
    throw new AppError("season must be Winter, Summer or All", 400);
  }
  const value = season === "All" ? null : season;
  const oldSeason = await getCurrentSeason();
  await Setting.updateOne(
    { key: "currentSeason" },
    { value },
    { upsert: true },
  );
  if (oldSeason !== value) {
    await record(req.user, {
      action: "SEASON_CHANGED",
      entity: "Setting",
      entityName: "currentSeason",
      from: oldSeason || "All",
      to: value || "All",
    });
  }
  cache.del("productsCache");
  res.status(200).json({ message: "season updated", data: { season: value } });
});

exports.getTax = asyncError(async (req, res) => {
  res
    .status(200)
    .json({ message: "tax rate", data: { taxRate: await getTaxRate() } });
});

exports.setTax = asyncError(async (req, res) => {
  const { taxRate } = req.body;
  const cleared = taxRate === null || taxRate === "" || taxRate === undefined;
  if (
    !cleared &&
    (typeof taxRate !== "number" ||
      !Number.isFinite(taxRate) ||
      taxRate < 0 ||
      taxRate > 100 ||
      Math.abs(taxRate * 100 - Math.round(taxRate * 100)) > 1e-6)
  ) {
    throw new AppError(
      "taxRate must be a number from 0 to 100, with 2 decimals at most, or empty to use the default",
      400,
    );
  }
  const oldRate = await getTaxRate();
  if (cleared) {
    await Setting.deleteOne({ key: "taxRate" });
  } else {
    await Setting.updateOne(
      { key: "taxRate" },
      { value: String(taxRate) },
      { upsert: true },
    );
  }
  const rate = await getTaxRate();
  if (oldRate !== rate) {
    await record(req.user, {
      action: "TAX_RATE_CHANGED",
      entity: "Setting",
      entityName: "taxRate",
      from: oldRate + "%",
      to: cleared ? "the default (" + rate + "%)" : rate + "%",
    });
  }
  res.status(200).json({
    message: cleared
      ? "tax rate cleared, the default is used"
      : "tax rate updated",
    data: { taxRate: rate },
  });
});

exports.getReturnWindow = asyncError(async (req, res) => {
  res.status(200).json({
    message: "return window",
    data: { days: await getReturnWindowDays() },
  });
});

exports.setReturnWindow = asyncError(async (req, res) => {
  const { days } = req.body;
  if (
    typeof days !== "number" ||
    !Number.isInteger(days) ||
    days < 0 ||
    days > 365
  ) {
    throw new AppError("days must be a whole number from 0 to 365", 400);
  }
  const oldDays = await getReturnWindowDays();
  await Setting.updateOne(
    { key: RETURN_WINDOW_KEY },
    { value: String(days) },
    { upsert: true },
  );
  if (oldDays !== days) {
    await record(req.user, {
      action: "RETURN_WINDOW_CHANGED",
      entity: "Setting",
      entityName: RETURN_WINDOW_KEY,
      from: oldDays + " days",
      to: days + " days",
    });
  }
  res.status(200).json({ message: "return window updated", data: { days } });
});

exports.getStore = asyncError(async (req, res) => {
  res.status(200).json({ message: "store settings", data: await readStore() });
});

exports.setStore = asyncError(async (req, res) => {
  const limits = {
    storeName: 60,
    contactEmail: 80,
    contactPhone: 30,
    contactAddress: 200,
    heroTitle: 80,
    heroText: 300,
  };
  const changes = {};
  for (const key of Object.keys(limits)) {
    const value = req.body[key];
    if (value === undefined) {
      continue;
    }
    if (typeof value !== "string") {
      throw new AppError(key + " must be text", 400);
    }
    const clean = value.trim();
    if (clean.length > limits[key]) {
      throw new AppError(
        key + " is too long (" + limits[key] + " letters at most)",
        400,
      );
    }
    changes[key] = clean;
  }
  if (Object.keys(changes).length === 0) {
    throw new AppError("nothing to update", 400);
  }
  if (
    changes.contactEmail &&
    !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(changes.contactEmail)
  ) {
    throw new AppError("contactEmail is not a valid email", 400);
  }
  const before = await readStore();
  await Store.findOneAndUpdate(
    { _id: "store" },
    { $set: changes },
    { upsert: true, new: true },
  );
  const summary = Object.keys(changes)
    .map((k) => k + ": " + (before[k] || "-") + " -> " + (changes[k] || "-"))
    .join(", ");
  await record(req.user, {
    action: "STORE_SETTINGS_CHANGED",
    entity: "Setting",
    entityName: "store",
    to: summary,
  });
  res
    .status(200)
    .json({ message: "store settings updated", data: await readStore() });
});

exports.setLogo = saveImage("logo", "LOGO_CHANGED");
exports.setHeroImage = saveImage("heroImage", "HERO_IMAGE_CHANGED");
exports.setHeroImageSummer = saveImage("heroImageSummer", "HERO_IMAGE_CHANGED");
exports.setHeroImageWinter = saveImage("heroImageWinter", "HERO_IMAGE_CHANGED");

exports.getShipping = asyncError(async (req, res) => {
  res
    .status(200)
    .json({ message: "shipping", data: await shippingConfig.getShipping() });
});

exports.shippingQuote = asyncError(async (req, res) => {
  const { governorate, subtotal, weight, country } = req.query;
  if (
    subtotal !== undefined &&
    (isNaN(Number(subtotal)) || Number(subtotal) < 0)
  ) {
    throw new AppError("subtotal must be a number", 400);
  }
  if (weight !== undefined && (isNaN(Number(weight)) || Number(weight) < 0)) {
    throw new AppError("weight must be a number of kilos", 400);
  }
  const config = await shippingConfig.getShipping();
  const answer = shippingConfig.quote(
    config,
    String(governorate || ""),
    Number(subtotal) || 0,
    Number(weight) || 0,
    String(country || ""),
  );
  res.status(200).json({ message: "shipping quote", data: answer });
});

exports.setShipping = asyncError(async (req, res) => {
  const before = await shippingConfig.getShipping();
  const after = await shippingConfig.saveShipping(req.body);
  await record(req.user, {
    action: "SHIPPING_UPDATED",
    entity: "Setting",
    entityName: "shippingZones",
    from: before.zones.length + " governorates",
    to: after.zones.length + " governorates",
  });
  res.status(200).json({ message: "shipping updated", data: after });
});

exports.getWallet = asyncError(async (req, res) => {
  res
    .status(200)
    .json({ message: "wallet transfer", data: await walletConfig.getWallet() });
});

exports.setWallet = asyncError(async (req, res) => {
  const before = await walletConfig.getWallet();
  const after = await walletConfig.saveWallet(req.body);
  await record(req.user, {
    action: "WALLET_NUMBERS_CHANGED",
    entity: "Setting",
    entityName: "walletTransfer",
    from: before.vodafone || before.instapay ? "numbers saved" : "no numbers",
    to: after.vodafone || after.instapay ? "numbers saved" : "no numbers",
  });
  res.status(200).json({ message: "wallet numbers saved", data: after });
});

exports.getSizeGuide = asyncError(async (req, res) => {
  res.status(200).json({
    message: "size guide",
    data: await sizeGuideConfig.getSizeGuide(),
  });
});

exports.setSizeGuide = asyncError(async (req, res) => {
  const after = await sizeGuideConfig.saveSizeGuide(req.body);
  await record(req.user, {
    action: "SIZE_GUIDE_CHANGED",
    entity: "Setting",
    entityName: "sizeGuide",
    to: after.rows.length + " sizes",
  });
  res.status(200).json({ message: "size guide saved", data: after });
});

exports.getCartReminder = asyncError(async (req, res) => {
  res.status(200).json({
    message: "abandoned cart reminder",
    data: { hours: await cartReminder.waitHours() },
  });
});

exports.setCartReminder = asyncError(async (req, res) => {
  const { hours } = req.body;
  if (
    typeof hours !== "number" ||
    !Number.isInteger(hours) ||
    hours < 1 ||
    hours > 72
  ) {
    throw new AppError("hours must be a whole number from 1 to 72", 400);
  }
  await Setting.updateOne(
    { key: cartReminder.HOURS_KEY },
    { value: String(hours) },
    { upsert: true },
  );
  await record(req.user, {
    action: "CART_REMINDER_CHANGED",
    entity: "Setting",
    entityName: "abandonedCartHours",
    to: hours + " hours",
  });
  res.status(200).json({
    message: "abandoned cart reminder saved",
    data: { hours: await cartReminder.waitHours() },
  });
});

exports.getLoyalty = asyncError(async (req, res) => {
  res
    .status(200)
    .json({ message: "loyalty", data: await loyaltyConfig.getLoyalty() });
});

exports.setLoyalty = asyncError(async (req, res) => {
  const after = await loyaltyConfig.saveLoyalty(req.body);
  await record(req.user, {
    action: "LOYALTY_CHANGED",
    entity: "Setting",
    entityName: "loyalty",
    to: `${after.pointsPer100} points per 100 EGP, 1 point = ${after.valuePerPoint} EGP`,
  });
  res.status(200).json({ message: "loyalty saved", data: after });
});

exports.getMinOrder = asyncError(async (req, res) => {
  res.status(200).json({
    message: "smallest order",
    data: { amount: await minOrderConfig.getMinOrder() },
  });
});

exports.setMinOrder = asyncError(async (req, res) => {
  const amount = minOrderConfig.readValue(req.body && req.body.amount);
  const before = await minOrderConfig.getMinOrder();
  await Setting.updateOne(
    { key: minOrderConfig.KEY },
    { $set: { value: String(amount) } },
    { upsert: true },
  );
  await record(req.user, {
    action: "SETTING_CHANGED",
    entity: "Setting",
    entityName: "smallest order",
    from: String(before),
    to: String(amount),
  });
  res.status(200).json({
    message: "smallest order saved",
    data: { amount },
  });
});

exports.getBackupSchedule = asyncError(async (req, res) => {
  res.status(200).json({
    message: "backup schedule",
    data: await backupConfig.getSchedule(),
    backups: backupSchedule.autoBackups().slice(-10).reverse(),
  });
});

exports.setBackupSchedule = asyncError(async (req, res) => {
  const before = await backupConfig.getSchedule();
  const after = await backupConfig.saveSchedule(req.body);
  await record(req.user, {
    action: "BACKUP_SCHEDULE_CHANGED",
    entity: "Setting",
    entityName: backupConfig.KEY,
    from: before.isActive + " at " + before.hour,
    to: after.isActive + " at " + after.hour,
  });
  res.status(200).json({ message: "backup schedule saved", data: after });
});

exports.runBackupNow = asyncError(async (req, res) => {
  const answer = await backupSchedule.runBackup({ force: true });
  await record(req.user, {
    action: "BACKUP_CREATED",
    entity: "Database",
    entityName: answer.file || "",
  });
  res.status(201).json({ message: "backup created", data: answer });
});
