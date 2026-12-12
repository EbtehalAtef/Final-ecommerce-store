const express = require("express");
const router = express.Router();
const {
  getAllBrands,
  addBrand,
  updateBrand,
  deleteBrand,
} = require("../controllers/brand.controller");
const { authenticate } = require("../middlewares/auth.middleware");
const { authorize } = require("../middlewares/role.middleware");

router.get("/", getAllBrands);
router.post("/", authenticate, authorize("admin"), addBrand);
router.put("/:id", authenticate, authorize("admin"), updateBrand);
router.delete("/:id", authenticate, authorize("admin"), deleteBrand);
module.exports = router;
