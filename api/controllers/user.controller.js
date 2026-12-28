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
  points: Number(u.points) || 0,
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

exports.addUser = (role) => {
  return asyncError(async (req, res) => {
    const { name, email, password } = req.body;
    const myUser = await User.create({
      name: readName(name),
      email,
      password,
      role,
    });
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
