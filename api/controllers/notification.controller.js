const Notification = require("../models/notification.model");
const { getPaging } = require("../config/paging");
const AppError = require("../utils/appError.util");
const asyncError = require("../utils/catchAsync.util");
const Preference = require("../models/notificationpreference.model");

exports.getMyNotifications = asyncError(async (req, res) => {
  const user = String(req.user._id);
  const filter = { user };
  if (req.query.unread === "true") {
    filter.isRead = false;
  }
  const paging = getPaging(req.query, 10, 50);
  const total = await Notification.countDocuments(filter);
  const data = await Notification.find(filter)
    .sort("-createdAt _id")
    .skip(paging.skip)
    .limit(paging.limit);
  const unread = await Notification.countDocuments({ user, isRead: false });
  res
    .status(200)
    .json({
      message: "my notifications",
      data,
      page: paging.page,
      pages: Math.max(1, Math.ceil(total / paging.limit)),
      total,
      unread,
    });
});

exports.getUnreadCount = asyncError(async (req, res) => {
  const unread = await Notification.countDocuments({
    user: String(req.user._id),
    isRead: false,
  });
  res.status(200).json({ message: "unread notifications", data: { unread } });
});

exports.markRead = asyncError(async (req, res) => {
  if (
    typeof req.params.id !== "string" ||
    !/^[a-f0-9]{24}$/.test(req.params.id)
  ) {
    throw new AppError("notification not found", 404);
  }
  const mine = await Notification.findOneAndUpdate(
    { _id: req.params.id, user: String(req.user._id) },
    { isRead: true },
    { returnDocument: "after" },
  );
  if (!mine) {
    throw new AppError("notification not found", 404);
  }
  res.status(200).json({ message: "notification read", data: mine });
});

exports.markAllRead = asyncError(async (req, res) => {
  const done = await Notification.updateMany(
    { user: String(req.user._id), isRead: false },
    { isRead: true },
  );
  res
    .status(200)
    .json({
      message: "all notifications read",
      data: { changed: done.modifiedCount },
    });
});

exports.getPreferences = asyncError(async (req, res) => {
  const row = await Preference.findOne({ user: String(req.user._id) });
  res
    .status(200)
    .json({
      message: "notification preferences",
      data: row
        ? {
            inApp: row.inApp,
            email: row.email,
            orderUpdates: row.orderUpdates,
            promotions: row.promotions,
          }
        : { inApp: true, email: true, orderUpdates: true, promotions: false },
    });
});

exports.setPreferences = asyncError(async (req, res) => {
  const body = req.body || {};
  const changes = {};
  for (const key of ["inApp", "email", "orderUpdates", "promotions"]) {
    if (body[key] === undefined) {
      continue;
    }
    if (typeof body[key] !== "boolean") {
      throw new AppError(key + " must be true or false", 400);
    }
    changes[key] = body[key];
  }
  if (Object.keys(changes).length === 0) {
    throw new AppError("nothing to update", 400);
  }
  const row = await Preference.findOneAndUpdate(
    { user: String(req.user._id) },
    { $set: changes },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );
  res
    .status(200)
    .json({
      message: "preferences saved",
      data: {
        inApp: row.inApp,
        email: row.email,
        orderUpdates: row.orderUpdates,
        promotions: row.promotions,
      },
    });
});
