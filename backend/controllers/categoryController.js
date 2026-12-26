const mongoose = require("mongoose");
const Category = require("../models/Category");
const slugify = require("../utils/slugify");

const listActiveCategories = async (_req, res, next) => {
  try {
    const categories = await Category.find({ isActive: true })
      .select("name slug description parent")
      .sort({ name: 1 });

    return res.status(200).json({ categories });
  } catch (error) {
    return next(error);
  }
};

const listAdminCategories = async (_req, res, next) => {
  try {
    const categories = await Category.find()
      .populate("parent", "name slug")
      .sort({ name: 1 });

    return res.status(200).json({ categories });
  } catch (error) {
    return next(error);
  }
};

const createCategory = async (req, res, next) => {
  try {
    const body = req.body || {};
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const slug = typeof body.slug === "string" && body.slug.trim()
      ? slugify(body.slug)
      : slugify(name);

    if (!name || name.length > 100 || !slug || slug.length > 120) {
      return res.status(400).json({ message: "A valid category name and slug are required." });
    }

    const parent = body.parent || null;
    if (parent !== null) {
      if (!mongoose.isValidObjectId(parent)) {
        return res.status(400).json({ message: "Invalid parent category ID." });
      }
      const parentExists = await Category.exists({ _id: parent, isActive: true });
      if (!parentExists) {
        return res.status(400).json({ message: "The selected parent category is inactive or missing." });
      }
    }

    const category = await Category.create({
      name,
      slug,
      description: body.description,
      parent,
    });

    return res.status(201).json({ message: "Category created.", category });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  listActiveCategories,
  listAdminCategories,
  createCategory,
};
