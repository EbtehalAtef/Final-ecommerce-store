const {
  getAllFaqs,
  addFaq,
  updateFaq,
  deleteFaq,
} = require("../controllers/faq.controller");
const express = require("express");
const router = express.Router();
const { authenticate } = require("../middlewares/auth.middleware");
const { requirePermission } = require("../middlewares/role.middleware");

router.get("/", getAllFaqs);
router.post("/", authenticate, requirePermission("content"), addFaq);
router.put("/:id", authenticate, requirePermission("content"), updateFaq);
router.delete("/:id", authenticate, requirePermission("content"), deleteFaq);
module.exports = router;
