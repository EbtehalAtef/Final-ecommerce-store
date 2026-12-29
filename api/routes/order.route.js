const {
  checkout,
  trackOrder,
  requestChange,
  answerChange,
  getOneOrder,
  getMyOrders,
  getMyOrder,
  cancelMyOrder,
  getAllOrders,
  updateStatus,
  updateShipping,
  updatePayment,
  guestCheckout,
  rateMyOrder,
  getMyOrderFeedback,
  rateGuestOrder,
  getAllFeedback,
} = require("../controllers/order.controller");
const express = require("express");
const router = express.Router();
const { authenticate } = require("../middlewares/auth.middleware");
const {
  authorize,
  requirePermission,
} = require("../middlewares/role.middleware");
const { trackLimiter } = require("../middlewares/ratelimit.middleware");

router.get("/track", trackLimiter, trackOrder);
router.post("/guest", guestCheckout);
router.post("/", authenticate, authorize("user"), checkout);
router.get("/mine", authenticate, authorize("user"), getMyOrders);
router.get("/mine/:id", authenticate, authorize("user"), getMyOrder);
router.put("/mine/:id/cancel", authenticate, authorize("user"), cancelMyOrder);
router.post("/mine/:id/feedback", authenticate, authorize("user"), rateMyOrder);
router.get(
  "/mine/:id/feedback",
  authenticate,
  authorize("user"),
  getMyOrderFeedback,
);
router.post(
  "/mine/:id/change-request",
  authenticate,
  authorize("user"),
  requestChange,
);
router.get(
  "/feedback/all",
  authenticate,
  requirePermission("orders"),
  getAllFeedback,
);
router.post("/feedback", rateGuestOrder);
router.get("/", authenticate, requirePermission("orders"), getAllOrders);
router.get("/:id", authenticate, requirePermission("orders"), getOneOrder);
router.put(
  "/:id/status",
  authenticate,
  requirePermission("orders"),
  updateStatus,
);
router.put(
  "/:id/shipping",
  authenticate,
  requirePermission("orders"),
  updateShipping,
);
router.put(
  "/:id/payment",
  authenticate,
  requirePermission("orders"),
  updatePayment,
);
router.put(
  "/:id/change-request/:requestId",
  authenticate,
  requirePermission("orders"),
  answerChange,
);
module.exports = router;
