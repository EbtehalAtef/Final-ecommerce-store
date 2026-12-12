const {
  getPage,
  getAllPages,
  updatePage,
} = require("../controllers/page.controller");
const express = require("express");
const router = express.Router();
const { authenticate } = require("../middlewares/auth.middleware");
const { authorize } = require("../middlewares/role.middleware");

router.get("/", getAllPages);
router.get("/:slug", getPage);
router.put("/:slug", authenticate, authorize("admin"), updatePage);
module.exports = router;
