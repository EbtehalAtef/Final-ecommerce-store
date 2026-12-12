const {
  getMyAddresses,
  addAddress,
  updateAddress,
  deleteAddress,
} = require("../controllers/address.controller");
const express = require("express");
const router = express.Router();
const { authenticate } = require("../middlewares/auth.middleware");
const { authorize } = require("../middlewares/role.middleware");

router.get("/", authenticate, getMyAddresses);
router.post("/", authenticate, addAddress);
router.put("/:id", authenticate, updateAddress);
router.delete("/:id", authenticate, deleteAddress);
module.exports = router;
