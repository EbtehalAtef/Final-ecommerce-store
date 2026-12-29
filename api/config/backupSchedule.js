const Setting = require("../models/setting.model");
const AppError = require("../utils/appError.util");

const KEY = "backupSchedule";

const DEFAULTS = {
  isActive: false,
  hour: 3,
  keep: 7,
  lastRunAt: "",
  lastResult: "",
  lastFile: "",
};

const round = (n) => Math.round(n);

const cleanHour = (value) => {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 0 || n > 23) {
    throw new AppError("the hour is from 0 to 23", 400);
  }
  return n;
};

const cleanKeep = (value) => {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1 || n > 30) {
    throw new AppError("keep from 1 to 30 backups", 400);
  }
  return n;
};

const validate = (body) => {
  const clean = { ...DEFAULTS };
  if (body && body.isActive !== undefined) {
    clean.isActive = body.isActive === true || body.isActive === "true";
  }
  if (body && body.hour !== undefined) {
    clean.hour = cleanHour(body.hour);
  }
  if (body && body.keep !== undefined) {
    clean.keep = cleanKeep(body.keep);
  }
  clean.lastRunAt = String((body && body.lastRunAt) || "").slice(0, 40);
  clean.lastResult = String((body && body.lastResult) || "").slice(0, 200);
  clean.lastFile = String((body && body.lastFile) || "").slice(0, 120);
  return clean;
};

const getSchedule = async () => {
  const row = await Setting.findOne({ key: KEY });
  if (!row || !row.value) {
    return { ...DEFAULTS };
  }
  try {
    return validate(JSON.parse(row.value));
  } catch (err) {
    return { ...DEFAULTS };
  }
};

const saveSchedule = async (body) => {
  const current = await getSchedule();
  const clean = validate({
    ...current,
    ...(body || {}),
    lastRunAt: current.lastRunAt,
    lastResult: current.lastResult,
    lastFile: current.lastFile,
  });
  await Setting.updateOne(
    { key: KEY },
    { value: JSON.stringify(clean) },
    { upsert: true },
  );
  return clean;
};

// The scheduler itself keeps the last run in the same row, without touching
// what the admin chose.
const saveRun = async (schedule, { file, result }) => {
  const next = {
    ...schedule,
    lastRunAt: new Date().toISOString(),
    lastResult: String(result || "").slice(0, 200),
    lastFile: String(file || "").slice(0, 120),
  };
  await Setting.updateOne(
    { key: KEY },
    { value: JSON.stringify(next) },
    { upsert: true },
  );
  return next;
};

// The day in the server's own clock, so "once a day" follows the shop's time,
// not the UTC clock.
const dayOf = (value) => {
  if (!value) {
    return "";
  }
  const at = value instanceof Date ? value : new Date(value);
  if (isNaN(at.getTime())) {
    return "";
  }
  const month = String(at.getMonth() + 1).padStart(2, "0");
  const day = String(at.getDate()).padStart(2, "0");
  return at.getFullYear() + "-" + month + "-" + day;
};

module.exports = {
  KEY,
  DEFAULTS,
  getSchedule,
  saveSchedule,
  saveRun,
  validate,
  cleanHour,
  cleanKeep,
  dayOf,
  round,
};
