const {
  getMyCart,
  addItem,
  mergeCart,
  updateItem,
  deleteItem,
  acceptPrices,
  setSaved,
} = require("../controllers/cart.controller");
const express = require("express");
const router = express.Router();
const { authenticate } = require("../middlewares/auth.middleware");
const { authorize } = require("../middlewares/role.middleware");

router.get("/", authenticate, authorize("user"), getMyCart);
router.post("/items", authenticate, authorize("user"), addItem);
router.post("/merge", authenticate, authorize("user"), mergeCart);
router.post("/accept-prices", authenticate, authorize("user"), acceptPrices);
router.put("/items/:productId", authenticate, authorize("user"), updateItem);
router.put(
  "/items/:productId/save-for-later",
  authenticate,
  authorize("user"),
  setSaved,
);
router.delete("/items/:productId", authenticate, authorize("user"), deleteItem);
module.exports = router;
