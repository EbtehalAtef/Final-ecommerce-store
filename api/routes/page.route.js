const {
  getPage,
  getAllPages,
  updatePage,
} = require("../controllers/page.controller");
const express = require("express");
const router = express.Router();
const { authenticate } = require("../middlewares/auth.middleware");
const { requirePermission } = require("../middlewares/role.middleware");

router.get("/", getAllPages);
router.get("/:slug", getPage);
router.put("/:slug", authenticate, requirePermission("content"), updatePage);
module.exports = router;
