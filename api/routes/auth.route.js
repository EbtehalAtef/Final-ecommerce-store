const express = require("express");
const router = express.Router();
const {
  login,
  refresh,
  logout,
  logoutAll,
  mySessions,
  closeSession,
  forgotPassword,
  resetPassword,
  verifyEmail,
  resendVerification,
} = require("../controllers/auth.controller");
const { authenticate } = require("../middlewares/auth.middleware");

const {
  loginLimiter,
  refreshLimiter,
  forgotLimiter,
  resetLimiter,
} = require("../middlewares/ratelimit.middleware");

router.post("/login", loginLimiter, login);
router.post("/refresh", refreshLimiter, refresh);
router.post("/logout", logout);
router.post("/logout-all", authenticate, logoutAll);
router.get("/sessions", authenticate, mySessions);
router.delete("/sessions/:id", authenticate, closeSession);
router.post("/forgot-password", forgotLimiter, forgotPassword);
router.post("/reset-password", resetLimiter, resetPassword);
router.post("/verify-email", verifyEmail);
router.post("/resend-verification", authenticate, resendVerification);
module.exports = router;
