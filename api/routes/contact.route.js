const {
  addMessage,
  getAllMessages,
  getMessage,
  updateStatus,
  deleteMessage,
} = require("../controllers/message.controller");
const express = require("express");
const router = express.Router();
const { authenticate } = require("../middlewares/auth.middleware");
const { optionalAuth } = require("../middlewares/optionalauth.middleware");
const { requirePermission } = require("../middlewares/role.middleware");

router.post("/", optionalAuth, addMessage);
router.get("/", authenticate, requirePermission("customers"), getAllMessages);
router.get("/:id", authenticate, requirePermission("customers"), getMessage);
router.put(
  "/:id/status",
  authenticate,
  requirePermission("customers"),
  updateStatus,
);
router.delete(
  "/:id",
  authenticate,
  requirePermission("customers"),
  deleteMessage,
);
module.exports = router;
