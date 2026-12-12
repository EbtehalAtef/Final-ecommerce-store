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
const { authorize } = require("../middlewares/role.middleware");
const router = express.Router();

router.post("/check", authenticate, authorize("user"), checkCoupon);
router.get("/mine", authenticate, authorize("user"), myCouponHistory);

router.get("/", authenticate, authorize("admin"), getAllCoupons);
router.post("/", authenticate, authorize("admin"), addCoupon);
router.patch("/:id", authenticate, authorize("admin"), updateCoupon);
router.delete("/:id", authenticate, authorize("admin"), deleteCoupon);

router.get(
  "/promotion/all",
  authenticate,
  authorize("admin"),
  getAllPromotions,
);
router.post("/promotion", authenticate, authorize("admin"), addPromotion);
router.patch(
  "/promotion/:id",
  authenticate,
  authorize("admin"),
  updatePromotion,
);
router.delete(
  "/promotion/:id",
  authenticate,
  authorize("admin"),
  deletePromotion,
);

module.exports = router;
