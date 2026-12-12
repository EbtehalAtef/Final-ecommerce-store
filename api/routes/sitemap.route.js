const express = require("express");
const router = express.Router();
const {
  getIndex,
  getPages,
  getCategories,
  getProducts,
} = require("../controllers/sitemap.controller");

router.get("/", getIndex);
router.get("/pages.xml", getPages);
router.get("/categories.xml", getCategories);
router.get("/products-:page.xml", getProducts);
module.exports = router;
