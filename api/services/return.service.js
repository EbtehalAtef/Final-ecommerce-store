const mongoose = require("mongoose");
const crypto = require("crypto");
const Return = require("../models/return.model");
const Refund = require("../models/refund.model");
const Order = require("../models/order.model");
const Product = require("../models/product.model");
const Movement = require("../models/inventory.model");
const {
  getPaging,
  getCursorPaging,
  readCursor,
  cursorCondition,
  totalOf,
} = require("../config/paging");
const AppError = require("../utils/appError.util");
const logger = require("../utils/logger.util");
const cache = require("../utils/memoryCache");
const { record } = require("../utils/audit.util");
const { notifyAdmins } = require("../utils/notify.util");
const {
  getReturnWindowDays,
  checkReturnWindow,
} = require("../config/returnPolicy");
const v = require("../utils/validate.util");

const addReturn = async ({ userId, body, key }) => {
  const { orderId, items, reason } = body;
  if (typeof orderId !== "string" || !mongoose.isValidObjectId(orderId)) {
    throw new AppError("order not found", 404);
  }
  const cleanReason = v.text(reason, "reason", { max: 500 });
  v.list(items, "items", { message: "choose the items you want to send back" });
  const safeKey = v.idempotencyKey(key);
  const askedItems = items
    .map((row) => ({
      productId: String(row && typeof row === "object" ? row.productId : row),
      quantity: row && typeof row === "object" ? Number(row.quantity) : 1,
    }))
    .sort((a, b) => (a.productId < b.productId ? -1 : 1));
  const fingerprint = crypto
    .createHash("sha256")
    .update(JSON.stringify({ orderId, items: askedItems, reason: cleanReason }))
    .digest("hex");
  if (safeKey) {
    const same = await Return.findOne({
      user: String(userId),
      idempotencyKey: safeKey,
    });
    if (same) {
      if (same.fingerprint !== fingerprint) {
        throw new AppError(
          "this request key was already used for another return request. Reload the page and try again",
          409,
        );
      }
      return { returnRequest: same, repeated: true };
    }
  }
  const windowDays = await getReturnWindowDays();
  const myOrder = await Order.findOne({ _id: orderId, user: String(userId) });
  if (!myOrder) {
    throw new AppError("order not found", 404);
  }
  if (myOrder.status !== "Delivered") {
    throw new AppError("only a delivered order can be sent back", 400);
  }
  checkReturnWindow(myOrder, windowDays);
  let myReturn;
  for (let attempt = 1; ; attempt++) {
    try {
      myReturn = await mongoose.connection.transaction(async (session) => {
        const orderNow = await Order.findOne({
          _id: orderId,
          user: String(userId),
        }).session(session);
        if (!orderNow) {
          throw new AppError("order not found", 404);
        }
        if (orderNow.status !== "Delivered") {
          throw new AppError("only a delivered order can be sent back", 400);
        }
        checkReturnWindow(orderNow, windowDays);
        const oldReturns = await Return.find({
          order: String(myOrder._id),
          status: { $ne: "Rejected" },
        }).session(session);
        const already = {};
        for (const one of oldReturns) {
          for (const row of one.items) {
            already[row.productId] =
              (already[row.productId] || 0) + row.quantity;
          }
        }
        const wanted = [];
        const seen = [];
        for (const row of items) {
          const productId =
            row && typeof row === "object" ? row.productId : row;
          const quantity =
            row && typeof row === "object" ? Number(row.quantity) : 1;
          if (
            typeof productId !== "string" ||
            !Number.isInteger(quantity) ||
            quantity < 1
          ) {
            throw new AppError(
              "every item needs a productId and a quantity of 1 or more",
              400,
            );
          }
          if (seen.includes(productId)) {
            throw new AppError("the same product is written twice", 400);
          }
          seen.push(productId);
          const inOrder = orderNow.items.find(
            (i) => String(i.productId) === productId,
          );
          if (!inOrder) {
            throw new AppError("this product is not in this order", 400);
          }
          const left = inOrder.quantity - (already[productId] || 0);
          if (quantity > left) {
            throw new AppError(
              `${inOrder.name}: you can send back ${left} at most`,
              400,
            );
          }
          wanted.push({
            productId,
            name: inOrder.name,
            quantity,
            price: inOrder.price,
            stockBack: false,
            unitIndexes: [],
            damaged: 0,
          });
        }
        const takenIndexes = {};
        for (const one of oldReturns) {
          for (const row of one.items) {
            const list =
              takenIndexes[row.productId] || (takenIndexes[row.productId] = []);
            if (Array.isArray(row.unitIndexes) && row.unitIndexes.length > 0) {
              row.unitIndexes.forEach((k) => list.push(Number(k)));
            } else {
              for (let k = 0; k < row.quantity; k++) {
                let freeIndex = 0;
                while (list.includes(freeIndex)) {
                  freeIndex++;
                }
                list.push(freeIndex);
              }
            }
          }
        }
        let amount = 0;
        let fromSnapshot = true;
        const everyUnitTotal = orderNow.items.reduce(
          (sum, line) =>
            sum +
            (Array.isArray(line.unitTotals)
              ? line.unitTotals.reduce((s, v) => s + Number(v || 0), 0)
              : 0),
          0,
        );
        const charged = Number(orderNow.total);
        const scale =
          everyUnitTotal > 0 && charged >= 0 && charged < everyUnitTotal
            ? charged / everyUnitTotal
            : 1;
        for (const row of wanted) {
          const line = orderNow.items.find(
            (i) => String(i.productId) === row.productId,
          );
          if (
            !line ||
            !Array.isArray(line.unitTotals) ||
            line.unitTotals.length === 0
          ) {
            fromSnapshot = false;
            break;
          }
          const taken = takenIndexes[row.productId] || [];
          const free = [];
          for (
            let k = 0;
            k < line.unitTotals.length && free.length < row.quantity;
            k++
          ) {
            if (!taken.includes(k)) {
              free.push(k);
            }
          }
          if (free.length < row.quantity) {
            fromSnapshot = false;
            break;
          }
          row.unitIndexes = free;
          const shares = Array.isArray(line.unitDiscounts)
            ? line.unitDiscounts
            : [];
          for (const k of free) {
            const unitTotal = Number(line.unitTotals[k] || 0);
            const share =
              shares.length > 0
                ? Number(shares[k] || 0)
                : Math.round(unitTotal * (1 - scale) * 100) / 100;
            amount += Math.max(0, Math.round((unitTotal - share) * 100) / 100);
          }
        }
        amount = Math.round(amount * 100) / 100;
        if (amount > charged) {
          amount = charged;
        }
        if (!fromSnapshot) {
          throw new AppError(
            "this order was saved before the store kept the money of every piece. Ask the store to finish the update of the old orders first",
            409,
          );
        }
        await Order.updateOne(
          { _id: orderNow._id },
          { $inc: { returnRequests: 1 } },
          { session },
        );
        const made = await Return.create(
          [
            {
              order: String(orderNow._id),
              user: String(userId),
              items: wanted,
              reason: cleanReason,
              amount,
              status: "Requested",
              idempotencyKey: safeKey,
              fingerprint,
              history: [
                {
                  status: "Requested",
                  by: String(userId),
                  byRole: "customer",
                  note: cleanReason.slice(0, 200),
                },
              ],
            },
          ],
          { session },
        );
        return made[0];
      });
      break;
    } catch (err) {
      if (err && err.code === 11000 && safeKey) {
        const same = await Return.findOne({
          user: String(userId),
          idempotencyKey: safeKey,
        });
        if (same && same.fingerprint !== fingerprint) {
          throw new AppError(
            "this request key was already used for another return request. Reload the page and try again",
            409,
          );
        }
        if (same) {
          return { returnRequest: same, repeated: true };
        }
      }
      const conflict =
        err &&
        (err.code === 112 ||
          err.codeName === "WriteConflict" ||
          /WriteConflict|TransientTransactionError/.test(String(err.message)));
      if (conflict && attempt < 3) {
        continue;
      }
      if (conflict) {
        throw new AppError(
          "another return request for this order arrived at the same moment. Try again",
          409,
        );
      }
      throw err;
    }
  }
  await notifyAdmins({
    type: "NEW_RETURN",
    title: "New return request",
    body: `Order ${String(myOrder._id).slice(-6)}: ${myReturn.amount} EGP`,
    link: "/admin/returns",
  });
  return { returnRequest: myReturn, repeated: false };
};

const pagedReturns = async (filter, query) => {
  const cursor = readCursor(query);
  if (cursor) {
    filter._id = cursorCondition(cursor)._id;
  }
  const paging = cursor
    ? getCursorPaging(query, 10, 50)
    : getPaging(query, 10, 50);
  const find = Return.find(filter)
    .sort(cursor ? "-_id" : "-createdAt _id")
    .limit(paging.limit);
  if (!cursor) {
    find.skip(paging.skip);
  }
  const data = await find;
  const total = await totalOf({
    query,
    skip: paging.skip || 0,
    rows: data,
    limit: paging.limit,
    count: () => Return.countDocuments(filter),
  });
  return {
    data,
    page: paging.page || 1,
    pages: Math.max(1, Math.ceil((total || data.length) / paging.limit)),
    total,
    nextCursor:
      data.length === paging.limit ? String(data[data.length - 1]._id) : null,
  };
};

const myReturns = async ({ userId, query }) => {
  const filter = { user: String(userId) };
  return pagedReturns(filter, query);
};

const allReturns = async (query) => {
  const filter = {};
  if (query.status) {
    filter.status = query.status;
  }
  return pagedReturns(filter, query);
};

const updateStatus = async ({ admin, returnId, body }) => {
  const { status, adminNote, refundMethod, damaged } = body;
  if (
    damaged !== undefined &&
    (typeof damaged !== "object" || damaged === null || Array.isArray(damaged))
  ) {
    throw new AppError(
      "damaged must be an object of productId: number of pieces",
      400,
    );
  }
  if (!["Approved", "Rejected", "Received"].includes(status)) {
    throw new AppError("status must be Approved, Rejected or Received", 400);
  }
  if (refundMethod !== undefined && !Refund.methods.includes(refundMethod)) {
    throw new AppError(
      "refundMethod must be one of: " + Refund.methods.join(", "),
      400,
    );
  }
  let answer;
  await mongoose.connection.transaction(async (session) => {
    const myReturn = await Return.findById(returnId).session(session);
    if (!myReturn) {
      throw new AppError("return not found", 404);
    }
    const from = myReturn.status;
    if (from === status) {
      answer = myReturn;
      return;
    }
    const ok =
      (from === "Requested" &&
        (status === "Approved" || status === "Rejected")) ||
      (from === "Approved" && status === "Received");
    if (!ok) {
      throw new AppError(
        `can not change the return from ${from} to ${status}`,
        400,
      );
    }
    if (status === "Received") {
      const theOrder = await Order.findById(myReturn.order).session(session);
      const orderGaveBack = !!(theOrder && theOrder.stockReturned);
      const gone = [];
      for (const item of myReturn.items) {
        if (item.stockBack) {
          continue;
        }
        const broken = Number((damaged || {})[item.productId] || 0);
        if (!Number.isInteger(broken) || broken < 0 || broken > item.quantity) {
          throw new AppError(
            `the broken pieces of ${item.name} must be a whole number from 0 to ${item.quantity}`,
            400,
          );
        }
        item.damaged = broken;
        if (orderGaveBack) {
          item.stockBack = true;
          continue;
        }
        const myProduct = await Product.findById(item.productId).session(
          session,
        );
        if (!myProduct) {
          gone.push(item.name);
          continue;
        }
        const back = myProduct.stock + item.quantity;
        await Product.updateOne(
          { _id: myProduct._id },
          { stock: back - broken },
          { session },
        );
        await Movement.create(
          [
            {
              product: String(myProduct._id),
              productName: myProduct.name,
              type: "RETURN",
              quantity: item.quantity,
              stockAfter: back - broken,
              referenceType: "ORDER",
              referenceId: String(myReturn.order),
              reason: "return received: " + myReturn.reason.slice(0, 150),
              by: String(admin._id),
            },
          ],
          { session },
        );
        if (broken > 0) {
          await Movement.create(
            [
              {
                product: String(myProduct._id),
                productName: myProduct.name,
                type: "DAMAGED",
                quantity: -broken,
                stockAfter: back - broken,
                referenceType: "ORDER",
                referenceId: String(myReturn.order),
                reason: "came back broken: " + myReturn.reason.slice(0, 120),
                by: String(admin._id),
              },
            ],
            { session },
          );
        }
        try {
          const productController = require("../controllers/product.controller");
          await productController.alertRestock({
            productId: myProduct._id,
            productName: myProduct.name,
            stockBefore: myProduct.stock,
            stockAfter: back - broken,
          });
        } catch (err) {}
        item.stockBack = true;
      }
      if (gone.length > 0) {
        myReturn.history.push({
          status: "Received",
          by: String(admin._id),
          byRole: "admin",
          note: (
            "the stock was not given back, the product is no longer in the store: " +
            gone.join(", ")
          ).slice(0, 200),
        });
      }
      const exists = await Refund.findOne({
        returnId: String(myReturn._id),
      }).session(session);
      if (!exists) {
        await Refund.create(
          [
            {
              order: String(myReturn.order),
              returnId: String(myReturn._id),
              user: String(myReturn.user),
              amount: myReturn.amount,
              method: refundMethod || "Cash",
              status: "Pending",
              note: "",
              attempts: [],
              dueAt: new Date(Date.now() + 7 * 24 * 3600 * 1000),
            },
          ],
          { session },
        );
      }
    }
    if (typeof adminNote === "string") {
      myReturn.adminNote = adminNote.slice(0, 500);
    }
    myReturn.status = status;
    myReturn.history.push({
      status,
      by: String(admin._id),
      byRole: "admin",
      note: typeof adminNote === "string" ? adminNote.slice(0, 200) : "",
    });
    await myReturn.save({ session });
    await record(
      admin,
      {
        action: "RETURN_STATUS_CHANGED",
        entity: "Return",
        entityId: myReturn._id,
        entityName: String(myReturn.order).slice(-6),
        from,
        to: status,
      },
      session,
    );
    answer = myReturn;
  });
  if (status === "Received") {
    cache.del("productsCache");
  }
  return answer;
};

const setPickup = async ({ admin, returnId, body }) => {
  const myReturn = await Return.findById(returnId);
  if (!myReturn) {
    throw new AppError("return not found", 404);
  }
  if (!["Approved", "Requested"].includes(myReturn.status)) {
    throw new AppError(
      "the pickup is set after the return is approved, before it is received",
      400,
    );
  }
  const raw = String((body && body.date) || "").trim();
  if (!raw) {
    throw new AppError("write the day of the pickup", 400);
  }
  const when = new Date(raw);
  if (isNaN(when.getTime())) {
    throw new AppError("the pickup day is not a valid date", 400);
  }
  if (when.getTime() < Date.now() - 24 * 60 * 60 * 1000) {
    throw new AppError("the pickup day is in the past", 400);
  }
  const window = String((body && body.window) || "").trim();
  const note = String((body && body.note) || "").trim();
  myReturn.pickup = {
    scheduledFor: when,
    window: window.slice(0, 60),
    note: note.slice(0, 300),
    setAt: new Date(),
    setBy: String((admin && (admin.name || admin.id)) || ""),
  };
  myReturn.history.push({
    status: myReturn.status,
    by: String((admin && (admin.name || admin.id)) || ""),
    byRole: "admin",
    note: "pickup on " + when.toISOString().slice(0, 10),
  });
  await myReturn.save();
  await record(admin, {
    action: "RETURN_PICKUP_SET",
    entity: "Return",
    entityId: myReturn._id,
    entityName: String(myReturn._id).slice(-6),
    to: when.toISOString().slice(0, 10) + (window ? " " + window : ""),
  });
  await notifyUser(myReturn.user, {
    type: "NEW_RETURN",
    title:
      "We will collect the return on " +
      when.toLocaleDateString("en-GB") +
      (window ? " (" + window + ")" : ""),
    link: "/orders",
  });
  try {
    const customer = await User.findById(myReturn.user).select("name email");
    if (customer && customer.email) {
      mail
        .sendMailWithRetry({
          to: customer.email,
          subject: "The day we collect your return",
          text:
            `Hello ${customer.name || ""},\n\n` +
            `We will come to collect the return on ${when.toLocaleDateString("en-GB")}` +
            (window ? ` between ${window}` : "") +
            `.\n${note ? note + "\n" : ""}\nKeep the pieces packed and ready.\n`,
        })
        .catch(() => {});
    }
  } catch (err) {
    logger.error(`pickup email failed: ${err.message}`);
  }
  return myReturn;
};

module.exports = { addReturn, myReturns, allReturns, updateStatus, setPickup };
