const AppError = require("../utils/appError.util");

// What a staff member is allowed to open. The owner (role "admin") always
// passes; a staff account (role "manager") passes only the areas it was given.
const PERMISSIONS = [
  "orders",
  "products",
  "customers",
  "marketing",
  "content",
  "settings",
  "reports",
];

exports.PERMISSIONS = PERMISSIONS;

exports.authorize = (...allowedRoles) => {
  return (req, res, next) => {
    const myUser = req.user;
    if (!allowedRoles.includes(myUser.role)) {
      return next(new AppError("Access denied", 403));
    }
    next();
  };
};

exports.requirePermission = (...needed) => {
  return (req, res, next) => {
    const myUser = req.user;
    if (myUser.role === "admin") {
      return next();
    }
    if (myUser.role !== "manager") {
      return next(new AppError("Access denied", 403));
    }
    const mine = myUser.permissions || [];
    if (!needed.some((p) => mine.includes(p))) {
      return next(new AppError("Access denied", 403));
    }
    next();
  };
};

exports.isStaff = (req, res, next) => {
  if (req.user.role !== "admin" && req.user.role !== "manager") {
    return next(new AppError("Access denied", 403));
  }
  next();
};
