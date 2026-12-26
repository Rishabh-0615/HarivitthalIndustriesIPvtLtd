const cloudinary = require("cloudinary").v2;

const configureCloudinary = () => {
  const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } = process.env;

  if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_API_KEY || !CLOUDINARY_API_SECRET) {
    throw new Error(
      "Cloudinary is not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET."
    );
  }

  cloudinary.config({
    cloud_name: CLOUDINARY_CLOUD_NAME,
    api_key: CLOUDINARY_API_KEY,
    api_secret: CLOUDINARY_API_SECRET,
    secure: true,
  });

  return cloudinary;
};

const uploadImage = (file, folder) =>
  new Promise((resolve, reject) => {
    const client = configureCloudinary();
    const stream = client.uploader.upload_stream(
      { folder, resource_type: "image" },
      (error, result) => {
        if (error) {
          reject(error);
          return;
        }
        if (!result || !result.secure_url || !result.public_id) {
          reject(new Error("Cloudinary returned an incomplete upload result."));
          return;
        }

        resolve({
          url: result.secure_url,
          publicId: result.public_id,
        });
      }
    );

    stream.end(file.buffer);
  });

const deleteImages = async (images) => {
  const publicIds = images.map((image) => image.publicId).filter(Boolean);
  if (publicIds.length === 0) {
    return [];
  }

  const client = configureCloudinary();
  const results = await Promise.allSettled(
    publicIds.map((publicId) =>
      client.uploader.destroy(publicId, {
        invalidate: true,
        resource_type: "image",
      })
    )
  );

  return results.reduce((failedIds, result, index) => {
    if (
      result.status === "rejected" ||
      (result.value.result !== "ok" && result.value.result !== "not found")
    ) {
      failedIds.push(publicIds[index]);
    }
    return failedIds;
  }, []);
};

module.exports = { uploadImage, deleteImages };
