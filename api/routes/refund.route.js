const {
  getAllRefunds,
  getOverdueRefunds,
  getMyRefunds,
  updateRefund,
} = require("../controllers/refund.controller");
const express = require("express");
const router = express.Router();
const { authenticate } = require("../middlewares/auth.middleware");
const {
  authorize,
  requirePermission,
} = require("../middlewares/role.middleware");

router.get("/", authenticate, requirePermission("orders"), getAllRefunds);
router.get(
  "/overdue",
  authenticate,
  requirePermission("orders"),
  getOverdueRefunds,
);
router.get("/mine", authenticate, authorize("user"), getMyRefunds);
router.put("/:id", authenticate, requirePermission("orders"), updateRefund);
module.exports = router;
