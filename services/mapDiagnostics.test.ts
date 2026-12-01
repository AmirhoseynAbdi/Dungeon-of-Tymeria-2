import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_WORLD_NODES } from '../static/worldData';
import { assetService, GENERATED_ASSETS } from './assetService';

test('INITIAL_WORLD_NODES coordinates stay inside safe margins with zero overlapping pins', () => {
  const nodes = Object.values(INITIAL_WORLD_NODES);
  assert.ok(nodes.length >= 10, 'world should contain multiple realm nodes');

  for (const node of nodes) {
    assert.ok(node.x >= 10 && node.x <= 90, `${node.id} x=${node.x} should stay within [10, 90]`);
    assert.ok(node.y >= 10 && node.y <= 90, `${node.id} y=${node.y} should stay within [10, 90]`);
  }

  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      const a = nodes[i];
      const b = nodes[j];
      const dx = Math.abs(a.x - b.x);
      const dy = Math.abs(a.y - b.y);
      const dist = Math.hypot(dx, dy);
      assert.ok(
        dist >= 16,
        `Nodes ${a.id} (${a.x},${a.y}) and ${b.id} (${b.x},${b.y}) are too close (dist=${dist.toFixed(1)})`
      );
      // If two labels sit near the same horizontal band, require vertical clearance for pin + label
      if (dx < 16) {
        assert.ok(
          dy >= 12,
          `Nodes ${a.id} and ${b.id} risk vertical label collision (dx=${dx}, dy=${dy})`
        );
      }
    }
  }
});

test('INITIAL_WORLD_NODES neighbor links reference valid nodes symmetrically', () => {
  for (const node of Object.values(INITIAL_WORLD_NODES)) {
    assert.ok(node.neighbors.length > 0, `${node.id} should be reachable`);
    for (const neighborId of node.neighbors) {
      const target = INITIAL_WORLD_NODES[neighborId];
      assert.ok(target, `${node.id} references missing neighbor ${neighborId}`);
      assert.ok(
        target.neighbors.includes(node.id),
        `Road between ${node.id} and ${neighborId} should be bidirectional`
      );
    }
  }
});

test('assetService serves generated pixel art from public /assets/images and normalizes legacy paths', () => {
  assert.ok(GENERATED_ASSETS.realmBackdrop.startsWith('/assets/images/lowres_'));
  assert.equal(
    assetService.getAvatarUrl('/src/assets/images/lowres_hero_spellblade.png'),
    '/assets/images/lowres_hero_spellblade.png'
  );
  assert.equal(assetService.getWorldMapUrl(), '/assets/images/lowres_bg_realm.png');
});
