const PriceWatch = require("../models/pricewatch.model");
const Product = require("../models/product.model");
const User = require("../models/user.model");
const mail = require("../utils/mail.util");
const logger = require("../utils/logger.util");
const { notifyUser } = require("../utils/notify.util");
const AppError = require("../utils/appError.util");

const round2 = (n) => Math.round(n * 100) / 100;
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const watch = async (productId, body, user) => {
  const myProduct = await Product.findOne({
    _id: productId,
    isDeleted: false,
  }).select("name price slug");
  if (!myProduct) {
    throw new AppError("product not found", 404);
  }
  const email = String((body && body.email) || (user && user.email) || "")
    .trim()
    .toLowerCase();
  if (!user && !email) {
    throw new AppError(
      "write your email so we can tell you when the price drops",
      400,
    );
  }
  if (email && !emailPattern.test(email)) {
    throw new AppError("write a valid email address", 400);
  }
  const filter = user
    ? { product: String(myProduct._id), user: String(user._id) }
    : { product: String(myProduct._id), email };
  const update = {
    priceAtWatch: round2(myProduct.price),
    notifiedAt: null,
  };
  if (user) {
    update.user = String(user._id);
    update.email = email || String(user.email || "");
  } else {
    update.email = email;
  }
  await PriceWatch.updateOne(filter, update, { upsert: true });
  return {
    watching: true,
    product: myProduct.name,
    price: round2(myProduct.price),
  };
};

const unwatch = async (productId, user) => {
  if (!user) {
    throw new AppError("login to stop the price alert", 401);
  }
  const result = await PriceWatch.deleteOne({
    product: String(productId),
    user: String(user._id),
  });
  return { watching: false, removed: result.deletedCount > 0 };
};

const isWatching = async (productId, user) => {
  if (!user) {
    return false;
  }
  return !!(await PriceWatch.exists({
    product: String(productId),
    user: String(user._id),
  }));
};

const notifyDrop = async (productId, newPrice) => {
  const price = round2(newPrice);
  const rows = await PriceWatch.find({
    product: String(productId),
    notifiedAt: null,
    priceAtWatch: { $gt: price },
  }).limit(500);
  if (rows.length === 0) {
    return 0;
  }
  const myProduct = await Product.findById(productId).select("name slug price");
  if (!myProduct) {
    return 0;
  }
  let sent = 0;
  for (const row of rows) {
    if (row.user) {
      await notifyUser(row.user, {
        type: "PRICE_DROP",
        title: `The price of ${myProduct.name} is now ${price} EGP`,
        link: "/product/" + myProduct.slug,
      }).catch(() => {});
    }
    let email = row.email;
    if (!email && row.user) {
      const customer = await User.findById(row.user).select("email");
      email = customer ? customer.email : "";
    }
    if (email) {
      mail
        .sendMailWithRetry({
          to: email,
          subject: `The price of ${myProduct.name} dropped`,
          text: `Good news,\n\n${myProduct.name} is now ${price} EGP (it was ${round2(row.priceAtWatch)} EGP when you asked us to tell you).\n\nHave a look: /product/${myProduct.slug}\n`,
        })
        .catch(() => {});
    }
    row.notifiedAt = new Date();
    await row.save();
    sent++;
  }
  logger.info(`price drop told to ${sent} watchers of ${myProduct.name}`);
  return sent;
};

module.exports = { watch, unwatch, isWatching, notifyDrop };
