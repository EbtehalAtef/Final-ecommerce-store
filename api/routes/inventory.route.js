const {
  addMovement,
  getMovements,
  getLowStock,
  getReconciliation,
} = require("../controllers/inventory.controller");
const express = require("express");
const router = express.Router();
const { authenticate } = require("../middlewares/auth.middleware");
const { authorize } = require("../middlewares/role.middleware");

router.get("/", authenticate, authorize("admin"), getMovements);
router.get("/low-stock", authenticate, authorize("admin"), getLowStock);
router.get(
  "/reconciliation",
  authenticate,
  authorize("admin"),
  getReconciliation,
);
router.post("/", authenticate, authorize("admin"), addMovement);
module.exports = router;
