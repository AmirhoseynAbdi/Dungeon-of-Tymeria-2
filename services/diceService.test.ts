import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseDiceRange,
  rollInRange,
  rollDiceDetailed,
  getD20FaceValueForRange,
  projectD20Mesh,
} from './diceService';

test('parseDiceRange parses standard dice strings and explicit ranges into clear labels', () => {
  const d20 = parseDiceRange('1d20');
  assert.equal(d20.min, 1);
  assert.equal(d20.max, 20);
  assert.equal(d20.rangeLabel, '1-20');
  assert.equal(d20.flatBonus, 0);

  const d6 = parseDiceRange('1d6');
  assert.equal(d6.min, 1);
  assert.equal(d6.max, 6);
  assert.equal(d6.rangeLabel, '1-6');

  const d10Plus2 = parseDiceRange('1d10+2');
  assert.equal(d10Plus2.min, 1);
  assert.equal(d10Plus2.max, 10);
  assert.equal(d10Plus2.rangeLabel, '1-10');
  assert.equal(d10Plus2.flatBonus, 2);

  const twoD6 = parseDiceRange('2d6');
  assert.equal(twoD6.min, 2);
  assert.equal(twoD6.max, 12);
  assert.equal(twoD6.rangeLabel, '2-12');

  const explicit15 = parseDiceRange({ min: 1, max: 15 });
  assert.equal(explicit15.min, 1);
  assert.equal(explicit15.max, 15);
  assert.equal(explicit15.rangeLabel, '1-15');

  const stringRange = parseDiceRange('1-10');
  assert.equal(stringRange.min, 1);
  assert.equal(stringRange.max, 10);
  assert.equal(stringRange.rangeLabel, '1-10');
});

test('rollInRange and rollDiceDetailed stay strictly within bounds', () => {
  const minVal = rollInRange(1, 15, () => 0);
  const maxVal = rollInRange(1, 15, () => 0.9999);
  assert.equal(minVal, 1);
  assert.equal(maxVal, 15);

  const detailed = rollDiceDetailed('1d6+3', () => 0.5);
  assert.equal(detailed.rangeLabel, '1-6');
  assert.equal(detailed.diceSum, 4);
  assert.equal(detailed.flatBonus, 3);
  assert.equal(detailed.total, 7);
});

test('getD20FaceValueForRange maps all 20 icosahedron faces into [min..max] and pins face 0 to activeRoll', () => {
  for (let i = 0; i < 20; i++) {
    const val = getD20FaceValueForRange(i, 1, 6, 5);
    assert.ok(val >= 1 && val <= 6, `Face ${i} value ${val} out of 1-6 range`);
  }
  assert.equal(getD20FaceValueForRange(0, 1, 6, 5), 5);
  assert.equal(getD20FaceValueForRange(0, 1, 15, 12), 12);
  assert.equal(getD20FaceValueForRange(0, 1, 10, 9), 9);
});

test('projectD20Mesh projects a closed 10-visible-face icosahedron at rest with Face 0 centered toward camera', () => {
  const settledFaces = projectD20Mesh({ rx: 0, ry: 0, rz: 0, radius: 76, centerX: 100, centerY: 100 });
  assert.equal(settledFaces.length, 10);

  // The frontmost face (last in painter's sort) must be Face 0 pointing straight at the camera
  const frontFace = settledFaces[settledFaces.length - 1];
  assert.equal(frontFace.faceIndex, 0);
  assert.equal(frontFace.isPrimaryFace, true);
  assert.ok(frontFace.normalZ > 0.999, `Expected normalZ ~ 1.0, got ${frontFace.normalZ}`);
  assert.ok(Math.abs(frontFace.centroidX - 100) < 0.5, `Expected centered X, got ${frontFace.centroidX}`);
  assert.ok(Math.abs(frontFace.centroidY - 100) < 0.5, `Expected centered Y, got ${frontFace.centroidY}`);
});
