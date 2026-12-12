const Message = require("../models/message.model");
const Order = require("../models/order.model");
const AppError = require("../utils/appError.util");
const asyncError = require("../utils/catchAsync.util");
const { notifyAdmins } = require("../utils/notify.util");
const { getPaging } = require("../config/paging");

exports.addMessage = asyncError(async (req, res) => {
  const { message, orderId } = req.body;
  const name = req.user ? req.user.name : String(req.body.name || "").trim();
  const email = req.user ? req.user.email : String(req.body.email || "").trim();
  if (!name) {
    throw new AppError("your name is required", 400);
  }
  if (!email) {
    throw new AppError("your email is required", 400);
  }
  const data = { name, email, message };
  if (orderId !== undefined && orderId !== null && orderId !== "") {
    if (typeof orderId !== "string" || !/^[a-f0-9]{24}$/.test(orderId)) {
      throw new AppError("orderId is not valid", 400);
    }
    if (
      !req.user ||
      !(await Order.exists({ _id: orderId, user: String(req.user._id) }))
    ) {
      throw new AppError("order not found", 404);
    }
    data.orderId = orderId;
  }
  const myMessage = await Message.create(data);
  await notifyAdmins({
    type: "NEW_MESSAGE",
    title: "New message",
    body: `From ${myMessage.name}${myMessage.orderId ? " about order " + myMessage.orderId.slice(-6) : ""}`,
    link: "/admin/messages",
  });
  res.status(201).json({ message: "message sent", data: myMessage });
});

exports.getAllMessages = asyncError(async (req, res) => {
  const filter = {};
  if (req.query.status) {
    filter.status = req.query.status;
  }
  if (req.query.isSeen) {
    filter.isSeen = req.query.isSeen === "true";
  }
  const paging = getPaging(req.query, 10, 50);
  const total = await Message.countDocuments(filter);
  const myMessages = await Message.find(filter)
    .sort("isSeen -createdAt _id")
    .skip(paging.skip)
    .limit(paging.limit);
  const orderIds = [
    ...new Set(myMessages.map((m) => m.orderId).filter(Boolean)),
  ];
  const linked =
    orderIds.length > 0
      ? await Order.find(
          { _id: { $in: orderIds } },
          { status: true, total: true, createdAt: true },
        )
      : [];
  const byId = new Map(linked.map((o) => [String(o._id), o]));
  const data = myMessages.map((m) => {
    const o = m.orderId ? byId.get(m.orderId) : null;
    return {
      ...m.toObject(),
      order: o
        ? {
            _id: o._id,
            shortId: String(o._id).slice(-6),
            status: o.status,
            total: o.total,
          }
        : null,
    };
  });
  res
    .status(200)
    .json({
      message: "all messages",
      data,
      page: paging.page,
      pages: Math.max(1, Math.ceil(total / paging.limit)),
      total,
    });
});

exports.getMessage = asyncError(async (req, res) => {
  const myMessage = await Message.findByIdAndUpdate(
    req.params.id,
    { isSeen: true },
    { new: true },
  );
  if (!myMessage) {
    throw new AppError("message not found", 404);
  }
  res.status(200).json({ message: "message", data: myMessage });
});

exports.updateStatus = asyncError(async (req, res) => {
  const { status } = req.body;
  const myMessage = await Message.findByIdAndUpdate(
    req.params.id,
    { status },
    { new: true, runValidators: true },
  );
  if (!myMessage) {
    throw new AppError("message not found", 404);
  }
  res.status(200).json({ message: "status updated", data: myMessage });
});

exports.deleteMessage = asyncError(async (req, res) => {
  const myMessage = await Message.findByIdAndDelete(req.params.id);
  if (!myMessage) {
    throw new AppError("message not found", 404);
  }
  res.status(200).json({ message: "message deleted", data: myMessage });
});
