import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_QUESTS } from '../static/questData';
import { EVENT_DEFINITIONS } from '../static/eventData';
import {
  buildQuestStarterCardAgentAndEvent,
  getEligibleQuestStarters,
  getQuestIdFromStarterCardId,
  isQuestStarterCardId,
  resolveNextQuestStepIndex,
} from './questService';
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
  blightLevel: 10,
  controllingFaction: 'villagers',
  resources: [],
};

test('quest_farmers_missing_wife has 10 steps with clear objectives and sequential progression', () => {
  const farmerQuest = INITIAL_QUESTS.find((q) => q.id === 'quest_farmers_missing_wife');
  assert.ok(farmerQuest, 'Farmer quest should exist in INITIAL_QUESTS');
  assert.equal(farmerQuest.steps.length, 10, 'Farmer quest must have exactly 10 steps');

  farmerQuest.steps.forEach((step, idx) => {
    assert.ok(step.title.length > 0, `Step ${idx + 1} has a title`);
    assert.ok(step.objective.length > 0, `Step ${idx + 1} has a clear objective`);
    assert.ok(
      step.options.length >= 1 && step.options.length <= 4,
      `Step ${idx + 1} has between 1 and 4 options (got ${step.options.length})`
    );
  });

  let stepCursor: number | 'COMPLETE' = 0;
  let visitedCount = 0;
  while (stepCursor !== 'COMPLETE' && visitedCount < 20) {
    const step = farmerQuest.steps[stepCursor];
    assert.ok(step, `Step at index ${stepCursor} exists`);
    const primaryOption = step.options[0];
    stepCursor = resolveNextQuestStepIndex(
      stepCursor,
      farmerQuest.steps.length,
      primaryOption.nextStepIndex
    );
    visitedCount++;
  }
  assert.equal(visitedCount, 10, 'Traversed all 10 steps in sequence');
  assert.equal(stepCursor, 'COMPLETE', 'Reached COMPLETE after step 10');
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

test('buildQuestStarterCardAgentAndEvent creates valid 2-4 option deck card', () => {
  const farmerQuest = INITIAL_QUESTS[0];
  const { cardId, agent, event } = buildQuestStarterCardAgentAndEvent(farmerQuest, 'crossroads');

  assert.ok(isQuestStarterCardId(cardId));
  assert.equal(getQuestIdFromStarterCardId(cardId), farmerQuest.id);
  assert.equal(agent.name, farmerQuest.starterCard.title);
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


