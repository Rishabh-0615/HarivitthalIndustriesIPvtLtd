const crypto = require("node:crypto");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const User = require("../models/User");
const {
  sendDealerSignupNotification,
  sendPasswordResetOtp,
} = require("../config/mailer");

const PASSWORD_SALT_ROUNDS = 12;
const PASSWORD_RESET_OTP_TTL_MS = 10 * 60 * 1000;
const PASSWORD_RESET_COOLDOWN_MS = 60 * 1000;
const MAX_PASSWORD_RESET_ATTEMPTS = 5;

const normalizeEmail = (value) =>
  typeof value === "string" ? value.trim().toLowerCase() : "";

const isValidEmail = (email) =>
  email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

const validatePassword = (password) =>
  typeof password === "string" &&
  Buffer.byteLength(password, "utf8") >= 8 &&
  Buffer.byteLength(password, "utf8") <= 72;

const getOtpHash = (otp) => {
  const secret = process.env.OTP_HASH_SECRET || process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("Set OTP_HASH_SECRET or JWT_SECRET to enable password reset.");
  }

  return crypto.createHmac("sha256", secret).update(otp).digest("hex");
};

const issueToken = (user) => {
  if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET is not configured.");
  }

  return jwt.sign(
    {
      id: user._id.toString(),
      role: user.role,
      tokenVersion: user.tokenVersion || 0,
    },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRE || "1d" }
  );
};

const login = async (req, res, next) => {
  try {
    const body = req.body || {};
    const email = normalizeEmail(body.email);
    const { password } = body;

    if (
      !isValidEmail(email) ||
      typeof password !== "string" ||
      Buffer.byteLength(password, "utf8") > 72
    ) {
      return res.status(400).json({ message: "A valid email and password are required." });
    }

    const user = await User.findOne({ email, isActive: true }).select(
      "+passwordHash +tokenVersion"
    );
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({ message: "Invalid email or password." });
    }

    if (user.role === "dealer" && user.dealerApproval.status !== "approved") {
      const message =
        user.dealerApproval.status === "rejected"
          ? "This dealer application was rejected. Contact the administrator for assistance."
          : "Your dealer account is awaiting admin approval.";
      return res.status(403).json({ message });
    }

    const token = issueToken(user);
    return res.status(200).json({
      message: "Login successful.",
      token,
      user: user.toJSON(),
    });
  } catch (error) {
    return next(error);
  }
};

const registerDealer = async (req, res, next) => {
  try {
    const body = req.body || {};
    const fullName = typeof body.fullName === "string" ? body.fullName.trim() : "";
    const businessName =
      typeof body.businessName === "string" ? body.businessName.trim() : "";
    const email = normalizeEmail(body.email);
    const { password } = body;
    const phone = typeof body.phone === "string" ? body.phone.trim() : undefined;

    if (!fullName || fullName.length > 120 || !businessName || businessName.length > 160) {
      return res.status(400).json({
        message: "Full name and business name are required and must be within length limits.",
      });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ message: "A valid email address is required." });
    }
    if (!validatePassword(password)) {
      return res.status(400).json({
        message: "Password must be between 8 and 72 bytes.",
      });
    }
    if (phone && phone.length > 32) {
      return res.status(400).json({ message: "Phone number must be at most 32 characters." });
    }

    const passwordHash = await bcrypt.hash(password, PASSWORD_SALT_ROUNDS);
    const dealer = await User.create({
      fullName,
      businessName,
      email,
      phone,
      passwordHash,
      role: "dealer",
      dealerApproval: { status: "pending" },
    });

    let notificationSent = true;
    try {
      await sendDealerSignupNotification(dealer);
    } catch (mailError) {
      notificationSent = false;
      console.error("Dealer signup notification failed:", mailError.message);
    }

    return res.status(201).json({
      message: notificationSent
        ? "Dealer registration submitted. You can log in after admin approval."
        : "Dealer registration saved, but the admin email could not be sent. The request remains pending.",
      notificationSent,
      user: dealer.toJSON(),
    });
  } catch (error) {
    return next(error);
  }
};

const forgotPassword = async (req, res, next) => {
  try {
    const email = normalizeEmail((req.body || {}).email);
    if (!isValidEmail(email)) {
      return res.status(400).json({ message: "A valid email address is required." });
    }

    const now = new Date();
    const otp = crypto.randomInt(0, 1000000).toString().padStart(6, "0");
    const otpHash = getOtpHash(otp);
    const eligibleSince = new Date(now.getTime() - PASSWORD_RESET_COOLDOWN_MS);

    const user = await User.findOneAndUpdate(
      {
        email,
        isActive: true,
        $or: [
          { resetPasswordOtpRequestedAt: { $exists: false } },
          { resetPasswordOtpRequestedAt: null },
          { resetPasswordOtpRequestedAt: { $lte: eligibleSince } },
        ],
      },
      {
        $set: {
          resetPasswordOtpHash: otpHash,
          resetPasswordOtpExpiresAt: new Date(now.getTime() + PASSWORD_RESET_OTP_TTL_MS),
          resetPasswordOtpRequestedAt: now,
          resetPasswordOtpAttempts: 0,
        },
      },
      { new: true }
    ).select("fullName email");

    if (user) {
      try {
        await sendPasswordResetOtp(user, otp, PASSWORD_RESET_OTP_TTL_MS / 60000);
      } catch (mailError) {
        await User.updateOne(
          { _id: user._id, resetPasswordOtpHash: otpHash },
          {
            $unset: {
              resetPasswordOtpHash: 1,
              resetPasswordOtpExpiresAt: 1,
              resetPasswordOtpAttempts: 1,
            },
          }
        );
        console.error("Password reset email failed:", mailError.message);
      }
    }

    return res.status(200).json({
      message: "If an active account exists for that email, a password reset code will be sent.",
    });
  } catch (error) {
    return next(error);
  }
};

const resetPassword = async (req, res, next) => {
  try {
    const body = req.body || {};
    const email = normalizeEmail(body.email);
    const { otp, newPassword } = body;

    if (!isValidEmail(email) || typeof otp !== "string" || !/^\d{6}$/.test(otp)) {
      return res.status(400).json({ message: "A valid email and 6-digit code are required." });
    }
    if (!validatePassword(newPassword)) {
      return res.status(400).json({ message: "Password must be between 8 and 72 bytes." });
    }

    const now = new Date();
    const user = await User.findOneAndUpdate(
      {
        email,
        isActive: true,
        resetPasswordOtpExpiresAt: { $gt: now },
        resetPasswordOtpAttempts: { $lt: MAX_PASSWORD_RESET_ATTEMPTS },
      },
      { $inc: { resetPasswordOtpAttempts: 1 } },
      { new: true }
    ).select("+resetPasswordOtpHash");

    if (!user || !user.resetPasswordOtpHash) {
      return res.status(400).json({ message: "Invalid or expired password reset code." });
    }

    const submittedHash = Buffer.from(getOtpHash(otp), "hex");
    const storedHash = Buffer.from(user.resetPasswordOtpHash, "hex");
    if (
      submittedHash.length !== storedHash.length ||
      !crypto.timingSafeEqual(submittedHash, storedHash)
    ) {
      return res.status(400).json({ message: "Invalid or expired password reset code." });
    }

    const passwordHash = await bcrypt.hash(newPassword, PASSWORD_SALT_ROUNDS);
    const updateResult = await User.updateOne(
      {
        _id: user._id,
        resetPasswordOtpHash: user.resetPasswordOtpHash,
        resetPasswordOtpExpiresAt: { $gt: new Date() },
      },
      {
        $set: { passwordHash: passwordHash },
        $inc: { tokenVersion: 1 },
        $unset: {
          resetPasswordOtpHash: 1,
          resetPasswordOtpExpiresAt: 1,
          resetPasswordOtpAttempts: 1,
          resetPasswordOtpRequestedAt: 1,
        },
      }
    );

    if (updateResult.modifiedCount !== 1) {
      return res.status(400).json({ message: "Invalid or expired password reset code." });
    }

    return res.status(200).json({ message: "Password reset successful. Please log in." });
  } catch (error) {
    return next(error);
  }
};

const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body || {};
    if (
      typeof currentPassword !== "string" ||
      Buffer.byteLength(currentPassword, "utf8") > 72 ||
      !validatePassword(newPassword)
    ) {
      return res.status(400).json({
        message: "Current password is required; new password must be between 8 and 72 bytes.",
      });
    }

    const user = await User.findById(req.user._id).select("+passwordHash");
    if (!user || !(await bcrypt.compare(currentPassword, user.passwordHash))) {
      return res.status(401).json({ message: "Current password is incorrect." });
    }
    if (await bcrypt.compare(newPassword, user.passwordHash)) {
      return res.status(400).json({ message: "New password must differ from current password." });
    }

    const passwordHash = await bcrypt.hash(newPassword, PASSWORD_SALT_ROUNDS);
    const updateResult = await User.updateOne(
      { _id: user._id, passwordHash: user.passwordHash },
      { $set: { passwordHash }, $inc: { tokenVersion: 1 } }
    );

    if (updateResult.modifiedCount !== 1) {
      return res.status(409).json({ message: "Password changed concurrently. Please try again." });
    }

    return res.status(200).json({
      message: "Password changed successfully. Please log in again.",
    });
  } catch (error) {
    return next(error);
  }
};

const listPendingDealers = async (_req, res, next) => {
  try {
    const dealers = await User.find({
      role: "dealer",
      "dealerApproval.status": "pending",
    })
      .select("fullName email phone businessName dealerApproval.submittedAt createdAt")
      .sort({ "dealerApproval.submittedAt": 1 });

    return res.status(200).json({ dealers });
  } catch (error) {
    return next(error);
  }
};

const reviewDealer = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.dealerId)) {
      return res.status(400).json({ message: "Invalid dealer ID." });
    }

    const { decision, rejectionReason } = req.body || {};
    if (!["approved", "rejected"].includes(decision)) {
      return res.status(400).json({ message: "Decision must be approved or rejected." });
    }
    if (
      rejectionReason !== undefined &&
      (typeof rejectionReason !== "string" || rejectionReason.trim().length > 1000)
    ) {
      return res.status(400).json({ message: "Rejection reason must be at most 1000 characters." });
    }

    const update = {
      $set: {
        "dealerApproval.status": decision,
        "dealerApproval.reviewedBy": req.user._id,
        "dealerApproval.reviewedAt": new Date(),
      },
    };
    if (decision === "rejected" && rejectionReason) {
      update.$set["dealerApproval.rejectionReason"] = rejectionReason.trim();
    } else {
      update.$unset = { "dealerApproval.rejectionReason": 1 };
    }

    const dealer = await User.findOneAndUpdate(
      {
        _id: req.params.dealerId,
        role: "dealer",
        "dealerApproval.status": "pending",
      },
      update,
      { new: true, runValidators: true }
    ).select("fullName email businessName dealerApproval");

    if (!dealer) {
      return res.status(404).json({ message: "Pending dealer request not found." });
    }

    return res.status(200).json({
      message: `Dealer request ${decision}.`,
      dealer,
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  login,
  registerDealer,
  forgotPassword,
  resetPassword,
  changePassword,
  listPendingDealers,
  reviewDealer,
};
