import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isValidSaveDataV7,
  PROFILE_SAVE_PREFIX,
  SAVE_PROFILE_IDS,
  SAVE_SCHEMA_VERSION,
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

const makeSaveFixture = (
  level: number,
  gold: number,
  turnCount: number,
  locationId: string,
  completedStoryNodes: string[] = []
): SaveData => {
  const player = JSON.parse(JSON.stringify(INITIAL_AGENTS.player));
  player.level = level;
  player.stats.level = level;
  player.gold = gold;
  player.locationId = locationId;

  return {
    version: SAVE_SCHEMA_VERSION,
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
    questState: {
      activeQuests: {},
      completedQuestIds: [],
      activeTheaterQuestId: null,
    },
    storyTreeState: {
      activeNodeId: null,
      completedNodeIds: completedStoryNodes,
      lockedNodeIds: [],
      storyFlags: [],
      nodeHistory: [],
    },
    factionStandings: { CROWN: 25, MERCHANTS: 10 },
    realmChronicle: [
      {
        id: 'chron_1',
        turn: 0,
        timestamp: 1700000000000,
        category: 'WORLD',
        title: 'Campaign Start',
        summary: 'The realm stirs.',
      },
      {
        id: 'chron_2',
        turn: turnCount,
        timestamp: 1700000001000,
        category: 'STORY',
        title: 'Focus Enacted',
        summary: 'A major decision reshaped the borderlands.',
      },
    ],
    resourceNpcLastGatheredTurn: {},
  };
};

test('storageService isolates 3 independent v7 save profiles and summarizes realm progress', () => {
  const originalStorage = (globalThis as any).localStorage;
  (globalThis as any).localStorage = createMemoryStorage();

  try {
    assert.deepEqual(SAVE_PROFILE_IDS, ['slot_1', 'slot_2', 'slot_3']);
    assert.equal(storageService.getActiveProfileId(), 'slot_1');

    const emptySummaries = storageService.getAllProfileSummaries();
    assert.equal(emptySummaries.length, 3);
    assert.ok(emptySummaries.every((s) => s.isEmpty));

    storageService.saveGame(
      makeSaveFixture(2, 240, 5, 'crossroads', ['root_crossroads_summons']),
      'slot_1'
    );
    storageService.saveGame(
      makeSaveFixture(4, 910, 14, 'oakhaven_town', ['root_crossroads_summons', 'path_crown_banner']),
      'slot_3'
    );

    assert.equal(storageService.hasSave('slot_1'), true);
    assert.equal(storageService.hasSave('slot_2'), false);
    assert.equal(storageService.hasSave('slot_3'), true);

    const summaries = storageService.getAllProfileSummaries();
    assert.equal(summaries[0].isEmpty, false);
    assert.equal(summaries[0].level, 2);
    assert.equal(summaries[0].gold, 240);
    assert.equal(summaries[0].turnCount, 5);
    assert.equal(summaries[0].completedStoryNodes, 1);
    assert.equal(summaries[0].chronicleCount, 2);
    assert.equal(summaries[0].locationName, INITIAL_WORLD_NODES.crossroads.name);

    assert.equal(summaries[1].isEmpty, true);

    assert.equal(summaries[2].isEmpty, false);
    assert.equal(summaries[2].level, 4);
    assert.equal(summaries[2].gold, 910);
    assert.equal(summaries[2].turnCount, 14);
    assert.equal(summaries[2].completedStoryNodes, 2);
    assert.equal(summaries[2].locationName, INITIAL_WORLD_NODES.oakhaven_town.name);

    storageService.setActiveProfileId('slot_3');
    assert.equal(storageService.getActiveProfileId(), 'slot_3');
    const loadedSlot3 = storageService.loadGame();
    assert.equal(loadedSlot3?.version, 7);
    assert.equal(loadedSlot3?.turnCount, 14);
    assert.equal(loadedSlot3?.factionStandings.CROWN, 25);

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

test('storageService v7 cleanly ignores legacy v6 saves and rejects invalid blobs', () => {
  const originalStorage = (globalThis as any).localStorage;
  const mem = createMemoryStorage();
  // Legacy v6 save without v7 schema
  const legacyV6 = { ...makeSaveFixture(3, 450, 9, 'crossroads'), version: 6 };
  mem.setItem('dungeon_agent_save_v6', JSON.stringify(legacyV6));
  mem.setItem(`${PROFILE_SAVE_PREFIX}slot_2`, JSON.stringify(legacyV6));
  mem.setItem(`${PROFILE_SAVE_PREFIX}slot_3`, '{not-valid-json');
  (globalThis as any).localStorage = mem;

  try {
    assert.equal(isValidSaveDataV7(legacyV6), false);
    assert.equal(isValidSaveDataV7(null), false);
    assert.equal(isValidSaveDataV7({ version: 7, agents: {}, worldNodes: {}, playerAgentId: 'missing' }), false);

    assert.equal(storageService.hasSave('slot_1'), false);
    assert.equal(storageService.loadGame('slot_1'), null);

    assert.equal(storageService.hasSave('slot_2'), false);
    assert.equal(storageService.loadGame('slot_2'), null);

    assert.equal(storageService.hasSave('slot_3'), false);
    assert.equal(storageService.loadGame('slot_3'), null);
  } finally {
    if (originalStorage === undefined) {
      delete (globalThis as any).localStorage;
    } else {
      (globalThis as any).localStorage = originalStorage;
    }
  }
});

test('storageService persists global audio settings across reloads and recovers from corrupt payloads', () => {
  const originalStorage = (globalThis as any).localStorage;
  const mem = createMemoryStorage();
  (globalThis as any).localStorage = mem;

  try {
    assert.equal(storageService.loadGlobalSettings(), null);

    storageService.saveGlobalSettings({
      masterVolume: 62,
      ambientVolume: 48,
      sfxVolume: 90,
      isMuted: true,
      isAmbientMuted: false,
      ambientEnvironmentsEnabled: true,
    } as any);

    const loaded = storageService.loadGlobalSettings();
    assert.ok(loaded);
    assert.equal(loaded?.masterVolume, 62);
    assert.equal(loaded?.ambientVolume, 48);
    assert.equal(loaded?.sfxVolume, 90);
    assert.equal(loaded?.isMuted, true);
    assert.equal(loaded?.ambientEnvironmentsEnabled, true);

    // Corrupt storage should fail safely with null
    mem.setItem('dungeon_agent_global_settings_v1', '{broken-json');
    assert.equal(storageService.loadGlobalSettings(), null);
  } finally {
    if (originalStorage === undefined) {
      delete (globalThis as any).localStorage;
    } else {
      (globalThis as any).localStorage = originalStorage;
    }
  }
});

test('storageService isolates saves per story pack while preserving legacy default pack keys and cloud sync scoping', () => {
  const originalStorage = (globalThis as any).localStorage;
  (globalThis as any).localStorage = createMemoryStorage();
  const cloudSavedSlots: string[] = [];
  const cloudDeletedSlots: string[] = [];

  try {
    storageService.setNamespace(null);
    storageService.setStoryPackId(null);
    storageService.setCloudSyncHooks({
      onSave: (slotId) => cloudSavedSlots.push(slotId),
      onDelete: (slotId) => cloudDeletedSlots.push(slotId),
    });

    // Built-in default pack maps to legacy key without pack prefix
    storageService.setStoryPackId('default_tymeria');
    assert.equal(storageService.getStoryPackId(), null);
    assert.equal(storageService.getProfileKey('slot_1'), `${PROFILE_SAVE_PREFIX}slot_1`);

    storageService.saveGame(makeSaveFixture(2, 180, 4, 'crossroads'), 'slot_1');
    assert.deepEqual(cloudSavedSlots, ['slot_1']);

    // Switch to custom pack A
    storageService.setStoryPackId('pack_ashes_of_valen');
    assert.equal(storageService.getStoryPackId(), 'pack_ashes_of_valen');
    assert.equal(storageService.hasSave('slot_1'), false);

    storageService.saveGame(makeSaveFixture(7, 999, 21, 'oakhaven_town'), 'slot_1');
    // Cloud hooks must NOT fire for custom non-default packs
    assert.deepEqual(cloudSavedSlots, ['slot_1']);

    // Cross-pack non-destructive summary check
    const defaultSummaries = storageService.getAllProfileSummariesForPack('default_tymeria');
    const customSummaries = storageService.getAllProfileSummariesForPack('pack_ashes_of_valen');
    const emptyPackSummaries = storageService.getAllProfileSummariesForPack('pack_unused');

    assert.equal(defaultSummaries[0].isEmpty, false);
    assert.equal(defaultSummaries[0].gold, 180);
    assert.equal(customSummaries[0].isEmpty, false);
    assert.equal(customSummaries[0].gold, 999);
    assert.equal(emptyPackSummaries.every((s) => s.isEmpty), true);

    // Clearing custom pack saves must not affect default pack saves
    storageService.clearAllSavesForPack('pack_ashes_of_valen');
    assert.equal(
      storageService.getAllProfileSummariesForPack('pack_ashes_of_valen')[0].isEmpty,
      true
    );
    assert.equal(
      storageService.getAllProfileSummariesForPack('default_tymeria')[0].gold,
      180
    );
    assert.deepEqual(cloudDeletedSlots, []);
  } finally {
    storageService.setCloudSyncHooks({});
    storageService.setNamespace(null);
    storageService.setStoryPackId(null);
    if (originalStorage === undefined) {
      delete (globalThis as any).localStorage;
    } else {
      (globalThis as any).localStorage = originalStorage;
    }
  }
});


