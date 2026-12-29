const {
  getSeason,
  setSeason,
  getTax,
  setTax,
  getStore,
  getMinOrder,
  setMinOrder,
  setStore,
  setLogo,
  setHeroImage,
  setHeroImageSummer,
  setHeroImageWinter,
  getReturnWindow,
  setReturnWindow,
  getShipping,
  setShipping,
  shippingQuote,
  getWallet,
  setWallet,
  getSizeGuide,
  setSizeGuide,
  getCartReminder,
  setCartReminder,
  getLoyalty,
  setLoyalty,
  getBackupSchedule,
  setBackupSchedule,
  runBackupNow,
} = require("../controllers/setting.controller");
const { upload, checkImage } = require("../middlewares/upload.middleware");
const express = require("express");
const router = express.Router();
const { authenticate } = require("../middlewares/auth.middleware");
const { requirePermission } = require("../middlewares/role.middleware");
const { uploadLimiter } = require("../middlewares/ratelimit.middleware");

router.get("/season", getSeason);
router.put("/season", authenticate, requirePermission("settings"), setSeason);
router.get("/tax", getTax);
router.put("/tax", authenticate, requirePermission("settings"), setTax);
router.get("/shipping", getShipping);
router.get("/shipping/quote", shippingQuote);
router.put(
  "/shipping",
  authenticate,
  requirePermission("settings"),
  setShipping,
);
router.get(
  "/backup-schedule",
  authenticate,
  requirePermission("settings"),
  getBackupSchedule,
);
router.put(
  "/backup-schedule",
  authenticate,
  requirePermission("settings"),
  setBackupSchedule,
);
router.post(
  "/backup-now",
  authenticate,
  requirePermission("settings"),
  runBackupNow,
);
router.get("/wallet", getWallet);
router.put("/wallet", authenticate, requirePermission("settings"), setWallet);
router.get("/size-guide", getSizeGuide);
router.put(
  "/size-guide",
  authenticate,
  requirePermission("settings"),
  setSizeGuide,
);
router.get(
  "/cart-reminder",
  authenticate,
  requirePermission("settings"),
  getCartReminder,
);
router.put(
  "/cart-reminder",
  authenticate,
  requirePermission("settings"),
  setCartReminder,
);
router.get("/loyalty", getLoyalty);
router.put("/loyalty", authenticate, requirePermission("settings"), setLoyalty);
router.get("/return-window", getReturnWindow);
router.put(
  "/return-window",
  authenticate,
  requirePermission("settings"),
  setReturnWindow,
);
router.get("/min-order", getMinOrder);
router.put(
  "/min-order",
  authenticate,
  requirePermission("settings"),
  setMinOrder,
);
router.get("/store", getStore);
router.put("/store", authenticate, requirePermission("settings"), setStore);
router.put(
  "/logo",
  authenticate,
  requirePermission("settings"),
  uploadLimiter,
  upload.single("img"),
  checkImage,
  setLogo,
);
router.put(
  "/hero-image",
  authenticate,
  requirePermission("settings"),
  uploadLimiter,
  upload.single("img"),
  checkImage,
  setHeroImage,
);
router.put(
  "/hero-image-summer",
  authenticate,
  requirePermission("settings"),
  uploadLimiter,
  upload.single("img"),
  checkImage,
  setHeroImageSummer,
);
router.put(
  "/hero-image-winter",
  authenticate,
  requirePermission("settings"),
  uploadLimiter,
  upload.single("img"),
  checkImage,
  setHeroImageWinter,
);
module.exports = router;
