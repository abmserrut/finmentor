import {describe, it} from 'node:test';
import assert from 'node:assert/strict';
import {
  clampCropTransform,
  computeCropOutputSize,
  computeDrawTransform,
  getFrameDimensions,
  getRotatedDimensions,
  normalizeRotation,
  type CropTransform,
} from './imageCropMath';

describe('imageCropMath', () => {
  it('normalizes rotations to quarter turns', () => {
    assert.equal(normalizeRotation(0), 0);
    assert.equal(normalizeRotation(450), 90);
    assert.equal(normalizeRotation(-90), 270);
    assert.equal(normalizeRotation(46), 90);
    assert.equal(normalizeRotation(44), 0);
    assert.equal(normalizeRotation(Number.NaN), 0);
  });

  it('returns rotated image dimensions', () => {
    assert.deepEqual(getRotatedDimensions(400, 200, 0), {width: 400, height: 200});
    assert.deepEqual(getRotatedDimensions(400, 200, 90), {width: 200, height: 400});
    assert.deepEqual(getRotatedDimensions(400, 200, 180), {width: 400, height: 200});
    assert.deepEqual(getRotatedDimensions(400, 200, 270), {width: 200, height: 400});
    assert.deepEqual(getRotatedDimensions(Number.NaN, 200, 90), {width: 0, height: 0});
  });

  it('fits fixed and original aspect frames inside the requested box', () => {
    assert.deepEqual(getFrameDimensions('1:1', 400, 200, 0, 320), {width: 320, height: 320});
    assert.deepEqual(getFrameDimensions('4:3', 400, 200, 0, 320), {width: 320, height: 240});
    assert.deepEqual(getFrameDimensions('16:9', 400, 200, 0, 320), {width: 320, height: 180});
    assert.deepEqual(getFrameDimensions('3:4', 400, 200, 0, 320), {width: 240, height: 320});
    assert.deepEqual(getFrameDimensions('original', 400, 200, 0, 320), {width: 320, height: 160});
    assert.deepEqual(getFrameDimensions('original', 400, 200, 90, 320), {width: 160, height: 320});
    assert.deepEqual(getFrameDimensions('1:1', 400, 200, 0, Number.NaN), {width: 0, height: 0});
  });

  it('clamps zoom and offsets for horizontal and vertical sources', () => {
    const horizontal = clampCropTransform(400, 200, 100, 100, {
      zoom: 0,
      offsetX: 8,
      offsetY: -8,
      rotation: 0,
    });
    assert.deepEqual(horizontal, {zoom: 1, offsetX: 0.5, offsetY: 0, rotation: 0});

    const zoomed = clampCropTransform(400, 200, 100, 100, {
      zoom: 10,
      offsetX: 8,
      offsetY: -8,
      rotation: 0,
    });
    assert.deepEqual(zoomed, {zoom: 3, offsetX: 2.5, offsetY: -1, rotation: 0});

    const vertical = clampCropTransform(200, 400, 100, 100, {
      zoom: 1,
      offsetX: -2,
      offsetY: 2,
      rotation: 0,
    });
    assert.deepEqual(vertical, {zoom: 1, offsetX: 0, offsetY: 0.5, rotation: 0});
  });

  it('keeps rotated horizontal and vertical sources covering the crop frame', () => {
    for (const rotation of [90, 270] as const) {
      const clamped = clampCropTransform(400, 200, 100, 100, {
        zoom: 1,
        offsetX: 3,
        offsetY: -3,
        rotation,
      });
      assert.equal(clamped.offsetX, 0);
      assert.equal(clamped.offsetY, -0.5);
      assert.equal(clamped.rotation, rotation);
    }

    const portrait = clampCropTransform(200, 400, 100, 100, {
      zoom: 1,
      offsetX: 3,
      offsetY: -3,
      rotation: 90,
    });
    assert.equal(portrait.offsetX, 0.5);
    assert.equal(portrait.offsetY, 0);
  });

  it('handles invalid dimensions without throwing and keeps transforms finite', () => {
    const invalid: CropTransform = {
      zoom: Number.POSITIVE_INFINITY,
      offsetX: Number.NaN,
      offsetY: Number.NEGATIVE_INFINITY,
      rotation: 90,
    };
    assert.deepEqual(clampCropTransform(0, Number.NaN, 0, 40, invalid), {
      zoom: 1,
      offsetX: 0,
      offsetY: 0,
      rotation: 90,
    });
    const draw = computeDrawTransform(0, 0, Number.NaN, 0, invalid);
    assert.equal(draw.scale, 0);
    assert.ok(Number.isFinite(draw.centerX));
    assert.ok(Number.isFinite(draw.centerY));
    assert.ok(Number.isFinite(draw.rotationRad));
  });

  it('computes a shared draw transform and returns its clamped inputs', () => {
    const draw = computeDrawTransform(400, 200, 100, 100, {
      zoom: 2,
      offsetX: 5,
      offsetY: 0,
      rotation: 0,
    });
    assert.equal(draw.scale, 1);
    assert.equal(draw.centerX, 200);
    assert.equal(draw.centerY, 50);
    assert.equal(draw.rotationRad, 0);
    assert.deepEqual(draw.clamped, {zoom: 2, offsetX: 1.5, offsetY: 0, rotation: 0});
  });

  it('returns positive integer output dimensions while preserving the frame ratio', () => {
    assert.deepEqual(computeCropOutputSize(320, 180, 160), {width: 160, height: 90});
    assert.deepEqual(computeCropOutputSize(160, 320, 160), {width: 80, height: 160});
    assert.deepEqual(computeCropOutputSize(Number.NaN, 0, 160), {width: 1, height: 1});
    assert.deepEqual(computeCropOutputSize(320, 180, 0), {width: 320, height: 180});
  });

  it('preserves cropped source resolution up to maxDimension without upscaling', () => {
    assert.deepEqual(
      computeCropOutputSize(240, 320, 1400, {width: 3000, height: 4000, rotation: 0, zoom: 1}),
      {width: 1050, height: 1400},
    );
    assert.deepEqual(
      computeCropOutputSize(240, 320, 1400, {width: 3000, height: 4000, rotation: 0, zoom: 3}),
      {width: 1000, height: 1333},
    );
    assert.deepEqual(
      computeCropOutputSize(160, 320, 1400, {width: 4000, height: 2000, rotation: 90, zoom: 1}),
      {width: 700, height: 1400},
    );
    assert.deepEqual(
      computeCropOutputSize(320, 320, 160, {width: 800, height: 800, rotation: 0, zoom: 1}),
      {width: 160, height: 160},
    );
    assert.deepEqual(
      computeCropOutputSize(320, 240, 1400, {width: 200, height: 150, rotation: 0, zoom: 1}),
      {width: 200, height: 150},
    );
    assert.deepEqual(
      computeCropOutputSize(320, 180, 1400, {width: 0, height: Number.NaN}),
      {width: 320, height: 180},
    );
  });
});
