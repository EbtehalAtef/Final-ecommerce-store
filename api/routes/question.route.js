const express = require("express");
const router = express.Router();
const {
  listForProduct,
  ask,
  listAll,
  answer,
  hide,
  remove,
} = require("../controllers/question.controller");
const { authenticate } = require("../middlewares/auth.middleware");
const {
  authorize,
  requirePermission,
} = require("../middlewares/role.middleware");

router.get("/", listForProduct);
router.post("/", authenticate, authorize("user"), ask);
router.get("/all", authenticate, requirePermission("content"), listAll);
router.put("/:id/answer", authenticate, requirePermission("content"), answer);
router.put("/:id/hide", authenticate, requirePermission("content"), hide);
router.delete("/:id", authenticate, requirePermission("content"), remove);

module.exports = router;
