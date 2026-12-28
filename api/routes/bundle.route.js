const express = require("express");
const {
  createBundle,
  getAllBundles,
  getBundle,
  updateBundle,
  deleteBundle,
  addBundleToCart,
} = require("../controllers/bundle.controller");
const { authenticate } = require("../middlewares/auth.middleware");
const {
  authorize,
  requirePermission,
} = require("../middlewares/role.middleware");
const { optionalAuth } = require("../middlewares/optionalauth.middleware");
const router = express.Router();

router
  .route("/")
  .get(optionalAuth, getAllBundles)
  .post(authenticate, requirePermission("products"), createBundle);

router
  .route("/:id")
  .get(getBundle)
  .patch(authenticate, requirePermission("products"), updateBundle)
  .delete(authenticate, requirePermission("products"), deleteBundle);

router.post(
  "/:id/add-to-cart",
  authenticate,
  authorize("user"),
  addBundleToCart,
);

module.exports = router;
