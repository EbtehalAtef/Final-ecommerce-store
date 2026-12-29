const {
  getAllProducts,
  addProduct,
  importProducts,
  updateProduct,
  deleteProduct,
  relatedProducts,
  watchPrice,
  unwatchPrice,
  priceWatchState,
  getProductBySlug,
  getPriceHistory,
  subscribeStockAlert,
  unsubscribeStockAlert,
  frequentlyBought,
  recentlyViewed,
  recordView,
  addProductImage,
  variantOptions,
  suggestOutfit,
} = require("../controllers/product.controller");
const {
  upload,
  checkImage,
  uploadCsv,
} = require("../middlewares/upload.middleware");
const { optionalAuth } = require("../middlewares/optionalauth.middleware");
const express = require("express");
const router = express.Router();
const { authenticate } = require("../middlewares/auth.middleware");
const { requirePermission } = require("../middlewares/role.middleware");
const {
  uploadLimiter,
  alertLimiter,
} = require("../middlewares/ratelimit.middleware");

router.get("/", optionalAuth, getAllProducts);
router.get("/options", optionalAuth, variantOptions);
router.get("/outfit", optionalAuth, suggestOutfit);
router.get("/related/:slug", optionalAuth, relatedProducts);
router.get("/:id/price-watch", authenticate, priceWatchState);
router.post("/:id/price-watch", optionalAuth, watchPrice);
router.delete("/:id/price-watch", authenticate, unwatchPrice);
router.get("/recently-viewed", optionalAuth, recentlyViewed);
router.get("/:id/frequently-bought", optionalAuth, frequentlyBought);
router.get(
  "/:id/price-history",
  authenticate,
  requirePermission("products"),
  getPriceHistory,
);
router.post(
  "/:id/stock-alert",
  optionalAuth,
  alertLimiter,
  subscribeStockAlert,
);
router.post("/stock-alert/unsubscribe", unsubscribeStockAlert);
router.post("/:id/view", optionalAuth, recordView);
router.get("/:slug", optionalAuth, getProductBySlug);
router.post(
  "/",
  authenticate,
  requirePermission("products"),
  uploadLimiter,
  upload.single("img"),
  checkImage,
  addProduct,
);
router.post(
  "/import",
  authenticate,
  requirePermission("products"),
  uploadLimiter,
  uploadCsv.single("file"),
  importProducts,
);
router.put(
  "/:id/images",
  authenticate,
  requirePermission("products"),
  uploadLimiter,
  upload.single("img"),
  checkImage,
  addProductImage,
);
router.put(
  "/:id",
  authenticate,
  requirePermission("products"),
  uploadLimiter,
  upload.single("img"),
  checkImage,
  updateProduct,
);
router.delete(
  "/:id",
  authenticate,
  requirePermission("products"),
  deleteProduct,
);
module.exports = router;
