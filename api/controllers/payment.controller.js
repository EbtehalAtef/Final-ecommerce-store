const Order = require("../models/order.model");
const User = require("../models/user.model");
const AppError = require("../utils/appError.util");
const asyncError = require("../utils/catchAsync.util");
const logger = require("../utils/logger.util");
const { paymob, cardEnabled } = require("../config/payment");
const paymobService = require("../services/paymob.service");
const { record } = require("../utils/audit.util");
const wallet = require("../config/wallet");

exports.getConfig = asyncError(async (req, res) => {
  const settings = paymob();
  const walletNumbers = await wallet.getWallet();
  res.status(200).json({
    message: "payment methods",
    data: {
      card: settings.enabled,
      mode: settings.mode,
      cashOnDelivery: true,
      wallet: {
        enabled: !!(walletNumbers.vodafone || walletNumbers.instapay),
        vodafone: walletNumbers.vodafone,
        instapay: walletNumbers.instapay,
        note: walletNumbers.note,
      },
    },
  });
});

exports.startPayment = asyncError(async (req, res) => {
  if (!cardEnabled()) {
    throw new AppError("card payment is not enabled on this store", 400);
  }
  const orderId = req.body.orderId;
  const myOrder = await Order.findOne({
    _id: orderId,
    user: String(req.user._id),
  });
  if (!myOrder) {
    throw new AppError("order not found", 404);
  }
  if (!myOrder.payment || myOrder.payment.method !== "card") {
    throw new AppError("this order is paid on delivery, not by card", 400);
  }
  if (myOrder.payment.status === "paid") {
    throw new AppError("this order is already paid", 400);
  }
  if (myOrder.status !== "Pending" && myOrder.status !== "Preparing") {
    throw new AppError("this order can not be paid anymore", 400);
  }
  const buyer = await User.findById(myOrder.user);
  try {
    const payment = await paymobService.createPayment({
      order: myOrder,
      user: buyer || req.user,
      total: myOrder.total,
    });
    myOrder.payment.reference = payment.paymobOrderId;
    myOrder.payment.mode = payment.mode;
    myOrder.payment.status = "pending";
    myOrder.payment.lastError = "";
    await myOrder.save();
    res.status(200).json({
      message: "payment page ready",
      data: { paymentUrl: payment.iframeUrl, mode: payment.mode },
    });
  } catch (err) {
    myOrder.payment.status = "failed";
    myOrder.payment.lastError = String(err.message || "paymob failed").slice(
      0,
      200,
    );
    await myOrder.save();
    throw err;
  }
});

const markPaid = async (myOrder, transaction) => {
  myOrder.payment.status = "paid";
  myOrder.payment.paidAt = new Date();
  myOrder.payment.reference = String(
    transaction.id || myOrder.payment.reference,
  );
  myOrder.payment.lastError = "";
  await myOrder.save();
};

exports.callback = asyncError(async (req, res) => {
  const body = req.body || {};
  const transaction = body.obj || body;
  const hmac = body.hmac || (req.query && req.query.hmac) || "";
  if (!paymobService.hmacOk(transaction, hmac)) {
    logger.error("paymob callback refused: the hmac did not match");
    res.status(401).json({ message: "the signature is not correct" });
    return;
  }
  const merchantOrderId =
    (transaction.order && transaction.order.merchant_order_id) || "";
  const myOrder = merchantOrderId
    ? await Order.findById(merchantOrderId)
    : await Order.findOne({
        "payment.reference": String(transaction.order && transaction.order.id),
      });
  if (!myOrder) {
    logger.error(
      "paymob callback for an order that is not here: " + merchantOrderId,
    );
    res.status(404).json({ message: "order not found" });
    return;
  }
  const success =
    transaction.success === true ||
    transaction.success === "true" ||
    transaction.success === 1;
  if (success) {
    if (myOrder.payment.status !== "paid") {
      await markPaid(myOrder, transaction);
      await record(
        { _id: "paymob", name: "Paymob", role: "admin" },
        {
          action: "ORDER_PAID",
          entity: "Order",
          entityId: myOrder._id,
          entityName: String(myOrder._id).slice(-6),
          to: "card payment " + myOrder.payment.reference,
        },
      );
    }
  } else {
    myOrder.payment.status = "failed";
    myOrder.payment.lastError = String(
      transaction.data_message || "the payment did not go through",
    ).slice(0, 200);
    await myOrder.save();
  }
  res.status(200).json({ message: "noted" });
});

exports.returnPage = asyncError(async (req, res) => {
  const settings = paymob();
  const success = String(req.query.success || "") === "true";
  const back =
    settings.webUrl + "/orders?payment=" + (success ? "done" : "failed");
  res.redirect(302, back);
});
