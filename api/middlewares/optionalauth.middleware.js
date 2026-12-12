const jwt = require("jsonwebtoken");
const User = require("../models/user.model");
const { isOpen } = require("../utils/session.util");
const { verifyOptions } = require("../config/auth");

exports.optionalAuth = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith("Bearer ")) {
    return next();
  }
  try {
    const decoded = jwt.verify(
      authHeader.split(" ")[1],
      process.env.SECRET_KEY,
      verifyOptions(),
    );
    const myUser = await User.findById(decoded.id);
    if (
      myUser &&
      !(
        myUser.passwordChangedAt &&
        decoded.iat < Math.floor(myUser.passwordChangedAt.getTime() / 1000)
      ) &&
      (await isOpen(decoded.sid, myUser._id))
    ) {
      req.user = myUser;
    }
  } catch (error) {}
  next();
};
