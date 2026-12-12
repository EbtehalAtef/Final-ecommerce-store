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
const { authorize } = require("../middlewares/role.middleware");

router.get("/", optionalAuth, getAllCategories);
router.get("/:slug", optionalAuth, getCategoryBySlug);
router.post("/", authenticate, authorize("admin"), addCategory);
router.put(
  "/:id/image",
  authenticate,
  authorize("admin"),
  uploadLimiter,
  upload.single("img"),
  checkImage,
  setCategoryImage,
);
router.put("/:id", authenticate, authorize("admin"), updateCategory);
router.delete("/:id", authenticate, authorize("admin"), deleteCategory);
module.exports = router;
