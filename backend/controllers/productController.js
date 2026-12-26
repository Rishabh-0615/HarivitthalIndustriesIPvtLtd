const mongoose = require("mongoose");
const Category = require("../models/Category");
const Product = require("../models/Product");
const { uploadImage, deleteImages } = require("../config/cloudinary");
const slugify = require("../utils/slugify");

const createHttpError = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const parseJsonField = (value, fieldName) => {
  if (typeof value !== "string") {
    return value;
  }

  try {
    return JSON.parse(value);
  } catch (_error) {
    throw createHttpError(400, `${fieldName} must contain valid JSON.`);
  }
};

const parseBoolean = (value, fieldName) => {
  if (value === true || value === "true") {
    return true;
  }
  if (value === false || value === "false") {
    return false;
  }

  throw createHttpError(400, `${fieldName} must be true or false.`);
};

const parsePage = (value, fallback, maximum) => {
  if (value === undefined) {
    return fallback;
  }

  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > maximum) {
    throw createHttpError(400, `Pagination values must be between 1 and ${maximum}.`);
  }
  return parsed;
};

const toProductResponse = (product, role) => {
  const result = product.toObject({ flattenMaps: true });
  if (role === "admin") {
    return result;
  }

  const dealerPrice = role === "dealer";
  result.variants = result.variants.map((variant) => {
    const price = dealerPrice ? variant.prices.dealer : variant.prices.retail;
    delete variant.prices;
    return { ...variant, price };
  });
  result.images = result.images.map(({ url, alt }) => ({ url, alt }));
  return result;
};

const uploadProductImages = async (files, productName) => {
  if (files.length === 0) {
    return [];
  }

  const results = await Promise.allSettled(
    files.map((file) => uploadImage(file, "furniture/products"))
  );
  const uploadedImages = results
    .filter((result) => result.status === "fulfilled")
    .map((result) => ({
      ...result.value,
      alt: productName,
    }));
  const failure = results.find((result) => result.status === "rejected");

  if (failure) {
    try {
      const cleanupFailures = await deleteImages(uploadedImages);
      if (cleanupFailures.length > 0) {
        console.error("Cloudinary cleanup failed for uploaded product images.");
      }
    } catch (cleanupError) {
      console.error("Cloudinary cleanup failed:", cleanupError.message);
    }

    console.error("Cloudinary product image upload failed:", failure.reason.message);
    throw createHttpError(502, "Product images could not be uploaded; no product was saved.");
  }

  return uploadedImages;
};

const listProducts = async (req, res, next, adminCatalog) => {
  try {
    const page = parsePage(req.query.page, 1, 1000000);
    const limit = parsePage(req.query.limit, 20, 100);
    const filter = {};

    if (!adminCatalog || req.query.includeInactive === "false") {
      filter.isActive = true;
    }

    if (req.query.category) {
      if (!mongoose.isValidObjectId(req.query.category)) {
        return res.status(400).json({ message: "Invalid category ID." });
      }
      filter.category = req.query.category;
    }

    if (req.query.search) {
      if (typeof req.query.search !== "string") {
        return res.status(400).json({ message: "Search must be a single text value." });
      }
      const search = req.query.search.trim();
      if (!search || search.length > 100) {
        return res.status(400).json({ message: "Search must be between 1 and 100 characters." });
      }
      filter.$text = { $search: search };
    }

    const [products, total] = await Promise.all([
      Product.find(filter)
        .populate("category", "name slug")
        .sort(req.query.search ? { score: { $meta: "textScore" } } : { createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Product.countDocuments(filter),
    ]);

    return res.status(200).json({
      products: products.map((product) =>
        toProductResponse(product, adminCatalog ? "admin" : req.user?.role)
      ),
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

const getProducts = (req, res, next) => listProducts(req, res, next, false);
const getAdminProducts = (req, res, next) => listProducts(req, res, next, true);

const getProductBySlug = async (req, res, next) => {
  try {
    const product = await Product.findOne({
      slug: req.params.slug,
      isActive: true,
    }).populate("category", "name slug");

    if (!product) {
      return res.status(404).json({ message: "Product not found." });
    }

    return res.status(200).json({
      product: toProductResponse(product, req.user?.role),
    });
  } catch (error) {
    return next(error);
  }
};

const getAdminProduct = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.productId)) {
      return res.status(400).json({ message: "Invalid product ID." });
    }

    const product = await Product.findById(req.params.productId).populate(
      "category",
      "name slug"
    );
    if (!product) {
      return res.status(404).json({ message: "Product not found." });
    }

    return res.status(200).json({ product: toProductResponse(product, "admin") });
  } catch (error) {
    return next(error);
  }
};

const createProduct = async (req, res, next) => {
  let uploadedImages = [];
  let productSaved = false;

  try {
    const body = req.body || {};
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const categoryId = body.category;
    const variants = parseJsonField(body.variants, "variants");
    const slug = typeof body.slug === "string" && body.slug.trim()
      ? slugify(body.slug)
      : slugify(name);

    if (!name || name.length > 160 || !slug || slug.length > 180) {
      return res.status(400).json({ message: "A valid product name and slug are required." });
    }
    if (!mongoose.isValidObjectId(categoryId)) {
      return res.status(400).json({ message: "A valid category ID is required." });
    }
    if (!Array.isArray(variants) || variants.length === 0) {
      return res.status(400).json({ message: "At least one product variant is required." });
    }
    const categoryExists = await Category.exists({ _id: categoryId, isActive: true });
    if (!categoryExists) {
      return res.status(400).json({ message: "The selected category does not exist or is inactive." });
    }

    uploadedImages = await uploadProductImages(req.files || [], name);
    const product = await Product.create({
      name,
      slug,
      description: body.description,
      category: categoryId,
      variants,
      images: uploadedImages,
      currency: body.currency,
    });
    productSaved = true;

    return res.status(201).json({
      message: "Product created.",
      product: toProductResponse(product, "admin"),
    });
  } catch (error) {
    if (!productSaved && uploadedImages.length > 0) {
      try {
        const cleanupFailures = await deleteImages(uploadedImages);
        if (cleanupFailures.length > 0) {
          console.error("Cloudinary cleanup failed for an unsaved product.");
        }
      } catch (cleanupError) {
        console.error("Cloudinary cleanup failed:", cleanupError.message);
      }
    }
    return next(error);
  }
};

const updateProduct = async (req, res, next) => {
  let uploadedImages = [];
  let productSaved = false;

  try {
    if (!mongoose.isValidObjectId(req.params.productId)) {
      return res.status(400).json({ message: "Invalid product ID." });
    }

    const product = await Product.findById(req.params.productId);
    if (!product) {
      return res.status(404).json({ message: "Product not found." });
    }

    const body = req.body || {};
    const updates = {};

    if (body.name !== undefined) {
      if (typeof body.name !== "string" || !body.name.trim() || body.name.trim().length > 160) {
        return res.status(400).json({ message: "Product name must be between 1 and 160 characters." });
      }
      updates.name = body.name.trim();
    }
    if (body.slug !== undefined) {
      if (typeof body.slug !== "string" || !slugify(body.slug) || slugify(body.slug).length > 180) {
        return res.status(400).json({ message: "A valid product slug is required." });
      }
      updates.slug = slugify(body.slug);
    }
    if (body.description !== undefined) {
      updates.description = body.description;
    }
    if (body.currency !== undefined) {
      updates.currency = body.currency;
    }
    if (body.category !== undefined) {
      if (!mongoose.isValidObjectId(body.category)) {
        return res.status(400).json({ message: "Invalid category ID." });
      }
      const categoryExists = await Category.exists({ _id: body.category, isActive: true });
      if (!categoryExists) {
        return res.status(400).json({ message: "The selected category does not exist or is inactive." });
      }
      updates.category = body.category;
    }
    if (body.variants !== undefined) {
      const variants = parseJsonField(body.variants, "variants");
      if (!Array.isArray(variants) || variants.length === 0) {
        return res.status(400).json({ message: "At least one product variant is required." });
      }
      updates.variants = variants;
    }
    if (body.isActive !== undefined) {
      updates.isActive = parseBoolean(body.isActive, "isActive");
    }

    const requestedKeepIds =
      body.keepImagePublicIds === undefined
        ? undefined
        : parseJsonField(body.keepImagePublicIds, "keepImagePublicIds");
    if (
      requestedKeepIds !== undefined &&
      (!Array.isArray(requestedKeepIds) ||
        requestedKeepIds.some((publicId) => typeof publicId !== "string") ||
        new Set(requestedKeepIds).size !== requestedKeepIds.length)
    ) {
      return res.status(400).json({ message: "keepImagePublicIds must be a unique array of image IDs." });
    }

    const existingImages = product.images.map((image) => image.toObject());
    let keptImages = existingImages;
    if (requestedKeepIds !== undefined) {
      const existingIds = new Set(existingImages.map((image) => image.publicId).filter(Boolean));
      if (requestedKeepIds.some((publicId) => !existingIds.has(publicId))) {
        return res.status(400).json({ message: "One or more image IDs do not belong to this product." });
      }
      keptImages = existingImages.filter((image) => requestedKeepIds.includes(image.publicId));
    } else if ((req.files || []).length > 0) {
      keptImages = [];
    }

    const productName = updates.name || product.name;
    uploadedImages = await uploadProductImages(req.files || [], productName);
    const nextImages = [...keptImages, ...uploadedImages];
    if (nextImages.length > 10) {
      if (uploadedImages.length > 0) {
        const cleanupFailures = await deleteImages(uploadedImages);
        if (cleanupFailures.length > 0) {
          console.error("Cloudinary cleanup failed for oversized product image gallery.");
        }
        uploadedImages = [];
      }
      return res.status(400).json({ message: "A product can have at most 10 images." });
    }

    const keptPublicIds = new Set(keptImages.map((image) => image.publicId).filter(Boolean));
    const removedImages = existingImages.filter(
      (image) => image.publicId && !keptPublicIds.has(image.publicId)
    );

    Object.assign(product, updates);
    if (
      requestedKeepIds !== undefined ||
      (req.files || []).length > 0
    ) {
      product.images = nextImages;
    }
    await product.save();
    productSaved = true;

    let imageCleanupPending = false;
    if (removedImages.length > 0) {
      try {
        const cleanupFailures = await deleteImages(removedImages);
        imageCleanupPending = cleanupFailures.length > 0;
        if (imageCleanupPending) {
          console.error("Cloudinary cleanup failed for replaced product images.");
        }
      } catch (cleanupError) {
        imageCleanupPending = true;
        console.error("Cloudinary cleanup failed:", cleanupError.message);
      }
    }

    return res.status(200).json({
      message: "Product updated.",
      imageCleanupPending,
      product: toProductResponse(product, "admin"),
    });
  } catch (error) {
    if (!productSaved && uploadedImages.length > 0) {
      try {
        const cleanupFailures = await deleteImages(uploadedImages);
        if (cleanupFailures.length > 0) {
          console.error("Cloudinary cleanup failed for an unsaved product update.");
        }
      } catch (cleanupError) {
        console.error("Cloudinary cleanup failed:", cleanupError.message);
      }
    }
    return next(error);
  }
};

const deleteProduct = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.productId)) {
      return res.status(400).json({ message: "Invalid product ID." });
    }

    const product = await Product.findOneAndUpdate(
      { _id: req.params.productId, isActive: true },
      { $set: { isActive: false } },
      { new: true }
    );
    if (!product) {
      return res.status(404).json({ message: "Active product not found." });
    }

    return res.status(200).json({
      message: "Product removed from the active catalog.",
      product: toProductResponse(product, "admin"),
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  getProducts,
  getAdminProducts,
  getProductBySlug,
  getAdminProduct,
  createProduct,
  updateProduct,
  deleteProduct,
};
