const {
  getAllSocials,
  addSocial,
  updateSocial,
  deleteSocial,
} = require("../controllers/social.controller");
const express = require("express");
const router = express.Router();
const { authenticate } = require("../middlewares/auth.middleware");
const { requirePermission } = require("../middlewares/role.middleware");

router.get("/", getAllSocials);
router.post("/", authenticate, requirePermission("content"), addSocial);
router.put("/:id", authenticate, requirePermission("content"), updateSocial);
router.delete("/:id", authenticate, requirePermission("content"), deleteSocial);
module.exports = router;
