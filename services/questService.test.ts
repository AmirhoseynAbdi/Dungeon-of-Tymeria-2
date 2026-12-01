import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_QUESTS } from '../static/questData';
import { EVENT_DEFINITIONS } from '../static/eventData';
import {
  applyQuestPathShift,
  buildQuestStarterCardAgentAndEvent,
  getActiveQuestWorldLeads,
  getEligibleQuestStarters,
  getQuestCardOptionsForAgent,
  getQuestIdFromStarterCardId,
  getVisibleStepOptions,
  isQuestStarterCardId,
  resolveCurrentQuestStep,
  resolveNextQuestStep,
  resolveNextQuestStepIndex,
} from './questService';
import { eventService } from './eventService';
import { INITIAL_AGENTS } from '../static/agentData';
import { Agent, PlayerQuestState, WorldNode } from '../types';

const mockPlayer: Agent = {
  id: 'player',
  name: 'Alden',
  type: 'PLAYER',
  role: 'HERO',
  level: 2,
  icon: 'hero_knight',
  locationId: 'crossroads',
  gold: 100,
  power: 20,
  stats: {
    str: 12,
    dex: 12,
    con: 12,
    int: 11,
    wis: 11,
    cha: 11,
    hp: 40,
    maxHp: 40,
    mana: 15,
    maxMana: 15,
    stamina: 25,
    maxStamina: 25,
    concentration: 10,
    maxConcentration: 10,
    ac: 14,
    xp: 0,
    maxXp: 100,
    level: 2,
    name: 'Alden',
    class: 'Vanguard',
  },
  inventory: [],
  equipment: {},
  activeBuffs: [],
  knownSpells: [],
  knownAbilities: [],
  resistances: [],
  weaknesses: [],
  factions: ['villagers'],
  relationships: [],
  questIds: [],
};

const mockLocation: WorldNode = {
  id: 'crossroads',
  name: 'The Crossroads',
  type: 'VILLAGE',
  description: 'A busy hub.',
  x: 50,
  y: 50,
  neighbors: [],
  backgroundImage: 'village',
  presentAgentIds: [],
  stability: 70,
  controllingFaction: 'villagers',
  resources: [],
};

test('quest_farmers_missing_wife supports nonlinear branching routes and multiple endings', () => {
  const farmerQuest = INITIAL_QUESTS.find((q) => q.id === 'quest_farmers_missing_wife');
  assert.ok(farmerQuest, 'Farmer quest should exist in INITIAL_QUESTS');
  assert.ok(farmerQuest.steps.length >= 12, 'Farmer quest includes alternate nonlinear branch steps');
  assert.ok(
    farmerQuest.steps.some((s) => s.id === 'step_black_market_broker'),
    'Includes Black-Market Broker branch step'
  );
  assert.ok(
    farmerQuest.steps.some((s) => s.id === 'step_shadow_exchange'),
    'Includes Midnight Shadow Exchange branch step'
  );

  farmerQuest.steps.forEach((step, idx) => {
    assert.ok(step.title.length > 0, `Step ${idx + 1} has a title`);
    assert.ok(step.objective.length > 0, `Step ${idx + 1} has a clear objective`);
    assert.ok(
      step.options.length >= 1 && step.options.length <= 4,
      `Step ${idx + 1} has between 1 and 4 options (got ${step.options.length})`
    );
  });

  // Route 1: Ravine pursuit primary spine reaches completion via resolveNextQuestStep
  let cursorIdx = 0;
  let completed = false;
  let visited = 0;
  while (!completed && visited < 20) {
    const step = farmerQuest.steps[cursorIdx];
    assert.ok(step, `Step at index ${cursorIdx} exists`);
    const next = resolveNextQuestStep(farmerQuest, cursorIdx, step.options[0], true);
    completed = next.isCompleted;
    cursorIdx = next.nextStepIndex;
    visited++;
  }
  assert.equal(completed, true, 'Primary ravine route reaches completion');
  assert.ok(visited >= 4 && visited <= 12, `Primary route completed in ${visited} scenes`);

  // Route 2: Black-Market Broker -> Shadow Exchange reaches alternate bloodless completion
  const brokerIdx = farmerQuest.steps.findIndex((s) => s.id === 'step_black_market_broker');
  assert.ok(brokerIdx >= 0, 'Broker step exists');
  const brokerStep = farmerQuest.steps[brokerIdx];
  const exchangeOption = brokerStep.options.find((o) => o.nextStepId === 'step_shadow_exchange');
  assert.ok(exchangeOption, 'Broker step offers branch to step_shadow_exchange');

  const toExchange = resolveNextQuestStep(farmerQuest, brokerIdx, exchangeOption!, true);
  assert.equal(toExchange.isCompleted, false);
  assert.equal(toExchange.nextStepId, 'step_shadow_exchange');

  const exchangeStep = farmerQuest.steps[toExchange.nextStepIndex];
  const finishExchange = resolveNextQuestStep(
    farmerQuest,
    toExchange.nextStepIndex,
    exchangeStep.options[0],
    true
  );
  assert.equal(finishExchange.isCompleted, true, 'Shadow Exchange route resolves the quest');
});

test('world card options dynamically inject quest-shifting choices and applyQuestPathShift updates objectives', () => {
  const farmerQuest = INITIAL_QUESTS.find((q) => q.id === 'quest_farmers_missing_wife')!;
  const eldric = INITIAL_AGENTS.npc_merchant_eldric;
  assert.ok(eldric, 'Merchant Eldric exists in INITIAL_AGENTS');

  const inactiveState: PlayerQuestState = {
    activeQuests: {},
    completedQuestIds: [],
    activeTheaterQuestId: null,
    refusedQuestIdsThisTurn: [],
  };

  // Before accepting quest, Merchant Eldric has no injected quest options
  assert.equal(
    getQuestCardOptionsForAgent(eldric, INITIAL_QUESTS, inactiveState).length,
    0,
    'No quest card options injected when quest is inactive'
  );

  // After accepting quest at step 1, Eldric receives the Black-Market Trail quest card option
  const activeState: PlayerQuestState = {
    activeQuests: {
      [farmerQuest.id]: {
        questId: farmerQuest.id,
        currentStepIndex: 0,
        currentStepId: farmerQuest.steps[0].id,
        visitedStepIds: [farmerQuest.steps[0].id],
        completedObjectives: [],
        questFlags: [],
        branchHistory: [],
        startedAt: 1,
        isCompleted: false,
      },
    },
    completedQuestIds: [],
    activeTheaterQuestId: null,
    refusedQuestIdsThisTurn: [],
  };

  const leadsBefore = getActiveQuestWorldLeads(farmerQuest, activeState.activeQuests[farmerQuest.id]);
  assert.ok(leadsBefore.length >= 2, 'Active quest exposes world leads for Crossroads allies');

  const injected = getQuestCardOptionsForAgent(eldric, INITIAL_QUESTS, activeState);
  assert.equal(injected.length, 1, 'Merchant Eldric gets 1 active quest option');
  assert.ok(injected[0].option.label.includes('Eldric'), 'Injected option references Eldric');

  // Verify eventService.getEvent embeds the quest option onto Eldric's encounter card (2-4 options)
  const eldricEvent = eventService.getEvent(eldric, mockPlayer, mockLocation, {
    currentTurn: 2,
    quests: INITIAL_QUESTS,
    questState: activeState,
  });
  assert.ok(
    eldricEvent.options.length >= 2 && eldricEvent.options.length <= 4,
    'World card with injected quest option keeps 2-4 options'
  );
  const questOpt = eldricEvent.options.find((o) => o.action?.success?.questShift);
  assert.ok(questOpt, 'eventService.getEvent includes the questShift option on Eldric');

  // Applying the questShift moves the active quest to step_black_market_broker and updates objectives
  const shiftResult = applyQuestPathShift(
    activeState,
    INITIAL_QUESTS,
    questOpt!.action!.success.questShift!,
    2,
    eldric.name
  );
  assert.equal(shiftResult.applied, true);
  assert.equal(shiftResult.completedNow, false);
  assert.equal(shiftResult.newStep?.id, 'step_black_market_broker');

  const updatedProg = shiftResult.questState.activeQuests[farmerQuest.id];
  assert.equal(updatedProg.currentStepId, 'step_black_market_broker');
  assert.equal(updatedProg.activePathLabel, 'Black-Market Trail');
  assert.ok(updatedProg.completedObjectives && updatedProg.completedObjectives.length === 1);
  assert.ok(updatedProg.branchHistory && updatedProg.branchHistory.length === 1);
  assert.ok(updatedProg.questFlags?.includes('eldric_broker_lead'));

  // Resolved current step matches the shifted branch step
  const { step: resolvedStep } = resolveCurrentQuestStep(farmerQuest, updatedProg);
  assert.equal(resolvedStep?.id, 'step_black_market_broker');

  // Once the flag is set, the same override is not injected a second time
  assert.equal(
    getQuestCardOptionsForAgent(eldric, INITIAL_QUESTS, shiftResult.questState).length,
    0,
    'Consumed quest card override is not injected again'
  );
});

test('getVisibleStepOptions filters options by questFlags and resolveNextQuestStep handles failure branches', () => {
  const reliquaryQuest = INITIAL_QUESTS.find((q) => q.id === 'quest_whispering_reliquary');
  assert.ok(reliquaryQuest, 'Nonlinear Ashwood Reliquary quest exists');
  assert.ok(
    (reliquaryQuest.worldCardOverrides?.length || 0) >= 2,
    'Ashwood Reliquary includes multiple world card overrides'
  );

  // Verify legacy resolveNextQuestStepIndex still behaves accurately
  assert.equal(resolveNextQuestStepIndex(0, 3, 'NEXT'), 1);
  assert.equal(resolveNextQuestStepIndex(2, 3, 'NEXT'), 'COMPLETE');
  assert.equal(resolveNextQuestStepIndex(0, 3, 'COMPLETE'), 'COMPLETE');

  // Verify getVisibleStepOptions respects reqQuestFlags / reqNotQuestFlags
  const sampleStep = {
    ...reliquaryQuest.steps[0],
    options: [
      { id: 'o1', label: 'Always', log: 'ok' },
      { id: 'o2', label: 'Flagged', log: 'ok', reqQuestFlags: ['secret_key'] },
      { id: 'o3', label: 'HiddenWhenFlagged', log: 'ok', reqNotQuestFlags: ['secret_key'] },
    ],
  };
  const withoutFlag = getVisibleStepOptions(sampleStep, {
    questId: reliquaryQuest.id,
    currentStepIndex: 0,
    startedAt: 1,
    isCompleted: false,
    questFlags: [],
  });
  assert.deepEqual(
    withoutFlag.map((o) => o.id),
    ['o1', 'o3']
  );

  const withFlag = getVisibleStepOptions(sampleStep, {
    questId: reliquaryQuest.id,
    currentStepIndex: 0,
    startedAt: 1,
    isCompleted: false,
    questFlags: ['secret_key'],
  });
  assert.deepEqual(
    withFlag.map((o) => o.id),
    ['o1', 'o2']
  );
});

test('evaluateQuestConditions and getEligibleQuestStarters respect prerequisites', () => {
  const emptyState: PlayerQuestState = {
    activeQuests: {},
    completedQuestIds: [],
    activeTheaterQuestId: null,
    refusedQuestIdsThisTurn: [],
  };

  const eligibleInitial = getEligibleQuestStarters(
    INITIAL_QUESTS,
    mockPlayer,
    mockLocation,
    {},
    emptyState
  );

  assert.ok(
    eligibleInitial.some((q) => q.id === 'quest_farmers_missing_wife'),
    'Farmer quest should be eligible initially'
  );
  assert.ok(
    eligibleInitial.some((q) => q.id === 'quest_whispering_reliquary'),
    'Ashwood Reliquary nonlinear quest should be eligible initially'
  );
  assert.ok(
    !eligibleInitial.some((q) => q.id === 'quest_lords_retribution'),
    'Follow-up quest should not be eligible before Farmer quest is completed'
  );

  const afterCompletionState: PlayerQuestState = {
    ...emptyState,
    completedQuestIds: ['quest_farmers_missing_wife'],
  };
  const eligibleAfter = getEligibleQuestStarters(
    INITIAL_QUESTS,
    mockPlayer,
    mockLocation,
    {},
    afterCompletionState
  );
  assert.ok(
    !eligibleAfter.some((q) => q.id === 'quest_farmers_missing_wife'),
    'Completed quest is no longer eligible as a starter'
  );
  assert.ok(
    eligibleAfter.some((q) => q.id === 'quest_lords_retribution'),
    'Follow-up quest becomes eligible after prerequisite completion'
  );
});

test('buildQuestStarterCardAgentAndEvent creates valid 2-4 option deck card without exposing step progression', () => {
  const farmerQuest = INITIAL_QUESTS[0];
  const { cardId, agent, event } = buildQuestStarterCardAgentAndEvent(farmerQuest, 'crossroads');

  assert.ok(isQuestStarterCardId(cardId));
  assert.equal(getQuestIdFromStarterCardId(cardId), farmerQuest.id);
  assert.equal(agent.name, farmerQuest.starterCard.title);
  assert.equal(agent.stats.class, 'Quest');
  assert.ok(!/step/i.test(agent.stats.class), 'Starter card class does not leak step counts');
  assert.ok(event.options.length >= 2 && event.options.length <= 4);
  assert.equal(event.options[0].label, farmerQuest.starterCard.acceptLabel);
  assert.equal(event.options[1].label, farmerQuest.starterCard.refuseLabel);
});

test('every location encounter card has 2-4 options and every quest step card has 1-4 options', () => {
  assert.ok(EVENT_DEFINITIONS.length > 0, 'EVENT_DEFINITIONS is non-empty');
  for (const evt of EVENT_DEFINITIONS) {
    assert.ok(
      evt.options.length >= 2 && evt.options.length <= 4,
      `Event "${evt.id}" must have between 2 and 4 options (found ${evt.options.length})`
    );
  }

  for (const quest of INITIAL_QUESTS) {
    for (const step of quest.steps) {
      assert.ok(
        step.options.length >= 1 && step.options.length <= 4,
        `Quest "${quest.id}" step "${step.id}" must have between 1 and 4 options (found ${step.options.length})`
      );
    }
  }
});

test('all 8 biomes resolve accurately and world nodes include City and Town locations', async () => {
  const { assetService } = await import('./assetService');
  const { INITIAL_WORLD_NODES } = await import('../static/worldData');
  const { INITIAL_AGENTS } = await import('../static/agentData');

  assert.equal(assetService.resolveBiome('bg_forest.jpg'), 'forest');
  assert.equal(assetService.resolveBiome('bg_desert.jpg'), 'desert');
  assert.equal(assetService.resolveBiome('bg_mountain.jpg'), 'mountain');
  assert.equal(assetService.resolveBiome('bg_dungeon.jpg'), 'dungeon');
  assert.equal(assetService.resolveBiome('bg_swamp.jpg'), 'swamp');
  assert.equal(assetService.resolveBiome('bg_tundra.jpg'), 'tundra');
  assert.equal(assetService.resolveBiome('bg_city.jpg'), 'city');
  assert.equal(assetService.resolveBiome('bg_town.jpg'), 'town');

  assert.ok(INITIAL_WORLD_NODES.highhaven_city, 'Highhaven Crown City exists');
  assert.ok(INITIAL_WORLD_NODES.oakhaven_town, 'Oakhaven Market Town exists');
  assert.ok(INITIAL_WORLD_NODES.millbrook_town, 'Millbrook River Town exists');

  for (const node of Object.values(INITIAL_WORLD_NODES)) {
    for (const agentId of node.presentAgentIds) {
      assert.ok(
        INITIAL_AGENTS[agentId],
        `Location "${node.id}" references valid agent "${agentId}"`
      );
    }
  }
});

test('combatService calculates accurate hit chances and processes player combat actions', async () => {
  const { combatService } = await import('./combatService');
  const { INITIAL_AGENTS } = await import('../static/agentData');

  const player = JSON.parse(JSON.stringify(INITIAL_AGENTS.player));
  const goblin = JSON.parse(JSON.stringify(INITIAL_AGENTS.mob_crossroads_goblin));

  const actions = combatService.getAvailableCombatActions(player);
  const attackAction = actions.find((a) => a.type === 'attack');
  assert.ok(attackAction, 'Player has a primary attack action');

  const hitChance = combatService.getEstimatedHitChance(player, goblin, attackAction!);
  assert.ok(hitChance >= 5 && hitChance <= 95, `Hit chance ${hitChance}% is within 5-95% D20 bounds`);

  const turnRes = combatService.processPlayerTurn(
    player,
    { [goblin.id]: goblin },
    {},
    { ...attackAction!, targetIds: [goblin.id] }
  );
  assert.ok(turnRes.logs.length > 0, 'Combat turn generates roll and outcome logs');
  assert.ok(turnRes.vfx, 'Combat turn produces impact VFX');
  assert.ok(
    turnRes.floatingTexts[goblin.id] && turnRes.floatingTexts[goblin.id].length > 0,
    'Combat turn produces floating combat text on target'
  );
});

test('spawnService respects item spawnable, craftableOnly, and rarity spawn weights for NPC inventories', async () => {
  const {
    isItemSpawnableInNpcInventory,
    getItemSpawnChance,
    rollNpcSpawnItems,
    RARITY_SPAWN_WEIGHTS
  } = await import('./spawnService');
  const { ITEM_DEFINITIONS } = await import('../static/itemData');

  // Standard common weapon is spawnable with 50% weight
  const rustySword = ITEM_DEFINITIONS.rusty_sword;
  assert.equal(isItemSpawnableInNpcInventory(rustySword), true);
  assert.equal(getItemSpawnChance(rustySword), RARITY_SPAWN_WEIGHTS.common);

  // Craftable-only potion is never spawnable in NPC inventories
  const superiorHeal = ITEM_DEFINITIONS.potion_heal_superior;
  assert.equal(superiorHeal.craftableOnly, true);
  assert.equal(isItemSpawnableInNpcInventory(superiorHeal), false);
  assert.equal(getItemSpawnChance(superiorHeal), 0);

  // Non-spawnable quest/boss items never spawn in NPC inventories
  const cursedTome = ITEM_DEFINITIONS.cursed_tome;
  assert.equal(isItemSpawnableInNpcInventory(cursedTome), false);
  assert.equal(getItemSpawnChance(cursedTome), 0);

  // Custom spawnChance override works when spawnable is true
  const customRareItem = {
    ...rustySword,
    id: 'custom_blade',
    rarity: 'rare' as const,
    spawnable: true,
    craftableOnly: false,
    spawnChance: 77
  };
  assert.equal(getItemSpawnChance(customRareItem), 77);

  // Rolling NPC spawn items never returns craftableOnly or non-spawnable items
  const rolled = rollNpcSpawnItems(ITEM_DEFINITIONS, 10, () => 0.01);
  assert.ok(rolled.length > 0, 'Rolls spawnable items when RNG is low');
  for (const entry of rolled) {
    const def = ITEM_DEFINITIONS[entry.itemId];
    assert.equal(
      isItemSpawnableInNpcInventory(def),
      true,
      `Rolled item ${entry.itemId} must be spawnable in NPC inventories`
    );
    assert.notEqual(def.craftableOnly, true, `Craftable-only item ${entry.itemId} must never spawn`);
    assert.notEqual(def.spawnable, false, `Non-spawnable item ${entry.itemId} must never spawn`);
  }
});

test('bestiaryService computes monster threat rating, rolls weighted loot tables, and scores combat behavior profiles', async () => {
  const {
    computeMonsterThreatRating,
    rollMonsterLootTable,
    evaluateBehaviorActionBonus
  } = await import('./bestiaryService');
  const { MOB_TEMPLATES } = await import('../static/mobData');
  const { ITEM_DEFINITIONS } = await import('../static/itemData');
  const { economyService } = await import('./economyService');

  const templates = Object.values(MOB_TEMPLATES);
  assert.ok(templates.length >= 6, 'At least 6 monster templates exist in MOB_TEMPLATES');

  for (const mob of templates) {
    assert.equal(mob.type, 'MONSTER');
    assert.ok(Array.isArray(mob.lootTable) && mob.lootTable.length > 0, `Monster ${mob.id} has a custom lootTable`);
    assert.ok(mob.behaviorProfile, `Monster ${mob.id} has a behaviorProfile`);
    const threat = computeMonsterThreatRating(mob);
    assert.ok(threat.score > 0, `Monster ${mob.id} has a positive threat score`);
  }

  const orc = MOB_TEMPLATES.mob_orc_raider;
  const guaranteedDrops = rollMonsterLootTable(orc.lootTable, ITEM_DEFINITIONS, () => 0.01);
  assert.ok(guaranteedDrops.some(d => d.itemId === 'orc_tusk'), 'Rolls orc_tusk from orc lootTable');

  const fullLoot = economyService.getLootableInventory(orc, () => 0.01);
  assert.ok(fullLoot.some(d => d.itemId === 'warhammer'), 'Includes equipped warhammer in lootable inventory');
  assert.ok(fullLoot.some(d => d.itemId === 'iron_ingot'), 'Includes rolled lootTable drops in lootable inventory');

  const specter = MOB_TEMPLATES.mob_specter;
  const spellBonus = evaluateBehaviorActionBonus(
    specter.behaviorProfile,
    specter,
    { id: 'ray_of_frost', name: 'Ray of Frost', type: 'spell', damage: '1d8', damageType: 'ice' },
    orc,
    false
  );
  assert.ok(spellBonus >= 60, `Spellcaster behavior grants strong positive bonus (${spellBonus}) to spell actions`);
});

test('vfxService resolves authentic spell VFX profiles, schools, and durations for all spells', async () => {
  const { getVfxProfile, resolveActionVfx, VFX_PROFILES } = await import('./vfxService');
  const { SPELLS } = await import('../static/spellData');

  // Every defined VFX profile has valid colors and duration
  for (const [key, profile] of Object.entries(VFX_PROFILES)) {
    assert.equal(profile.vfx, key);
    assert.ok(profile.durationMs >= 550, `VFX ${key} has duration >= 550ms`);
    assert.ok(profile.primaryColor.startsWith('#'), `VFX ${key} has hex primaryColor`);
  }

  // Every spell in SPELLS resolves to its authentic spell VFX (not generic 'fire' fallback)
  for (const spell of Object.values(SPELLS)) {
    const resolved = resolveActionVfx({
      id: spell.id,
      name: spell.name,
      type: 'spell',
      damage: spell.damage,
      damageType: spell.damageType,
      effects: spell.effects
    });
    assert.equal(resolved, spell.vfx, `Spell ${spell.id} resolves to its configured VFX "${spell.vfx}"`);
    const profile = getVfxProfile(resolved);
    assert.equal(profile.isSpell, true, `Spell ${spell.id} maps to a spell VFX profile`);
    assert.ok(profile.durationMs >= 750, `Spell ${spell.id} VFX duration (${profile.durationMs}ms) is at least 750ms`);
  }

  // Specific spell schools verify accurately
  assert.equal(getVfxProfile('frost_ray').school, 'CRYOMANCY');
  assert.equal(getVfxProfile('chain_lightning').school, 'ELECTROMANCY');
  assert.equal(getVfxProfile('scorch').school, 'PYROMANCY');
  assert.equal(getVfxProfile('force').school, 'ARCANE');
  assert.equal(getVfxProfile('blood_lance').school, 'HEMOMANCY');
  assert.equal(getVfxProfile('drain').school, 'SHADOW');
  assert.equal(getVfxProfile('heal').school, 'HOLY');
});

test('statusEffectService derives Poison, Burning, Weakened, and Armor indicators with turn progress bars', async () => {
  const { splitPortraitIndicators } = await import('./statusEffectService');

  const sampleAgent = {
    activeBuffs: [
      {
        id: 'b_burn',
        sourceId: 'fire_bolt',
        name: 'Fire Bolt',
        remainingTurns: 2,
        maxTurns: 4,
        effects: {},
        status: ['burn' as const],
        isDot: false
      },
      {
        id: 'b_poison',
        sourceId: 'venom_bite',
        name: 'Venom Bite',
        remainingTurns: 3,
        maxTurns: 3,
        effects: {},
        status: ['poison' as const],
        isDot: false
      },
      {
        id: 'b_weak',
        sourceId: 'action',
        name: 'Corruption',
        remainingTurns: 2,
        maxTurns: 5,
        attribute: 'con',
        amount: -2,
        effects: {},
        isDot: false
      } as any,
      {
        id: 'b_armor',
        sourceId: 'mage_armor',
        name: 'Mage Armor',
        remainingTurns: 6,
        maxTurns: 8,
        effects: { ac: 4 },
        status: [],
        isDot: false
      }
    ]
  };

  const { debuffs, buffs, all } = splitPortraitIndicators(sampleAgent);
  assert.equal(all.length, 4);
  assert.equal(debuffs.length, 3);
  assert.equal(buffs.length, 1);

  const burn = debuffs.find(d => d.iconKey === 'burn');
  assert.ok(burn, 'Includes Burning debuff');
  assert.equal(burn!.label, 'Burning');
  assert.equal(burn!.progressPct, 50);

  const poison = debuffs.find(d => d.iconKey === 'poison');
  assert.ok(poison, 'Includes Poison debuff');
  assert.equal(poison!.label, 'Poison');
  assert.equal(poison!.progressPct, 100);

  const weakened = debuffs.find(d => d.iconKey === 'weakened');
  assert.ok(weakened, 'Includes Weakened debuff for negative attribute modifiers');
  assert.equal(weakened!.statTag, '-2 CON');
  assert.equal(weakened!.progressPct, 40);

  const armor = buffs[0];
  assert.equal(armor.iconKey, 'armor');
  assert.equal(armor.statTag, '+4 AC');
  assert.equal(armor.progressPct, 75);
});

test('all friendly NPCs are stationary in their single assigned city/location and no NPC movement methods remain', async () => {
  const { INITIAL_WORLD_NODES } = await import('../static/worldData');
  const { INITIAL_AGENTS } = await import('../static/agentData');
  const { economyService } = await import('./economyService');

  const friendlyNpcs = Object.values(INITIAL_AGENTS).filter((a) => a.type === 'NPC');
  assert.ok(friendlyNpcs.length > 0, 'INITIAL_AGENTS contains friendly NPCs');

  for (const npc of friendlyNpcs) {
    assert.ok(
      INITIAL_WORLD_NODES[npc.locationId],
      `NPC "${npc.id}" has valid home locationId "${npc.locationId}"`
    );

    const nodesContainingNpc = Object.values(INITIAL_WORLD_NODES).filter((node) =>
      node.presentAgentIds.includes(npc.id)
    );

    assert.equal(
      nodesContainingNpc.length,
      1,
      `Stationary NPC "${npc.id}" must appear in exactly 1 location (found ${nodesContainingNpc.length}: ${nodesContainingNpc.map((n) => n.id).join(', ')})`
    );
    assert.equal(
      nodesContainingNpc[0].id,
      npc.locationId,
      `Stationary NPC "${npc.id}" must reside in its own locationId "${npc.locationId}"`
    );
  }

  // Verify autonomous NPC movement / simulation methods have been removed
  assert.equal((economyService as any).processMerchantTurn, undefined);
  assert.equal((economyService as any).processCityTurn, undefined);
  assert.equal((economyService as any).getNextStepTowards, undefined);
});

test('all player, NPC, and monster knownAbilities resolve to valid enabled ABILITIES definitions', async () => {
  const { INITIAL_AGENTS } = await import('../static/agentData');
  const { MOB_TEMPLATES } = await import('../static/mobData');
  const { ABILITIES } = await import('../static/abilityData');
  const { combatService } = await import('./combatService');

  const allRoster = [...Object.values(INITIAL_AGENTS), ...Object.values(MOB_TEMPLATES)];
  for (const agent of allRoster) {
    for (const abId of agent.knownAbilities || []) {
      assert.ok(ABILITIES[abId], `Agent "${agent.id}" references valid ability "${abId}" in ABILITIES`);
    }
    const available = combatService.getAvailableCombatActions(agent).filter((a) => a.type === 'ability');
    for (const abAction of available) {
      assert.equal(
        abAction.disabled,
        false,
        `Ability "${abAction.id}" on "${agent.id}" must be usable with default equipment (${abAction.disabledReason || ''})`
      );
    }
  }
});

test('demo combat balance allows Level 1 player to reliably win Crossroads and mid-tier battles', async () => {
  const { combatService } = await import('./combatService');
  const { statService } = await import('./statService');
  const { spellService } = await import('./spellService');
  const { INITIAL_AGENTS } = await import('../static/agentData');
  const { MOB_TEMPLATES } = await import('../static/mobData');

  // Verify Magic Missile guaranteed 100% hit chance
  const basePlayer = statService.recalculateDerivedStats(INITIAL_AGENTS.player);
  const warlord = statService.recalculateDerivedStats(INITIAL_AGENTS.boss_warlord);
  const mmSpell = basePlayer.knownSpells.find((s) => s.id === 'magic_missile')!;
  const mmAction = combatService.createActionFromSelection('SPELL', mmSpell, [warlord.id]);
  assert.equal(combatService.getEstimatedHitChance(basePlayer, warlord, mmAction), 100);

  const simulateWinRate = (mobTemplate: any, trials = 40): number => {
    let wins = 0;
    for (let i = 0; i < trials; i++) {
      let player = statService.recalculateDerivedStats(JSON.parse(JSON.stringify(INITIAL_AGENTS.player)));
      let enemy = statService.recalculateDerivedStats(JSON.parse(JSON.stringify(mobTemplate)));

      for (let round = 0; round < 15; round++) {
        player = statService.startTurn(player);
        player = spellService.processTurnBuffs(player).updatedAgent;
        if (player.stats.hp <= 0) break;

        let playerLoopGuard = 0;
        while (player.stats.concentration > 0 && enemy.stats.hp > 0 && player.stats.hp > 0 && playerLoopGuard++ < 8) {
          const prevConcentration = player.stats.concentration;
          const healSpell = player.knownSpells.find((s) => s.id === 'minor_heal');
          const fireBolt = player.knownSpells.find((s) => s.id === 'fire_bolt');
          const canAffordFireBolt = !!fireBolt && combatService.canAfford(player, { ...fireBolt.costs, concentration: fireBolt.costs?.concentration ?? 1 });
          const actions = combatService.getAvailableCombatActions(player);
          const affordableAction = actions.find((a) => !a.disabled && combatService.canAfford(player, a.costs));
          let chosen;
          if (player.stats.hp <= player.stats.maxHp * 0.45 && healSpell && combatService.canAfford(player, { ...healSpell.costs, concentration: 1 })) {
            chosen = combatService.createActionFromSelection('SPELL', healSpell, [player.id]);
          } else {
            const quickSlash = actions.find((a) => a.id === 'quick_slash' && !a.disabled && combatService.canAfford(player, a.costs));
            const swordAtk = actions.find((a) => a.type === 'attack' && !a.disabled && combatService.canAfford(player, a.costs));
            if (quickSlash && enemy.resistances.includes('slashing') && canAffordFireBolt && fireBolt) {
              chosen = combatService.createActionFromSelection('SPELL', fireBolt, [enemy.id]);
            } else if (quickSlash) {
              chosen = { ...quickSlash, targetIds: [enemy.id] };
            } else if (canAffordFireBolt && fireBolt && enemy.stats.hp > 10) {
              chosen = combatService.createActionFromSelection('SPELL', fireBolt, [enemy.id]);
            } else if (swordAtk || affordableAction) {
              chosen = { ...(swordAtk || affordableAction!), targetIds: [enemy.id] };
            } else {
              break;
            }
          }
          const res = combatService.processPlayerTurn(player, { [enemy.id]: enemy }, {}, chosen);
          player = res.updatedPlayer!;
          enemy = res.updatedOpponents[enemy.id];
          if (player.stats.concentration >= prevConcentration) break;
        }

        if (enemy.stats.hp <= 0) {
          wins++;
          break;
        }

        enemy = statService.startTurn(enemy);
        enemy = spellService.processTurnBuffs(enemy).updatedAgent;
        if (enemy.stats.hp <= 0) {
          wins++;
          break;
        }

        let enemyLoopGuard = 0;
        while (enemy.stats.concentration > 0 && enemy.stats.hp > 0 && player.stats.hp > 0 && enemyLoopGuard++ < 8) {
          const prevEnemyConc = enemy.stats.concentration;
          const eRes = combatService.processAiTurn(enemy, [player], [], false);
          player = eRes.updatedOpponents[player.id] || player;
          enemy = eRes.updatedAllies[enemy.id] || enemy;
          if (enemy.stats.concentration >= prevEnemyConc) break;
        }
        if (player.stats.hp <= 0) break;
      }
    }
    return wins / trials;
  };

  const goblinWinRate = simulateWinRate(MOB_TEMPLATES.mob_goblin_scavenger);
  const wolfWinRate = simulateWinRate(MOB_TEMPLATES.mob_wolf);
  const banditWinRate = simulateWinRate(MOB_TEMPLATES.mob_bandit_cutthroat);
  const orcWinRate = simulateWinRate(MOB_TEMPLATES.mob_orc_raider);
  const specterWinRate = simulateWinRate(MOB_TEMPLATES.mob_specter);

  assert.ok(goblinWinRate >= 0.9, `Goblin Raider win rate (${goblinWinRate}) must be >= 90%`);
  assert.ok(wolfWinRate >= 0.85, `Dire Wolf win rate (${wolfWinRate}) must be >= 85%`);
  assert.ok(banditWinRate >= 0.8, `Highway Cutthroat win rate (${banditWinRate}) must be >= 80%`);
  assert.ok(orcWinRate >= 0.65, `Orc Raider win rate (${orcWinRate}) must be >= 65%`);
  assert.ok(specterWinRate >= 0.7, `Restless Specter win rate (${specterWinRate}) must be >= 70%`);
});

test('quest starter cards and quest step options execute universal world/NPC/location/audio/cinematic effects on success, failure, and combat resolution', async () => {
  const { actionService, hasConfiguredOutcome } = await import('./actionService');
  const eldric = JSON.parse(JSON.stringify(INITIAL_AGENTS.npc_merchant_eldric)) as Agent;

  const customQuestOption = {
    id: 'opt_quest_universal',
    label: 'Confront the Usurper (CHA DC 12)',
    isCheck: true,
    checkAttribute: 'cha' as const,
    difficultyClass: 12,
    nextStepIndex: 'COMPLETE' as const,
    failureNextStepIndex: 'SAME' as const,
    combatEnemyId: 'mob_bandit_cutthroat',
    combatTriggerOn: 'FAILURE' as const,
    effects: [
      { target: 'TARGET' as const, field: 'icon', op: 'SET' as const, value: 'https://example.com/eldric_noble.png' },
      {
        target: 'TARGET' as const,
        field: 'attachedOptions',
        op: 'PUSH' as const,
        value: { id: 'opt_quest_reward_gift', label: 'Claim Quest Blessing', actionId: 'act_guard_salute' },
      },
      {
        target: 'LOCATION_CREATE' as const,
        field: 'create',
        op: 'SET' as const,
        value: { id: 'loc_quest_sanctum', name: 'Hidden Sanctum', neighbors: ['crossroads'] },
      },
      { target: 'AUDIO' as const, field: 'ambientState', op: 'SET' as const, value: 'town' },
      { target: 'CINEMATIC' as const, field: 'sceneId', op: 'SET' as const, value: 'nar_quest_triumph' },
    ],
    failureEffects: [
      { target: 'AUDIO' as const, field: 'ambientState', op: 'SET' as const, value: 'combat' },
      { target: 'GAME' as const, field: 'variables.questAlert', op: 'SET' as const, value: true },
    ],
    combatVictoryOutcome: {
      log: 'Usurper defeated in quest duel!',
      effects: [{ target: 'WORLD' as const, field: 'stability', op: 'ADD' as const, value: 15 }],
    },
    combatDefeatOutcome: {
      log: 'Captured by the Usurper!',
      effects: [
        { target: 'PLAYER' as const, field: 'stats.hp', op: 'SET' as const, value: 8 },
        { target: 'CINEMATIC' as const, field: 'inline', op: 'SET' as const, value: { title: 'Captured', text: 'You survive in chains.' } },
      ],
    },
  };

  // Success branch applies NPC PNG, attached card option, new location, music, and cinematic
  const passRes = actionService.executeOutcome(
    { effects: customQuestOption.effects },
    mockPlayer,
    eldric,
    mockLocation,
    { agents: { [mockPlayer.id]: mockPlayer, [eldric.id]: eldric }, worldNodes: { [mockLocation.id]: mockLocation } },
    true
  );
  assert.equal(passRes.updatedTarget?.icon, 'https://example.com/eldric_noble.png');
  assert.ok(passRes.updatedTarget?.attachedOptions?.some((o) => o.id === 'opt_quest_reward_gift'));
  assert.ok(passRes.createdLocations?.['loc_quest_sanctum']);
  assert.equal(passRes.audioDirectives?.[0]?.value, 'town');
  assert.equal(passRes.cinematicDirectives?.[0]?.sceneId, 'nar_quest_triumph');

  // Failure branch applies failureEffects + exposes configured combat outcomes
  const failRes = actionService.executeOutcome(
    { effects: customQuestOption.failureEffects },
    mockPlayer,
    eldric,
    mockLocation,
    { worldVariables: {} },
    false
  );
  assert.equal(failRes.audioDirectives?.[0]?.value, 'combat');
  assert.equal(failRes.worldVariables?.questAlert, true);
  assert.equal(hasConfiguredOutcome(customQuestOption.combatVictoryOutcome), true);
  assert.equal(hasConfiguredOutcome(customQuestOption.combatDefeatOutcome), true);

  // Quest combat defeat survival restores HP > 0 and triggers inline cinematic
  const downedHero = { ...mockPlayer, stats: { ...mockPlayer.stats, hp: 0 } };
  const defeatRes = actionService.executeOutcome(
    customQuestOption.combatDefeatOutcome,
    downedHero,
    eldric,
    mockLocation,
    {},
    false
  );
  assert.equal(defeatRes.updatedPlayer?.stats.hp, 8);
  assert.equal(defeatRes.cinematicDirectives?.[0]?.inline?.title, 'Captured');
});



