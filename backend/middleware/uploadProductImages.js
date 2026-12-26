const multer = require("multer");
const path = require("node:path");

const allowedMimeTypes = new Map([
  [".jpg", "image/jpeg"],
  [".jpeg", "image/jpeg"],
  [".png", "image/png"],
  [".webp", "image/webp"],
]);

const uploadProductImages = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 10,
  },
  fileFilter: (_req, file, callback) => {
    const extension = path.extname(file.originalname).toLowerCase();
    if (allowedMimeTypes.get(extension) !== file.mimetype) {
      const error = new Error("Only JPEG, PNG, and WebP product images are allowed.");
      error.code = "INVALID_IMAGE_TYPE";
      callback(error);
      return;
    }

    callback(null, true);
  },
}).array("images", 10);

module.exports = uploadProductImages;
