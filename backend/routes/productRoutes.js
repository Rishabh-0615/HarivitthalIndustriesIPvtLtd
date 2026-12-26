const express = require("express");
const optionalAuth = require("../middleware/optionalAuth");
const { getProducts, getProductBySlug } = require("../controllers/productController");
const { createInquiry } = require("../controllers/inquiryController");

const router = express.Router();

router.get("/", optionalAuth, getProducts);
router.get("/:slug", optionalAuth, getProductBySlug);
router.post("/:productId/inquiries", optionalAuth, createInquiry);

module.exports = router;
