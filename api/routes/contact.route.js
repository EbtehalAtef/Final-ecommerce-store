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
const { authorize } = require("../middlewares/role.middleware");

router.post("/", optionalAuth, addMessage);
router.get("/", authenticate, authorize("admin"), getAllMessages);
router.get("/:id", authenticate, authorize("admin"), getMessage);
router.put("/:id/status", authenticate, authorize("admin"), updateStatus);
router.delete("/:id", authenticate, authorize("admin"), deleteMessage);
module.exports = router;
