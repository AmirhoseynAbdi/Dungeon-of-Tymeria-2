import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SCREEN_BACKDROP_PRESETS,
  computeTypewriterReveal,
  resolveScreenBackdrop,
  stripUniformEdgeBackgroundPixels,
} from './cardVisualService';

test('resolveScreenBackdrop returns obsidian default, named presets, and custom image URLs', () => {
  const def = resolveScreenBackdrop(undefined);
  assert.equal(def.id, 'obsidian_sanctuary');
  assert.equal(def.customImageUrl, undefined);

  const velvet = resolveScreenBackdrop('crimson_velvet');
  assert.equal(velvet.id, 'crimson_velvet');
  assert.ok(velvet.backgroundCss.includes('radial-gradient'));

  const custom = resolveScreenBackdrop('custom', 'https://example.com/tabletop.jpg');
  assert.equal(custom.id, 'custom');
  assert.equal(custom.customImageUrl, 'https://example.com/tabletop.jpg');

  // Empty custom URL gracefully falls back to default preset
  const emptyCustom = resolveScreenBackdrop('custom', '   ');
  assert.equal(emptyCustom.id, SCREEN_BACKDROP_PRESETS[0].id);
});

test('computeTypewriterReveal progresses letter by letter with punctuation pacing', () => {
  const line = 'Halt, traveler! State your business.';
  const start = computeTypewriterReveal(line, 0, 40);
  assert.equal(start.visibleText, '');
  assert.equal(start.isComplete, false);

  const mid = computeTypewriterReveal(line, 250, 40);
  assert.ok(mid.revealedCount > 0 && mid.revealedCount < line.length);
  assert.equal(mid.visibleText, line.slice(0, mid.revealedCount));
  assert.equal(mid.isComplete, false);

  const later = computeTypewriterReveal(line, 600, 40);
  assert.ok(later.revealedCount > mid.revealedCount);

  const done = computeTypewriterReveal(line, 5000, 40);
  assert.equal(done.visibleText, line);
  assert.equal(done.isComplete, true);
});

test('stripUniformEdgeBackgroundPixels removes solid exterior black while preserving dark interior pixels', () => {
  // 7x7 image: pure black border, bright gold ring at (1..5, 1..5), pure black core at (3,3)
  const w = 7;
  const h = 7;
  const rgba = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const isBorder = x === 0 || y === 0 || x === w - 1 || y === h - 1;
      const isInteriorDark = x === 3 && y === 3;
      if (isBorder || isInteriorDark) {
        rgba[idx] = 0;
        rgba[idx + 1] = 0;
        rgba[idx + 2] = 0;
        rgba[idx + 3] = 255;
      } else {
        rgba[idx] = 220;
        rgba[idx + 1] = 180;
        rgba[idx + 2] = 90;
        rgba[idx + 3] = 255;
      }
    }
  }

  const res = stripUniformEdgeBackgroundPixels(rgba, w, h, 24);
  assert.equal(res.modified, true);
  // All 24 perimeter pixels should be transparent
  assert.equal(res.removedCount, 24);
  assert.equal(rgba[3], 0); // (0,0) transparent
  // Bright character ring stays opaque
  assert.equal(rgba[(1 * w + 1) * 4 + 3], 255);
  // Dark interior pixel at (3,3) stays 100% opaque!
  assert.equal(rgba[(3 * w + 3) * 4 + 3], 255);
});

test('stripUniformEdgeBackgroundPixels leaves already-transparent PNGs untouched', () => {
  const w = 4;
  const h = 4;
  const rgba = new Uint8ClampedArray(w * h * 4);
  // Corner (0,0) already transparent
  rgba[3] = 0;
  // Other pixels opaque black
  for (let i = 1; i < w * h; i++) {
    rgba[i * 4 + 3] = 255;
  }

  const res = stripUniformEdgeBackgroundPixels(rgba, w, h, 24);
  assert.equal(res.modified, false);
  assert.equal(res.removedCount, 0);
  // Other pixels remain untouched
  assert.equal(rgba[(w * h - 1) * 4 + 3], 255);
});
