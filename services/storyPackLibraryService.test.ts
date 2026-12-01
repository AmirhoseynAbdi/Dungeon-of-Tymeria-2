import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_STORY_PACK_ID,
  storyPackLibraryService,
} from './storyPackLibraryService';
import { modService } from './modService';
import {
  SAVE_SCHEMA_VERSION,
  SaveData,
  storageService,
} from './storageService';
import { buildStoryPackFile, inspectStoryPackJson } from './storyPackService';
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

const makeSaveFixture = (heroName: string, level: number, gold: number): SaveData => {
  const player = JSON.parse(JSON.stringify(INITIAL_AGENTS.player));
  player.name = heroName;
  player.level = level;
  player.stats.level = level;
  player.gold = gold;
  player.locationId = 'crossroads';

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
    turnCount: 3,
    timestamp: Date.now(),
    questState: {
      activeQuests: {},
      completedQuestIds: [],
      activeTheaterQuestId: null,
    },
    storyTreeState: {
      activeNodeId: null,
      completedNodeIds: [],
      lockedNodeIds: [],
      storyFlags: [],
      nodeHistory: [],
    },
    factionStandings: {},
    realmChronicle: [],
    resourceNpcLastGatheredTurn: {},
  };
};

function withMockStorage(fn: () => Promise<void> | void): Promise<void> {
  const originalStorage = (globalThis as any).localStorage;
  (globalThis as any).localStorage = createMemoryStorage();
  storyPackLibraryService.resetForTests();

  return Promise.resolve()
    .then(fn)
    .finally(() => {
      storyPackLibraryService.resetForTests();
      if (originalStorage === undefined) {
        delete (globalThis as any).localStorage;
      } else {
        (globalThis as any).localStorage = originalStorage;
      }
    });
}

test('storyPackLibraryService seeds built-in pack and isolates editable materials and saves across multiple packs', async () => {
  await withMockStorage(async () => {
    const initial = storyPackLibraryService.bootstrapSync();
    assert.equal(initial.id, DEFAULT_STORY_PACK_ID);
    assert.equal(initial.manifest.name, 'Chronicles of Tymeria');
    assert.equal(storyPackLibraryService.listPacks().length, 1);

    // Save progress inside Default pack
    storageService.saveGame(makeSaveFixture('Valerius', 3, 350), 'slot_1');

    // Create a Blank custom story pack
    const blankPack = await storyPackLibraryService.createPack({
      name: 'Ashes of Valen',
      author: 'Aria',
      description: 'An ash-swept frontier carved in Dungeon Agent.',
      template: 'BLANK',
    });

    assert.equal(storyPackLibraryService.listPacks().length, 2);
    assert.equal(blankPack.manifest.name, 'Ashes of Valen');
    assert.equal(blankPack.counts.locations, 1);

    // Switch to "Ashes of Valen" -> saves and materials must be isolated
    await storyPackLibraryService.selectPack(blankPack.id);
    assert.equal(storyPackLibraryService.getActivePackId(), blankPack.id);
    assert.equal(storageService.hasSave('slot_1'), false);

    // Save a different hero inside Ashes of Valen
    storageService.saveGame(makeSaveFixture('Kaelen', 5, 880), 'slot_1');

    // Edit materials inside Ashes of Valen (simulating Editor Studio WorldEditor)
    const editedMods = modService.loadMods();
    editedMods.worldNodes = {
      ...(editedMods.worldNodes || {}),
      cinder_gate: {
        id: 'cinder_gate',
        name: 'Cinder Gate',
        description: 'A scorched archway leading into the ash wastes.',
        type: 'LANDMARK',
        environmentTheme: 'desert',
        x: 65,
        y: 40,
        neighbors: ['crossroads'],
        backgroundImage: '',
        presentAgentIds: [],
        stability: 55,
        controllingFaction: 'NEUTRAL',
        resources: [],
      },
    };
    modService.saveMods(editedMods);

    // Verify auto-sync updated counts on Ashes of Valen
    const updatedBlank = storyPackLibraryService
      .listPacks()
      .find((p) => p.id === blankPack.id);
    assert.equal(updatedBlank?.counts.locations, 2);

    // Switch back to Default pack -> Cinder Gate must NOT exist, and Valerius save must be intact!
    await storyPackLibraryService.selectPack(DEFAULT_STORY_PACK_ID);
    const defaultNodes = modService.getMergedWorldNodes();
    assert.equal(Boolean(defaultNodes.cinder_gate), false);
    assert.equal(storageService.loadGame('slot_1')?.agents.player.name, 'Valerius');
    assert.equal(storageService.loadGame('slot_1')?.agents.player.gold, 350);

    // Switch back to Ashes of Valen -> Cinder Gate AND Kaelen save must both return intact!
    await storyPackLibraryService.selectPack(blankPack.id);
    const valenNodes = modService.getMergedWorldNodes();
    assert.equal(valenNodes.cinder_gate?.name, 'Cinder Gate');
    assert.equal(storageService.loadGame('slot_1')?.agents.player.name, 'Kaelen');
    assert.equal(storageService.loadGame('slot_1')?.agents.player.gold, 880);
  });
});

test('storyPackLibraryService exports any pack and imports multiple packs without overwriting existing ones', async () => {
  await withMockStorage(async () => {
    storyPackLibraryService.bootstrapSync();

    const customPack = await storyPackLibraryService.createPack({
      name: 'Shadow of Ironhold',
      author: 'Maren',
      description: 'Dwarven vaults beneath frozen ridges.',
      template: 'BLANK',
    });

    // Export customPack while default pack is still active!
    const completeData = await storyPackLibraryService.getPackCompleteData(customPack.id);
    const exportedFile = buildStoryPackFile({
      name: customPack.manifest.name,
      author: customPack.manifest.author,
      version: '2.0.0',
      description: customPack.manifest.description,
      mode: 'COMPLETE_STORY',
      sourceData: completeData,
    });

    const inspected = inspectStoryPackJson(JSON.stringify(exportedFile));
    assert.equal(inspected.ok, true);

    // Import exported pack into the library -> should exist alongside the original 2 packs
    const imported = await storyPackLibraryService.importPackFromInspection(inspected, {
      activate: true,
    });
    assert.equal(imported.ok, true);
    assert.ok(imported.entry);
    assert.equal(storyPackLibraryService.listPacks().length, 3);
    assert.equal(storyPackLibraryService.getActivePackId(), imported.entry!.id);
    assert.equal(imported.entry!.manifest.version, '2.0.0');

    // Rename imported pack -> updates active manifest immediately
    await storyPackLibraryService.updatePackMetadata(imported.entry!.id, {
      name: 'Ironhold Director Cut',
    });
    assert.equal(storyPackLibraryService.getActivePack().manifest.name, 'Ironhold Director Cut');
    assert.equal(modService.getActiveStoryPack()?.name, 'Ironhold Director Cut');

    // Duplicate creates a 4th independent pack with fresh empty saves
    storageService.saveGame(makeSaveFixture('Dain', 4, 510), 'slot_1');
    const dup = await storyPackLibraryService.duplicatePack(imported.entry!.id);
    assert.equal(storyPackLibraryService.listPacks().length, 4);
    assert.equal(storageService.getAllProfileSummariesForPack(dup.id)[0].isEmpty, true);

    // Deleting the active custom pack cleans its saves and safely falls back to Default pack
    const delRes = await storyPackLibraryService.deletePack(imported.entry!.id);
    assert.equal(delRes.switchedToId, DEFAULT_STORY_PACK_ID);
    assert.equal(storyPackLibraryService.getActivePackId(), DEFAULT_STORY_PACK_ID);
    assert.equal(storageService.getAllProfileSummariesForPack(imported.entry!.id)[0].isEmpty, true);

    // Built-in default pack cannot be deleted
    await assert.rejects(() => storyPackLibraryService.deletePack(DEFAULT_STORY_PACK_ID));
  });
});

test('storyPackLibraryService migrates pre-existing custom activeStoryPack from dungeon_mods on first bootstrap', async () => {
  await withMockStorage(async () => {
    modService.saveMods(
      {
        activeStoryPack: {
          id: 'legacy_pack_velvet',
          name: 'Velvet Spire',
          author: 'Old Creator',
          version: '1.2.0',
          description: 'Migrated from legacy dungeon_mods.',
          exportedAt: '2026-01-01T00:00:00.000Z',
          mode: 'COMPLETE_STORY',
          tags: ['Migrated'],
        },
      },
      { silent: true }
    );

    const active = storyPackLibraryService.bootstrapSync();
    const packs = storyPackLibraryService.listPacks();

    assert.equal(packs.length, 2);
    assert.equal(packs[0].id, DEFAULT_STORY_PACK_ID);
    assert.equal(active.manifest.name, 'Velvet Spire');
    assert.equal(storyPackLibraryService.getActivePackId(), active.id);
  });
});
