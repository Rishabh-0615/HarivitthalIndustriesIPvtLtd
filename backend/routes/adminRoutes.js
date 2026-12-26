const express = require("express");
const isAuth = require("../middleware/isAuth");
const isAdmin = require("../middleware/isAdmin");
const uploadProductImages = require("../middleware/uploadProductImages");
const {
  getAdminProducts,
  getAdminProduct,
  createProduct,
  updateProduct,
  deleteProduct,
} = require("../controllers/productController");
const {
  listAdminCategories,
  createCategory,
} = require("../controllers/categoryController");
const {
  listInquiries,
  updateInquiryStatus,
  retryInquiryEmail,
} = require("../controllers/inquiryController");

const router = express.Router();

router.use(isAuth, isAdmin);

router.get("/products", getAdminProducts);
router.get("/products/:productId", getAdminProduct);
router.post("/products", uploadProductImages, createProduct);
router.put("/products/:productId", uploadProductImages, updateProduct);
router.delete("/products/:productId", deleteProduct);

router.get("/categories", listAdminCategories);
router.post("/categories", createCategory);

router.get("/inquiries", listInquiries);
router.patch("/inquiries/:inquiryId/status", updateInquiryStatus);
router.post("/inquiries/:inquiryId/email/retry", retryInquiryEmail);

module.exports = router;
