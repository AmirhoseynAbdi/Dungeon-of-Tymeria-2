import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateCardSwipe,
  AvailableSwipeDirections,
} from './cardSwipeRules';

const ALL_DIRS: AvailableSwipeDirections = {
  LEFT: true,
  RIGHT: true,
  UP: true,
  DOWN: true,
};

const HORIZONTAL_ONLY: AvailableSwipeDirections = {
  LEFT: true,
  RIGHT: true,
  UP: false,
  DOWN: false,
};

test('evaluateCardSwipe hides all directional previews at rest or inside deadzone', () => {
  const atRest = evaluateCardSwipe(-80, 0, ALL_DIRS, false);
  assert.equal(atRest.previewDir, null);
  assert.equal(atRest.commitDir, null);
  assert.equal(atRest.isCommitReady, false);
  assert.equal(atRest.revealOpacity, 0);

  const tinyTap = evaluateCardSwipe(3, -2, ALL_DIRS, true);
  assert.equal(tinyTap.isTap, true);
  assert.equal(tinyTap.previewDir, null);
  assert.equal(tinyTap.commitDir, null);
  assert.equal(tinyTap.revealOpacity, 0);

  const inDeadzone = evaluateCardSwipe(9, 2, ALL_DIRS, true);
  assert.equal(inDeadzone.isTap, false);
  assert.equal(inDeadzone.previewDir, null);
  assert.equal(inDeadzone.revealOpacity, 0);
});

test('evaluateCardSwipe progressively increases revealOpacity as card is dragged further', () => {
  const gentle = evaluateCardSwipe(-18, 0, ALL_DIRS, true);
  const medium = evaluateCardSwipe(-36, 0, ALL_DIRS, true);
  const nearCommit = evaluateCardSwipe(-54, 0, ALL_DIRS, true);
  const committed = evaluateCardSwipe(-72, 0, ALL_DIRS, true);

  assert.equal(gentle.previewDir, 'LEFT');
  assert.equal(gentle.isCommitReady, false);
  assert.ok(gentle.revealOpacity > 0 && gentle.revealOpacity < 0.3, `Expected subtle fade on gentle drag, got ${gentle.revealOpacity}`);
  assert.ok(medium.revealOpacity > gentle.revealOpacity && medium.revealOpacity < 0.75, `Expected medium fade, got ${medium.revealOpacity}`);
  assert.ok(nearCommit.revealOpacity > medium.revealOpacity && nearCommit.revealOpacity < 1, `Expected strong fade near commit, got ${nearCommit.revealOpacity}`);
  assert.equal(committed.isCommitReady, true);
  assert.equal(committed.commitDir, 'LEFT');
  assert.equal(committed.revealOpacity, 1);
});

test('evaluateCardSwipe reveals only the dragged side before release and marks commit readiness past threshold', () => {
  const rightCommit = evaluateCardSwipe(72, -10, ALL_DIRS, true);
  assert.equal(rightCommit.previewDir, 'RIGHT');
  assert.equal(rightCommit.isCommitReady, true);
  assert.equal(rightCommit.commitDir, 'RIGHT');
  assert.equal(rightCommit.progress, 1);
  assert.equal(rightCommit.revealOpacity, 1);

  const upCommit = evaluateCardSwipe(12, -70, ALL_DIRS, true);
  assert.equal(upCommit.previewDir, 'UP');
  assert.equal(upCommit.isCommitReady, true);
  assert.equal(upCommit.commitDir, 'UP');
  assert.equal(upCommit.revealOpacity, 1);
});

test('evaluateCardSwipe never previews unavailable vertical directions and falls back cleanly', () => {
  const straightUpUnavailable = evaluateCardSwipe(4, -70, HORIZONTAL_ONLY, true);
  assert.equal(straightUpUnavailable.previewDir, null);
  assert.equal(straightUpUnavailable.commitDir, null);
  assert.equal(straightUpUnavailable.revealOpacity, 0);

  const diagLeft = evaluateCardSwipe(-28, -40, HORIZONTAL_ONLY, true);
  assert.equal(diagLeft.previewDir, 'LEFT');
  assert.equal(diagLeft.isCommitReady, false);
  assert.ok(diagLeft.revealOpacity > 0 && diagLeft.revealOpacity < 1);
});
