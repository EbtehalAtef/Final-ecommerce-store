const Setting = require("../models/setting.model");
const AppError = require("../utils/appError.util");

const DEFAULT_DAYS = 14;
const KEY = "returnWindowDays";

const getReturnWindowDays = async (session) => {
  const row = await Setting.findOne({ key: KEY }).session(session || null);
  const days = row ? Number(row.value) : DEFAULT_DAYS;
  return Number.isInteger(days) && days >= 0 ? days : DEFAULT_DAYS;
};

const deliveredOn = (order) => {
  if (order.deliveredAt) {
    return order.deliveredAt;
  }
  const row = [...(order.statusHistory || [])]
    .reverse()
    .find((h) => h.to === "Delivered" && h.at);
  return row ? row.at : order.updatedAt || null;
};

const checkReturnWindow = (order, days) => {
  if (days === null || days === undefined) {
    return;
  }
  const when = deliveredOn(order);
  if (!when) {
    return;
  }
  const lastDay = new Date(new Date(when).getTime() + days * 24 * 3600 * 1000);
  if (Date.now() > lastDay.getTime()) {
    throw new AppError(
      `the return window is ${days} days from the delivery day, and this order was delivered on ${new Date(when).toISOString().slice(0, 10)}`,
      400,
    );
  }
};

module.exports = {
  DEFAULT_DAYS,
  KEY,
  getReturnWindowDays,
  deliveredOn,
  checkReturnWindow,
};
