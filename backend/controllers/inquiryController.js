const mongoose = require("mongoose");
const Inquiry = require("../models/Inquiry");
const Product = require("../models/Product");
const { sendInquiryNotification } = require("../config/mailer");

const sendInquiryEmail = async (inquiryId) => {
  const attemptAt = new Date();
  const retryAfter = new Date(attemptAt.getTime() - 5 * 60 * 1000);
  const inquiry = await Inquiry.findOneAndUpdate(
    {
      _id: inquiryId,
      $or: [
        { "emailNotification.status": { $in: ["pending", "failed"] } },
        { "emailNotification.status": { $exists: false } },
        {
          "emailNotification.status": "sending",
          "emailNotification.lastAttemptAt": { $lte: retryAfter },
        },
      ],
    },
    {
      $set: {
        "emailNotification.status": "sending",
        "emailNotification.lastAttemptAt": attemptAt,
      },
      $inc: { "emailNotification.attempts": 1 },
      $unset: { "emailNotification.sentAt": 1 },
    },
    { new: true }
  );

  if (!inquiry) {
    return null;
  }

  let sent = false;
  try {
    await sendInquiryNotification(inquiry);
    sent = true;
  } catch (mailError) {
    console.error("Inquiry email delivery failed:", mailError.message);
  }

  const status = sent ? "sent" : "failed";
  const update = {
    $set: { "emailNotification.status": status },
  };
  if (sent) {
    update.$set["emailNotification.sentAt"] = new Date();
  }

  try {
    const result = await Inquiry.updateOne(
      {
        _id: inquiryId,
        "emailNotification.status": "sending",
        "emailNotification.lastAttemptAt": attemptAt,
      },
      update
    );

    if (result.modifiedCount !== 1) {
      return { notificationSent: sent, status: "sending", statusPersisted: false };
    }
  } catch (statusError) {
    console.error("Inquiry email status update failed:", statusError.message);
    return { notificationSent: sent, status: "sending", statusPersisted: false };
  }

  return { notificationSent: sent, status, statusPersisted: true };
};

const validEmail = (email) =>
  typeof email === "string" &&
  email.length <= 254 &&
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

const createInquiry = async (req, res, next) => {
  try {
    const { productId } = req.params;
    if (!mongoose.isValidObjectId(productId)) {
      return res.status(400).json({ message: "Invalid product ID." });
    }

    const product = await Product.findOne({ _id: productId, isActive: true });
    if (!product) {
      return res.status(404).json({ message: "Product not found." });
    }

    const body = req.body || {};
    const variantSku =
      typeof body.variantSku === "string" ? body.variantSku.trim().toUpperCase() : "";
    const selectedVariant = variantSku
      ? product.variants.find((variant) => variant.sku === variantSku)
      : undefined;
    if (variantSku && !selectedVariant) {
      return res.status(400).json({ message: "The selected product variant does not exist." });
    }

    const message = typeof body.message === "string" ? body.message.trim() : "";
    if (message.length > 2000) {
      return res.status(400).json({ message: "Description must be at most 2000 characters." });
    }

    let requester;
    if (req.user) {
      if (req.user.role !== "dealer") {
        return res.status(403).json({ message: "Only approved dealers can submit an authenticated inquiry." });
      }
      requester = {
        requesterType: "dealer",
        requestedBy: req.user._id,
        customerName: req.user.fullName,
        customerBusinessName: req.user.businessName,
        customerEmail: req.user.email,
        customerPhone: req.user.phone,
      };
    } else {
      const customerName =
        typeof body.customerName === "string" ? body.customerName.trim() : "";
      const customerEmail =
        typeof body.customerEmail === "string" ? body.customerEmail.trim().toLowerCase() : "";
      const customerPhone =
        typeof body.customerPhone === "string" ? body.customerPhone.trim() : "";

      if (
        !customerName ||
        customerName.length > 120 ||
        !validEmail(customerEmail) ||
        !customerPhone ||
        customerPhone.length > 32
      ) {
        return res.status(400).json({
          message: "Buyer requests require a name, valid email, and mobile number.",
        });
      }
      requester = {
        requesterType: "buyer",
        customerName,
        customerEmail,
        customerPhone,
      };
    }

    const inquiry = await Inquiry.create({
      ...requester,
      product: product._id,
      productName: product.name,
      productSlug: product.slug,
      variantSku: variantSku || undefined,
      variantName: selectedVariant?.name,
      variantAttributes: selectedVariant?.attributes,
      message: message || undefined,
    });

    let emailNotification = {
      notificationSent: false,
      status: "pending",
      statusPersisted: true,
    };
    try {
      emailNotification =
        (await sendInquiryEmail(inquiry._id)) || emailNotification;
    } catch (deliveryError) {
      console.error("Inquiry email processing failed:", deliveryError.message);
    }

    return res.status(201).json({
      message: emailNotification.notificationSent
        ? "Product inquiry submitted and emailed to the administrator."
        : "Product inquiry saved, but its email notification could not be delivered.",
      inquiry: {
        id: inquiry._id,
        status: inquiry.status,
        emailNotification: emailNotification.status,
      },
      notificationSent: emailNotification.notificationSent,
    });
  } catch (error) {
    return next(error);
  }
};

const listInquiries = async (req, res, next) => {
  try {
    const page = Number(req.query.page || 1);
    const limit = Number(req.query.limit || 20);
    if (
      !Number.isInteger(page) ||
      page < 1 ||
      !Number.isInteger(limit) ||
      limit < 1 ||
      limit > 100
    ) {
      return res.status(400).json({ message: "Page must be positive and limit must be between 1 and 100." });
    }

    const filter = {};
    if (req.query.status) {
      if (!["new", "contacted", "closed"].includes(req.query.status)) {
        return res.status(400).json({ message: "Invalid inquiry status filter." });
      }
      filter.status = req.query.status;
    }
    if (req.query.requesterType) {
      if (!["buyer", "dealer"].includes(req.query.requesterType)) {
        return res.status(400).json({ message: "Invalid requester type filter." });
      }
      filter.requesterType = req.query.requesterType;
    }
    if (req.query.emailStatus) {
      if (!["pending", "sending", "sent", "failed"].includes(req.query.emailStatus)) {
        return res.status(400).json({ message: "Invalid email notification status filter." });
      }
      filter["emailNotification.status"] = req.query.emailStatus;
    }

    const [inquiries, total] = await Promise.all([
      Inquiry.find(filter)
        .populate("product", "name slug")
        .populate("requestedBy", "fullName email phone businessName")
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Inquiry.countDocuments(filter),
    ]);

    return res.status(200).json({
      inquiries,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    return next(error);
  }
};

const updateInquiryStatus = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.inquiryId)) {
      return res.status(400).json({ message: "Invalid inquiry ID." });
    }

    const { status } = req.body || {};
    if (!["new", "contacted", "closed"].includes(status)) {
      return res.status(400).json({ message: "Status must be new, contacted, or closed." });
    }

    const inquiry = await Inquiry.findByIdAndUpdate(
      req.params.inquiryId,
      { $set: { status } },
      { new: true, runValidators: true }
    );
    if (!inquiry) {
      return res.status(404).json({ message: "Inquiry not found." });
    }

    return res.status(200).json({ message: "Inquiry status updated.", inquiry });
  } catch (error) {
    return next(error);
  }
};

const retryInquiryEmail = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.inquiryId)) {
      return res.status(400).json({ message: "Invalid inquiry ID." });
    }

    const result = await sendInquiryEmail(req.params.inquiryId);
    if (!result) {
      const inquiry = await Inquiry.findById(req.params.inquiryId).select(
        "emailNotification.status"
      );
      if (!inquiry) {
        return res.status(404).json({ message: "Inquiry not found." });
      }
      return res.status(409).json({
        message: "This inquiry is already sent or currently being processed.",
        emailNotification: inquiry.emailNotification,
      });
    }

    if (!result.notificationSent) {
      return res.status(502).json({
        message: "Inquiry is saved, but the administrator email could not be delivered.",
        notificationSent: false,
        emailNotification: result.status,
      });
    }

    return res.status(200).json({
      message: result.statusPersisted
        ? "Inquiry email sent."
        : "Inquiry email sent, but its delivery status could not be saved.",
      notificationSent: true,
      emailNotification: result.status,
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  createInquiry,
  listInquiries,
  updateInquiryStatus,
  retryInquiryEmail,
};
