const mongoose = require("mongoose");

const imageSchema = new mongoose.Schema(
  {
    url: {
      type: String,
      required: true,
      trim: true,
    },
    publicId: {
      type: String,
      trim: true,
    },
    alt: {
      type: String,
      trim: true,
      maxlength: 200,
    },
  },
  { _id: false }
);

const variantSchema = new mongoose.Schema({
  sku: {
    type: String,
    required: true,
    trim: true,
    uppercase: true,
    maxlength: 64,
  },
  name: {
    type: String,
    required: true,
    trim: true,
    maxlength: 120,
  },
  attributes: {
    type: Map,
    of: String,
    default: {},
  },
  prices: {
    retail: {
      type: Number,
      required: true,
      min: 0,
    },
    dealer: {
      type: Number,
      required: true,
      min: 0,
    },
  },
  stockQuantity: {
    type: Number,
    min: 0,
    default: 0,
    validate: {
      validator: Number.isInteger,
      message: "Stock quantity must be a whole number.",
    },
  },
});

const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 180,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 5000,
    },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Category",
      required: true,
      index: true,
    },
    images: {
      type: [imageSchema],
      default: [],
    },
    variants: {
      type: [variantSchema],
      required: true,
      validate: {
        validator: (variants) => variants.length > 0,
        message: "A product must have at least one variant.",
      },
    },
    currency: {
      type: String,
      uppercase: true,
      trim: true,
      minlength: 3,
      maxlength: 3,
      default: "INR",
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

productSchema.path("variants").validate({
  validator: (variants) => {
    const skus = variants.map((variant) => variant.sku);
    return new Set(skus).size === skus.length;
  },
  message: "Variant SKUs must be unique within a product.",
});

productSchema.index({ "variants.sku": 1 }, { unique: true });
productSchema.index({ category: 1, isActive: 1 });
productSchema.index({ name: "text", description: "text" });

module.exports = mongoose.model("Product", productSchema);
