const Setting = require("../models/setting.model");
const AppError = require("../utils/appError.util");

const KEY = "minOrderAmount";
const DEFAULT = 0;

const round2 = (n) => Math.round(n * 100) / 100;

const getMinOrder = async (session) => {
  const row = await Setting.findOne({ key: KEY }).session(session || null);
  const value = row ? Number(row.value) : DEFAULT;
  return Number.isFinite(value) && value > 0 ? round2(value) : 0;
};

const readValue = (raw) => {
  const value = Number(raw);
  if (!Number.isFinite(value) || value < 0 || value > 1000000) {
    throw new AppError(
      "the smallest order must be a number from 0 to 1000000",
      400,
    );
  }
  return round2(value);
};

const belowMinimum = (minOrder, subtotal) =>
  minOrder > 0 && round2(subtotal) < minOrder;

const minimumMessage = (minOrder) =>
  `the smallest order in this store is ${minOrder} EGP. Add a little more to the bag and try again`;

module.exports = {
  KEY,
  DEFAULT,
  getMinOrder,
  readValue,
  belowMinimum,
  minimumMessage,
  round2,
};
