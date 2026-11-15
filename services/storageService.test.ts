import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SAVE_PROFILE_IDS,
  SaveData,
  storageService,
} from './storageService';
import { INITIAL_AGENTS } from '../static/agentData';
import { INITIAL_WORLD_NODES } from '../static/worldData';

const createMemoryStorage = (): Storage => {
  const store = new Map<string, string>();
  return {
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
};

const makeSaveFixture = (level: number, gold: number, turnCount: number, locationId: string): SaveData => {
  const player = JSON.parse(JSON.stringify(INITIAL_AGENTS.player));
  player.level = level;
  player.stats.level = level;
  player.gold = gold;
  player.locationId = locationId;

  return {
    agents: { [player.id]: player },
    worldNodes: JSON.parse(JSON.stringify(INITIAL_WORLD_NODES)),
    logs: [],
    playerAgentId: player.id,
    combatState: {
      isActive: false,
      opponentIds: [],
      allyIds: [],
      turnCount: 0,
      combatLog: [],
      vfxQueue: [],
      vfxTimestamp: 0,
      floatingTexts: {},
      screenShake: false,
      turnQueue: [],
      currentTurnIndex: 0,
    },
    gameSettings: {
      controlMode: 'swipe',
      eventMode: 'manual',
      isMuted: false,
      isVibrationEnabled: true,
      fontSize: 'normal',
    },
    turnCount,
    timestamp: 1700000000000 + turnCount * 1000,
  };
};

test('storageService isolates 3 independent save profiles and summarizes each slot', () => {
  const originalStorage = (globalThis as any).localStorage;
  (globalThis as any).localStorage = createMemoryStorage();

  try {
    assert.deepEqual(SAVE_PROFILE_IDS, ['slot_1', 'slot_2', 'slot_3']);
    assert.equal(storageService.getActiveProfileId(), 'slot_1');

    // Empty summaries initially
    const emptySummaries = storageService.getAllProfileSummaries();
    assert.equal(emptySummaries.length, 3);
    assert.ok(emptySummaries.every((s) => s.isEmpty));

    // Save distinct progressions into Profile 1 and Profile 3
    storageService.saveGame(makeSaveFixture(2, 240, 5, 'crossroads'), 'slot_1');
    storageService.saveGame(makeSaveFixture(4, 910, 14, 'oakhaven_town'), 'slot_3');

    assert.equal(storageService.hasSave('slot_1'), true);
    assert.equal(storageService.hasSave('slot_2'), false);
    assert.equal(storageService.hasSave('slot_3'), true);

    const summaries = storageService.getAllProfileSummaries();
    assert.equal(summaries[0].isEmpty, false);
    assert.equal(summaries[0].level, 2);
    assert.equal(summaries[0].gold, 240);
    assert.equal(summaries[0].turnCount, 5);
    assert.equal(summaries[0].locationName, INITIAL_WORLD_NODES.crossroads.name);

    assert.equal(summaries[1].isEmpty, true);

    assert.equal(summaries[2].isEmpty, false);
    assert.equal(summaries[2].level, 4);
    assert.equal(summaries[2].gold, 910);
    assert.equal(summaries[2].turnCount, 14);
    assert.equal(summaries[2].locationName, INITIAL_WORLD_NODES.oakhaven_town.name);

    // Switching active profile & deleting only Profile 1 leaves Profile 3 intact
    storageService.setActiveProfileId('slot_3');
    assert.equal(storageService.getActiveProfileId(), 'slot_3');
    assert.equal(storageService.loadGame()?.turnCount, 14);

    storageService.clearSave('slot_1');
    assert.equal(storageService.hasSave('slot_1'), false);
    assert.equal(storageService.hasSave('slot_3'), true);
    assert.equal(storageService.loadGame('slot_3')?.agents.player.gold, 910);
  } finally {
    if (originalStorage === undefined) {
      delete (globalThis as any).localStorage;
    } else {
      (globalThis as any).localStorage = originalStorage;
    }
  }
});

test('storageService migrates legacy single-slot save into slot_1', () => {
  const originalStorage = (globalThis as any).localStorage;
  const mem = createMemoryStorage();
  mem.setItem('dungeon_agent_save_v6', JSON.stringify(makeSaveFixture(3, 450, 9, 'crossroads')));
  (globalThis as any).localStorage = mem;

  try {
    assert.equal(storageService.hasSave('slot_1'), true);
    const loaded = storageService.loadGame('slot_1');
    assert.equal(loaded?.turnCount, 9);
    assert.equal(loaded?.agents.player.gold, 450);
    assert.equal(storageService.hasSave('slot_2'), false);
    assert.equal(mem.getItem('dungeon_agent_save_v6'), null);
  } finally {
    if (originalStorage === undefined) {
      delete (globalThis as any).localStorage;
    } else {
      (globalThis as any).localStorage = originalStorage;
    }
  }
});
