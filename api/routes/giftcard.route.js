const express = require("express");
const router = express.Router();
const {
  create,
  list,
  setActive,
  check,
} = require("../controllers/giftcard.controller");
const { authenticate } = require("../middlewares/auth.middleware");
const { authorize } = require("../middlewares/role.middleware");

router.post("/check", authenticate, check);
router.get("/", authenticate, authorize("admin"), list);
router.post("/", authenticate, authorize("admin"), create);
router.put("/:id", authenticate, authorize("admin"), setActive);

module.exports = router;
