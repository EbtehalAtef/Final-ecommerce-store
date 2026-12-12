const mongoose = require("mongoose");

const wholeNumber = (value) => {
  if (typeof value !== "string" || !/^[0-9]+$/.test(value.trim())) {
    return NaN;
  }
  return Number(value.trim());
};
const getPaging = (query, defaultLimit, maxLimit) => {
  let page = wholeNumber(query.page);
  let limit = wholeNumber(query.limit);
  if (isNaN(page) || page < 1) {
    page = 1;
  }
  if (isNaN(limit) || limit < 1) {
    limit = defaultLimit;
  }
  if (limit > maxLimit) {
    limit = maxLimit;
  }
  return { page, limit, skip: (page - 1) * limit };
};

const readCursor = (query) => {
  if (query.cursor === undefined) {
    return undefined;
  }
  const value = String(query.cursor).trim();
  return /^[a-f0-9]{24}$/.test(value) ? value : null;
};

const cursorCondition = (cursor) => ({
  _id: { $lt: new mongoose.Types.ObjectId(cursor) },
});

const getCursorPaging = (query, defaultLimit, maxLimit) => {
  let limit = wholeNumber(query.limit);
  if (isNaN(limit) || limit < 1) {
    limit = defaultLimit;
  }
  if (limit > maxLimit) {
    limit = maxLimit;
  }
  return { limit };
};

const totalOf = async ({ query, skip, rows, limit, count }) => {
  if (readCursor(query) !== undefined) {
    return null;
  }
  if (rows.length < limit) {
    return skip + rows.length;
  }
  return count();
};

module.exports = {
  getPaging,
  getCursorPaging,
  readCursor,
  cursorCondition,
  totalOf,
};
