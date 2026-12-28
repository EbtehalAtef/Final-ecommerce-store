const crypto = require("crypto");
const User = require("../models/user.model");
const mail = require("../utils/mail.util");
const logger = require("../utils/logger.util");
const AppError = require("../utils/appError.util");

const hash = (value) =>
  crypto.createHash("sha256").update(String(value)).digest("hex");

const webUrl = () =>
  (
    String(process.env.WEB_URL || "").trim() ||
    String(process.env.ALLOWED_ORIGINS || "").split(",")[0] ||
    "http://localhost:4200"
  ).replace(/\/+$/, "");

const sendVerification = async (userId) => {
  const myUser = await User.findById(userId).select(
    "+verifyTokenHash name email emailVerifiedAt",
  );
  if (!myUser || myUser.emailVerifiedAt) {
    return { sent: false };
  }
  const token = crypto.randomBytes(24).toString("hex");
  myUser.verifyTokenHash = hash(token);
  myUser.verifyTokenExpires = new Date(Date.now() + 48 * 60 * 60 * 1000);
  await myUser.save();
  const link = `${webUrl()}/verify-email?token=${token}`;
  mail
    .sendMailWithRetry({
      to: myUser.email,
      subject: "Confirm your email",
      text:
        `Hello ${myUser.name || ""},\n\n` +
        `Open this link to confirm your email on our store:\n${link}\n\n` +
        `The link works for 48 hours. If you did not make an account, ignore this message.\n`,
    })
    .catch((err) => logger.error(`verify mail failed: ${err.message}`));
  return { sent: true };
};

const verify = async (token) => {
  const clean = String(token || "").trim();
  if (!/^[a-f0-9]{48}$/.test(clean)) {
    throw new AppError("this link is not valid", 400);
  }
  const myUser = await User.findOne({
    verifyTokenHash: hash(clean),
  }).select("+verifyTokenHash emailVerifiedAt verifyTokenExpires");
  if (!myUser) {
    throw new AppError("this link is not valid or it was already used", 400);
  }
  if (
    myUser.verifyTokenExpires &&
    myUser.verifyTokenExpires.getTime() < Date.now()
  ) {
    throw new AppError("this link has expired, ask for a new one", 400);
  }
  myUser.emailVerifiedAt = new Date();
  myUser.verifyTokenHash = "";
  myUser.verifyTokenExpires = null;
  await myUser.save();
  return { verified: true };
};

module.exports = { sendVerification, verify };
