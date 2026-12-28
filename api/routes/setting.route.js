const {
  getSeason,
  setSeason,
  getTax,
  setTax,
  getStore,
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
} = require("../controllers/setting.controller");
const { upload, checkImage } = require("../middlewares/upload.middleware");
const express = require("express");
const router = express.Router();
const { authenticate } = require("../middlewares/auth.middleware");
const { authorize } = require("../middlewares/role.middleware");
const { uploadLimiter } = require("../middlewares/ratelimit.middleware");

router.get("/season", getSeason);
router.put("/season", authenticate, authorize("admin"), setSeason);
router.get("/tax", getTax);
router.put("/tax", authenticate, authorize("admin"), setTax);
router.get("/shipping", getShipping);
router.get("/shipping/quote", shippingQuote);
router.put("/shipping", authenticate, authorize("admin"), setShipping);
router.get("/wallet", getWallet);
router.put("/wallet", authenticate, authorize("admin"), setWallet);
router.get("/size-guide", getSizeGuide);
router.put("/size-guide", authenticate, authorize("admin"), setSizeGuide);
router.get("/cart-reminder", authenticate, authorize("admin"), getCartReminder);
router.put("/cart-reminder", authenticate, authorize("admin"), setCartReminder);
router.get("/loyalty", getLoyalty);
router.put("/loyalty", authenticate, authorize("admin"), setLoyalty);
router.get("/return-window", getReturnWindow);
router.put("/return-window", authenticate, authorize("admin"), setReturnWindow);
router.get("/store", getStore);
router.put("/store", authenticate, authorize("admin"), setStore);
router.put(
  "/logo",
  authenticate,
  authorize("admin"),
  uploadLimiter,
  upload.single("img"),
  checkImage,
  setLogo,
);
router.put(
  "/hero-image",
  authenticate,
  authorize("admin"),
  uploadLimiter,
  upload.single("img"),
  checkImage,
  setHeroImage,
);
router.put(
  "/hero-image-summer",
  authenticate,
  authorize("admin"),
  uploadLimiter,
  upload.single("img"),
  checkImage,
  setHeroImageSummer,
);
router.put(
  "/hero-image-winter",
  authenticate,
  authorize("admin"),
  uploadLimiter,
  upload.single("img"),
  checkImage,
  setHeroImageWinter,
);
module.exports = router;
