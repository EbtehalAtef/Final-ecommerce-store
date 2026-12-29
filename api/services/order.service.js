const mongoose = require("mongoose");
const crypto = require("crypto");
const Order = require("../models/order.model");
const minOrderConfig = require("../config/minorder");
const Cart = require("../models/cart.model");
const Product = require("../models/product.model");
const Return = require("../models/return.model");
const Refund = require("../models/refund.model");
const Address = require("../models/address.model");
const User = require("../models/user.model");
const Movement = require("../models/inventory.model");
const {
  getPaging,
  getCursorPaging,
  readCursor,
  cursorCondition,
  totalOf,
} = require("../config/paging");
const { cairoMidnight } = require("../utils/cairoTime.util");
const { record } = require("../utils/audit.util");
const logger = require("../utils/logger.util");
const mail = require("../utils/mail.util");
const { notifyUser, notifyAdmins } = require("../utils/notify.util");
const { getCurrentSeason, isInSeason } = require("../config/season");
const AppError = require("../utils/appError.util");
const { hiddenCategoryIds } = require("../utils/categoryTree.util");
const { formatAddress } = require("../utils/addressFormat.util");
const cache = require("../utils/memoryCache");
const { getTaxRate, calcPrice, splitMoney } = require("../config/tax");
const couponService = require("./coupon.service");
const { canMove, allowedNext } = require("../utils/orderTransitions.util");
const v = require("../utils/validate.util");
const variantsUtil = require("../utils/variants.util");
const paymob = require("./paymob.service");
const shippingConfig = require("../config/shipping");
const loyaltyConfig = require("../config/loyalty");
const giftCardService = require("./giftcard.service");
const { paymob: paymobSettings, cardEnabled } = require("../config/payment");

const round2 = (n) => Math.round(n * 100) / 100;
const shortId = (id) => String(id).slice(-6);
const etaDate = (days) => {
  const n = Number(days);
  if (!Number.isFinite(n) || n < 0) {
    return null;
  }
  const d = new Date();
  d.setDate(d.getDate() + Math.round(n));
  return d;
};

const stopCheckout = (status, message, data) => {
  const err = new AppError(message, status);
  err.data = data;
  return err;
};

const fingerprintOf = (rows, address, phoneNumber, total) => {
  const pieces = rows
    .map((r) => ({
      p: String(r.productId),
      v: String(r.variantId || ""),
      q: Number(r.quantity),
      pr: Math.round(Number(r.price) * 100),
    }))
    .sort((a, b) => (a.p < b.p ? -1 : 1));
  return crypto
    .createHash("sha256")
    .update(
      JSON.stringify({
        pieces,
        address: String(address),
        phone: String(phoneNumber),
        total: Math.round(Number(total) * 100),
      }),
    )
    .digest("hex");
};

const readNote = (body) => {
  const note = String((body && body.note) || "")
    .trim()
    .replace(/\s+/g, " ");
  if (note.length > 300) {
    throw stopCheckout(400, "the note is too long, 300 letters at most");
  }
  return note;
};

const readGiftMessage = (body) => {
  const text = String((body && body.giftMessage) || "")
    .trim()
    .replace(/\s+/g, " ");
  if (text.length > 200) {
    throw stopCheckout(
      400,
      "the gift message is too long, 200 letters at most",
    );
  }
  return text;
};

const readCheckout = (body, rawKey) => {
  const { addressId, phone, expectedTotal } = body;
  const paymentMethod =
    body.paymentMethod === undefined || body.paymentMethod === ""
      ? "cod"
      : String(body.paymentMethod).toLowerCase();
  if (!["cod", "card", "wallet"].includes(paymentMethod)) {
    throw stopCheckout(400, "paymentMethod must be cod, card or wallet");
  }
  let walletType = "";
  let walletReference = "";
  if (paymentMethod === "wallet") {
    walletType = String(body.walletType || "")
      .trim()
      .toLowerCase();
    if (!["vodafone", "instapay"].includes(walletType)) {
      throw stopCheckout(
        400,
        "choose how you sent the money: vodafone or instapay",
      );
    }
    walletReference = String(body.walletReference || "").trim();
    if (walletReference.length < 4 || walletReference.length > 40) {
      throw stopCheckout(
        400,
        "write the transfer reference or the number you sent from (4 to 40 letters or digits)",
      );
    }
    if (!/^[\p{L}\p{N} ._-]+$/u.test(walletReference)) {
      throw stopCheckout(
        400,
        "the transfer reference has letters that are not allowed",
      );
    }
  }
  if (paymentMethod === "card" && !cardEnabled()) {
    throw stopCheckout(
      400,
      "card payment is not enabled on this store, choose cash on delivery",
    );
  }
  if (phone !== undefined && phone !== null && typeof phone !== "string") {
    throw stopCheckout(400, "phone must be text (string), not a number");
  }
  if (typeof expectedTotal !== "number" || isNaN(expectedTotal)) {
    throw stopCheckout(
      400,
      "expectedTotal (the total the customer saw) is required",
    );
  }
  if (!mongoose.isValidObjectId(addressId)) {
    throw stopCheckout(404, "address not found");
  }
  if (typeof phone === "string" && phone.trim() !== "") {
    const problem = v.phoneProblem(phone);
    if (problem) {
      throw stopCheckout(400, problem);
    }
  }
  return {
    addressId: String(addressId),
    phone,
    expectedTotal,
    paymentMethod,
    walletType,
    walletReference,
    key: v.idempotencyKey(rawKey),
  };
};

const currentRows = async (cart, { session } = {}) => {
  const ids = cart.items
    .map((i) => i.productId)
    .filter((id) => mongoose.isValidObjectId(id));
  const found =
    ids.length > 0
      ? await Product.find({ _id: { $in: ids } }).session(session || null)
      : [];
  const byId = new Map(found.map((p) => [String(p._id), p]));
  return cart.items.map((row) => ({
    productId: row.productId,
    variantId: String(row.variantId || ""),
    quantity: row.quantity,
    price: byId.has(String(row.productId))
      ? byId.get(String(row.productId)).price
      : 0,
  }));
};

const sendOrderCreatedMail = async (myOrder, customer) => {
  if (!customer || !customer.email) {
    return;
  }
  const lines = myOrder.items.map(
    (i) =>
      `${i.quantity} x ${i.name} - ${round2(Number(i.lineTotal) || Number(i.price) * Number(i.quantity))} EGP`,
  );
  const text =
    `Hello ${customer.name || ""},\n\nThank you, your order ${shortId(myOrder._id)} is with us.\n\n` +
    lines.join("\n") +
    `\n\nSubtotal: ${myOrder.subtotal} EGP\nTax: ${myOrder.tax} EGP\nShipping: ${myOrder.shippingFee || 0} EGP\nTotal: ${myOrder.total} EGP\n\n` +
    (myOrder.estimatedDeliveryTo
      ? `We expect to deliver it by ${new Date(myOrder.estimatedDeliveryTo).toLocaleDateString("en-GB")}.\n\n`
      : "") +
    `We will send it to: ${myOrder.addressText}\nPhone: ${myOrder.phoneSnapshot}\n\n` +
    `You can follow the order in "My Orders" on our website. We will write to you again when the status changes.\n`;
  try {
    await mail.sendMailWithRetry({
      to: customer.email,
      subject: `Your order ${shortId(myOrder._id)} is confirmed`,
      text,
    });
  } catch (err) {
    logger.error(`order confirmation email failed: ${err.message}`);
  }
};

// A guest has no account, so the order number and the phone on the order are
// the only things they can give us. Nothing private comes back.
const digitsOf = (value) => String(value || "").replace(/\D/g, "");

const oneOrderForStaff = async ({ orderId }) => {
  if (!mongoose.isValidObjectId(orderId)) {
    throw new AppError("order not found", 404);
  }
  const myOrder = await Order.findById(orderId);
  if (!myOrder) {
    throw new AppError("order not found", 404);
  }
  return myOrder;
};

const trackOrder = async ({ code, phone }) => {
  const cleanCode = String(code || "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
  const cleanPhone = digitsOf(phone);
  if (cleanCode.length < 4) {
    throw new AppError("write the order number", 400);
  }
  if (cleanPhone.length < 6) {
    throw new AppError("write the phone number you ordered with", 400);
  }
  const found = await Order.findOne({
    $or: [
      { code: cleanCode },
      ...(/^[a-fA-F0-9]{24}$/.test(cleanCode)
        ? [{ _id: cleanCode.toLowerCase() }]
        : []),
    ],
  });
  if (!found || digitsOf(found.phoneSnapshot) !== cleanPhone) {
    throw new AppError(
      "no order with this number and this phone. Check them and try again",
      404,
    );
  }
  return {
    code: found.code || shortId(found._id),
    status: found.status,
    createdAt: found.createdAt,
    itemsCount: (found.items || []).reduce(
      (sum, item) => sum + Number(item.quantity || 0),
      0,
    ),
    total: found.total,
    payment: {
      method: found.payment ? found.payment.method : "cod",
      status: found.payment ? found.payment.status : "cod",
    },
    shipping: {
      company: found.shipping ? found.shipping.company : "",
      trackingNumber: found.shipping ? found.shipping.trackingNumber : "",
      status: found.shipping ? found.shipping.status : "",
    },
    estimatedDeliveryFrom: found.estimatedDeliveryFrom || null,
    estimatedDeliveryTo: found.estimatedDeliveryTo || null,
    history: (found.statusHistory || []).map((row) => ({
      status: row.to,
      at: row.at,
    })),
  };
};

// "please change the size / the address" before the parcel leaves.
const requestChange = async ({ userId, orderId, body }) => {
  if (!mongoose.isValidObjectId(orderId)) {
    throw new AppError("order not found", 404);
  }
  const kind = String((body && body.kind) || "other")
    .trim()
    .toLowerCase();
  if (!["address", "size", "other"].includes(kind)) {
    throw new AppError("kind must be address, size or other", 400);
  }
  const text = String((body && body.text) || "")
    .trim()
    .replace(/\s+/g, " ");
  if (text.length < 3 || text.length > 300) {
    throw new AppError("write what you want changed (3 to 300 letters)", 400);
  }
  const myOrder = await Order.findOne({ _id: orderId, user: String(userId) });
  if (!myOrder) {
    throw new AppError("order not found", 404);
  }
  if (
    myOrder.everShipped ||
    ["Shipped", "Delivered"].includes(myOrder.status)
  ) {
    throw new AppError(
      "this order already left the store, so it can not be changed. Contact the store",
      400,
    );
  }
  const waiting = (myOrder.changeRequests || []).filter(
    (row) => row.status === "pending",
  );
  if (waiting.length >= 3) {
    throw new AppError(
      "there are already requests waiting for the store on this order",
      400,
    );
  }
  myOrder.changeRequests.push({ kind, text });
  await myOrder.save();
  notifyAdmins({
    type: "ORDER_CHANGE",
    title: `Change request on order ${shortId(myOrder._id)}`,
    link: "/admin/orders",
  }).catch(() => {});
  return myOrder;
};

const answerChange = async ({ admin, orderId, requestId, body }) => {
  if (
    !mongoose.isValidObjectId(orderId) ||
    !mongoose.isValidObjectId(requestId)
  ) {
    throw new AppError("order not found", 404);
  }
  const myOrder = await Order.findById(orderId);
  if (!myOrder) {
    throw new AppError("order not found", 404);
  }
  const request = (myOrder.changeRequests || []).find(
    (row) => String(row._id) === String(requestId),
  );
  if (!request) {
    throw new AppError("no such request on this order", 404);
  }
  if (request.status !== "pending") {
    throw new AppError("this request was already answered", 400);
  }
  const status = String((body && body.status) || "").toLowerCase();
  if (!["accepted", "refused"].includes(status)) {
    throw new AppError("status must be accepted or refused", 400);
  }
  const answer = String((body && body.answer) || "")
    .trim()
    .slice(0, 200);
  request.status = status;
  request.answer = answer;
  request.answeredAt = new Date();
  await myOrder.save();
  if (myOrder.user) {
    notifyUser(myOrder.user, {
      type: "ORDER_STATUS",
      title:
        status === "accepted"
          ? `Your change on order ${shortId(myOrder._id)} is agreed`
          : `The store could not do the change on order ${shortId(myOrder._id)}`,
      link: "/orders",
    }).catch(() => {});
  }
  await record(
    { id: admin.id, name: admin.name },
    {
      action: "ORDER_CHANGE_ANSWERED",
      entity: "Order",
      entityId: myOrder._id,
      entityName: shortId(myOrder._id),
      to: status,
      note: answer,
    },
  );
  return myOrder;
};

const checkout = async ({ user, body, key }) => {
  const userId = String(user._id);
  const {
    addressId,
    phone,
    expectedTotal,
    paymentMethod,
    walletType,
    walletReference,
  } = readCheckout(body, key);
  const couponCode =
    typeof body.couponCode === "string" ? body.couponCode.trim() : "";
  let myOrder;
  let repeated = false;
  try {
    await mongoose.connection.transaction(async (session) => {
      repeated = false;
      if (key) {
        const before = await Order.findOne({
          user: userId,
          idempotencyKey: key,
        }).session(session);
        if (before) {
          if (String(before.addressId) !== String(addressId)) {
            throw stopCheckout(
              409,
              "this checkout key was already used with another address, start the checkout again",
            );
          }
          if (
            Math.round(Number(expectedTotal) * 100) !==
            Math.round(Number(before.total) * 100)
          ) {
            throw stopCheckout(
              409,
              "this checkout key was already used with another total, start the checkout again",
            );
          }
          const cartNow = await Cart.findOne({ user: userId }).session(session);
          if (
            cartNow &&
            cartNow.items.length > 0 &&
            before.idempotencyFingerprint
          ) {
            const rows = await currentRows(cartNow, { session });
            const addressNow = await Address.findOne({
              _id: addressId,
              user: userId,
            }).session(session);
            const phoneNow =
              (typeof phone === "string" && phone.trim()) ||
              (addressNow && addressNow.phone) ||
              user.phone ||
              before.phoneSnapshot;
            const nowFingerprint = fingerprintOf(
              rows,
              addressId,
              phoneNow,
              before.total,
            );
            if (nowFingerprint !== before.idempotencyFingerprint) {
              throw stopCheckout(
                409,
                "this checkout key was already used with another cart, start the checkout again",
              );
            }
          }
          myOrder = before;
          repeated = true;
          return;
        }
      }
      const sales = [];
      const myAddress = await Address.findOne({
        _id: addressId,
        user: userId,
      }).session(session);
      if (!myAddress) {
        throw stopCheckout(404, "address not found");
      }
      const usedPhone =
        (typeof phone === "string" && phone.trim()) ||
        myAddress.phone ||
        user.phone;
      if (!usedPhone) {
        throw stopCheckout(400, "phone number is required");
      }
      const myCart = await Cart.findOne({ user: userId }).session(session);
      const activeItems = myCart
        ? myCart.items.filter((i) => !i.savedForLater)
        : [];
      if (!myCart || activeItems.length === 0) {
        throw stopCheckout(400, "cart is empty");
      }
      const items = [];
      let total = 0;
      let weightGrams = 0;
      const currentSeason = await getCurrentSeason(session);
      const hiddenIds = await hiddenCategoryIds(session);
      const cartIds = activeItems
        .map((i) => i.productId)
        .filter((id) => mongoose.isValidObjectId(id));
      const productsNow =
        cartIds.length > 0
          ? await Product.find({
              _id: { $in: cartIds },
              isDeleted: false,
            }).session(session)
          : [];
      const byId = new Map(productsNow.map((p) => [String(p._id), p]));
      for (const item of activeItems) {
        const myProduct = byId.get(String(item.productId)) || null;
        if (
          !myProduct ||
          !myProduct.isAvailable ||
          !isInSeason(myProduct, currentSeason) ||
          (myProduct.category && hiddenIds.includes(String(myProduct.category)))
        ) {
          const why = !myProduct
            ? "was deleted"
            : !isInSeason(myProduct, currentSeason)
              ? "is not available in this season"
              : "is not available";
          throw stopCheckout(
            409,
            `${myProduct ? myProduct.name : "a product in your cart"} ${why}. Remove it from the cart and try again`,
            { productId: item.productId },
          );
        }
        const variant = variantsUtil.findVariant(myProduct, item.variantId);
        if (variantsUtil.hasVariants(myProduct) && !variant) {
          throw stopCheckout(
            409,
            `${myProduct.name}: the size or the colour you picked is not available anymore. Remove it from the cart and pick again`,
            { productId: item.productId, variantId: item.variantId },
          );
        }
        const left = variant
          ? Number(variant.stock || 0)
          : Number(myProduct.stock || 0);
        const shownName = variant
          ? `${myProduct.name} (${variantsUtil.labelOf(variant)})`
          : myProduct.name;
        if (left < item.quantity) {
          throw stopCheckout(
            409,
            `${shownName}: only ${left} in stock now, you have ${item.quantity} in the cart. Change the quantity and try again`,
            { productId: item.productId, stock: left },
          );
        }
        weightGrams += Number(myProduct.weight || 0) * item.quantity;
        const taken = variant
          ? await Product.findOneAndUpdate(
              {
                _id: myProduct._id,
                isDeleted: false,
                variants: {
                  $elemMatch: {
                    _id: variant._id,
                    stock: { $gte: item.quantity },
                  },
                },
              },
              {
                $inc: {
                  "variants.$.stock": -item.quantity,
                  stock: -item.quantity,
                },
              },
              { session, new: true },
            )
          : await Product.findOneAndUpdate(
              {
                _id: myProduct._id,
                isDeleted: false,
                stock: { $gte: item.quantity },
              },
              { $inc: { stock: -item.quantity } },
              { session, new: true },
            );
        if (!taken) {
          throw stopCheckout(
            409,
            `${shownName}: only ${left} in stock now, you have ${item.quantity} in the cart. Change the quantity and try again`,
            { productId: item.productId, stock: left },
          );
        }
        sales.push({
          product: String(taken._id),
          productName: taken.name,
          type: "SALE",
          quantity: -item.quantity,
          stockAfter: taken.stock,
          referenceType: "ORDER",
          reason: "order",
          by: userId,
        });
        items.push({
          productId: item.productId,
          variantId: variant ? String(variant._id) : "",
          size: variant ? variant.size || "" : "",
          color: variant ? variant.color || "" : "",
          name: myProduct.name,
          quantity: item.quantity,
          price: myProduct.price,
          unitCost:
            myProduct.costPrice === null || myProduct.costPrice === undefined
              ? null
              : Number(myProduct.costPrice),
        });
        total = round2(total + myProduct.price * item.quantity);
      }
      const price = calcPrice(total, await getTaxRate(session));
      const minOrder = await minOrderConfig.getMinOrder(session);
      if (minOrderConfig.belowMinimum(minOrder, price.subtotal)) {
        throw stopCheckout(400, minOrderConfig.minimumMessage(minOrder));
      }
      const itemsForOffers = items.map((i) => ({
        ...i,
        category: (byId.get(String(i.productId)) || {}).category,
      }));
      const automatic = await couponService.autoDiscount({
        items: itemsForOffers,
      });
      const bundleSaving = round2(
        activeItems.reduce(
          (sum, row) => sum + Number(row.bundleSaving || 0),
          0,
        ),
      );
      const quoted = await couponService.quoteCoupon({
        code: couponCode,
        userId,
        subtotal: total,
        items: itemsForOffers,
      });
      let discount = round2(
        automatic.discount + quoted.discount + bundleSaving,
      );
      if (discount > price.grandTotal) {
        discount = price.grandTotal;
      }
      const shipQuote = shippingConfig.quote(
        await shippingConfig.getShipping(session),
        myAddress.governorate,
        price.subtotal,
        round2(weightGrams / 1000),
        myAddress.country,
      );
      if (shipQuote.available === false) {
        throw stopCheckout(400, shipQuote.message);
      }
      const shippingFee = shipQuote.fee;
      const loyalty = await loyaltyConfig.getLoyalty(session);
      let pointsToUse = 0;
      let pointsDiscount = 0;
      const wantedPoints = Number((body && body.pointsToUse) || 0);
      if (loyalty.isActive && wantedPoints > 0) {
        if (!Number.isInteger(wantedPoints)) {
          throw stopCheckout(400, "the points have to be a whole number");
        }
        if (wantedPoints < loyalty.minRedeem) {
          throw stopCheckout(
            400,
            `you can use at least ${loyalty.minRedeem} points on an order`,
          );
        }
        const maxValue = round2(price.grandTotal - discount + shippingFee);
        const maxPoints =
          loyalty.valuePerPoint > 0
            ? Math.floor(maxValue / loyalty.valuePerPoint)
            : 0;
        pointsToUse = Math.min(wantedPoints, maxPoints);
        if (pointsToUse < loyalty.minRedeem) {
          throw stopCheckout(
            400,
            "this order is too small to use points on it",
          );
        }
        pointsDiscount = loyaltyConfig.valueOf(pointsToUse, loyalty);
        const taken = await User.findOneAndUpdate(
          { _id: userId, points: { $gte: pointsToUse } },
          { $inc: { points: -pointsToUse } },
          { session, new: true },
        );
        if (!taken) {
          throw stopCheckout(400, "you do not have that many points");
        }
      }
      const orderId = new mongoose.Types.ObjectId();
      let giftCardCode = "";
      let giftCardAmount = 0;
      const wantedCard = String((body && body.giftCardCode) || "").trim();
      if (wantedCard) {
        const remaining = round2(
          price.grandTotal - discount + shippingFee - pointsDiscount,
        );
        const applied = await giftCardService.applyToOrder({
          code: wantedCard,
          orderTotal: remaining,
          orderId: String(orderId),
          userId,
          session,
        });
        giftCardAmount = applied.amount;
        giftCardCode = applied.card ? applied.card.code : "";
      }
      const finalTotal = round2(
        price.grandTotal -
          discount +
          shippingFee -
          pointsDiscount -
          giftCardAmount,
      );
      const lineSub = items.map((i) => Math.round(i.price * i.quantity * 100));
      const taxParts = splitMoney(Math.round(price.tax * 100), lineSub);
      const lineTotals = items.map((i, idx) => lineSub[idx] + taxParts[idx]);
      const discountWeights = lineTotals.some((v) => v > 0)
        ? lineTotals
        : items.map((i) => i.quantity);
      const discountParts = splitMoney(
        Math.round(discount * 100),
        discountWeights,
      );
      const snapshot = items.map((i, idx) => {
        const lineTax = taxParts[idx];
        const lineTotal = lineTotals[idx];
        const lineDiscount = discountParts[idx];
        const units = splitMoney(lineTotal, new Array(i.quantity).fill(1));
        const unitDiscounts = splitMoney(
          lineDiscount,
          new Array(i.quantity).fill(1),
        );
        return {
          ...i,
          lineSubtotal: lineSub[idx] / 100,
          allocatedTax: lineTax / 100,
          lineDiscount: lineDiscount / 100,
          lineTotal: lineTotal / 100,
          unitTotals: units.map((u) => u / 100),
          unitDiscounts: unitDiscounts.map((u) => u / 100),
        };
      });
      if (round2(expectedTotal) !== finalTotal) {
        throw stopCheckout(
          409,
          "the total changed, please check the new total",
          { currentTotal: finalTotal },
        );
      }
      const created = await Order.create(
        [
          {
            _id: orderId,
            code: shortId(orderId),
            user: userId,
            note: readNote(body),
            giftMessage: readGiftMessage(body),
            items: snapshot,
            addressId: String(myAddress._id),
            addressLabel: myAddress.label,
            customerName: String(user.name || "").slice(0, 60),
            addressText: formatAddress(myAddress),
            phoneSnapshot: String(usedPhone).trim(),
            subtotal: price.subtotal,
            taxRate: price.taxRate,
            tax: price.tax,
            discount,
            couponCode: quoted.coupon ? quoted.coupon.code : "",
            pointsUsed: pointsToUse,
            pointsDiscount,
            giftCardCode,
            giftCardAmount,
            promotionSaving: automatic.discount,
            bundleSaving,
            total: finalTotal,
            shippingFee,
            shippingWeightKg: round2(weightGrams / 1000),
            shippingCountry: shipQuote.country || "",
            shippingZone: shipQuote.zone,
            estimatedDeliveryFrom: etaDate(shipQuote.etaFrom),
            estimatedDeliveryTo: etaDate(shipQuote.etaTo),
            idempotencyKey: key || undefined,
            idempotencyFingerprint: key
              ? fingerprintOf(snapshot, addressId, usedPhone, finalTotal)
              : undefined,
            payment: {
              method: paymentMethod,
              status:
                paymentMethod === "card"
                  ? "pending"
                  : paymentMethod === "wallet"
                    ? "awaiting"
                    : "cod",
              provider:
                paymentMethod === "card"
                  ? "paymob"
                  : paymentMethod === "wallet"
                    ? "transfer"
                    : "",
              walletType: walletType || "",
              reference: walletReference || "",
              mode: paymentMethod === "card" ? paymobSettings().mode : "",
            },
            statusHistory: [
              { from: null, to: "Pending", by: userId, byRole: "customer" },
            ],
          },
        ],
        { session },
      );
      myOrder = created[0];
      await couponService.recordUse({
        coupon: quoted.coupon,
        userId,
        orderId: String(myOrder._id),
        discount: quoted.discount,
        session,
      });
      await Movement.insertMany(
        sales.map((m) => ({ ...m, referenceId: String(myOrder._id) })),
        { session },
      );
      const keptRows = myCart.items.filter((i) => i.savedForLater);
      if (keptRows.length > 0) {
        await Cart.updateOne(
          { user: userId },
          { $set: { items: keptRows } },
          { session },
        );
      } else {
        await Cart.deleteOne({ user: userId }, { session });
      }
    });
  } catch (err) {
    if (key && err && err.code === 11000) {
      const first = await Order.findOne({ user: userId, idempotencyKey: key });
      if (!first) {
        throw err;
      }
      const addressNow = await Address.findOne({
        _id: addressId,
        user: userId,
      });
      const phoneNow =
        (typeof phone === "string" && phone.trim()) ||
        (addressNow && addressNow.phone) ||
        user.phone;
      const samePhone =
        !first.phoneSnapshot ||
        !phoneNow ||
        String(first.phoneSnapshot) === String(phoneNow);
      if (
        String(first.addressId) !== String(addressId) ||
        Math.round(Number(expectedTotal) * 100) !==
          Math.round(Number(first.total) * 100) ||
        !samePhone
      ) {
        throw stopCheckout(
          409,
          "this checkout key was already used with another checkout, start the checkout again",
        );
      }
      if (first.idempotencyFingerprint) {
        const cartNow = await Cart.findOne({ user: userId });
        if (cartNow && cartNow.items.length > 0) {
          const rows = await currentRows(cartNow);
          if (
            fingerprintOf(rows, addressId, phoneNow, first.total) !==
            first.idempotencyFingerprint
          ) {
            throw stopCheckout(
              409,
              "this checkout key was already used with another cart, start the checkout again",
            );
          }
        }
      }
      myOrder = first;
      repeated = true;
    } else {
      throw err;
    }
  }
  if (repeated) {
    return { order: myOrder, repeated: true };
  }
  cache.del("productsCache");
  if (!user.phone) {
    try {
      await User.updateOne({ _id: userId }, { phone: myOrder.phoneSnapshot });
    } catch (err) {
      logger.error(
        `saving the phone number on the account failed: ${err.message}`,
      );
    }
  }
  await notifyAdmins({
    type: "NEW_ORDER",
    title: "New order",
    body: `Order ${shortId(myOrder._id)} - ${myOrder.total} EGP`,
    link: "/admin/orders",
  });
  await sendOrderCreatedMail(myOrder, user);
  return { order: myOrder, repeated: false };
};

const returnStatuses = [
  "Rejected",
  "Cancelled by Admin",
  "Cancelled by User",
  "Refund",
];
const stockBackFrom = ["Pending", "Preparing"];

const changeStatus = async (orderId, newStatus, actor) => {
  if (!mongoose.isValidObjectId(orderId)) {
    throw stopCheckout(404, "order not found");
  }
  const byCustomer = actor.role === "customer";
  let result;
  await mongoose.connection.transaction(async (session) => {
    const filter = { _id: orderId };
    if (byCustomer) {
      filter.user = actor.id;
    }
    const myOrder = await Order.findOne(filter).session(session);
    if (!myOrder) {
      throw stopCheckout(404, "order not found");
    }
    if (!canMove(myOrder.status, newStatus, byCustomer)) {
      if (byCustomer) {
        throw stopCheckout(
          400,
          "this order can not be cancelled anymore (only before it is shipped). Please contact the store",
        );
      }
      throw stopCheckout(
        400,
        `can not change the status from ${myOrder.status} to ${newStatus}`,
        allowedNext(myOrder.status),
      );
    }
    const cameBack =
      newStatus === "Returned" ||
      (returnStatuses.includes(newStatus) &&
        stockBackFrom.includes(myOrder.status));
    if (cameBack && !myOrder.stockReturned) {
      const alreadyBack = {};
      if (newStatus === "Returned") {
        const received = await Return.find({
          order: String(myOrder._id),
          status: "Received",
        }).session(session);
        for (const one of received) {
          for (const row of one.items) {
            alreadyBack[row.productId] =
              (alreadyBack[row.productId] || 0) + row.quantity;
          }
        }
      }
      for (const item of myOrder.items) {
        const back = Math.min(item.quantity, alreadyBack[item.productId] || 0);
        const quantity = item.quantity - back;
        if (quantity <= 0) {
          continue;
        }
        const moved = await Product.findOneAndUpdate(
          { _id: item.productId },
          { $inc: { stock: quantity } },
          { session, new: true },
        );
        if (moved) {
          await Movement.create(
            [
              {
                product: String(moved._id),
                productName: moved.name,
                type: "CANCELLATION",
                quantity,
                stockAfter: moved.stock,
                referenceType: "ORDER",
                referenceId: String(myOrder._id),
                reason: newStatus,
                by: actor.id,
              },
            ],
            { session },
          );
        }
      }
      myOrder.stockReturned = true;
    }
    if (newStatus === "Refund") {
      const paid = await Refund.find({
        order: String(myOrder._id),
        status: "Paid",
      })
        .session(session)
        .select("amount");
      const paidSum = paid.reduce((sum, r) => sum + (Number(r.amount) || 0), 0);
      const total = Number(myOrder.total) || 0;
      if (Math.round(paidSum * 100) < Math.round(total * 100)) {
        throw stopCheckout(
          400,
          `the money paid back is ${paidSum} of ${total}. The order moves to Refund only when the whole amount was paid back; a partial refund stays in the refunds list`,
        );
      }
    }
    if (
      newStatus === "Shipped" ||
      newStatus === "Delivered" ||
      newStatus === "Failed Delivery"
    ) {
      myOrder.everShipped = true;
    }
    if (newStatus === "Delivered" && !myOrder.deliveredAt) {
      myOrder.deliveredAt = new Date();
    }
    if (newStatus === "Delivered" && myOrder.user) {
      const buyer = await User.findById(myOrder.user)
        .session(session)
        .select("referredBy referralRewarded");
      if (buyer && buyer.referredBy && !buyer.referralRewarded) {
        const loyalty = await loyaltyConfig.getLoyalty(session);
        const reward = Number(loyalty.referralPoints) || 0;
        if (loyalty.isActive && reward > 0) {
          await User.updateOne(
            { _id: buyer._id },
            { $inc: { points: reward }, $set: { referralRewarded: true } },
            { session },
          );
          await User.updateOne(
            { _id: buyer.referredBy },
            { $inc: { points: reward } },
            { session },
          );
        } else {
          await User.updateOne(
            { _id: buyer._id },
            { $set: { referralRewarded: true } },
            { session },
          );
        }
      }
    }
    if (newStatus === "Delivered" && myOrder.user && !myOrder.pointsEarned) {
      const loyalty = await loyaltyConfig.getLoyalty(session);
      if (loyalty.isActive) {
        const earned = loyaltyConfig.pointsFor(myOrder.total, loyalty);
        if (earned > 0) {
          await User.updateOne(
            { _id: myOrder.user },
            { $inc: { points: earned } },
            { session },
          );
          myOrder.pointsEarned = earned;
        }
      }
    }
    // Money that came off a gift card, and points the customer spent, go back
    // when the order does not happen. Points earned on a delivered order come
    // back off the account when that order is returned or refunded.
    const backToCustomer = [
      "Cancelled by User",
      "Cancelled by Admin",
      "Rejected",
      "Failed Delivery",
      "Refund",
      "Returned",
    ].includes(newStatus);
    if (
      backToCustomer &&
      Number(myOrder.giftCardAmount) > 0 &&
      !myOrder.giftCardReturned
    ) {
      const given = await giftCardService.refundToOrder({
        orderId: myOrder._id,
        session,
      });
      if (given > 0) {
        myOrder.giftCardReturned = true;
      }
    }
    const neverArrived = [
      "Cancelled by User",
      "Cancelled by Admin",
      "Rejected",
      "Failed Delivery",
    ].includes(newStatus);
    if (
      neverArrived &&
      Number(myOrder.pointsUsed) > 0 &&
      !myOrder.pointsReturned
    ) {
      await User.updateOne(
        { _id: myOrder.user },
        { $inc: { points: Number(myOrder.pointsUsed) } },
        { session },
      );
      myOrder.pointsReturned = true;
    }
    if (
      ["Returned", "Refund"].includes(newStatus) &&
      Number(myOrder.pointsEarned) > 0 &&
      !myOrder.pointsTakenBack &&
      myOrder.user
    ) {
      const buyer = await User.findById(myOrder.user).session(session);
      if (buyer) {
        const take = Math.min(
          Number(buyer.points) || 0,
          Number(myOrder.pointsEarned),
        );
        if (take > 0) {
          await User.updateOne(
            { _id: buyer._id },
            { $inc: { points: -take } },
            { session },
          );
        }
        myOrder.pointsTakenBack = true;
      }
    }
    const oldStatus = myOrder.status;
    myOrder.statusHistory.push({
      from: myOrder.status,
      to: newStatus,
      by: actor.id,
      byRole: actor.role,
    });
    myOrder.status = newStatus;
    await myOrder.save({ session });
    if (!byCustomer) {
      await record(
        { id: actor.id, name: actor.name },
        {
          action: "ORDER_STATUS_CHANGED",
          entity: "Order",
          entityId: myOrder._id,
          entityName: shortId(myOrder._id),
          from: oldStatus,
          to: newStatus,
        },
        session,
      );
    }
    result = myOrder;
  });
  cache.del("productsCache");
  if (actor.role === "admin") {
    await notifyUser(result.user, {
      type: "ORDER_STATUS",
      title: `Your order ${shortId(result._id)} is now ${newStatus}`,
      link: "/orders",
    });
    try {
      const customer = await User.findById(result.user).select("name email");
      if (customer && customer.email) {
        mail
          .sendMailWithRetry({
            to: customer.email,
            subject: `Your order ${shortId(result._id)} is now ${newStatus}`,
            text: `Hello ${customer.name || ""},\n\nThe status of your order ${shortId(result._id)} changed to: ${newStatus}.\nYou can follow your orders in "My Orders" on our website.\n`,
          })
          .catch(() => {});
      }
    } catch (err) {
      logger.error(`order status email failed: ${err.message}`);
    }
  } else {
    await notifyAdmins({
      type: "ORDER_STATUS",
      title: `Order ${shortId(result._id)} was cancelled by the customer`,
      link: "/admin/orders",
    });
  }
  return result;
};

const returnedPieces = async (ids) => {
  const liveReturns =
    ids.length > 0
      ? await Return.find({ order: { $in: ids }, status: { $ne: "Rejected" } })
      : [];
  const back = {};
  for (const one of liveReturns) {
    const key = String(one.order);
    back[key] = back[key] || {};
    for (const row of one.items) {
      back[key][row.productId] = (back[key][row.productId] || 0) + row.quantity;
    }
  }
  return back;
};

const myOrders = async ({ userId, query }) => {
  const filter = { user: String(userId) };
  const cursor = readCursor(query);
  if (cursor) {
    filter._id = cursorCondition(cursor)._id;
  }
  const paging = cursor
    ? getCursorPaging(query, 10, 50)
    : getPaging(query, 10, 50);
  const find = Order.find(filter)
    .sort(cursor ? "-_id" : "-createdAt")
    .limit(paging.limit);
  if (!cursor) {
    find.skip(paging.skip);
  }
  const list = await find;
  const total = await totalOf({
    query,
    skip: paging.skip || 0,
    rows: list,
    limit: paging.limit,
    count: () => Order.countDocuments(filter),
  });
  const back = await returnedPieces(list.map((o) => String(o._id)));
  const data = list.map((o) => {
    const row = o.toObject();
    const already = back[String(o._id)] || {};
    row.items = row.items.map((i) => ({
      ...i,
      returnable: Math.max(0, i.quantity - (already[i.productId] || 0)),
    }));
    return row;
  });
  return {
    data,
    page: paging.page || 1,
    pages: Math.max(1, Math.ceil((total || list.length) / paging.limit)),
    total,
    nextCursor:
      list.length === paging.limit ? String(list[list.length - 1]._id) : null,
  };
};

const myOrder = async ({ userId, orderId }) => {
  v.objectId(orderId, "order");
  const found = await Order.findOne({ _id: orderId, user: String(userId) });
  if (!found) {
    throw new AppError("order not found", 404);
  }
  return found;
};

const readOrderFilters = async (query) => {
  const filter = {};
  if (query.status) {
    filter.status = String(query.status);
  }
  if (query.status && !Order.statuses.includes(query.status)) {
    const err = new AppError("status is not valid", 400);
    err.data = Order.statuses;
    throw err;
  }
  const { from, to, customer } = query;
  if (from !== undefined || to !== undefined) {
    filter.createdAt = {};
    if (from !== undefined && from !== "") {
      filter.createdAt.$gte = v.day(from, "from");
    }
    if (to !== undefined && to !== "") {
      const day = String(to);
      v.day(day, "to");
      const next = new Date(day + "T00:00:00.000Z");
      next.setUTCDate(next.getUTCDate() + 1);
      filter.createdAt.$lt = cairoMidnight(next.toISOString().slice(0, 10));
    }
    if (
      filter.createdAt.$gte &&
      filter.createdAt.$lt &&
      filter.createdAt.$gte >= filter.createdAt.$lt
    ) {
      throw new AppError("from can not be after to", 400);
    }
    if (Object.keys(filter.createdAt).length === 0) {
      delete filter.createdAt;
    }
  }
  if (customer !== undefined && String(customer).trim() !== "") {
    const word = String(customer)
      .trim()
      .slice(0, 60)
      .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const found = await User.find(
      {
        $or: [
          { name: new RegExp(word, "i") },
          { email: new RegExp(word, "i") },
        ],
      },
      { _id: true },
    ).limit(200);
    filter.user = { $in: found.map((u) => String(u._id)) };
  }
  return filter;
};

const allOrders = async (query) => {
  const filter = await readOrderFilters(query);
  const cursor = readCursor(query);
  if (cursor) {
    filter._id = cursorCondition(cursor)._id;
  }
  const paging = cursor
    ? getCursorPaging(query, 10, 50)
    : getPaging(query, 10, 50);
  const find = Order.find(filter)
    .sort(cursor ? "-_id" : "-createdAt")
    .limit(paging.limit);
  if (!cursor) {
    find.skip(paging.skip);
  }
  const list = await find;
  const total = await totalOf({
    query,
    skip: paging.skip || 0,
    rows: list,
    limit: paging.limit,
    count: () => Order.countDocuments(filter),
  });
  const ids = [...new Set(list.map((o) => o.user))].filter((id) =>
    mongoose.isValidObjectId(id),
  );
  const users = await User.find(
    { _id: { $in: ids } },
    { name: true, email: true },
  );
  const data = list.map((o) => {
    const u = users.find((x) => String(x._id) === o.user);
    return {
      ...o.toObject(),
      userName: u ? u.name : o.guestName || "",
      userEmail: u ? u.email : o.guestEmail || "",
      isGuest: !o.user,
    };
  });
  return {
    data,
    page: paging.page || 1,
    pages: Math.max(1, Math.ceil((total || list.length) / paging.limit)),
    total,
    nextCursor:
      list.length === paging.limit ? String(list[list.length - 1]._id) : null,
  };
};

module.exports = {
  checkout,
  trackOrder,
  oneOrderForStaff,
  requestChange,
  answerChange,
  changeStatus,
  myOrders,
  myOrder,
  allOrders,
  returnedPieces,
  fingerprintOf,
  sendOrderCreatedMail,
  updateShipping: (...args) => updateShipping(...args),
  updatePayment: (...args) => updatePayment(...args),
  guestCheckout: (...args) => guestCheckout(...args),
};

const SHIPPING_STATUSES = ["Prepared", "Shipped", "In Transit", "Delivered"];
const CLOSED_STATUSES = [
  "Cancelled by User",
  "Cancelled by Admin",
  "Rejected",
  "Refund",
  "Returned",
];

const shippingText = (value, name, max) => {
  if (value === undefined || value === null) {
    return undefined;
  }
  if (typeof value !== "string") {
    throw new AppError(name + " must be text", 400);
  }
  const clean = value.trim();
  if (clean.length > max) {
    throw new AppError(
      name + " is too long (" + max + " letters at most)",
      400,
    );
  }
  return clean;
};

const updateShipping = async ({ orderId, body, admin }) => {
  const myOrder = await Order.findById(orderId);
  if (!myOrder) {
    throw new AppError("order not found", 404);
  }
  if (CLOSED_STATUSES.includes(myOrder.status)) {
    throw new AppError(
      "this order is closed (" +
        myOrder.status +
        "), its shipping can not be changed",
      400,
    );
  }
  const company = shippingText(body.company, "the shipping company", 60);
  const trackingNumber = shippingText(
    body.trackingNumber,
    "the tracking number",
    60,
  );
  const status = shippingText(body.status, "the shipping status", 20);
  if (
    status !== undefined &&
    status !== "" &&
    !SHIPPING_STATUSES.includes(status)
  ) {
    const err = new AppError("the shipping status is not valid", 400);
    err.data = SHIPPING_STATUSES;
    throw err;
  }
  if (!myOrder.shipping) {
    myOrder.shipping = {
      company: "",
      trackingNumber: "",
      status: "",
      history: [],
    };
  }
  if (company !== undefined) {
    myOrder.shipping.company = company;
  }
  if (trackingNumber !== undefined) {
    myOrder.shipping.trackingNumber = trackingNumber;
  }
  if (status !== undefined && status !== myOrder.shipping.status) {
    myOrder.shipping.status = status;
    if (status) {
      myOrder.shipping.history.push({
        status,
        at: new Date(),
        by: String(admin.name || admin.id),
      });
    }
  }
  await myOrder.save();
  await record(admin, {
    action: "ORDER_SHIPPING_CHANGED",
    entity: "Order",
    entityId: myOrder._id,
    entityName: String(myOrder._id).slice(-6),
    to:
      "company: " +
      (myOrder.shipping.company || "-") +
      ", tracking: " +
      (myOrder.shipping.trackingNumber || "-") +
      ", status: " +
      (myOrder.shipping.status || "-"),
  });
  return myOrder;
};

const updatePayment = async (id, body, admin) => {
  const action = String((body && body.action) || "")
    .trim()
    .toLowerCase();
  if (!["confirm", "reject"].includes(action)) {
    throw new AppError("action must be confirm or reject", 400);
  }
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError("order not found", 404);
  }
  const myOrder = await Order.findById(id);
  if (!myOrder) {
    throw new AppError("order not found", 404);
  }
  if (!myOrder.payment || myOrder.payment.method !== "wallet") {
    throw new AppError("this order is not paid by a wallet transfer", 400);
  }
  if (myOrder.payment.status === "paid") {
    throw new AppError("this transfer is already confirmed", 400);
  }
  const note = String((body && body.note) || "")
    .trim()
    .slice(0, 200);
  if (action === "confirm") {
    myOrder.payment.status = "paid";
    myOrder.payment.paidAt = new Date();
    myOrder.payment.lastError = "";
  } else {
    if (note.length < 3) {
      throw new AppError("write why the transfer is rejected", 400);
    }
    myOrder.payment.status = "failed";
    myOrder.payment.lastError = note;
  }
  await myOrder.save();
  await record(admin, {
    action:
      action === "confirm"
        ? "ORDER_PAYMENT_CONFIRMED"
        : "ORDER_PAYMENT_REJECTED",
    entity: "Order",
    entityId: myOrder._id,
    entityName: shortId(myOrder._id),
    to: action === "confirm" ? "paid" : "failed: " + note,
  });
  await notifyUser(myOrder.user, {
    type: "ORDER_STATUS",
    title:
      action === "confirm"
        ? `We received the transfer for order ${shortId(myOrder._id)}`
        : `The transfer for order ${shortId(myOrder._id)} was not accepted`,
    link: "/orders",
  });
  try {
    const customer = await User.findById(myOrder.user).select("name email");
    if (customer && customer.email) {
      mail
        .sendMailWithRetry({
          to: customer.email,
          subject:
            action === "confirm"
              ? `Payment received for order ${shortId(myOrder._id)}`
              : `Payment problem with order ${shortId(myOrder._id)}`,
          text:
            action === "confirm"
              ? `Hello ${customer.name || ""},\n\nWe checked your transfer and the payment of order ${shortId(myOrder._id)} is complete. Thank you.\n`
              : `Hello ${customer.name || ""},\n\nWe could not match the transfer with order ${shortId(myOrder._id)}.\n${note}\n\nWrite to us and we will sort it out.\n`,
        })
        .catch(() => {});
    }
  } catch (err) {
    logger.error(`payment email failed: ${err.message}`);
  }
  return myOrder;
};

const guestCheckout = async ({ body, key }) => {
  const name = String((body && body.name) || "").trim();
  if (name.length < 2 || name.length > 60) {
    throw stopCheckout(400, "write your name (2 to 60 letters)");
  }
  const email = String((body && body.email) || "")
    .trim()
    .toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    throw stopCheckout(
      400,
      "write a valid email address so we can send you the order",
    );
  }
  const phone = String((body && body.phone) || "").trim();
  const phoneIssue = v.phoneProblem(phone);
  if (phoneIssue) {
    throw stopCheckout(400, phoneIssue);
  }
  const country = String((body && body.country) || "").trim() || "Egypt";
  if (country.length > 100) {
    throw stopCheckout(400, "the country name is too long");
  }
  const governorate = String((body && body.governorate) || "").trim();
  const area = String((body && body.area) || "").trim();
  const street = String((body && body.street) || "").trim();
  const floor = String((body && body.floor) || "").trim();
  if (governorate.length < 2 || governorate.length > 100) {
    throw stopCheckout(400, "choose the governorate");
  }
  if (area.length < 2 || area.length > 100) {
    throw stopCheckout(400, "write the area");
  }
  if (street.length < 3 || street.length > 200) {
    throw stopCheckout(400, "write the street and the building number");
  }
  const paymentMethod = String((body && body.paymentMethod) || "cod")
    .trim()
    .toLowerCase();
  if (!["cod", "wallet"].includes(paymentMethod)) {
    throw stopCheckout(
      400,
      "a guest can pay cash on delivery or by a wallet transfer. Log in to pay by card",
    );
  }
  let walletType = "";
  let walletReference = "";
  if (paymentMethod === "wallet") {
    walletType = String((body && body.walletType) || "")
      .trim()
      .toLowerCase();
    if (!["vodafone", "instapay"].includes(walletType)) {
      throw stopCheckout(
        400,
        "choose how you sent the money: vodafone or instapay",
      );
    }
    walletReference = String((body && body.walletReference) || "").trim();
    if (walletReference.length < 4 || walletReference.length > 40) {
      throw stopCheckout(
        400,
        "write the transfer reference or the number you sent from (4 to 40 letters or digits)",
      );
    }
  }
  const rows = Array.isArray(body && body.items) ? body.items : [];
  if (rows.length === 0 || rows.length > 50) {
    throw stopCheckout(400, "the cart is empty");
  }
  const wanted = rows.map((row) => {
    if (!mongoose.isValidObjectId(row && row.productId)) {
      throw stopCheckout(400, "one of the pieces is not valid");
    }
    const quantity = Number(row && row.quantity);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 20) {
      throw stopCheckout(
        400,
        "the quantity has to be a whole number from 1 to 20",
      );
    }
    return {
      productId: String(row.productId),
      variantId: String((row && row.variantId) || ""),
      quantity,
    };
  });
  const expectedTotal = Number(body && body.expectedTotal);
  if (!Number.isFinite(expectedTotal)) {
    throw stopCheckout(400, "expectedTotal (the total you saw) is required");
  }
  const couponCode =
    typeof body.couponCode === "string" ? body.couponCode.trim() : "";
  let myOrder;
  await mongoose.connection.transaction(async (session) => {
    const ids = [...new Set(wanted.map((r) => r.productId))];
    const found = await Product.find({ _id: { $in: ids } }).session(session);
    const byId = new Map(found.map((p) => [String(p._id), p]));
    const seasonNow = await getCurrentSeason();
    const items = [];
    const sales = [];
    let subtotal = 0;
    let weightGrams = 0;
    for (const row of wanted) {
      const myProduct = byId.get(row.productId);
      if (!myProduct || myProduct.isDeleted) {
        throw stopCheckout(
          404,
          "one of the pieces is not in the store any more",
        );
      }
      if (!myProduct.isAvailable) {
        throw stopCheckout(400, `${myProduct.name} is not available now`);
      }
      if (!isInSeason(myProduct, seasonNow)) {
        throw stopCheckout(
          400,
          `${myProduct.name} is not available in this season`,
        );
      }
      let variant = null;
      if (row.variantId) {
        variant = (myProduct.variants || []).find(
          (row2) => String(row2._id) === row.variantId,
        );
        if (!variant) {
          throw stopCheckout(
            404,
            `the choice you picked for ${myProduct.name} is not there any more`,
          );
        }
      } else if (variantsUtil.hasVariants(myProduct)) {
        throw stopCheckout(
          400,
          `choose the size and the colour for ${myProduct.name}`,
        );
      }
      const left = variant
        ? Number(variant.stock || 0)
        : Number(myProduct.stock || 0);
      const shownName = variant
        ? `${myProduct.name} (${[variant.size, variant.color].filter(Boolean).join(" / ")})`
        : myProduct.name;
      const taken = variant
        ? await Product.findOneAndUpdate(
            {
              _id: myProduct._id,
              isDeleted: false,
              variants: {
                $elemMatch: { _id: variant._id, stock: { $gte: row.quantity } },
              },
            },
            {
              $inc: {
                "variants.$.stock": -row.quantity,
                stock: -row.quantity,
              },
            },
            { session, new: true },
          )
        : await Product.findOneAndUpdate(
            {
              _id: myProduct._id,
              isDeleted: false,
              stock: { $gte: row.quantity },
            },
            { $inc: { stock: -row.quantity } },
            { session, new: true },
          );
      if (!taken) {
        throw stopCheckout(
          409,
          `${shownName}: only ${left} in stock now, you asked for ${row.quantity}. Change the quantity and try again`,
          { productId: row.productId, stock: left },
        );
      }
      sales.push({
        product: String(taken._id),
        productName: taken.name,
        type: "SALE",
        quantity: -row.quantity,
        stockAfter: taken.stock,
        referenceType: "ORDER",
        reason: "order",
        by: "guest",
      });
      items.push({
        productId: row.productId,
        variantId: variant ? String(variant._id) : "",
        size: variant ? variant.size || "" : "",
        color: variant ? variant.color || "" : "",
        name: myProduct.name,
        quantity: row.quantity,
        price: myProduct.price,
        unitCost:
          myProduct.costPrice === null || myProduct.costPrice === undefined
            ? null
            : Number(myProduct.costPrice),
      });
      subtotal = round2(subtotal + myProduct.price * row.quantity);
      weightGrams += Number(myProduct.weight || 0) * row.quantity;
    }
    const price = calcPrice(subtotal, await getTaxRate(session));
    const minOrderGuest = await minOrderConfig.getMinOrder(session);
    if (minOrderConfig.belowMinimum(minOrderGuest, price.subtotal)) {
      throw stopCheckout(400, minOrderConfig.minimumMessage(minOrderGuest));
    }
    const shipQuote = shippingConfig.quote(
      await shippingConfig.getShipping(session),
      governorate,
      price.subtotal,
      round2(weightGrams / 1000),
      country,
    );
    if (shipQuote.available === false) {
      throw stopCheckout(400, shipQuote.message);
    }
    const itemsForOffers = items.map((i) => ({
      ...i,
      category: (byId.get(String(i.productId)) || {}).category,
    }));
    const automatic = await couponService.autoDiscount({
      items: itemsForOffers,
    });
    const quoted = await couponService.quoteCoupon({
      code: couponCode,
      userId: "",
      subtotal,
      items: itemsForOffers,
    });
    let discount = round2(automatic.discount + quoted.discount);
    if (discount > price.grandTotal) {
      discount = price.grandTotal;
    }
    const orderId = new mongoose.Types.ObjectId();
    let giftCardCode = "";
    let giftCardAmount = 0;
    const wantedCard = String((body && body.giftCardCode) || "").trim();
    if (wantedCard) {
      const remaining = round2(price.grandTotal - discount + shipQuote.fee);
      const applied = await giftCardService.applyToOrder({
        code: wantedCard,
        orderTotal: remaining,
        orderId: String(orderId),
        userId: "",
        session,
      });
      giftCardAmount = applied.amount;
      giftCardCode = applied.card ? applied.card.code : "";
    }
    const finalTotal = round2(
      price.grandTotal - discount + shipQuote.fee - giftCardAmount,
    );
    if (round2(expectedTotal) !== finalTotal) {
      throw stopCheckout(409, "the total changed, please check the new total", {
        currentTotal: finalTotal,
      });
    }
    const lineSub = items.map((i) => Math.round(i.price * i.quantity * 100));
    const taxParts = splitMoney(Math.round(price.tax * 100), lineSub);
    const lineTotals = items.map((i, idx) => lineSub[idx] + taxParts[idx]);
    const discountWeights = lineTotals.some((x) => x > 0)
      ? lineTotals
      : items.map((i) => i.quantity);
    const discountParts = splitMoney(
      Math.round(discount * 100),
      discountWeights,
    );
    const snapshot = items.map((i, idx) => {
      const lineTax = taxParts[idx];
      const lineTotal = lineTotals[idx];
      const lineDiscount = discountParts[idx];
      const units = splitMoney(lineTotal, new Array(i.quantity).fill(1));
      const unitDiscounts = splitMoney(
        lineDiscount,
        new Array(i.quantity).fill(1),
      );
      return {
        ...i,
        lineSubtotal: lineSub[idx] / 100,
        allocatedTax: lineTax / 100,
        lineDiscount: lineDiscount / 100,
        lineTotal: lineTotal / 100,
        unitTotals: units.map((u) => u / 100),
        unitDiscounts: unitDiscounts.map((u) => u / 100),
      };
    });
    const created = await Order.create(
      [
        {
          _id: orderId,
          code: shortId(orderId),
          user: "",
          note: readNote(body),
          giftMessage: readGiftMessage(body),
          guestName: name,
          guestEmail: email,
          customerName: name,
          items: snapshot,
          addressId: "",
          addressLabel: "guest",
          addressText: [
            street,
            area,
            governorate,
            country && country !== "Egypt" ? country : "",
            floor ? "floor " + floor : "",
          ]
            .filter(Boolean)
            .join(", "),
          phoneSnapshot: phone,
          subtotal: price.subtotal,
          taxRate: price.taxRate,
          tax: price.tax,
          discount,
          couponCode: quoted.coupon ? quoted.coupon.code : "",
          giftCardCode,
          giftCardAmount,
          promotionSaving: automatic.discount,
          bundleSaving: 0,
          total: finalTotal,
          shippingFee: shipQuote.fee,
          shippingWeightKg: round2(weightGrams / 1000),
          shippingCountry: shipQuote.country || "",
          shippingZone: shipQuote.zone,
          estimatedDeliveryFrom: etaDate(shipQuote.etaFrom),
          estimatedDeliveryTo: etaDate(shipQuote.etaTo),
          idempotencyKey: key || undefined,
          payment: {
            method: paymentMethod,
            status: paymentMethod === "wallet" ? "awaiting" : "cod",
            provider: paymentMethod === "wallet" ? "transfer" : "",
            walletType: walletType || "",
            reference: walletReference || "",
            mode: "",
          },
          statusHistory: [
            { from: null, to: "Pending", by: email, byRole: "guest" },
          ],
        },
      ],
      { session },
    );
    myOrder = created[0];
    await couponService.recordUse({
      coupon: quoted.coupon,
      userId: "guest",
      orderId: String(myOrder._id),
      discount: quoted.discount,
      session,
    });
    await Movement.insertMany(
      sales.map((m) => ({ ...m, referenceId: String(myOrder._id) })),
      { session },
    );
  });
  await notifyAdmins({
    type: "NEW_ORDER",
    title: `New guest order ${shortId(myOrder._id)} - ${myOrder.total} EGP`,
    link: "/admin/orders",
  });
  sendOrderCreatedMail(myOrder, { name, email }).catch(() => {});
  return myOrder;
};
