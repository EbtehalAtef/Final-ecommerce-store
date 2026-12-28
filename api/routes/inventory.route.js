const {
  addMovement,
  getMovements,
  getLowStock,
  getReconciliation,
} = require("../controllers/inventory.controller");
const express = require("express");
const router = express.Router();
const { authenticate } = require("../middlewares/auth.middleware");
const { requirePermission } = require("../middlewares/role.middleware");

router.get("/", authenticate, requirePermission("products"), getMovements);
router.get(
  "/low-stock",
  authenticate,
  requirePermission("products"),
  getLowStock,
);
router.get(
  "/reconciliation",
  authenticate,
  requirePermission("products"),
  getReconciliation,
);
router.post("/", authenticate, requirePermission("products"), addMovement);
module.exports = router;
