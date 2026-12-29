const PageView = require("../models/pageview.model");
const Setting = require("../models/setting.model");
const AppError = require("../utils/appError.util");

const TRACKING_KEY = "tracking";

const dayOf = (value) => {
  const at = value instanceof Date ? value : new Date(value);
  const month = String(at.getMonth() + 1).padStart(2, "0");
  const day = String(at.getDate()).padStart(2, "0");
  return at.getFullYear() + "-" + month + "-" + day;
};

// Only the page itself: no query, no host, no trailing slash, so the counts
// group together.
const cleanPath = (value) => {
  let path = String(value || "").trim();
  if (!path) {
    return "";
  }
  path = path.split("?")[0].split("#")[0];
  if (path.length > 200) {
    path = path.slice(0, 200);
  }
  if (path.length > 1 && path.endsWith("/")) {
    path = path.slice(0, -1);
  }
  if (!path.startsWith("/")) {
    path = "/" + path;
  }
  return path;
};

const record = async (path) => {
  const clean = cleanPath(path);
  if (!clean) {
    throw new AppError("the page is missing", 400);
  }
  const day = dayOf(new Date());
  await PageView.updateOne(
    { day, path: clean },
    { $inc: { views: 1 } },
    { upsert: true },
  );
  return { day, path: clean };
};

const daysBack = (count) => {
  const out = [];
  for (let i = count - 1; i >= 0; i -= 1) {
    const at = new Date();
    at.setDate(at.getDate() - i);
    out.push(dayOf(at));
  }
  return out;
};

const summary = async ({ days = 30 } = {}) => {
  const wanted = Math.min(Math.max(Number(days) || 30, 1), 120);
  const list = daysBack(wanted);
  const rows = await PageView.find({ day: { $in: list } }).lean();
  const perDay = list.map((day) => ({
    day,
    views: rows
      .filter((row) => row.day === day)
      .reduce((sum, row) => sum + Number(row.views || 0), 0),
  }));
  const byPath = new Map();
  for (const row of rows) {
    byPath.set(row.path, (byPath.get(row.path) || 0) + Number(row.views || 0));
  }
  const topPages = [...byPath.entries()]
    .map(([path, views]) => ({ path, views }))
    .sort((a, b) => b.views - a.views)
    .slice(0, 15);
  const today = dayOf(new Date());
  const last7 = daysBack(7);
  return {
    days: wanted,
    today: perDay.find((row) => row.day === today)?.views || 0,
    last7: perDay
      .filter((row) => last7.includes(row.day))
      .reduce((sum, row) => sum + row.views, 0),
    last30: perDay.reduce((sum, row) => sum + row.views, 0),
    perDay,
    topPages,
  };
};

const getTracking = async () => {
  const row = await Setting.findOne({ key: TRACKING_KEY });
  if (!row || !row.value) {
    return { measurementId: "", searchConsoleCode: "" };
  }
  try {
    const parsed = JSON.parse(row.value);
    return {
      measurementId: String(parsed.measurementId || "").slice(0, 40),
      searchConsoleCode: String(parsed.searchConsoleCode || "").slice(0, 200),
    };
  } catch (err) {
    return { measurementId: "", searchConsoleCode: "" };
  }
};

const saveTracking = async (body) => {
  const measurementId = String((body && body.measurementId) || "")
    .trim()
    .toUpperCase();
  if (measurementId && !/^G-[A-Z0-9]{4,20}$/.test(measurementId)) {
    throw new AppError("the Google Analytics id looks like G-XXXXXXXXXX", 400);
  }
  const searchConsoleCode = String((body && body.searchConsoleCode) || "")
    .trim()
    .slice(0, 200);
  if (searchConsoleCode && !/^[A-Za-z0-9_-]{10,200}$/.test(searchConsoleCode)) {
    throw new AppError(
      "the Search Console code has letters, numbers, - and _ only",
      400,
    );
  }
  const value = { measurementId, searchConsoleCode };
  await Setting.updateOne(
    { key: TRACKING_KEY },
    { value: JSON.stringify(value) },
    { upsert: true },
  );
  return value;
};

module.exports = {
  TRACKING_KEY,
  record,
  summary,
  getTracking,
  saveTracking,
  cleanPath,
  dayOf,
};
