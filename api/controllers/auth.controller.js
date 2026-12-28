const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const mail = require("../utils/mail.util");
const logger = require("../utils/logger.util");
const User = require("../models/user.model");
const Session = require("../models/session.model");
const sessions = require("../utils/session.util");
const AppError = require("../utils/appError.util");
const asyncError = require("../utils/catchAsync.util");
const { signOptions } = require("../config/auth");

const signToken = (user, sid) => {
  return jwt.sign(
    { id: user._id, name: user.name, role: user.role, sid: String(sid) },
    process.env.SECRET_KEY,
    signOptions(),
  );
};

exports.login = asyncError(async (req, res) => {
  const { email, password } = req.body;
  if (typeof email !== "string" || typeof password !== "string") {
    throw new AppError("email and password must be text", 400);
  }
  const myUser = await User.findOne({
    email: email.toLowerCase().trim(),
  }).select("+password");
  if (!myUser) {
    throw new AppError("email or password is not correct", 401);
  }
  const isCorrect = await myUser.isCorrectPassword(password);
  if (!isCorrect) {
    throw new AppError("email or password is not correct", 401);
  }
  const { session, refreshToken, expiresAt } = await sessions.create(
    myUser,
    req,
  );
  sessions.setCookie(res, refreshToken, expiresAt);
  const token = signToken(myUser, session._id);
  res.status(200).json({ message: "access token", data: token });
});

exports.refresh = asyncError(async (req, res) => {
  const cookie = sessions.readCookie(req);
  if (!cookie) {
    return res.status(200).json({ message: "no session", data: null });
  }
  const result = await sessions.rotate(cookie);
  const myUser = result ? await User.findById(result.session.user) : null;
  if (!result || !myUser) {
    sessions.clearCookie(res);
    throw new AppError("session is not valid, login again", 401);
  }
  if (
    myUser.passwordChangedAt &&
    result.session.createdAt < myUser.passwordChangedAt
  ) {
    await Session.deleteOne({ _id: result.session._id });
    sessions.clearCookie(res);
    throw new AppError("session is not valid, login again", 401);
  }
  if (result.refreshToken) {
    sessions.setCookie(res, result.refreshToken, result.session.expiresAt);
  }
  res.status(200).json({
    message: "access token",
    data: signToken(myUser, result.session._id),
  });
});

exports.logout = asyncError(async (req, res) => {
  const p = sessions.parse(sessions.readCookie(req));
  if (p) {
    const found = await Session.findById(p.id);
    const h = sessions.hash(p.secret);
    if (found) {
      const inGrace =
        h === found.previousHash &&
        found.rotatedAt &&
        Date.now() - found.rotatedAt.getTime() <= sessions.GRACE_MS;
      if (h === found.tokenHash || inGrace) {
        await Session.deleteOne({ _id: found._id });
      }
    }
  }
  sessions.clearCookie(res);
  res.status(200).json({ message: "logged out" });
});

exports.logoutAll = asyncError(async (req, res) => {
  await Session.deleteMany({ user: String(req.user._id) });
  sessions.clearCookie(res);
  res.status(200).json({ message: "logged out from all devices" });
});

exports.mySessions = asyncError(async (req, res) => {
  const list = await Session.find({
    user: String(req.user._id),
    expiresAt: { $gt: new Date() },
  }).sort("-lastUsedAt");
  res.status(200).json({
    message: "my sessions",
    data: list.map((s) => ({
      id: s._id,
      device: s.device,
      createdAt: s.createdAt,
      lastUsedAt: s.lastUsedAt,
      expiresAt: s.expiresAt,
      current: String(s._id) === req.sessionId,
    })),
  });
});

exports.closeSession = asyncError(async (req, res) => {
  if (!/^[a-f0-9]{24}$/.test(req.params.id)) {
    throw new AppError("session not found", 404);
  }
  const r = await Session.deleteOne({
    _id: req.params.id,
    user: String(req.user._id),
  });
  if (r.deletedCount !== 1) {
    throw new AppError("session not found", 404);
  }
  res.status(200).json({ message: "session closed" });
});

const hashToken = (token) =>
  crypto.createHash("sha256").update(token).digest("hex");
const TOKEN_MINUTES = 30;
const REQUEST_GAP_SECONDS = 60;
const sameAnswer = {
  message: "if this email has an account, we sent a link to reset the password",
};

exports.forgotPassword = asyncError(async (req, res) => {
  const { email } = req.body;
  if (typeof email !== "string" || !email.trim()) {
    throw new AppError("email is required (text)", 400);
  }
  const myUser = await User.findOne({
    email: email.toLowerCase().trim(),
  }).select("+resetRequestedAt");
  res.status(200).json(sameAnswer);
  if (!myUser) {
    return;
  }
  if (
    myUser.resetRequestedAt &&
    Date.now() - myUser.resetRequestedAt.getTime() < REQUEST_GAP_SECONDS * 1000
  ) {
    return;
  }
  try {
    const token = crypto.randomBytes(32).toString("hex");
    await User.updateOne(
      { _id: myUser._id },
      {
        resetTokenHash: hashToken(token),
        resetTokenExpires: new Date(Date.now() + TOKEN_MINUTES * 60 * 1000),
        resetRequestedAt: new Date(),
      },
    );
    const base = (
      process.env.FRONTEND_URL ||
      (process.env.ALLOWED_ORIGINS || "").split(",")[0] ||
      ""
    )
      .trim()
      .replace(/\/+$/, "");
    const link = `${base}/reset-password?token=${token}`;
    await mail.sendMailWithRetry({
      to: myUser.email,
      subject: "Reset your password",
      text: `Hello ${myUser.name},\n\nOpen this link to choose a new password. It works once and for ${TOKEN_MINUTES} minutes:\n${link}\n\nIf you did not ask for this, ignore this email. Your password is not changed.`,
    });
  } catch (err) {
    logger.error(`reset mail failed: ${err.message}`);
  }
});

exports.resetPassword = asyncError(async (req, res) => {
  const { token, password } = req.body;
  if (
    typeof token !== "string" ||
    !/^[a-f0-9]{64}$/.test(token) ||
    typeof password !== "string"
  ) {
    throw new AppError(
      "the reset link is not valid or expired, ask for a new one",
      400,
    );
  }
  const hash = hashToken(token);
  const myUser = await User.findOne({
    resetTokenHash: hash,
    resetTokenExpires: { $gt: new Date() },
  }).select("+resetTokenHash +resetTokenExpires");
  if (!myUser) {
    throw new AppError(
      "the reset link is not valid or expired, ask for a new one",
      400,
    );
  }
  myUser.password = password;
  try {
    await myUser.validate(["password"]);
  } catch (problem) {
    throw new AppError(
      problem.errors?.password?.message || "password is not valid",
      400,
    );
  }
  try {
    await mongoose.connection.transaction(async (session) => {
      const used = await User.updateOne(
        {
          _id: myUser._id,
          resetTokenHash: hash,
          resetTokenExpires: { $gt: new Date() },
        },
        { $unset: { resetTokenHash: "", resetTokenExpires: "" } },
        { session },
      );
      if (used.matchedCount !== 1) {
        throw new AppError(
          "the reset link is not valid or expired, ask for a new one",
          400,
        );
      }
      myUser.passwordChangedAt = new Date();
      myUser.resetTokenHash = undefined;
      myUser.resetTokenExpires = undefined;
      await myUser.save({ session });
      await Session.deleteMany({ user: String(myUser._id) }, { session });
    });
  } catch (err) {
    if (err && err.codeName === "WriteConflict") {
      throw new AppError(
        "the reset link is not valid or expired, ask for a new one",
        400,
      );
    }
    throw err;
  }
  try {
    await mail.sendMailWithRetry({
      to: myUser.email,
      subject: "Your password was changed",
      text: `Hello ${myUser.name},\n\nThe password of your account was changed just now, and every device was logged out.\nIf it was not you, write to the store at once.\n`,
    });
  } catch (err) {
    logger.error(`password changed mail failed: ${err.message}`);
  }
  res.status(200).json({ message: "password changed, you can login now" });
});

exports.verifyEmail = asyncError(async (req, res) => {
  const verifyService = require("../services/verify.service");
  const data = await verifyService.verify(
    (req.body && req.body.token) || req.query.token,
  );
  res.status(200).json({ message: "email confirmed", data });
});

exports.resendVerification = asyncError(async (req, res) => {
  const verifyService = require("../services/verify.service");
  const data = await verifyService.sendVerification(req.user._id);
  res.status(200).json({
    message: data.sent
      ? "we sent the link again"
      : "this email is already confirmed",
    data,
  });
});
