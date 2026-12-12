const AppError = require("../utils/appError.util");

exports.authorize = (...allowedRoles) => {
  return (req, res, next) => {
    const myUser = req.user;
    if (!allowedRoles.includes(myUser.role)) {
      return next(new AppError("Access denied", 403));
    }
    next();
  };
};
