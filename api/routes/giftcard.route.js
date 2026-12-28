const express = require("express");
const router = express.Router();
const {
  create,
  list,
  setActive,
  check,
} = require("../controllers/giftcard.controller");
const { authenticate } = require("../middlewares/auth.middleware");
const { requirePermission } = require("../middlewares/role.middleware");

router.post("/check", authenticate, check);
router.get("/", authenticate, requirePermission("orders"), list);
router.post("/", authenticate, requirePermission("orders"), create);
router.put("/:id", authenticate, requirePermission("orders"), setActive);

module.exports = router;
