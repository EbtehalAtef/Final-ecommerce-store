const {
  getAllCategories,
  getCategoryBySlug,
  addCategory,
  updateCategory,
  deleteCategory,
  setCategoryImage,
} = require("../controllers/category.controller");
const { upload, checkImage } = require("../middlewares/upload.middleware");
const { uploadLimiter } = require("../middlewares/ratelimit.middleware");
const { optionalAuth } = require("../middlewares/optionalauth.middleware");
const express = require("express");
const router = express.Router();
const { authenticate } = require("../middlewares/auth.middleware");
const { requirePermission } = require("../middlewares/role.middleware");

router.get("/", optionalAuth, getAllCategories);
router.get("/:slug", optionalAuth, getCategoryBySlug);
router.post("/", authenticate, requirePermission("products"), addCategory);
router.put(
  "/:id/image",
  authenticate,
  requirePermission("products"),
  uploadLimiter,
  upload.single("img"),
  checkImage,
  setCategoryImage,
);
router.put("/:id", authenticate, requirePermission("products"), updateCategory);
router.delete(
  "/:id",
  authenticate,
  requirePermission("products"),
  deleteCategory,
);
module.exports = router;
