const Refund = require("../models/refund.model");
const Order = require("../models/order.model");
const mongoose = require("mongoose");
const { getPaging } = require("../config/paging");
const AppError = require("../utils/appError.util");
const asyncError = require("../utils/catchAsync.util");
const { record } = require("../utils/audit.util");
const { notifyUser } = require("../utils/notify.util");

exports.getAllRefunds = asyncError(async (req, res) => {
  const filter = {};
  if (req.query.status) {
    const allowed = Refund.schema.path("status").enumValues || [];
    if (!allowed.includes(String(req.query.status))) {
      throw new AppError("status must be one of: " + allowed.join(", "), 400);
    }
    filter.status = String(req.query.status);
  }
  const paging = getPaging(req.query, 10, 50);
  const total = await Refund.countDocuments(filter);
  const myRefunds = await Refund.find(filter)
    .sort("-createdAt _id")
    .skip(paging.skip)
    .limit(paging.limit);
  res
    .status(200)
    .json({
      message: "all refunds",
      data: myRefunds,
      page: paging.page,
      pages: Math.max(1, Math.ceil(total / paging.limit)),
      total,
    });
});

exports.getOverdueRefunds = asyncError(async (req, res) => {
  const filter = { status: "Pending", dueAt: { $ne: null, $lt: new Date() } };
  const total = await Refund.countDocuments(filter);
  const rows = await Refund.find(filter).sort("dueAt _id");
  res.status(200).json({ message: "overdue refunds", data: rows, total });
});

exports.getMyRefunds = asyncError(async (req, res) => {
  const paging = getPaging(req.query, 10, 50);
  const filter = { user: String(req.user._id) };
  const total = await Refund.countDocuments(filter);
  const myRefunds = await Refund.find(filter)
    .sort("-createdAt _id")
    .skip(paging.skip)
    .limit(paging.limit);
  res
    .status(200)
    .json({
      message: "my refunds",
      data: myRefunds,
      page: paging.page,
      pages: Math.max(1, Math.ceil(total / paging.limit)),
      total,
    });
});

const refundMoves = { Pending: ["Paid", "Failed"], Failed: ["Paid"], Paid: [] };
const canMove = (from, to) => (refundMoves[from] || []).includes(to);

exports.updateRefund = asyncError(async (req, res) => {
  const { status, method, note, reference } = req.body;
  if (status !== undefined && !Refund.statuses.includes(status)) {
    throw new AppError(
      "status must be one of: " + Refund.statuses.join(", "),
      400,
    );
  }
  if (method !== undefined && !Refund.methods.includes(method)) {
    throw new AppError(
      "method must be one of: " + Refund.methods.join(", "),
      400,
    );
  }
  let updated = null;
  let movedToPaid = false;
  await mongoose.connection.transaction(async (session) => {
    const myRefund = await Refund.findById(req.params.id).session(session);
    if (!myRefund) {
      throw new AppError("refund not found", 404);
    }
    const moved = status !== undefined && status !== myRefund.status;
    if (moved && !canMove(myRefund.status, status)) {
      throw new AppError(
        `a refund can not go from ${myRefund.status} to ${status}`,
        400,
      );
    }
    if (
      myRefund.status === "Paid" &&
      method !== undefined &&
      method !== myRefund.method
    ) {
      throw new AppError(
        "the method can not change after the refund was paid. Write the correction in a note instead",
        400,
      );
    }
    const finalMethod = method !== undefined ? method : myRefund.method;
    const finalReference =
      typeof reference === "string" ? reference.trim() : "";
    if (
      moved &&
      status === "Paid" &&
      ["Bank Transfer", "Vodafone Cash", "InstaPay"].includes(finalMethod) &&
      !finalReference
    ) {
      throw new AppError(
        `write the number of the transfer (the reference) for ${finalMethod}`,
        400,
      );
    }
    if (moved && status === "Paid") {
      const theOrder = await Order.findById(myRefund.order).session(session);
      if (!theOrder) {
        throw new AppError("the order of this refund was not found", 409);
      }
      const others = await Refund.find({
        order: myRefund.order,
        status: "Paid",
        _id: { $ne: myRefund._id },
      }).session(session);
      const paidOthers = others.reduce(
        (sum, r) => sum + Number(r.amount || 0),
        0,
      );
      const after =
        Math.round((paidOthers + Number(myRefund.amount)) * 100) / 100;
      const owed = Math.round(Number(theOrder.total) * 100) / 100;
      if (after > owed) {
        throw new AppError(
          `this refund would pay ${after} EGP but the order is ${owed} EGP`,
          400,
        );
      }
      await Order.updateOne(
        { _id: theOrder._id },
        { $inc: { refundMoves: 1 } },
        { session },
      );
    }
    const set = {};
    if (typeof note === "string") {
      set.note = note.slice(0, 500);
    }
    if (method !== undefined) {
      set.method = method;
    }
    if (moved) {
      set.status = status;
    }
    const update = {};
    if (Object.keys(set).length > 0) {
      update.$set = set;
    }
    if (moved) {
      update.$push = {
        attempts: {
          at: new Date(),
          by: String(req.user._id),
          result: status,
          method: finalMethod,
          amount: Number(myRefund.amount) || 0,
          note: typeof note === "string" ? note.slice(0, 200) : "",
          reference: finalReference.slice(0, 100),
        },
      };
    }
    if (Object.keys(update).length === 0) {
      updated = myRefund;
      return;
    }
    const filter = { _id: myRefund._id };
    if (moved) {
      filter.status = myRefund.status;
    }
    if (moved || method !== undefined) {
      filter.method = myRefund.method;
    }
    updated = await Refund.findOneAndUpdate(filter, update, {
      new: true,
      session,
    });
    if (!updated) {
      throw new AppError(
        "another admin changed this refund at the same moment. Reload and try again",
        409,
      );
    }
    movedToPaid = moved && status === "Paid";
  });
  await record(req.user, {
    action: "REFUND_CHANGED",
    entity: "Refund",
    entityId: updated._id,
    entityName: String(updated.order).slice(-6),
    to: updated.status,
    note: updated.method,
  });
  if (movedToPaid) {
    await notifyUser(updated.user, {
      type: "ORDER_STATUS",
      title: "Your refund was paid",
      body: `${updated.amount} EGP by ${updated.method}`,
      link: "/orders",
    });
  }
  res.status(200).json({ message: "refund updated", data: updated });
});
