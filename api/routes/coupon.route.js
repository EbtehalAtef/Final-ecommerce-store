const express = require("express");
const {
  getAllCoupons,
  addCoupon,
  updateCoupon,
  deleteCoupon,
  checkCoupon,
  myCouponHistory,
  getAllPromotions,
  addPromotion,
  updatePromotion,
  deletePromotion,
} = require("../controllers/coupon.controller");
const { authenticate } = require("../middlewares/auth.middleware");
const {
  authorize,
  requirePermission,
} = require("../middlewares/role.middleware");
const router = express.Router();

router.post("/check", authenticate, authorize("user"), checkCoupon);
router.get("/mine", authenticate, authorize("user"), myCouponHistory);

router.get("/", authenticate, requirePermission("marketing"), getAllCoupons);
router.post("/", authenticate, requirePermission("marketing"), addCoupon);
router.patch(
  "/:id",
  authenticate,
  requirePermission("marketing"),
  updateCoupon,
);
router.delete(
  "/:id",
  authenticate,
  requirePermission("marketing"),
  deleteCoupon,
);

router.get(
  "/promotion/all",
  authenticate,
  requirePermission("marketing"),
  getAllPromotions,
);
router.post(
  "/promotion",
  authenticate,
  requirePermission("marketing"),
  addPromotion,
);
router.patch(
  "/promotion/:id",
  authenticate,
  requirePermission("marketing"),
  updatePromotion,
);
router.delete(
  "/promotion/:id",
  authenticate,
  requirePermission("marketing"),
  deletePromotion,
);

module.exports = router;
