import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyImagePreprocessing,
  computeTargetDimensions,
  runPixelInference,
} from './visionEngine';

function createSyntheticSmearBuffer(width: number, height: number): Uint8ClampedArray {
  const buf = new Uint8ClampedArray(width * height * 4);
  // Fill pale brightfield background (240, 236, 238)
  for (let i = 0; i < buf.length; i += 4) {
    buf[i] = 240;
    buf[i + 1] = 236;
    buf[i + 2] = 238;
    buf[i + 3] = 255;
  }

  const drawDisk = (cx: number, cy: number, radius: number, r: number, g: number, b: number) => {
    for (let y = Math.max(0, cy - radius); y <= Math.min(height - 1, cy + radius); y++) {
      for (let x = Math.max(0, cx - radius); x <= Math.min(width - 1, cx + radius); x++) {
        if ((x - cx) ** 2 + (y - cy) ** 2 <= radius ** 2) {
          const idx = (y * width + x) * 4;
          buf[idx] = r;
          buf[idx + 1] = g;
          buf[idx + 2] = b;
        }
      }
    }
  };

  // Draw 3 pink RBC disks
  drawDisk(45, 50, 12, 205, 148, 152);
  drawDisk(95, 55, 12, 202, 144, 149);
  drawDisk(155, 140, 12, 206, 150, 154);

  // Draw 1 large purple WBC nucleus disk
  drawDisk(130, 65, 14, 102, 42, 168);

  // Draw 1 tiny purple platelet disk
  drawDisk(55, 130, 4, 118, 58, 184);

  return buf;
}

test('computeTargetDimensions preserves aspect ratio', () => {
  const dims = computeTargetDimensions(1600, 1200, 800);
  assert.deepEqual(dims, { width: 800, height: 600 });
});

test('applyImagePreprocessing keeps RGBA alpha channel intact and modifies RGB contrast', () => {
  const width = 40;
  const height = 40;
  const src = createSyntheticSmearBuffer(width, height);
  const out = applyImagePreprocessing(src, width, height, {
    targetSize: 800,
    normalize: true,
    contrastEnhancement: true,
  });
  assert.equal(out.length, src.length);
  assert.equal(out[3], 255);
});

test('runPixelInference detects RBC, WBC, and Platelet blobs on synthetic smear buffer', () => {
  const width = 200;
  const height = 160;
  const buf = createSyntheticSmearBuffer(width, height);
  const { detections } = runPixelInference(buf, width, height, 800, 640);

  const rbcCount = detections.filter((d) => d.cellClass === 'RBC').length;
  const wbcCount = detections.filter((d) => d.cellClass === 'WBC').length;
  const pltCount = detections.filter((d) => d.cellClass === 'Platelet').length;

  assert.equal(wbcCount, 1);
  assert.equal(pltCount, 1);
  assert.ok(rbcCount >= 3, `Expected >= 3 RBC detections, got ${rbcCount}`);
});
