const User = require("../models/user.model");
const asyncError = require("../utils/catchAsync.util");
const AppError = require("../utils/appError.util");
const { getPaging } = require("../config/paging");

const safeUser = (u) => ({
  id: u._id,
  name: u.name,
  email: u.email,
  phone: u.phone,
  role: u.role,
  permissions: u.permissions || [],
  points: Number(u.points) || 0,
  referralCode: u.referralCode || "",
  emailVerified: !!u.emailVerifiedAt,
  newsletter: u.newsletter !== false,
});
const userRow = (u) => ({
  id: u._id,
  name: u.name,
  email: u.email,
  phone: u.phone,
  role: u.role,
  points: Number(u.points) || 0,
  createdAt: u.createdAt,
});

const readName = (raw) => {
  if (typeof raw !== "string") {
    throw new AppError("name must be text", 400);
  }
  const name = raw.trim().replace(/\s+/g, " ");
  if (!name) {
    throw new AppError("write your name", 400);
  }
  if (name.length > 80) {
    throw new AppError("the name is too long, 80 letters at most", 400);
  }
  return name;
};

const makeReferralCode = async (name) => {
  const crypto = require("crypto");
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const base = String(name || "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z]/g, "")
    .slice(0, 4);
  for (let i = 0; i < 6; i++) {
    const tail = Array.from(
      { length: 4 },
      () => alphabet[crypto.randomInt(alphabet.length)],
    ).join("");
    const code = (base || "FRIEND") + tail;
    if (!(await User.exists({ referralCode: code }))) {
      return code;
    }
  }
  return "FRIEND" + Date.now().toString(36).toUpperCase().slice(-6);
};

exports.addUser = (role) => {
  return asyncError(async (req, res) => {
    const { name, email, password } = req.body;
    const cleanName = readName(name);
    const data = {
      name: cleanName,
      email,
      password,
      role,
      referralCode: await makeReferralCode(cleanName),
    };
    const typed = String((req.body && req.body.referralCode) || "")
      .trim()
      .toUpperCase();
    if (typed && role === "user") {
      const friend = await User.findOne({ referralCode: typed }).select("_id");
      if (!friend) {
        throw new AppError("this referral code is not valid", 400);
      }
      data.referredBy = String(friend._id);
    }
    const myUser = await User.create(data);
    if (role === "user") {
      require("../services/verify.service")
        .sendVerification(myUser._id)
        .catch(() => {});
    }
    res.status(201).json({ message: "user added", data: safeUser(myUser) });
  });
};

exports.getAllUsers = asyncError(async (req, res) => {
  const paging = getPaging(req.query, 10, 50);
  const total = await User.countDocuments();
  const myUsers = await User.find(
    {},
    { name: true, email: true, phone: true, role: true, createdAt: true },
  )
    .sort("-createdAt _id")
    .skip(paging.skip)
    .limit(paging.limit);
  res.status(200).json({
    message: "users list",
    data: myUsers.map(userRow),
    page: paging.page,
    pages: Math.max(1, Math.ceil(total / paging.limit)),
    total,
  });
});

exports.getMe = async (req, res) => {
  if (req.user && !req.user.referralCode) {
    req.user.referralCode = await makeReferralCode(req.user.name);
    await User.updateOne(
      { _id: req.user._id },
      { referralCode: req.user.referralCode },
    );
  }
  res.status(200).json({ message: "my profile", data: safeUser(req.user) });
};

exports.updateMe = asyncError(async (req, res) => {
  const { name, phone } = req.body;
  const changes = {};
  if (name !== undefined) {
    changes.name = readName(name);
  }
  if (phone !== undefined) {
    if (typeof phone !== "string" || !phone.trim()) {
      throw new AppError("phone must be text", 400);
    }
    changes.phone = phone.trim();
  }
  if (Object.keys(changes).length === 0) {
    throw new AppError("nothing to update", 400);
  }
  const myUser = await User.findByIdAndUpdate(req.user._id, changes, {
    returnDocument: "after",
    runValidators: true,
  });
  res.status(200).json({ message: "profile updated", data: safeUser(myUser) });
});
