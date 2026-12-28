const Cart = require("../models/cart.model");
const User = require("../models/user.model");
const Order = require("../models/order.model");
const Setting = require("../models/setting.model");
const mail = require("../utils/mail.util");
const logger = require("../utils/logger.util");

const HOURS_KEY = "abandonedCartHours";
const DEFAULT_HOURS = 6;
const EVERY_MS = 2 * 60 * 60 * 1000;
const AGAIN_AFTER_MS = 3 * 24 * 60 * 60 * 1000;

const waitHours = async () => {
  const row = await Setting.findOne({ key: HOURS_KEY });
  const value = row ? Number(row.value) : DEFAULT_HOURS;
  return Number.isFinite(value) && value >= 1 && value <= 72
    ? value
    : DEFAULT_HOURS;
};

const checkOnce = async () => {
  const hours = await waitHours();
  const before = new Date(Date.now() - hours * 60 * 60 * 1000);
  const carts = await Cart.find({
    "items.0": { $exists: true },
    updatedAt: { $lte: before },
    $or: [
      { reminderSentAt: null },
      { reminderSentAt: { $lte: new Date(Date.now() - AGAIN_AFTER_MS) } },
    ],
  }).limit(100);
  let sent = 0;
  for (const cart of carts) {
    const active = (cart.items || []).filter((i) => !i.savedForLater);
    if (active.length === 0) {
      continue;
    }
    const customer = await User.findById(cart.user).select("name email");
    if (!customer || !customer.email) {
      continue;
    }
    const since = await Order.exists({
      user: String(cart.user),
      createdAt: { $gte: cart.updatedAt },
    });
    if (since) {
      cart.reminderSentAt = new Date();
      await cart.save();
      continue;
    }
    const lines = active
      .map((i) => `${i.quantity} x ${i.name || "a piece"} - ${i.price} EGP`)
      .join("\n");
    mail
      .sendMailWithRetry({
        to: customer.email,
        subject: "You left something in your bag",
        text:
          `Hello ${customer.name || ""},\n\n` +
          `The pieces you put in your bag are still waiting for you:\n\n${lines}\n\n` +
          `Finish the order here: /cart\n\n` +
          `If you already ordered, ignore this message.\n`,
      })
      .catch(() => {});
    cart.reminderSentAt = new Date();
    await cart.save();
    sent++;
  }
  if (sent > 0) {
    logger.info(`abandoned cart reminders sent to ${sent} customers`);
  }
  return { sent };
};

const start = () => {
  const first = setTimeout(
    () => {
      checkOnce().catch((err) =>
        logger.error(`abandoned cart check failed: ${err.message}`),
      );
    },
    5 * 60 * 1000,
  );
  if (first.unref) {
    first.unref();
  }
  const repeat = setInterval(() => {
    checkOnce().catch((err) =>
      logger.error(`abandoned cart check failed: ${err.message}`),
    );
  }, EVERY_MS);
  if (repeat.unref) {
    repeat.unref();
  }
};

module.exports = { start, checkOnce, waitHours, HOURS_KEY };
