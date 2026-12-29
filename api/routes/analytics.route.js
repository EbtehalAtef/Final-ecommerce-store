const express = require("express");
const router = express.Router();
const {
  hit,
  summary,
  getTracking,
  setTracking,
} = require("../controllers/analytics.controller");
const { authenticate } = require("../middlewares/auth.middleware");
const { requirePermission } = require("../middlewares/role.middleware");
const { trackLimiter } = require("../middlewares/ratelimit.middleware");

router.post("/hit", trackLimiter, hit);
router.get("/tracking", getTracking);
router.get("/summary", authenticate, requirePermission("settings"), summary);
router.put(
  "/tracking",
  authenticate,
  requirePermission("settings"),
  setTracking,
);

module.exports = router;
