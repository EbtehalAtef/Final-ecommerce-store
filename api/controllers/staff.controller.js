const User = require("../models/user.model");
const asyncError = require("../utils/catchAsync.util");
const AppError = require("../utils/appError.util");
const { PERMISSIONS } = require("../middlewares/role.middleware");
const { record } = require("../utils/audit.util");

const row = (u) => ({
  id: u._id,
  name: u.name,
  email: u.email,
  phone: u.phone || "",
  role: u.role,
  permissions: u.permissions || [],
  createdAt: u.createdAt,
});

const readPermissions = (raw) => {
  if (raw === undefined) {
    return [];
  }
  if (!Array.isArray(raw)) {
    throw new AppError("permissions must be a list", 400);
  }
  const clean = [];
  for (const item of raw) {
    const key = String(item || "").trim();
    if (!PERMISSIONS.includes(key)) {
      throw new AppError("unknown permission: " + key, 400);
    }
    if (!clean.includes(key)) {
      clean.push(key);
    }
  }
  return clean;
};

const countOwners = () => User.countDocuments({ role: "admin" });

exports.listStaff = asyncError(async (req, res) => {
  const staff = await User.find(
    { role: { $in: ["admin", "manager"] } },
    {
      name: true,
      email: true,
      phone: true,
      role: true,
      permissions: true,
      createdAt: true,
    },
  ).sort("role -createdAt");
  res.status(200).json({
    message: "staff list",
    data: staff.map(row),
    permissions: PERMISSIONS,
  });
});

exports.addStaff = asyncError(async (req, res) => {
  const { name, email, password } = req.body || {};
  const role = String((req.body && req.body.role) || "manager");
  if (!["manager", "admin"].includes(role)) {
    throw new AppError("role must be manager or admin", 400);
  }
  const cleanName = String(name || "").trim();
  if (!cleanName) {
    throw new AppError("write your name", 400);
  }
  const exists = await User.findOne({
    email: String(email || "")
      .trim()
      .toLowerCase(),
  });
  if (exists) {
    throw new AppError("this email is already used", 400);
  }
  const permissions =
    role === "admin" ? [] : readPermissions((req.body || {}).permissions);
  const made = await User.create({
    name: cleanName,
    email,
    password,
    role,
    permissions,
    emailVerifiedAt: new Date(),
  });
  await record(req.user, {
    action: "staff.add",
    entity: "user",
    entityId: made._id,
    entityName: made.name,
    note: role + " " + permissions.join(","),
  });
  res.status(201).json({ message: "staff added", data: row(made) });
});

exports.updateStaff = asyncError(async (req, res) => {
  const staff = await User.findById(req.params.id);
  if (!staff || !["admin", "manager"].includes(staff.role)) {
    throw new AppError("no staff member with this id", 404);
  }
  const changes = {};
  if (req.body && req.body.role !== undefined) {
    const role = String(req.body.role);
    if (!["manager", "admin"].includes(role)) {
      throw new AppError("role must be manager or admin", 400);
    }
    if (String(staff._id) === String(req.user._id) && role !== staff.role) {
      throw new AppError("you cannot change your own role", 400);
    }
    if (
      staff.role === "admin" &&
      role !== "admin" &&
      (await countOwners()) <= 1
    ) {
      throw new AppError("there must stay at least one full admin", 400);
    }
    changes.role = role;
    if (role === "admin") {
      changes.permissions = [];
    }
  }
  if (req.body && req.body.permissions !== undefined) {
    changes.permissions =
      (changes.role || staff.role) === "admin"
        ? []
        : readPermissions(req.body.permissions);
  }
  if (req.body && req.body.name !== undefined) {
    const cleanName = String(req.body.name || "").trim();
    if (!cleanName) {
      throw new AppError("write your name", 400);
    }
    changes.name = cleanName;
  }
  if (Object.keys(changes).length === 0) {
    throw new AppError("nothing to update", 400);
  }
  const updated = await User.findByIdAndUpdate(staff._id, changes, {
    returnDocument: "after",
    runValidators: true,
  });
  await record(req.user, {
    action: "staff.update",
    entity: "user",
    entityId: staff._id,
    entityName: staff.name,
    note: JSON.stringify(changes),
  });
  res.status(200).json({ message: "staff updated", data: row(updated) });
});

exports.deleteStaff = asyncError(async (req, res) => {
  const staff = await User.findById(req.params.id);
  if (!staff || !["admin", "manager"].includes(staff.role)) {
    throw new AppError("no staff member with this id", 404);
  }
  if (String(staff._id) === String(req.user._id)) {
    throw new AppError("you cannot remove your own account", 400);
  }
  if (staff.role === "admin" && (await countOwners()) <= 1) {
    throw new AppError("there must stay at least one full admin", 400);
  }
  await User.deleteOne({ _id: staff._id });
  await record(req.user, {
    action: "staff.remove",
    entity: "user",
    entityId: staff._id,
    entityName: staff.name,
    note: staff.email,
  });
  res.status(200).json({ message: "staff removed", data: { id: staff._id } });
});
