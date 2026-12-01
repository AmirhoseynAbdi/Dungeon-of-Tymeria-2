import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildStoryPackFile,
  buildStoryPackFilename,
  countDesignedEntities,
  inspectStoryPackJson,
  installStoryPackFromJson,
  restoreDefaultRealmPack,
  sanitizeDesignedData,
} from './storyPackService';
import { modService } from './modService';

// Lightweight localStorage polyfill for Node test runner
function setupMemoryStorage() {
  const store = new Map<string, string>();
  (globalThis as unknown as { localStorage: Storage }).localStorage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

test('sanitizeDesignedData strips non-editor runtime/save properties cleanly', () => {
  const dirty = {
    quests: [{ id: 'q_custom', title: 'Test Quest' }],
    narratives: [{ id: 'nar_dir', kind: 'DIRECTOR', title: 'Storm Overture' }],
    agents: [
      { id: 'player', name: 'Hero' },
      { id: 'npc_guard', name: 'Captain' },
    ],
    // Runtime save fields that must never leak into exported story packs
    turnCount: 42,
    logs: [{ id: 'log_1', text: 'Combat log' }],
    combatState: { isActive: true },
    playerAgentId: 'player',
    seenNarrativeIds: ['nar_1'],
  };

  const clean = sanitizeDesignedData(dirty);
  assert.equal(clean.quests?.length, 1);
  assert.equal(clean.narratives?.length, 1);
  assert.equal(clean.agents?.length, 1);
  assert.equal(clean.agents?.[0].id, 'npc_guard');
  assert.equal('turnCount' in clean, false);
  assert.equal('logs' in clean, false);
  assert.equal('combatState' in clean, false);
  assert.equal('playerAgentId' in clean, false);
  assert.equal('seenNarrativeIds' in clean, false);
});

test('storyPackService exports complete designed world, previews counts, imports, and restores default realm', () => {
  setupMemoryStorage();
  restoreDefaultRealmPack();

  const pack = buildStoryPackFile({
    name: 'Ashen Frontier Tales',
    author: 'Chronicle Author',
    version: '1.2.0',
    description: 'Custom world with quests and Director sequences.',
    mode: 'COMPLETE_STORY',
  });

  assert.equal(pack.format, 'dungeon-agent-story-pack');
  assert.equal(pack.schemaVersion, 3);
  assert.equal(buildStoryPackFilename(pack.manifest.name), 'ashen-frontier-tales.dungeonstory.json');

  const counts = countDesignedEntities(pack.data);
  assert.ok(counts.locations > 0);
  assert.ok(counts.quests > 0);
  assert.ok(counts.narratives > 0);
  assert.ok(counts.total >= counts.locations + counts.quests + counts.narratives);

  const json = JSON.stringify(pack);
  const inspected = inspectStoryPackJson(json);
  assert.equal(inspected.ok, true);
  assert.equal(inspected.format, 'story-pack-v3');
  assert.equal(inspected.manifest?.name, 'Ashen Frontier Tales');
  assert.equal(inspected.counts?.narratives, counts.narratives);

  const installed = installStoryPackFromJson(json);
  assert.equal(installed.ok, true);
  assert.equal(modService.getActiveStoryPack()?.name, 'Ashen Frontier Tales');

  restoreDefaultRealmPack();
  assert.equal(modService.getActiveStoryPack(), null);
});
