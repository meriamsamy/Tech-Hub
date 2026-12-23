const cloudinary = require('cloudinary').v2;

const REQUIRED_ENV_VARS = [
  'CLOUDINARY_CLOUD_NAME',
  'CLOUDINARY_API_KEY',
  'CLOUDINARY_API_SECRET',
];

function getMissingCloudinaryEnvVars() {
  return REQUIRED_ENV_VARS.filter((name) => {
    const value = process.env[name];
    return typeof value !== 'string' || value.trim() === '';
  });
}

function ensureCloudinaryConfigured() {
  const missing = getMissingCloudinaryEnvVars();
  if (missing.length > 0) {
    const error = new Error(
      `Cloudinary is not configured. Missing environment variable(s): ${missing.join(', ')}`
    );
    error.status = 500;
    error.code = 'CLOUDINARY_CONFIG_MISSING';
    error.expose = true;
    throw error;
  }

  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true,
  });
}

module.exports = {
  cloudinary,
  ensureCloudinaryConfigured,
  getMissingCloudinaryEnvVars,
};
