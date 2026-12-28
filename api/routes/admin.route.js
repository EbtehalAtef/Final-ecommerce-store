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
const express = require("express");
const router = express.Router();
const { authenticate } = require("../middlewares/auth.middleware");
const { authorize } = require("../middlewares/role.middleware");

router.get("/dashboard", authenticate, authorize("admin"), getDashboard);
router.get("/reports/sales", authenticate, authorize("admin"), getSalesReport);
router.get(
  "/reports/searches",
  authenticate,
  authorize("admin"),
  getSearchReport,
);
router.get("/audit", authenticate, authorize("admin"), getAuditLog);
router.get("/export/orders.csv", authenticate, authorize("admin"), ordersCsv);
router.get(
  "/export/products.csv",
  authenticate,
  authorize("admin"),
  productsCsv,
);
router.post("/mail-test", authenticate, authorize("admin"), sendTestMail);
router.post("/create-backup", authenticate, authorize("admin"), createBackup);
router.put("/restore", authenticate, authorize("admin"), restoreDB);
module.exports = router;
