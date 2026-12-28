const express = require("express");
const router = express.Router();
const {
  getAllBrands,
  addBrand,
  updateBrand,
  deleteBrand,
} = require("../controllers/brand.controller");
const { authenticate } = require("../middlewares/auth.middleware");
const { requirePermission } = require("../middlewares/role.middleware");

router.get("/", getAllBrands);
router.post("/", authenticate, requirePermission("products"), addBrand);
router.put("/:id", authenticate, requirePermission("products"), updateBrand);
router.delete("/:id", authenticate, requirePermission("products"), deleteBrand);
module.exports = router;
