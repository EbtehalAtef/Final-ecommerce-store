const {
  getAllUsers,
  addUser,
  getMe,
  updateMe,
} = require("../controllers/user.controller");
const express = require("express");
const router = express.Router();
const { authenticate } = require("../middlewares/auth.middleware");
const {
  authorize,
  requirePermission,
} = require("../middlewares/role.middleware");

const { signupLimiter } = require("../middlewares/ratelimit.middleware");

router.post("/", signupLimiter, addUser("user"));
router.get("/me", authenticate, getMe);
router.put("/me", authenticate, updateMe);
router.post("/add-admin", authenticate, authorize("admin"), addUser("admin"));
router.get("/", authenticate, requirePermission("customers"), getAllUsers);

module.exports = router;
