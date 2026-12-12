const jwt = require("jsonwebtoken");
const User = require("../models/user.model");
const { isOpen } = require("../utils/session.util");
const AppError = require("../utils/appError.util");
const { verifyOptions } = require("../config/auth");

exports.authenticate = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith("Bearer ")) {
    return next(new AppError("no token provided", 401));
  }
  const token = authHeader.split(" ")[1];
  let decoded;
  try {
    decoded = jwt.verify(token, process.env.SECRET_KEY, verifyOptions());
  } catch (error) {
    return next(new AppError("invalid or expired token", 401));
  }
  if (!/^[a-f0-9]{24}$/.test(String(decoded.id || ""))) {
    return next(new AppError("invalid or expired token", 401));
  }
  let myUser;
  try {
    myUser = await User.findById(decoded.id);
  } catch (error) {
    return next(error);
  }
  if (!myUser) {
    return next(new AppError("invalid or expired token", 401));
  }
  if (
    myUser.passwordChangedAt &&
    decoded.iat < Math.floor(myUser.passwordChangedAt.getTime() / 1000)
  ) {
    return next(new AppError("invalid or expired token", 401));
  }
  if (!(await isOpen(decoded.sid, myUser._id))) {
    return next(new AppError("invalid or expired token", 401));
  }
  req.user = myUser;
  req.sessionId = decoded.sid;
  next();
};
