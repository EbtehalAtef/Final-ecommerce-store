const Setting = require("../models/setting.model");
const AppError = require("../utils/appError.util");

const KEY = "loyalty";
const DEFAULT = {
  isActive: true,
  pointsPer100: 2,
  valuePerPoint: 0.25,
  minRedeem: 100,
  referralPoints: 100,
};

const round2 = (n) => Math.round(n * 100) / 100;

const num = (value, name, min, max) => {
  const n = Number(value);
  if (!Number.isFinite(n) || n < min || n > max) {
    throw new AppError(`${name} must be a number from ${min} to ${max}`, 400);
  }
  return n;
};

const validate = (body) => {
  const isActive = body.isActive !== false;
  const pointsPer100 = num(body.pointsPer100, "pointsPer100", 0, 1000);
  const valuePerPoint = round2(
    num(body.valuePerPoint, "valuePerPoint", 0, 100),
  );
  const minRedeem = Math.round(num(body.minRedeem, "minRedeem", 0, 100000));
  const referralPoints = Math.round(
    num(
      body.referralPoints === undefined ? 100 : body.referralPoints,
      "referralPoints",
      0,
      100000,
    ),
  );
  return { isActive, pointsPer100, valuePerPoint, minRedeem, referralPoints };
};

const getLoyalty = async (session) => {
  const row = await Setting.findOne({ key: KEY }).session(session || null);
  if (!row || !row.value) {
    return { ...DEFAULT };
  }
  try {
    return validate(JSON.parse(row.value));
  } catch (err) {
    return { ...DEFAULT };
  }
};

const saveLoyalty = async (body) => {
  const clean = validate(body);
  await Setting.updateOne(
    { key: KEY },
    { value: JSON.stringify(clean) },
    { upsert: true },
  );
  return clean;
};

const pointsFor = (total, config) =>
  Math.floor((Number(total) / 100) * Number(config.pointsPer100 || 0));

const valueOf = (points, config) =>
  round2(Number(points) * Number(config.valuePerPoint || 0));

module.exports = {
  KEY,
  DEFAULT,
  getLoyalty,
  saveLoyalty,
  pointsFor,
  valueOf,
  round2,
};
