import test from 'node:test';
import assert from 'node:assert/strict';
import { modService, ModStorageData } from './modService';
import { assetService } from './assetService';
import { spawnService } from './spawnService';
import { generateRandomHeroName, buildCustomPlayerAgent, createDefaultCharacterDraft } from './characterCreatorService';
import {
  GOTHAM_EVENTS,
  GOTHAM_HERO_CLASSES,
  GOTHAM_MOBS,
  GOTHAM_SIGNATURE_ITEMS,
  GOTHAM_WORLD_NODE_OVERRIDES,
  MARIO_EVENTS,
  MARIO_HERO_CLASSES,
  MARIO_MOBS,
  MARIO_SIGNATURE_ITEMS,
  MARIO_WORLD_NODE_OVERRIDES,
  getPackDefaultHeroName,
  getPackMapTitle,
  getPackQuickNamePresets,
  selectThemedSpawnPoolForNode,
} from './packContentService';
import { GOTHAM_GENERATED_ASSETS } from './gothamAssetPack';
import { MARIO_GENERATED_ASSETS } from './marioAssetPack';
import { INITIAL_WORLD_NODES } from '../static/worldData';
import { WorldNode } from '../types';
import { resolveNpcEncounter } from './npcEventService';

const GOTHAM_MODS: ModStorageData = {
  activeStoryPack: {
    id: 'pack_gotham_nocturne',
    name: 'Gotham: Nocturne of Shadows',
    description: 'Dark noir Batman adventure across Gotham City and Arkham Asylum.',
    author: 'Player',
    version: '1.0.0',
    tags: ['Noir Vigilante', 'Gotham'],
    mode: 'COMPLETE_STORY',
    exportedAt: '2026-01-01T00:00:00Z',
  },
};

const MARIO_MODS: ModStorageData = {
  activeStoryPack: {
    id: 'pack_super_mario',
    name: 'Super Mario: Star Kingdom',
    description: 'Adventure across the Mushroom Kingdom to rescue Princess Peach from Bowser.',
    author: 'Player',
    version: '1.0.0',
    tags: ['Mushroom Kingdom', 'Super Mario'],
    mode: 'COMPLETE_STORY',
    exportedAt: '2026-01-01T00:00:00Z',
  },
};

const TYMERIA_MODS: ModStorageData = {};

test('3-way isolation: Tymeria default pack retains untouched classes, items, mobs, and events', () => {
  const classes = modService.getMergedHeroClasses(TYMERIA_MODS);
  const origins = modService.getMergedHeroOrigins(TYMERIA_MODS);
  const items = modService.getMergedItems(TYMERIA_MODS);
  const mobs = modService.getMergedMobs(TYMERIA_MODS);
  const events = modService.getMergedEvents(TYMERIA_MODS);

  assert.equal(classes.find((c) => c.id === 'spellblade')?.name, 'Spellblade');
  assert.equal(origins.find((o) => o.id === 'wayfarer')?.name, 'Crossroads Wayfarer');
  assert.equal(items['iron_ingot']?.name, 'Iron Ingot');
  assert.equal(items['gotham_batarang'], undefined);
  assert.equal(items['mario_super_mushroom'], undefined);
  assert.equal(mobs['mob_goblin_scavenger']?.name, 'Goblin Raider');
  assert.equal(mobs['mob_gotham_joker_clown'], undefined);
  assert.equal(mobs['mob_mario_goomba'], undefined);
  assert.ok(events.some((e) => e.id === 'evt_bandit_ambush' && e.title === 'Highway Ambush'));
  assert.equal(events.some((e) => e.id.startsWith('evt_gotham_')), false);
  assert.equal(events.some((e) => e.id.startsWith('evt_mario_')), false);
});

test('Gotham story pack refines classes, origins, items, mobs, and random encounters', () => {
  const classes = modService.getMergedHeroClasses(GOTHAM_MODS);
  const origins = modService.getMergedHeroOrigins(GOTHAM_MODS);
  const items = modService.getMergedItems(GOTHAM_MODS);
  const mobs = modService.getMergedMobs(GOTHAM_MODS);
  const events = modService.getMergedEvents(GOTHAM_MODS);
  const config = modService.getCharacterCreatorConfig(GOTHAM_MODS);

  assert.equal(config.defaultName, getPackDefaultHeroName('gotham'));
  assert.equal(classes.length, GOTHAM_HERO_CLASSES.length);
  assert.notEqual(classes.find((c) => c.id === 'spellblade')?.name, 'Spellblade');
  assert.notEqual(origins.find((o) => o.id === 'wayfarer')?.name, 'Crossroads Wayfarer');

  // Every Gotham signature item is injected and every class starting gear item resolves
  GOTHAM_SIGNATURE_ITEMS.forEach((sig) => {
    assert.ok(items[sig.id], `Missing Gotham signature item: ${sig.id}`);
  });
  classes.forEach((cls) => {
    if (cls.equipment.mainHand) assert.ok(items[cls.equipment.mainHand], `Missing mainHand ${cls.equipment.mainHand}`);
    if (cls.equipment.offHand) assert.ok(items[cls.equipment.offHand], `Missing offHand ${cls.equipment.offHand}`);
    if (cls.equipment.body) assert.ok(items[cls.equipment.body], `Missing body ${cls.equipment.body}`);
    cls.bonusInventory.forEach((entry) => {
      assert.ok(items[entry.itemId], `Missing bonus inventory item ${entry.itemId}`);
    });
  });

  // Rich Gotham bestiary (>= 10 mobs) and random encounters (>= 15)
  assert.ok(Object.keys(GOTHAM_MOBS).length >= 10);
  Object.keys(GOTHAM_MOBS).forEach((mobId) => {
    assert.ok(mobs[mobId], `Missing Gotham mob: ${mobId}`);
  });
  assert.equal(mobs['mob_mario_goomba'], undefined);

  assert.ok(GOTHAM_EVENTS.length >= 15);
  assert.ok(events.filter((e) => e.id.startsWith('evt_gotham_')).length >= 6);
  assert.equal(events.some((e) => e.id.startsWith('evt_mario_')), false);
});

test('Super Mario story pack refines classes, origins, items, mobs, and random encounters', () => {
  const classes = modService.getMergedHeroClasses(MARIO_MODS);
  const origins = modService.getMergedHeroOrigins(MARIO_MODS);
  const items = modService.getMergedItems(MARIO_MODS);
  const mobs = modService.getMergedMobs(MARIO_MODS);
  const events = modService.getMergedEvents(MARIO_MODS);
  const config = modService.getCharacterCreatorConfig(MARIO_MODS);

  assert.equal(config.defaultName, getPackDefaultHeroName('mario'));
  assert.equal(classes.length, MARIO_HERO_CLASSES.length);
  assert.notEqual(classes.find((c) => c.id === 'spellblade')?.name, 'Spellblade');
  assert.notEqual(origins.find((o) => o.id === 'wayfarer')?.name, 'Crossroads Wayfarer');

  // Every Mario signature item is injected and every class starting gear resolves
  MARIO_SIGNATURE_ITEMS.forEach((sig) => {
    assert.ok(items[sig.id], `Missing Mario signature item: ${sig.id}`);
  });
  classes.forEach((cls) => {
    if (cls.equipment.mainHand) assert.ok(items[cls.equipment.mainHand], `Missing mainHand ${cls.equipment.mainHand}`);
    if (cls.equipment.offHand) assert.ok(items[cls.equipment.offHand], `Missing offHand ${cls.equipment.offHand}`);
    if (cls.equipment.body) assert.ok(items[cls.equipment.body], `Missing body ${cls.equipment.body}`);
    cls.bonusInventory.forEach((entry) => {
      assert.ok(items[entry.itemId], `Missing bonus inventory item ${entry.itemId}`);
    });
  });

  // Rich Mario bestiary (>= 10 mobs) and random encounters (>= 15)
  assert.ok(Object.keys(MARIO_MOBS).length >= 10);
  Object.keys(MARIO_MOBS).forEach((mobId) => {
    assert.ok(mobs[mobId], `Missing Mario mob: ${mobId}`);
  });
  assert.equal(mobs['mob_gotham_joker_clown'], undefined);

  assert.ok(MARIO_EVENTS.length >= 15);
  assert.ok(events.filter((e) => e.id.startsWith('evt_mario_')).length >= 6);
  assert.equal(events.some((e) => e.id.startsWith('evt_gotham_')), false);
});

test('Non-destructive preservation: user-edited classes, items, and mobs are never overwritten by pack overlay', () => {
  const customizedGotham: ModStorageData = {
    ...GOTHAM_MODS,
    heroClasses: [
      {
        ...GOTHAM_HERO_CLASSES[0],
        id: 'spellblade',
        name: 'Custom Red Hood',
      },
    ],
    items: [
      {
        id: 'sword_iron',
        name: 'Custom Katana of Gotham',
        icon: 'sword',
        type: 'WEAPON',
        rarity: 'rare',
        description: 'Player customized weapon.',
        value: 99,
        stackable: false,
      },
    ],
    deletedIds: {
      items: [GOTHAM_SIGNATURE_ITEMS[0].id],
    },
  };

  const classes = modService.getMergedHeroClasses(customizedGotham);
  const items = modService.getMergedItems(customizedGotham);
  assert.equal(classes.find((c) => c.id === 'spellblade')?.name, 'Custom Red Hood');
  assert.equal(items['sword_iron']?.name, 'Custom Katana of Gotham');
  assert.equal(items[GOTHAM_SIGNATURE_ITEMS[0].id], undefined);
});

test('Smart themed spawn pool selects authentic mobs for custom Gotham & Mario location IDs', () => {
  const gothamNode: WorldNode = {
    id: 'custom_arkham_wing',
    name: 'Arkham Intensive Wing',
    type: 'DUNGEON',
    description: 'Foggy asylum corridors echoing with laughter.',
    x: 20,
    y: 30,
    neighbors: [],
    presentAgentIds: [],
    backgroundImage: 'dungeon.jpg',
    stability: 45,
    controllingFaction: 'rogues',
  };
  const gothamMobs = modService.getMergedMobs(GOTHAM_MODS);
  const gothamPool = selectThemedSpawnPoolForNode(gothamNode, gothamMobs);
  assert.ok(gothamPool.length >= 2);
  gothamPool.forEach((mobId) => {
    assert.ok(gothamMobs[mobId], `Gotham spawn pool references unknown mob: ${mobId}`);
  });

  const marioNode: WorldNode = {
    id: 'custom_bowser_lava_keep',
    name: 'Bowser Lava Keep',
    type: 'DUNGEON',
    description: 'Molten drawbridge patrolled by Koopa troops.',
    x: 80,
    y: 40,
    neighbors: [],
    presentAgentIds: [],
    backgroundImage: 'dungeon.jpg',
    stability: 40,
    controllingFaction: 'koopa_troop',
  };
  const marioMobs = modService.getMergedMobs(MARIO_MODS);
  const marioPool = selectThemedSpawnPoolForNode(marioNode, marioMobs);
  assert.ok(marioPool.length >= 2);
  marioPool.forEach((mobId) => {
    assert.ok(marioMobs[mobId], `Mario spawn pool references unknown mob: ${mobId}`);
  });
});

test('Runtime sync switches Hero Creator random names, quick presets, and SpawnService pool cleanly', () => {
  modService.syncRuntimeRegistries(GOTHAM_MODS);
  assert.equal(assetService.getPackAssetTheme(), 'gotham');
  assert.ok(getPackQuickNamePresets('gotham').includes('Kieran'));
  const gothamName = generateRandomHeroName('spellblade');
  assert.ok(gothamName.length >= 2);

  const gothamClasses = modService.getMergedHeroClasses(GOTHAM_MODS);
  const gothamOrigins = modService.getMergedHeroOrigins(GOTHAM_MODS);
  const gothamConfig = modService.getCharacterCreatorConfig(GOTHAM_MODS);
  const gothamDraft = createDefaultCharacterDraft('spellblade', gothamClasses, gothamOrigins, gothamConfig);
  const gothamHero = buildCustomPlayerAgent(gothamDraft, gothamClasses, gothamOrigins, gothamConfig);
  assert.equal(gothamHero.name, gothamConfig.defaultName);

  // Test SpawnService on custom node under Mario theme
  modService.syncRuntimeRegistries(MARIO_MODS);
  assert.equal(assetService.getPackAssetTheme(), 'mario');
  assert.ok(getPackQuickNamePresets('mario').includes('Mario'));

  const marioCustomNode: WorldNode = {
    id: 'world_1_1_plains',
    name: 'Acorn Mushroom Plains',
    type: 'LANDMARK',
    description: 'Green pipes and brick blocks.',
    x: 10,
    y: 10,
    neighbors: [],
    presentAgentIds: [],
    backgroundImage: 'forest.jpg',
    stability: 75,
    controllingFaction: 'mushroom_kingdom',
  };
  // Call processSpawns multiple times until a mob spawns (70% chance each roll)
  let spawnedName = '';
  for (let i = 0; i < 15 && !spawnedName; i++) {
    const res = spawnService.processSpawns(marioCustomNode, {});
    const spawned = Object.values(res.updatedAgents)[0];
    if (spawned) spawnedName = spawned.name;
  }
  assert.ok(spawnedName.length > 0, 'Expected Mario mob to spawn on custom Mushroom Kingdom node');
  assert.notEqual(spawnedName, 'Goblin Raider');

  // Restore default theme
  modService.syncRuntimeRegistries(TYMERIA_MODS);
  assert.equal(assetService.getPackAssetTheme(), 'default');
});

test('World map 3-way isolation: Tymeria, Gotham, and Super Mario resolve distinct districts, titles, and cartographic maps', () => {
  const tymeriaNodes = modService.getMergedWorldNodes(TYMERIA_MODS);
  const gothamNodes = modService.getMergedWorldNodes(GOTHAM_MODS);
  const marioNodes = modService.getMergedWorldNodes(MARIO_MODS);

  // Tymeria stays completely untouched
  assert.equal(tymeriaNodes.crossroads.name, 'The Crossroads');
  assert.equal(tymeriaNodes.highhaven_city.name, 'Highhaven Crown City');
  assert.equal(tymeriaNodes.obsidian_gate.name, 'The Obsidian Cavern Gate');

  // Gotham receives the tight, focused 6-district Gotham City map
  assert.equal(Object.keys(gothamNodes).length, 6);
  assert.equal(gothamNodes.crossroads.name, 'Gotham Midtown Plaza');
  assert.equal(gothamNodes.highhaven_city.name, 'Wayne Tower & Clocktower');
  assert.equal(gothamNodes.eldoria.name, 'GCPD Central Precinct');
  assert.equal(gothamNodes.oakhaven_town.name, 'Crime Alley & Iceberg Lounge');
  assert.equal(gothamNodes.alerion.name, 'Ace Chemicals Foundry');
  assert.equal(gothamNodes.obsidian_gate.name, 'Arkham Asylum');
  assert.equal(gothamNodes.whispering_woods, undefined);
  assert.equal(getPackMapTitle('gotham'), 'Gotham City Tactical Map');

  // Super Mario receives the focused 6-world Mushroom Kingdom map
  assert.equal(Object.keys(marioNodes).length, 6);
  assert.equal(marioNodes.crossroads.name, 'Toad Town Plaza');
  assert.equal(marioNodes.highhaven_city.name, "Peach's Royal Castle");
  assert.equal(marioNodes.eldoria.name, 'Comet Observatory & E. Gadd Lab');
  assert.equal(marioNodes.oakhaven_town.name, "Yoshi's Tropical Island");
  assert.equal(marioNodes.alerion.name, 'Boo Woods & Haunted Mansion');
  assert.equal(marioNodes.obsidian_gate.name, "Bowser's Lava Fortress");
  assert.equal(getPackMapTitle('mario'), 'Mushroom Kingdom Overworld');

  // Dedicated cartographic maps vs cover backdrops stay cleanly separated
  modService.syncRuntimeRegistries(GOTHAM_MODS);
  assert.equal(assetService.getCartographicMapUrl(), GOTHAM_GENERATED_ASSETS.worldMap);
  assert.equal(assetService.getWorldMapUrl(), GOTHAM_GENERATED_ASSETS.skylineBackdrop);

  modService.syncRuntimeRegistries(MARIO_MODS);
  assert.equal(assetService.getCartographicMapUrl(), MARIO_GENERATED_ASSETS.worldMap);
  assert.equal(assetService.getWorldMapUrl(), MARIO_GENERATED_ASSETS.kingdomBackdrop);

  modService.syncRuntimeRegistries(TYMERIA_MODS);
  assert.equal(assetService.getCartographicMapUrl(), assetService.getWorldMapUrl());
});

test('Gotham (6 focused districts) and Super Mario (13 worlds) have symmetric connected road graphs, safe margins, and non-overlapping pins', () => {
  const verifyPackGraph = (label: string, nodes: Record<string, WorldNode>, expectedCount: number, minClearance: number) => {
    const list = Object.values(nodes);
    assert.equal(list.length, expectedCount, `${label}: expected ${expectedCount} map locations`);

    // 1. Safe coordinate bounds and pairwise pin clearance
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      assert.ok(a.x >= 8 && a.x <= 92, `${label}: ${a.id} x=${a.x} out of bounds`);
      assert.ok(a.y >= 8 && a.y <= 92, `${label}: ${a.id} y=${a.y} out of bounds`);
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j];
        const dist = Math.hypot(a.x - b.x, a.y - b.y);
        assert.ok(
          dist >= minClearance,
          `${label}: pins ${a.id} (${a.x},${a.y}) and ${b.id} (${b.x},${b.y}) overlap (dist=${dist.toFixed(1)})`
        );
      }
    }

    // 2. Bidirectional symmetry
    for (const node of list) {
      assert.ok(node.neighbors.length >= 1, `${label}: ${node.id} must have at least 1 neighbor`);
      for (const nId of node.neighbors) {
        const target = nodes[nId];
        assert.ok(target, `${label}: ${node.id} references unknown neighbor ${nId}`);
        assert.ok(
          target.neighbors.includes(node.id),
          `${label}: asymmetric road ${node.id} -> ${nId} missing reverse link`
        );
      }
    }

    // 3. Full connectivity from crossroads
    const visited = new Set<string>(['crossroads']);
    const queue = ['crossroads'];
    while (queue.length > 0) {
      const current = queue.shift()!;
      for (const nId of nodes[current].neighbors) {
        if (!visited.has(nId)) {
          visited.add(nId);
          queue.push(nId);
        }
      }
    }
    assert.equal(visited.size, list.length, `${label}: every map node must be reachable from crossroads`);
  };

  verifyPackGraph('Gotham', modService.getMergedWorldNodes(GOTHAM_MODS), 6, 18);
  verifyPackGraph('Mario', modService.getMergedWorldNodes(MARIO_MODS), 6, 18);
  assert.equal(Object.keys(GOTHAM_WORLD_NODE_OVERRIDES).length, 6);
  assert.equal(Object.keys(MARIO_WORLD_NODE_OVERRIDES).length, 6);
});

test('World map overlay preserves custom user-renamed locations and custom nodes non-destructively', () => {
  const customGotham: ModStorageData = {
    ...GOTHAM_MODS,
    worldNodes: {
      oakhaven_town: {
        ...INITIAL_WORLD_NODES.oakhaven_town,
        name: 'Monarch Theater Alley',
        x: 36,
        y: 58,
      },
      custom_wayne_manor: {
        id: 'custom_wayne_manor',
        name: 'Wayne Manor',
        type: 'LANDMARK',
        description: 'Hilltop ancestral estate overlooking Gotham.',
        x: 18,
        y: 18,
        neighbors: ['highhaven_city'],
        presentAgentIds: [],
        backgroundImage: '',
        stability: 95,
        controllingFaction: 'WAYNE',
      },
    },
  };

  const merged = modService.getMergedWorldNodes(customGotham);
  assert.equal(merged.oakhaven_town.name, 'Monarch Theater Alley');
  assert.equal(merged.oakhaven_town.x, 36);
  assert.equal(merged.custom_wayne_manor?.name, 'Wayne Manor');
  // Untouched stock locations still receive the Gotham overlay
  assert.equal(merged.crossroads.name, 'Gotham Midtown Plaza');
  assert.equal(merged.obsidian_gate.name, 'Arkham Asylum');
});

test('Revised Gotham story ships dedicated factions, 10 iconic NPCs, 4 branching quests, 7-node Story Tree, 7 cinematics, and reactive consequences', () => {
  const gothamNodes = modService.getMergedWorldNodes(GOTHAM_MODS);
  const gothamAgents = modService.getMergedAgents(GOTHAM_MODS);
  const gothamFactions = modService.getMergedFactions(GOTHAM_MODS);
  const gothamQuests = modService.getMergedQuests(GOTHAM_MODS);
  const gothamStory = modService.getMergedStoryNodes(GOTHAM_MODS);
  const gothamNarratives = modService.getMergedNarratives(GOTHAM_MODS);
  const gothamEvents = modService.getMergedEvents(GOTHAM_MODS);
  const gothamActions = modService.getMergedActions(GOTHAM_MODS);

  // Dedicated 4 Gotham factions (no Tymeria Crown/Iron Horde bleed)
  assert.deepEqual(
    gothamFactions.map((f) => f.id).sort(),
    ['ARKHAM', 'GCPD', 'SYNDICATE', 'WAYNE']
  );

  // Iconic Gotham cast placed strictly across the 6 active locations
  const activeLocIds = new Set(Object.keys(gothamNodes));
  const nonPlayerAgents = Object.values(gothamAgents).filter((a) => a.id !== 'player');
  assert.equal(nonPlayerAgents.length, 10);
  nonPlayerAgents.forEach((agent) => {
    assert.ok(activeLocIds.has(agent.locationId), `Agent ${agent.id} placed in pruned location ${agent.locationId}`);
    assert.ok(
      gothamNodes[agent.locationId].presentAgentIds.includes(agent.id),
      `Agent ${agent.id} not attached to ${agent.locationId}`
    );
  });
  assert.equal(gothamAgents['npc_merchant_eldric'], undefined);
  assert.ok(gothamAgents['npc_gotham_gordon']);
  assert.ok(gothamAgents['npc_gotham_harvey']);
  assert.ok(gothamAgents['npc_gotham_joker']);

  // 5 unified high-consequence Gotham quests (including connected Midnight Signal -> Siege of Arkham chain)
  assert.equal(gothamQuests.length, 5);
  assert.equal(gothamQuests.some((q) => q.id === 'quest_farmers_missing_wife'), false);
  const midnightQuest = gothamQuests.find((q) => q.id === 'quest_gotham_midnight_doctrine');
  const arkhamQuest = gothamQuests.find((q) => q.id === 'quest_gotham_arkham_reckoning');
  assert.ok(midnightQuest && arkhamQuest);
  assert.ok(
    arkhamQuest!.conditions?.some(
      (c) => c.type === 'COMPLETED_QUEST_ID' && c.value === 'quest_gotham_midnight_doctrine'
    ),
    'Siege of Arkham Island should connect directly from The Midnight Signal quest'
  );
  const twoFaceQuest = gothamQuests.find((q) => q.id === 'quest_gotham_twoface_coin');
  const aceQuest = gothamQuests.find((q) => q.id === 'quest_gotham_ace_ultimatum');
  assert.ok(twoFaceQuest && aceQuest);
  assert.ok(
    twoFaceQuest!.steps.some((s) =>
      s.options.some((o) => o.worldImpactOverride?.storyFlagsGranted?.includes('gotham_harvey_fallen'))
    ),
    'Two-Face quest should include devastating Two-Face unleashed consequence branch'
  );
  assert.ok(
    aceQuest!.steps.some((s) =>
      s.options.some((o) => o.worldImpactOverride?.storyFlagsGranted?.includes('gotham_toxin_fallout'))
    ),
    'Ace Chemicals quest should include devastating fear-toxin fallout branch'
  );

  // 7-node mutually exclusive Batman Doctrine Story Tree
  assert.equal(gothamStory.length, 7);
  const hopeNode = gothamStory.find((n) => n.id === 'gotham_story_hope_doctrine');
  assert.ok(hopeNode?.mutuallyExclusiveWith?.includes('gotham_story_iron_fist'));
  assert.ok(hopeNode?.mutuallyExclusiveWith?.includes('gotham_story_shadow_pact'));

  // 7 animated Gotham cinematics including ON_NEW_GAME intro and consequence cutscenes
  assert.equal(gothamNarratives.length, 7);
  assert.equal(
    gothamNarratives.find((n) => n.id === 'nar_crossroads_prelude')?.trigger.type,
    'ON_NEW_GAME'
  );
  assert.ok(gothamNarratives.some((n) => n.id === 'nar_gotham_fallout_devastation'));
  assert.ok(gothamNarratives.some((n) => n.id === 'nar_gotham_harvey_tragedy'));
  assert.ok(gothamNarratives.some((n) => n.id === 'nar_gotham_dawn_triumph'));

  // High-consequence Card Actions registered
  assert.ok(gothamActions['act_gotham_joker_disarm_vats']);
  assert.ok(gothamActions['act_gotham_penguin_blood_deal']);

  // Live Consequence System check: Gordon & Harvey's encounter cards dynamically morph on story flags!
  const player = gothamAgents.player;
  const gordon = gothamAgents.npc_gotham_gordon;
  const harvey = gothamAgents.npc_gotham_harvey;
  const midtown = gothamNodes.crossroads;

  const makeStoryState = (storyFlags: string[]) => ({
    activeNodeId: null,
    completedNodeIds: [],
    lockedNodeIds: [],
    storyFlags,
    nodeHistory: [],
  });

  const gordonDefault = resolveNpcEncounter(gordon, gothamEvents, {
    player,
    target: gordon,
    location: midtown,
    storyTreeState: makeStoryState([]),
  });
  assert.equal(gordonDefault.matchedEvent.id, 'evt_gotham_gordon_default');

  const gordonFallout = resolveNpcEncounter(gordon, gothamEvents, {
    player,
    target: gordon,
    location: midtown,
    storyTreeState: makeStoryState(['gotham_toxin_fallout']),
  });
  assert.equal(gordonFallout.matchedEvent.id, 'evt_gotham_gordon_quarantine');

  const gordonBetrayal = resolveNpcEncounter(gordon, gothamEvents, {
    player,
    target: gordon,
    location: midtown,
    storyTreeState: makeStoryState(['gotham_syndicate_deal']),
  });
  assert.equal(gordonBetrayal.matchedEvent.id, 'evt_gotham_gordon_betrayal');

  const harveyFallen = resolveNpcEncounter(harvey, gothamEvents, {
    player,
    target: harvey,
    location: gothamNodes.eldoria,
    storyTreeState: makeStoryState(['gotham_harvey_fallen']),
  });
  assert.equal(harveyFallen.matchedEvent.id, 'evt_gotham_twoface_tribunal');

  const harveySaved = resolveNpcEncounter(harvey, gothamEvents, {
    player,
    target: harvey,
    location: gothamNodes.eldoria,
    storyTreeState: makeStoryState(['gotham_harvey_saved']),
  });
  assert.equal(harveySaved.matchedEvent.id, 'evt_gotham_harvey_redeemed');

  // Chronicles of Tymeria retains its original fantasy factions, quests (including connected Frontier War quests), and NPCs!
  assert.ok(modService.getMergedFactions(TYMERIA_MODS).some((f) => f.id === 'CROWN'));
  assert.ok(modService.getMergedQuests(TYMERIA_MODS).some((q) => q.id === 'quest_farmers_missing_wife'));
  assert.ok(modService.getMergedQuests(TYMERIA_MODS).some((q) => q.id === 'quest_crossroads_war_council'));
  assert.ok(modService.getMergedQuests(TYMERIA_MODS).some((q) => q.id === 'quest_obsidian_gate_reckoning'));
  assert.ok(modService.getMergedAgents(TYMERIA_MODS)['npc_merchant_eldric']);
  assert.ok(modService.getMergedStoryNodes(TYMERIA_MODS).some((n) => n.id === 'story_crossroads_council'));
});

test('Revised Super Mario story ships 6 Mushroom Kingdom worlds, 4 factions, 14 Mario NPCs/facilities, 5 unified quests, and 6 staged cinematics', () => {
  const marioNodes = modService.getMergedWorldNodes(MARIO_MODS);
  const marioAgents = modService.getMergedAgents(MARIO_MODS);
  const marioFactions = modService.getMergedFactions(MARIO_MODS);
  const marioQuests = modService.getMergedQuests(MARIO_MODS);
  const marioNarratives = modService.getMergedNarratives(MARIO_MODS);
  const marioItems = modService.getMergedItems(MARIO_MODS);

  assert.equal(Object.keys(marioNodes).length, 6);
  assert.deepEqual(
    marioFactions.map((f) => f.id).sort(),
    ['KOOPA_TROOP', 'MUSHROOM_CROWN', 'STAR_WATCH', 'TOAD_BRIGADE']
  );

  const activeLocIds = new Set(Object.keys(marioNodes));
  const nonPlayerAgents = Object.values(marioAgents).filter((a) => a.id !== 'player');
  assert.equal(nonPlayerAgents.length, 14);
  nonPlayerAgents.forEach((agent) => {
    assert.ok(activeLocIds.has(agent.locationId), `Mario agent ${agent.id} placed in pruned location ${agent.locationId}`);
    assert.ok(
      marioNodes[agent.locationId].presentAgentIds.includes(agent.id),
      `Mario agent ${agent.id} missing from presentAgentIds of ${agent.locationId}`
    );
  });
  assert.equal(marioAgents['npc_merchant_eldric'], undefined);
  assert.equal(marioAgents['npc_gotham_gordon'], undefined);
  assert.ok(marioAgents['npc_mario_peach']);
  assert.ok(marioAgents['boss_mario_bowser']);
  assert.ok(marioAgents['npc_mario_egadd']);

  // 5 unified Mario quests with connected Stolen Stars -> Bowser Fortress arc
  assert.equal(marioQuests.length, 5);
  const bowserQuest = marioQuests.find((q) => q.id === 'quest_mario_bowser_fortress');
  assert.ok(bowserQuest);
  assert.ok(
    bowserQuest!.conditions?.some(
      (c) => c.type === 'COMPLETED_QUEST_ID' && c.value === 'quest_mario_stolen_stars'
    ),
    'Bowser Fortress quest should connect from Stolen Power Stars quest'
  );

  // 6 staged Mario cinematics + 3 Mario intro relics
  assert.equal(marioNarratives.length, 6);
  assert.ok(marioItems['mario_hero_cap']);
  assert.ok(marioItems['mario_star_brooch']);
  assert.ok(marioItems['mario_star_overalls']);
});


