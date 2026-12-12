const mongoose = require("mongoose");
const AppError = require("./appError.util");

const missing = (value) =>
  value === undefined || value === null || value === "";

const text = (value, label, { max = null, min = 1, message = null } = {}) => {
  if (typeof value !== "string" || !value.trim()) {
    throw new AppError(message || label + " is required", 400);
  }
  const clean = value.trim();
  if (clean.length < min) {
    throw new AppError(message || label + " is too short", 400);
  }
  if (max !== null && clean.length > max) {
    throw new AppError(
      message || label + " is too long (" + max + " letters at most)",
      400,
    );
  }
  return clean;
};

const optionalText = (value, label, { max = null, message = null } = {}) => {
  if (missing(value)) {
    return undefined;
  }
  return text(value, label, { max, message });
};

const number = (
  value,
  label,
  { min = null, max = null, decimals = null, message = null } = {},
) => {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new AppError(message || label + " must be a number", 400);
  }
  if (min !== null && value < min) {
    throw new AppError(message || label + " must be " + min + " or more", 400);
  }
  if (max !== null && value > max) {
    throw new AppError(message || label + " must be " + max + " or less", 400);
  }
  if (
    decimals !== null &&
    Math.abs(
      value * Math.pow(10, decimals) -
        Math.round(value * Math.pow(10, decimals)),
    ) > 1e-6
  ) {
    throw new AppError(
      message || label + " can have " + decimals + " decimals at most",
      400,
    );
  }
  return value;
};

const wholeNumber = (
  value,
  label,
  { min = null, max = null, message = null } = {},
) => {
  if (typeof value !== "number" || !Number.isInteger(value)) {
    throw new AppError(message || label + " must be a whole number", 400);
  }
  if (min !== null && value < min) {
    throw new AppError(message || label + " must be " + min + " or more", 400);
  }
  if (max !== null && value > max) {
    throw new AppError(message || label + " must be " + max + " or less", 400);
  }
  return value;
};

const PHONE_LOCAL = /^0?1[0125][0-9]{8}$/;
const PHONE_INTERNATIONAL = /^\+?[1-9][0-9]{7,14}$/;
const phoneProblem = (value) => {
  if (typeof value !== "string" || !value.trim()) {
    return "phone is required";
  }
  const clean = value.trim().replace(/[\s()-]/g, "");
  if (PHONE_LOCAL.test(clean) || PHONE_INTERNATIONAL.test(clean)) {
    return null;
  }
  return "phone must be an Egyptian number like 01012345678 or an international one like +201012345678";
};

const phone = (value, label, { required = true } = {}) => {
  if (
    value === undefined ||
    value === null ||
    (typeof value === "string" && !value.trim())
  ) {
    if (required) {
      throw new AppError(label + " is required", 400);
    }
    return undefined;
  }
  const problem = phoneProblem(value);
  if (problem) {
    throw new AppError(label + " " + problem.replace("phone ", ""), 400);
  }
  return value.trim();
};

const objectId = (value, label, { status = 404, message = null } = {}) => {
  if (typeof value !== "string" || !mongoose.isValidObjectId(value)) {
    throw new AppError(message || label + " not found", status);
  }
  return String(value);
};

const oneOf = (value, label, allowed, { message = null } = {}) => {
  if (!allowed.includes(value)) {
    throw new AppError(
      message || label + " must be one of: " + allowed.join(", "),
      400,
    );
  }
  return value;
};

const list = (value, label, { min = 1, message = null } = {}) => {
  if (!Array.isArray(value) || value.length < min) {
    throw new AppError(message || label + " must be a list", 400);
  }
  return value;
};

const flag = (value, label, { message = null } = {}) => {
  if (typeof value !== "boolean") {
    throw new AppError(message || label + " must be true or false", 400);
  }
  return value;
};

const idempotencyKey = (value) => {
  if (value === undefined || value === null) {
    return undefined;
  }
  if (typeof value !== "string" || !/^[A-Za-z0-9_-]{8,100}$/.test(value)) {
    throw new AppError(
      "Idempotency-Key must be 8 to 100 letters, numbers, - or _",
      400,
    );
  }
  return value;
};

const day = (value, label) => {
  const { cairoMidnight } = require("./cairoTime.util");
  const start = cairoMidnight(String(value));
  if (isNaN(start)) {
    throw new AppError(label + " must be a real date like 2026-12-31", 400);
  }
  return start;
};

module.exports = {
  phoneProblem,
  phone,
  missing,
  text,
  optionalText,
  number,
  wholeNumber,
  objectId,
  oneOf,
  list,
  flag,
  idempotencyKey,
  day,
};
