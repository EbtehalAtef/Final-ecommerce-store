const rateLimit = require("express-rate-limit");
const AppError = require("../utils/appError.util");

const skipInTests = () => process.env.NODE_ENV === "test";

const make = (skipSuccess) =>
  rateLimit({
    windowMs: 60 * 1000,
    limit: 10,
    standardHeaders: true,
    legacyHeaders: false,
    skipSuccessfulRequests: skipSuccess,
    skip: skipInTests,
    handler: (req, res, next) =>
      next(new AppError("too many tries, please wait a minute", 429)),
  });

const loginLimiter = make(true);
const signupLimiter = make(false);
const forgotLimiter = make(false);
const resetLimiter = make(false);
const refreshLimiter = make(true);
const trackLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  skip: skipInTests,
  handler: (req, res, next) =>
    next(new AppError("too many tries, please wait a minute", 429)),
});

const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 300,
  standardHeaders: true,
  legacyHeaders: false,
  skip: skipInTests,
  handler: (req, res, next) =>
    next(new AppError("too many requests, please wait a minute", 429)),
});

const uploadLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  skip: skipInTests,
  handler: (req, res, next) =>
    next(new AppError("too many uploads, please wait a minute", 429)),
});

const alertLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  skip: skipInTests,
  handler: (req, res, next) =>
    next(
      new AppError(
        "too many stock alerts from this address, please wait ten minutes",
        429,
      ),
    ),
});

module.exports = {
  trackLimiter,
  loginLimiter,
  refreshLimiter,
  signupLimiter,
  forgotLimiter,
  resetLimiter,
  apiLimiter,
  uploadLimiter,
  alertLimiter,
};
