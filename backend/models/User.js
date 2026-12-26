const mongoose = require("mongoose");

const dealerApprovalSchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
    },
    submittedAt: {
      type: Date,
      default: Date.now,
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    reviewedAt: Date,
    rejectionReason: {
      type: String,
      trim: true,
      maxlength: 1000,
    },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
    },
    phone: {
      type: String,
      trim: true,
      maxlength: 32,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    tokenVersion: {
      type: Number,
      default: 0,
      select: false,
      min: 0,
    },
    resetPasswordOtpHash: {
      type: String,
      select: false,
    },
    resetPasswordOtpExpiresAt: {
      type: Date,
      select: false,
    },
    resetPasswordOtpAttempts: {
      type: Number,
      default: 0,
      select: false,
      min: 0,
    },
    resetPasswordOtpRequestedAt: {
      type: Date,
      select: false,
    },
    role: {
      type: String,
      enum: ["admin", "dealer"],
      default: "dealer",
      immutable: true,
    },
    businessName: {
      type: String,
      trim: true,
      maxlength: 160,
    },
    dealerApproval: {
      type: dealerApprovalSchema,
      default: function () {
        return this.role === "dealer" ? {} : undefined;
      },
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret) => {
        delete ret.passwordHash;
        delete ret.tokenVersion;
        delete ret.resetPasswordOtpHash;
        delete ret.resetPasswordOtpExpiresAt;
        delete ret.resetPasswordOtpAttempts;
        delete ret.resetPasswordOtpRequestedAt;
        return ret;
      },
    },
  }
);

userSchema.index({ role: 1, "dealerApproval.status": 1 });

module.exports = mongoose.model("User", userSchema);
