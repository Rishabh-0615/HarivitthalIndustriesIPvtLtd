const express = require("express");
const isAuth = require("../middleware/isAuth");
const isAdmin = require("../middleware/isAdmin");
const {
  login,
  registerDealer,
  forgotPassword,
  resetPassword,
  changePassword,
  listPendingDealers,
  reviewDealer,
} = require("../controllers/authController");

const router = express.Router();

router.post("/register", registerDealer);
router.post("/login", login);
router.post("/forgot-password", forgotPassword);
router.post("/reset-password", resetPassword);
router.patch("/change-password", isAuth, changePassword);

router.get("/admin/dealers/pending", isAuth, isAdmin, listPendingDealers);
router.patch(
  "/admin/dealers/:dealerId/review",
  isAuth,
  isAdmin,
  reviewDealer
);

module.exports = router;
