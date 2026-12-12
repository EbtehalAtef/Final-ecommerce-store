const Notification = require("../models/notification.model");
const User = require("../models/user.model");
const logger = require("./logger.util");
const Preference = require("../models/notificationpreference.model");

const wantsInApp = async (userId, type) => {
  try {
    const row = await Preference.findOne({ user: String(userId) });
    if (!row) {
      return true;
    }
    if (!row.inApp) {
      return false;
    }
    if (type === "ORDER_STATUS" || type === "BACK_IN_STOCK") {
      return row.orderUpdates;
    }
    if (type === "PROMOTION") {
      return row.promotions;
    }
    return true;
  } catch (err) {
    return true;
  }
};

const wantsEmail = async (userId, type) => {
  try {
    const row = await Preference.findOne({ user: String(userId) });
    if (!row) {
      return true;
    }
    if (!row.email) {
      return false;
    }
    if (type === "ORDER_STATUS" || type === "BACK_IN_STOCK") {
      return row.orderUpdates;
    }
    if (type === "PROMOTION") {
      return row.promotions;
    }
    return true;
  } catch (err) {
    return true;
  }
};

exports.wantsEmail = wantsEmail;

exports.sendUserMail = async ({ userId, type, to, subject, text }) => {
  const mail = require("./mail.util");
  let allowed = true;
  try {
    allowed = await wantsEmail(userId, type);
  } catch (err) {
    allowed = true;
  }
  if (!allowed) {
    logger.info("email not sent (the customer turned email off): " + type);
    return { sent: false, skipped: true };
  }
  return mail.sendMailWithRetry({ to, subject, text });
};

exports.notifyUser = async (userId, { type, title, body, link }) => {
  try {
    if (!(await wantsInApp(userId, type))) {
      return;
    }
    await Notification.create({
      user: String(userId),
      type,
      title,
      body: body || "",
      link: link || "",
    });
  } catch (err) {
    logger.error(`notification failed: ${err.message}`);
  }
};

exports.notifyAdmins = async ({ type, title, body, link }) => {
  try {
    const admins = await User.find({ role: "admin" }).select("_id");
    if (admins.length === 0) {
      return;
    }
    await Notification.insertMany(
      admins.map((a) => ({
        user: String(a._id),
        type,
        title,
        body: body || "",
        link: link || "",
      })),
    );
  } catch (err) {
    logger.error(`notification failed: ${err.message}`);
  }
};
