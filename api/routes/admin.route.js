const {
  getDashboard,
  getSalesReport,
  getSearchReport,
  sendTestMail,
} = require("../controllers/admin.controller");
const { getAuditLog } = require("../controllers/audit.controller");
const {
  createBackup,
  restoreDB,
} = require("../controllers/database.controller");
const { ordersCsv, productsCsv } = require("../controllers/export.controller");
const {
  listStaff,
  addStaff,
  updateStaff,
  deleteStaff,
} = require("../controllers/staff.controller");
const express = require("express");
const router = express.Router();
const { authenticate } = require("../middlewares/auth.middleware");
const {
  authorize,
  requirePermission,
  isStaff,
} = require("../middlewares/role.middleware");

router.get("/dashboard", authenticate, isStaff, getDashboard);
router.get(
  "/reports/sales",
  authenticate,
  requirePermission("reports"),
  getSalesReport,
);
router.get(
  "/reports/searches",
  authenticate,
  requirePermission("reports"),
  getSearchReport,
);
router.get("/audit", authenticate, requirePermission("reports"), getAuditLog);
router.get(
  "/export/orders.csv",
  authenticate,
  requirePermission("reports"),
  ordersCsv,
);
router.get(
  "/export/products.csv",
  authenticate,
  requirePermission("reports"),
  productsCsv,
);
router.get("/staff", authenticate, authorize("admin"), listStaff);
router.post("/staff", authenticate, authorize("admin"), addStaff);
router.put("/staff/:id", authenticate, authorize("admin"), updateStaff);
router.delete("/staff/:id", authenticate, authorize("admin"), deleteStaff);
router.post("/mail-test", authenticate, authorize("admin"), sendTestMail);
router.post("/create-backup", authenticate, authorize("admin"), createBackup);
router.put("/restore", authenticate, authorize("admin"), restoreDB);
module.exports = router;
