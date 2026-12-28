const Testimonial = require("../models/testimonial.model");
const Product = require("../models/product.model");
const logger = require("../utils/logger.util");

const round1 = (n) => Math.round(n * 10) / 10;

const refreshProductRating = async (productId) => {
  if (!productId) {
    return null;
  }
  const rows = await Testimonial.aggregate([
    { $match: { productId: String(productId), status: "Accepted" } },
    { $group: { _id: null, avg: { $avg: "$rank" }, count: { $sum: 1 } } },
  ]);
  const avg = rows.length > 0 ? round1(rows[0].avg) : 0;
  const count = rows.length > 0 ? rows[0].count : 0;
  await Product.updateOne(
    { _id: productId },
    { ratingAvg: avg, ratingCount: count },
  );
  return { ratingAvg: avg, ratingCount: count };
};

const refreshAll = async () => {
  const rows = await Testimonial.aggregate([
    { $match: { status: "Accepted", productId: { $type: "string" } } },
    {
      $group: {
        _id: "$productId",
        avg: { $avg: "$rank" },
        count: { $sum: 1 },
      },
    },
  ]);
  for (const row of rows) {
    await Product.updateOne(
      { _id: row._id },
      { ratingAvg: round1(row.avg), ratingCount: row.count },
    );
  }
  logger.info(`ratings refreshed for ${rows.length} products`);
  return rows.length;
};

module.exports = { refreshProductRating, refreshAll };
