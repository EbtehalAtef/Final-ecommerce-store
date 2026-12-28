const {
  addReturn,
  getMyReturns,
  getAllReturns,
  updateReturnStatus,
  setPickup,
} = require("../controllers/return.controller");
const express = require("express");
const router = express.Router();
const { authenticate } = require("../middlewares/auth.middleware");
const {
  authorize,
  requirePermission,
} = require("../middlewares/role.middleware");

router.post("/", authenticate, authorize("user"), addReturn);
router.get("/mine", authenticate, authorize("user"), getMyReturns);
router.get("/", authenticate, requirePermission("orders"), getAllReturns);
router.put(
  "/:id/status",
  authenticate,
  requirePermission("orders"),
  updateReturnStatus,
);
router.put("/:id/pickup", authenticate, requirePermission("orders"), setPickup);
module.exports = router;
