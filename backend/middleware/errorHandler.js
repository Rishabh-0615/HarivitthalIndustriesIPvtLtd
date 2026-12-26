const errorHandler = (error, _req, res, next) => {
  if (res.headersSent) {
    return next(error);
  }

  if (error.code === 11000) {
    const duplicateFields = Object.keys(error.keyPattern || {});
    const message = duplicateFields.includes("email")
      ? "An account with this email already exists."
      : duplicateFields.includes("slug")
        ? "A record with this slug already exists."
        : duplicateFields.includes("variants.sku")
          ? "A product variant with this SKU already exists."
          : "A record with these values already exists.";
    return res.status(409).json({ message });
  }

  if (error.code === "INVALID_IMAGE_TYPE") {
    return res.status(400).json({ message: error.message });
  }

  if (error.name === "MulterError") {
    const status = error.code === "LIMIT_FILE_SIZE" ? 413 : 400;
    const message =
      error.code === "LIMIT_FILE_SIZE"
        ? "Each product image must be 5 MB or smaller."
        : "Upload at most 10 images using the images field.";
    return res.status(status).json({ message });
  }

  if (error.type === "entity.parse.failed") {
    return res.status(400).json({ message: "Request body contains invalid JSON." });
  }

  if (error.name === "ValidationError" || error.name === "CastError") {
    return res.status(400).json({ message: error.message });
  }

  if (error.statusCode >= 400 && error.statusCode <= 599) {
    return res.status(error.statusCode).json({ message: error.message });
  }

  console.error("Request failed:", error.message);
  return res.status(500).json({ message: "Internal server error." });
};

module.exports = errorHandler;
