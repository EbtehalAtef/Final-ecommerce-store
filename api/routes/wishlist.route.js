const {
  getWishlist,
  getWishlistIds,
  addToWishlist,
  removeFromWishlist,
} = require("../controllers/wishlist.controller");
const express = require("express");
const router = express.Router();
const { authenticate } = require("../middlewares/auth.middleware");
const { authorize } = require("../middlewares/role.middleware");

router.get("/", authenticate, authorize("user"), getWishlist);
router.get("/ids", authenticate, authorize("user"), getWishlistIds);
router.post("/:productId", authenticate, authorize("user"), addToWishlist);
router.delete(
  "/:productId",
  authenticate,
  authorize("user"),
  removeFromWishlist,
);
module.exports = router;
