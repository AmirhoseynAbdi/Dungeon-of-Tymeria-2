import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_FONT_PRESET,
  FONT_PRESETS,
  resolveFontPreset,
} from './fontService';

test('fontService exposes multiple distinct curated font presets', () => {
  assert.ok(FONT_PRESETS.length >= 4, 'should provide at least 4 selectable font presets');
  const ids = new Set(FONT_PRESETS.map((p) => p.id));
  assert.equal(ids.size, FONT_PRESETS.length, 'preset ids must be unique');

  const sansStacks = new Set(FONT_PRESETS.map((p) => p.sansStack));
  assert.equal(sansStacks.size, FONT_PRESETS.length, 'each preset should have a distinct body font stack');
});

test('resolveFontPreset returns requested preset and falls back safely to default', () => {
  assert.equal(resolveFontPreset('fantasy').id, 'fantasy');
  assert.equal(resolveFontPreset('classic').id, 'classic');
  assert.equal(resolveFontPreset('mono').id, 'mono');
  assert.equal(resolveFontPreset('arcade').id, 'arcade');
  assert.equal(resolveFontPreset('unknown_font').id, DEFAULT_FONT_PRESET);
  assert.equal(resolveFontPreset(undefined).id, DEFAULT_FONT_PRESET);
});
