const {
  checkout,
  getMyOrders,
  getMyOrder,
  cancelMyOrder,
  getAllOrders,
  updateStatus,
  updateShipping,
  updatePayment,
  guestCheckout,
} = require("../controllers/order.controller");
const express = require("express");
const router = express.Router();
const { authenticate } = require("../middlewares/auth.middleware");
const { authorize } = require("../middlewares/role.middleware");

router.post("/guest", guestCheckout);
router.post("/", authenticate, authorize("user"), checkout);
router.get("/mine", authenticate, authorize("user"), getMyOrders);
router.get("/mine/:id", authenticate, authorize("user"), getMyOrder);
router.put("/mine/:id/cancel", authenticate, authorize("user"), cancelMyOrder);
router.get("/", authenticate, authorize("admin"), getAllOrders);
router.put("/:id/status", authenticate, authorize("admin"), updateStatus);
router.put("/:id/shipping", authenticate, authorize("admin"), updateShipping);
router.put("/:id/payment", authenticate, authorize("admin"), updatePayment);
module.exports = router;
