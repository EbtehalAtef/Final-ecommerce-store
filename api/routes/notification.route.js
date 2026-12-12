const {
  getMyNotifications,
  getUnreadCount,
  markRead,
  markAllRead,
  getPreferences,
  setPreferences,
} = require("../controllers/notification.controller");
const express = require("express");
const router = express.Router();
const { authenticate } = require("../middlewares/auth.middleware");

router.get("/", authenticate, getMyNotifications);
router.get("/unread-count", authenticate, getUnreadCount);
router.get("/preferences", authenticate, getPreferences);
router.put("/preferences", authenticate, setPreferences);
router.put("/read-all", authenticate, markAllRead);
router.put("/:id/read", authenticate, markRead);
module.exports = router;
