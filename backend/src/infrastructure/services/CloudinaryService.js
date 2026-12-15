const { v2: cloudinary } = require('cloudinary');
const env = require('../../config/env');

class CloudinaryService {
  constructor() {
    this.isConfigured = Boolean(
      env.CLOUDINARY_URL ||
        (env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET)
    );

    if (env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET) {
      cloudinary.config({
        cloud_name: env.CLOUDINARY_CLOUD_NAME,
        api_key: env.CLOUDINARY_API_KEY,
        api_secret: env.CLOUDINARY_API_SECRET,
      });
    }
  }

  async uploadImage(buffer, mimetype = 'image/jpeg', folder = 'project-1/products') {
    if (!this.isConfigured) {
      const error = new Error(
        'Cloudinary is not configured. Set CLOUDINARY_URL or CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET.'
      );
      error.statusCode = 500;
      throw error;
    }

    const base64 = buffer.toString('base64');
    const dataUri = `data:${mimetype};base64,${base64}`;

    const result = await cloudinary.uploader.upload(dataUri, {
      folder,
      resource_type: 'image',
    });

    return result.secure_url;
  }
}

module.exports = CloudinaryService;
