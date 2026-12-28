const {
  addReturn,
  getMyReturns,
  getAllReturns,
  updateReturnStatus,
  setPickup,
} = require("../controllers/return.controller");
const express = require("express");
const router = express.Router();
const { authenticate } = require("../middlewares/auth.middleware");
const { authorize } = require("../middlewares/role.middleware");

router.post("/", authenticate, authorize("user"), addReturn);
router.get("/mine", authenticate, authorize("user"), getMyReturns);
router.get("/", authenticate, authorize("admin"), getAllReturns);
router.put("/:id/status", authenticate, authorize("admin"), updateReturnStatus);
router.put("/:id/pickup", authenticate, authorize("admin"), setPickup);
module.exports = router;
