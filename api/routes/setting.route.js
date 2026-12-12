const {
  getSeason,
  setSeason,
  getTax,
  setTax,
  getStore,
  setStore,
  setLogo,
  setHeroImage,
  getReturnWindow,
  setReturnWindow,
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
module.exports = router;
