'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { MAX_PRODUCT_IMAGE_BYTES, parseProductImageDataUrl } = require('../src/services/productImages');

const pngHeader = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 0]);

test('product image parser accepts a PNG data URL and returns its content type', () => {
  const parsed = parseProductImageDataUrl(`data:image/png;base64,${pngHeader.toString('base64')}`);
  assert.equal(parsed.contentType, 'image/png');
  assert.equal(parsed.extension, 'png');
  assert.deepEqual(parsed.buffer, pngHeader);
});

test('product image parser rejects unsupported MIME types and invalid file signatures', () => {
  assert.throws(() => parseProductImageDataUrl('data:image/gif;base64,R0lGODlh'), /JPG, PNG, or WebP/);
  assert.throws(() => parseProductImageDataUrl('data:image/png;base64,aGVsbG8='), /not a valid/);
});

test('product image parser rejects empty and oversized images', () => {
  assert.throws(() => parseProductImageDataUrl('data:image/png;base64,'), /JPG, PNG, or WebP/);
  const oversized = Buffer.alloc(MAX_PRODUCT_IMAGE_BYTES + 1, 1);
  const validPrefix = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  oversized.set(validPrefix);
  assert.throws(
    () => parseProductImageDataUrl(`data:image/png;base64,${oversized.toString('base64')}`),
    /5 MB or smaller/
  );
});
