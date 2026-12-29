const {
  addTestimonial,
  uploadPhoto,
  getAcceptedTestimonials,
  getAllTestimonials,
  updateStatus,
} = require("../controllers/testimonial.controller");
const express = require("express");
const router = express.Router();
const { authenticate } = require("../middlewares/auth.middleware");
const {
  authorize,
  requirePermission,
} = require("../middlewares/role.middleware");
const { upload, checkImage } = require("../middlewares/upload.middleware");
const { uploadLimiter } = require("../middlewares/ratelimit.middleware");

router.post(
  "/photo",
  authenticate,
  authorize("user"),
  uploadLimiter,
  upload.single("img"),
  checkImage,
  uploadPhoto,
);
router.post("/", authenticate, authorize("user"), addTestimonial);
router.get("/", getAcceptedTestimonials);
router.get(
  "/all",
  authenticate,
  requirePermission("content"),
  getAllTestimonials,
);
router.put(
  "/:id/status",
  authenticate,
  requirePermission("content"),
  updateStatus,
);
module.exports = router;
