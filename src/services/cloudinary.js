'use strict';

const { createHash, randomUUID } = require('node:crypto');
const { parseProductImageDataUrl } = require('./productImages');

function cloudinarySignature(params, apiSecret) {
  if (!apiSecret) throw new TypeError('Cloudinary API secret is not configured.');
  const canonical = Object.keys(params)
    .filter(key => params[key] !== undefined && params[key] !== null && params[key] !== '')
    .sort()
    .map(key => `${key}=${params[key]}`)
    .join('&');
  return createHash('sha1').update(canonical + apiSecret).digest('hex');
}

async function uploadProductImage(dataUrl, env = process.env, fetchImpl = fetch) {
  const parsed = parseProductImageDataUrl(dataUrl);
  const cloudName = env.CLOUDINARY_CLOUD_NAME;
  const apiKey = env.CLOUDINARY_API_KEY;
  const apiSecret = env.CLOUDINARY_API_SECRET;
  if (!cloudName || !apiKey || !apiSecret) {
    const error = new Error('Product image storage is not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in the server environment.');
    error.code = 'PRODUCT_IMAGE_STORAGE_NOT_CONFIGURED';
    throw error;
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const params = {
    folder: 'agribasket/products',
    public_id: randomUUID(),
    timestamp
  };
  const form = new FormData();
  form.append('file', new Blob([parsed.buffer], { type: parsed.contentType }), `product.${parsed.extension}`);
  form.append('api_key', apiKey);
  for (const [key, value] of Object.entries(params)) form.append(key, String(value));
  form.append('signature', cloudinarySignature(params, apiSecret));

  let response;
  try {
    response = await fetchImpl(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`, {
      method: 'POST',
      body: form
    });
  } catch {
    throw new Error('Could not connect to Cloudinary. Try again.');
  }

  const result = await response.json().catch(() => ({}));
  if (!response.ok || typeof result.secure_url !== 'string' || !result.secure_url.startsWith('https://')) {
    const error = new Error('Cloudinary rejected the product image upload. Check the Cloudinary credentials and account limits.');
    error.code = 'CLOUDINARY_UPLOAD_FAILED';
    throw error;
  }
  return result.secure_url;
}

module.exports = { cloudinarySignature, uploadProductImage };
