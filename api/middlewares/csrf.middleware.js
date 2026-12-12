const AppError = require("../utils/appError.util");

const allowedOrigins = () =>
  (process.env.ALLOWED_ORIGINS || "")
    .split(",")
    .map((s) => s.trim().replace(/\/+$/, ""))
    .filter((s) => s);
const carriesTheCookie = (req) =>
  /(^|;\s*)refresh_token=/.test(req.headers.cookie || "");

module.exports = (req, res, next) => {
  const sameSite = (process.env.COOKIE_SAMESITE || "lax").toLowerCase();
  if (
    sameSite !== "none" ||
    ["GET", "HEAD", "OPTIONS"].includes(req.method) ||
    !carriesTheCookie(req)
  ) {
    return next();
  }
  const where = req.get("Origin") || req.get("Referer") || "";
  const origin = where ? where.replace(/\/+$/, "") : "";
  if (
    allowedOrigins().some(
      (allowed) => origin === allowed || origin.startsWith(allowed + "/"),
    )
  ) {
    return next();
  }
  next(new AppError("this request must come from the store website", 403));
};
