const {
  getAllSocials,
  addSocial,
  updateSocial,
  deleteSocial,
} = require("../controllers/social.controller");
const express = require("express");
const router = express.Router();
const { authenticate } = require("../middlewares/auth.middleware");
const { authorize } = require("../middlewares/role.middleware");

router.get("/", getAllSocials);
router.post("/", authenticate, authorize("admin"), addSocial);
router.put("/:id", authenticate, authorize("admin"), updateSocial);
router.delete("/:id", authenticate, authorize("admin"), deleteSocial);
module.exports = router;
