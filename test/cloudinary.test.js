'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { cloudinarySignature, uploadProductImage } = require('../src/services/cloudinary');

test('Cloudinary signature sorts parameters and excludes empty values', () => {
  const expected = createHash('sha1')
    .update('folder=agribasket/products&timestamp=123&z=lastsecret')
    .digest('hex');
  assert.equal(cloudinarySignature({ z: 'last', timestamp: 123, empty: '', folder: 'agribasket/products' }, 'secret'), expected);
});

test('Cloudinary upload signs the request and returns the secure image URL', async () => {
  let requestUrl;
  let requestOptions;
  const dataUrl = `data:image/png;base64,${Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]).toString('base64')}`;
  const result = await uploadProductImage(dataUrl, {
    CLOUDINARY_CLOUD_NAME: 'kwqnjst0',
    CLOUDINARY_API_KEY: '123456',
    CLOUDINARY_API_SECRET: 'private-secret'
  }, async (url, options) => {
    requestUrl = url;
    requestOptions = options;
    return { ok: true, json: async () => ({ secure_url: 'https://res.cloudinary.com/kwqnjst0/image/upload/test.png' }) };
  });
  assert.equal(result, 'https://res.cloudinary.com/kwqnjst0/image/upload/test.png');
  assert.equal(requestUrl, 'https://api.cloudinary.com/v1_1/kwqnjst0/image/upload');
  assert.equal(requestOptions.method, 'POST');
  assert.equal(requestOptions.body.get('api_key'), '123456');
  assert.equal(requestOptions.body.get('folder'), 'agribasket/products');
  assert.ok(requestOptions.body.get('signature'));
});

test('Cloudinary upload fails clearly when credentials are missing', async () => {
  const dataUrl = `data:image/png;base64,${Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]).toString('base64')}`;
  await assert.rejects(() => uploadProductImage(dataUrl, {}), { code: 'PRODUCT_IMAGE_STORAGE_NOT_CONFIGURED' });
});
