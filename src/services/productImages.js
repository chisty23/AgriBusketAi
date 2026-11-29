'use strict';

const MAX_PRODUCT_IMAGE_BYTES = 5 * 1024 * 1024;
const MIME_EXTENSIONS = Object.freeze({
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp'
});

function parseProductImageDataUrl(value) {
  if (typeof value !== 'string') {
    throw new TypeError('Choose a product image before uploading.');
  }

  const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
  if (!match) {
    throw new TypeError('Use a JPG, PNG, or WebP product image.');
  }

  const contentType = match[1];
  const buffer = Buffer.from(match[2], 'base64');
  if (!buffer.length || buffer.length > MAX_PRODUCT_IMAGE_BYTES) {
    throw new RangeError('Product images must be 5 MB or smaller.');
  }

  const isJpeg = contentType === 'image/jpeg'
    && buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const isPng = contentType === 'image/png'
    && buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  const isWebp = contentType === 'image/webp'
    && buffer.length >= 12 && buffer.toString('ascii', 0, 4) === 'RIFF'
    && buffer.toString('ascii', 8, 12) === 'WEBP';

  if (!isJpeg && !isPng && !isWebp) {
    throw new TypeError('The selected file is not a valid JPG, PNG, or WebP image.');
  }

  return {
    buffer,
    contentType,
    extension: MIME_EXTENSIONS[contentType]
  };
}

module.exports = { MAX_PRODUCT_IMAGE_BYTES, parseProductImageDataUrl };
