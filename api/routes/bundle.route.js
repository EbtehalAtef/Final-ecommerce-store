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
const { authorize } = require("../middlewares/role.middleware");
const { optionalAuth } = require("../middlewares/optionalauth.middleware");
const router = express.Router();

router
  .route("/")
  .get(optionalAuth, getAllBundles)
  .post(authenticate, authorize("admin"), createBundle);

router
  .route("/:id")
  .get(getBundle)
  .patch(authenticate, authorize("admin"), updateBundle)
  .delete(authenticate, authorize("admin"), deleteBundle);

router.post(
  "/:id/add-to-cart",
  authenticate,
  authorize("user"),
  addBundleToCart,
);

module.exports = router;
