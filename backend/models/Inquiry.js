const mongoose = require("mongoose");

const emailNotificationSchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: ["pending", "sending", "sent", "failed"],
      default: "pending",
      required: true,
    },
    attempts: {
      type: Number,
      default: 0,
      min: 0,
    },
    lastAttemptAt: Date,
    sentAt: Date,
  },
  { _id: false }
);

const inquirySchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: true,
      index: true,
    },
    requesterType: {
      type: String,
      enum: ["buyer", "dealer"],
      default: "buyer",
      required: true,
    },
    requestedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    variantSku: {
      type: String,
      trim: true,
      uppercase: true,
      maxlength: 64,
    },
    variantName: {
      type: String,
      trim: true,
      maxlength: 120,
    },
    variantAttributes: {
      type: Map,
      of: String,
    },
    productName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    productSlug: {
      type: String,
      trim: true,
      maxlength: 180,
    },
    customerBusinessName: {
      type: String,
      trim: true,
      maxlength: 160,
    },
    customerName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    customerEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
    },
    customerPhone: {
      type: String,
      trim: true,
      maxlength: 32,
    },
    message: {
      type: String,
      trim: true,
      maxlength: 2000,
    },
    status: {
      type: String,
      enum: ["new", "contacted", "closed"],
      default: "new",
    },
    emailNotification: {
      type: emailNotificationSchema,
      default: () => ({}),
    },
  },
  { timestamps: true }
);

inquirySchema.index({ status: 1, createdAt: -1 });
inquirySchema.index({ requesterType: 1, status: 1, createdAt: -1 });
inquirySchema.index({ "emailNotification.status": 1, createdAt: -1 });

module.exports = mongoose.model("Inquiry", inquirySchema);
