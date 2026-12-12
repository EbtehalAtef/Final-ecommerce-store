const {
  getAllRefunds,
  getOverdueRefunds,
  getMyRefunds,
  updateRefund,
} = require("../controllers/refund.controller");
const express = require("express");
const router = express.Router();
const { authenticate } = require("../middlewares/auth.middleware");
const { authorize } = require("../middlewares/role.middleware");

router.get("/", authenticate, authorize("admin"), getAllRefunds);
router.get("/overdue", authenticate, authorize("admin"), getOverdueRefunds);
router.get("/mine", authenticate, authorize("user"), getMyRefunds);
router.put("/:id", authenticate, authorize("admin"), updateRefund);
module.exports = router;
