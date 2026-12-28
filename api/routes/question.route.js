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
const { authorize } = require("../middlewares/role.middleware");

router.get("/", listForProduct);
router.post("/", authenticate, authorize("user"), ask);
router.get("/all", authenticate, authorize("admin"), listAll);
router.put("/:id/answer", authenticate, authorize("admin"), answer);
router.put("/:id/hide", authenticate, authorize("admin"), hide);
router.delete("/:id", authenticate, authorize("admin"), remove);

module.exports = router;
