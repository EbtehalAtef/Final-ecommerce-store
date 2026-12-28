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
const { requirePermission } = require("../middlewares/role.middleware");

router.get("/", getHome);
router.get(
  "/sections",
  authenticate,
  requirePermission("content"),
  getAllSections,
);
router.post(
  "/sections",
  authenticate,
  requirePermission("content"),
  addSection,
);
router.put(
  "/sections/:id",
  authenticate,
  requirePermission("content"),
  updateSection,
);
router.delete(
  "/sections/:id",
  authenticate,
  requirePermission("content"),
  deleteSection,
);
module.exports = router;
