const {
  list,
  saveDraft,
  updateDraft,
  remove,
  send,
  unsubscribe,
  setMine,
} = require("../controllers/newsletter.controller");
const express = require("express");
const router = express.Router();
const { authenticate } = require("../middlewares/auth.middleware");
const { requirePermission } = require("../middlewares/role.middleware");

router.post("/unsubscribe/:token", unsubscribe);
router.put("/me", authenticate, setMine);
router.get("/", authenticate, requirePermission("marketing"), list);
router.post("/", authenticate, requirePermission("marketing"), saveDraft);
router.put("/:id", authenticate, requirePermission("marketing"), updateDraft);
router.delete("/:id", authenticate, requirePermission("marketing"), remove);
router.post("/:id/send", authenticate, requirePermission("marketing"), send);

module.exports = router;
