const Order = require("../models/order.model");
const Testimonial = require("../models/testimonial.model");
const Message = require("../models/message.model");
const User = require("../models/user.model");
const AppError = require("../utils/appError.util");
const asyncError = require("../utils/catchAsync.util");
const Product = require("../models/product.model");
const Return = require("../models/return.model");
const SearchHistory = require("../models/searchhistory.model");
const { record } = require("../utils/audit.util");

exports.getDashboard = asyncError(async (req, res) => {
  const LIST_MAX = 50;
  const [ordersCount, pendingCount, unseenCount] = await Promise.all([
    Order.countDocuments(),
    Testimonial.countDocuments({ status: "Pending" }),
    Message.countDocuments({ isSeen: false }),
  ]);
  const myOrders = await Order.find().sort("-createdAt").limit(LIST_MAX);
  const orders = myOrders.map((o) => ({
    _id: o._id,
    status: o.status,
    itemsCount: o.items.reduce((sum, item) => sum + item.quantity, 0),
    total: o.total,
    addressLabel: o.addressLabel,
    addressText: o.addressText,
    phone: o.phoneSnapshot,
    createdAt: o.createdAt,
  }));
  const pendingTestimonials = await Testimonial.find({ status: "Pending" })
    .sort("-createdAt")
    .limit(LIST_MAX);
  const unseenMessages = await Message.find({ isSeen: false })
    .sort("-createdAt")
    .limit(LIST_MAX);
  res.status(200).json({
    message: "dashboard",
    data: {
      orders: { count: ordersCount, list: orders },
      pendingTestimonials: { count: pendingCount, list: pendingTestimonials },
      unseenMessages: { count: unseenCount, list: unseenMessages },
    },
  });
});

const { cairoMidnight } = require("../utils/cairoTime.util");
const round2 = (n) => Math.round(n * 100) / 100;
exports.getSalesReport = asyncError(async (req, res) => {
  const { from, to } = req.query;
  if (!from || !to) {
    throw new AppError("from and to dates are required (YYYY-MM-DD)", 400);
  }
  const start = cairoMidnight(from);
  const lastDay = cairoMidnight(to);
  const end = isNaN(lastDay)
    ? lastDay
    : cairoMidnight(
        new Date(
          new Date(to + "T12:00:00.000Z").getTime() + 24 * 60 * 60 * 1000,
        )
          .toISOString()
          .slice(0, 10),
      );
  if (isNaN(start) || isNaN(end) || lastDay < start) {
    throw new AppError("dates are not valid", 400);
  }
  const [result] = await Order.aggregate([
    { $match: { deliveredAt: { $gte: start, $lt: end } } },
    {
      $addFields: {
        orderTotal: {
          $sum: {
            $map: {
              input: "$items",
              as: "i",
              in: { $multiply: ["$$i.price", "$$i.quantity"] },
            },
          },
        },
        orderQuantity: { $sum: "$items.quantity" },
        orderDiscount: {
          $add: [
            { $ifNull: ["$discount", 0] },
            { $ifNull: ["$bundleSaving", 0] },
          ],
        },
        pricedItems: {
          $map: {
            input: "$items",
            as: "i",
            in: {
              productId: "$$i.productId",
              name: "$$i.name",
              quantity: "$$i.quantity",
              price: "$$i.price",
              unitCost: {
                $cond: [
                  { $gte: [{ $ifNull: ["$$i.unitCost", -1] }, 0] },
                  "$$i.unitCost",
                  null,
                ],
              },
            },
          },
        },
      },
    },
    {
      $facet: {
        summary: [
          {
            $group: {
              _id: null,
              ordersCount: { $sum: 1 },
              itemsSold: { $sum: "$orderQuantity" },
              totalSales: { $sum: "$orderTotal" },
              totalDiscount: { $sum: "$orderDiscount" },
            },
          },
        ],
        products: [
          { $unwind: "$pricedItems" },
          {
            $group: {
              _id: "$pricedItems.productId",
              name: { $first: "$pricedItems.name" },
              quantity: { $sum: "$pricedItems.quantity" },
              total: {
                $sum: {
                  $multiply: ["$pricedItems.price", "$pricedItems.quantity"],
                },
              },
              cost: {
                $sum: {
                  $cond: [
                    { $eq: ["$pricedItems.unitCost", null] },
                    0,
                    {
                      $multiply: [
                        "$pricedItems.unitCost",
                        "$pricedItems.quantity",
                      ],
                    },
                  ],
                },
              },
              costMissingQuantity: {
                $sum: {
                  $cond: [
                    { $eq: ["$pricedItems.unitCost", null] },
                    "$pricedItems.quantity",
                    0,
                  ],
                },
              },
            },
          },
          { $sort: { total: -1, _id: 1 } },
        ],
        users: [
          {
            $group: {
              _id: "$user",
              totalSpent: { $sum: "$orderTotal" },
              totalPurchases: { $sum: 1 },
              totalQuantity: { $sum: "$orderQuantity" },
            },
          },
          { $sort: { totalSpent: -1, _id: 1 } },
          { $limit: 5 },
        ],
        months: [
          {
            $addFields: {
              cairo: {
                $dateToParts: {
                  date: "$deliveredAt",
                  timezone: "Africa/Cairo",
                },
              },
            },
          },
          {
            $group: {
              _id: { year: "$cairo.year", month: "$cairo.month" },
              totalRevenue: { $sum: "$orderTotal" },
              totalQuantity: { $sum: "$orderQuantity" },
              totalPurchases: { $sum: 1 },
            },
          },
          {
            $project: {
              _id: 0,
              year: "$_id.year",
              month: "$_id.month",
              totalRevenue: 1,
              totalQuantity: 1,
              totalPurchases: 1,
            },
          },
          { $sort: { year: 1, month: 1 } },
        ],
      },
    },
  ]);
  const summary = result.summary[0] || {
    ordersCount: 0,
    itemsSold: 0,
    totalSales: 0,
    totalDiscount: 0,
  };
  const totalSales = round2(summary.totalSales);
  const discountsTotal = round2(summary.totalDiscount);
  const products = result.products.map((p) => ({
    productId: p._id,
    name: p.name,
    quantity: p.quantity,
    total: round2(p.total),
  }));
  // A guest order has no account behind it, so its user id is empty. Asking
  // the database for an empty id throws, and that used to break the whole
  // report as soon as one guest order was in the range.
  const buyerIds = result.users
    .map((u) => String(u._id || ""))
    .filter((id) => /^[a-f0-9]{24}$/.test(id));
  const userDocs =
    buyerIds.length > 0
      ? await User.find({ _id: { $in: buyerIds } }, { name: true, email: true })
      : [];
  const topUsers = result.users.map((u) => {
    const id = String(u._id || "");
    const doc = userDocs.find((d) => String(d._id) === id);
    return {
      name: doc ? doc.name : "",
      email: doc ? doc.email : "",
      guest: id === "",
      totalSpent: round2(u.totalSpent),
      totalPurchases: u.totalPurchases,
      totalQuantity: u.totalQuantity,
    };
  });
  const months = result.months.map((m) => ({
    ...m,
    totalRevenue: round2(m.totalRevenue),
  }));
  const { ordersCount, itemsSold } = summary;
  const averageOrderValue =
    ordersCount > 0 ? round2(totalSales / ordersCount) : 0;
  const created = await Order.aggregate([
    { $match: { createdAt: { $gte: start, $lt: end } } },
    { $group: { _id: "$status", count: { $sum: 1 } } },
  ]);
  const by = Object.fromEntries(created.map((c) => [c._id, c.count]));
  const createdCount = created.reduce((sum, c) => sum + c.count, 0);
  const cancelledByUser = by["Cancelled by User"] || 0;
  const cancelledByAdmin = by["Cancelled by Admin"] || 0;
  const cancellation = {
    basis: "creation date",
    ordersCreated: createdCount,
    cancelledByUser,
    cancelledByAdmin,
    rejected: by["Rejected"] || 0,
    cancellationRate: createdCount
      ? round2(((cancelledByUser + cancelledByAdmin) / createdCount) * 100)
      : 0,
  };
  const returnRows = await Return.aggregate([
    { $match: { status: { $in: ["Approved", "Received"] } } },
    {
      $addFields: {
        orderId: {
          $convert: {
            input: "$order",
            to: "objectId",
            onError: null,
            onNull: null,
          },
        },
      },
    },
    { $match: { orderId: { $ne: null } } },
    {
      $lookup: {
        from: "orders",
        localField: "orderId",
        foreignField: "_id",
        as: "ordered",
      },
    },
    { $unwind: "$ordered" },
    { $match: { "ordered.deliveredAt": { $gte: start, $lt: end } } },
    {
      $group: {
        _id: null,
        amount: { $sum: { $ifNull: ["$amount", 0] } },
        count: { $sum: 1 },
      },
    },
  ]);
  const returnsTotal = round2((returnRows[0] || { amount: 0 }).amount);
  const returnsCount = (returnRows[0] || { count: 0 }).count;
  const costDocs = await Product.find({
    _id: {
      $in: products
        .map((p) => p.productId)
        .filter((id) => id && String(id).length === 24),
    },
  }).select("costPrice");
  const costById = new Map(
    costDocs.map((d) => [String(d._id), Number(d.costPrice) || 0]),
  );
  const costTotal = round2(
    result.products.reduce(
      (sum, p) =>
        sum +
        (p.cost || 0) +
        (p.costMissingQuantity || 0) * (costById.get(String(p._id)) || 0),
      0,
    ),
  );
  const netSales = round2(totalSales - discountsTotal - returnsTotal);
  const margin = round2(netSales - costTotal);
  const money = {
    basis: "delivery date",
    grossSales: totalSales,
    discounts: discountsTotal,
    returns: returnsTotal,
    returnsCount,
    netSales,
    costTotal,
    margin,
    marginPercent: netSales > 0 ? round2((margin / netSales) * 100) : 0,
    note: "sales and returns are both counted on the day the order was delivered, so a return is subtracted in the period that had the sale. The margin uses the unit cost saved on the order when it was placed, and the cost price saved on the product only for orders made before that was recorded",
  };
  res.status(200).json({
    message: "sales report",
    data: {
      from,
      to,
      timezone: "Africa/Cairo",
      basis: "delivery date",
      ordersCount,
      itemsSold,
      totalSales,
      discounts: discountsTotal,
      averageOrderValue,
      money,
      products,
      topUsers,
      monthlySales: months,
      cancellation,
    },
  });
});

exports.getSearchReport = asyncError(async (req, res) => {
  let days = Number(req.query.days);
  if (
    req.query.days !== undefined &&
    (!Number.isInteger(days) || days < 1 || days > 365)
  ) {
    throw new AppError("days must be a whole number from 1 to 365", 400);
  }
  if (req.query.days === undefined) {
    days = 30;
  }
  const from = new Date(Date.now() - days * 24 * 3600 * 1000);
  const [rows, total] = await Promise.all([
    SearchHistory.aggregate([
      { $match: { createdAt: { $gte: from } } },
      {
        $group: {
          _id: "$term",
          times: { $sum: 1 },
          lastAt: { $max: "$createdAt" },
        },
      },
      { $sort: { times: -1, _id: 1 } },
      { $limit: 50 },
    ]),
    SearchHistory.countDocuments({ createdAt: { $gte: from } }),
  ]);
  res.status(200).json({
    message: "search report",
    data: {
      days,
      total,
      terms: rows.map((r) => ({
        term: r._id,
        times: r.times,
        lastAt: r.lastAt,
      })),
    },
  });
});

exports.sendTestMail = asyncError(async (req, res) => {
  const mail = require("../utils/mail.util");
  const to = String(req.body.to || req.user.email || "").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(to)) {
    throw new AppError("write a valid email address to send the test to", 400);
  }
  const result = await mail.sendTest({ to });
  await record(req.user, {
    action: "MAIL_TEST_SENT",
    entity: "Setting",
    entityName: "smtp",
    to,
  });
  res.status(200).json({ message: "test message sent", data: result });
});
