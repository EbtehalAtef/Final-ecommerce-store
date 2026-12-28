const express = require("express");
const router = express.Router();
const {
  getConfig,
  startPayment,
  callback,
  returnPage,
} = require("../controllers/payment.controller");
const { authenticate } = require("../middlewares/auth.middleware");
const { authorize } = require("../middlewares/role.middleware");

router.get("/config", getConfig);
router.post("/start", authenticate, authorize("user"), startPayment);
router.post("/paymob/callback", callback);
router.get("/paymob/return", returnPage);
module.exports = router;
