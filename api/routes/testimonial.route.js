const {
  addTestimonial,
  getAcceptedTestimonials,
  getAllTestimonials,
  updateStatus,
} = require("../controllers/testimonial.controller");
const express = require("express");
const router = express.Router();
const { authenticate } = require("../middlewares/auth.middleware");
const { authorize } = require("../middlewares/role.middleware");

router.post("/", authenticate, authorize("user"), addTestimonial);
router.get("/", getAcceptedTestimonials);
router.get("/all", authenticate, authorize("admin"), getAllTestimonials);
router.put("/:id/status", authenticate, authorize("admin"), updateStatus);
module.exports = router;
