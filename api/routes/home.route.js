const {
  getHome,
  getAllSections,
  addSection,
  updateSection,
  deleteSection,
} = require("../controllers/home.controller");
const express = require("express");
const router = express.Router();
const { authenticate } = require("../middlewares/auth.middleware");
const { authorize } = require("../middlewares/role.middleware");

router.get("/", getHome);
router.get("/sections", authenticate, authorize("admin"), getAllSections);
router.post("/sections", authenticate, authorize("admin"), addSection);
router.put("/sections/:id", authenticate, authorize("admin"), updateSection);
router.delete("/sections/:id", authenticate, authorize("admin"), deleteSection);
module.exports = router;
