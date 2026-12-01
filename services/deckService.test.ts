import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildLocationDeck,
  getActiveDeckCard,
  advanceDeckIndex,
  shuffleArray,
  reconcileDeckState,
  isDirectModalAction,
} from './deckService';
import { Agent, WorldNode } from '../types';

const makeMockAgent = (id: string, name: string, hp = 30, type: Agent['type'] = 'MONSTER'): Agent => ({
  id,
  name,
  type,
  role: 'NONE',
  level: 2,
  icon: 'goblin.png',
  locationId: 'crossroads',
  gold: 10,
  power: 5,
  stats: {
    hp,
    maxHp: 30,
    mana: 10,
    maxMana: 10,
    stamina: 10,
    maxStamina: 10,
    concentration: 1,
    maxConcentration: 1,
    ac: 12,
    xp: 20,
    maxXp: 100,
    level: 2,
    name,
    class: 'Scout',
    str: 10,
    dex: 12,
    con: 10,
    int: 8,
    wis: 10,
    cha: 8,
  },
  inventory: [],
  equipment: {},
  activeBuffs: [],
  knownSpells: [],
  knownAbilities: [],
  resistances: [],
  weaknesses: [],
  factions: [],
  relationships: [],
  questIds: [],
});

const mockNode: WorldNode = {
  id: 'crossroads',
  name: 'The Crossroads',
  type: 'LANDMARK',
  description: 'Central hub',
  x: 50,
  y: 50,
  neighbors: ['ironhold'],
  backgroundImage: '',
  presentAgentIds: ['player_valerius', 'npc_1', 'mob_1', 'mob_dead', 'npc_1'],
  associatedAgentId: 'city_1',
  stability: 80,
  controllingFaction: 'neutral',
  resources: [],
};

test('buildLocationDeck filters out player, dead agents, and duplicates', () => {
  const agents: Record<string, Agent> = {
    player_valerius: makeMockAgent('player_valerius', 'Valerius', 50, 'PLAYER'),
    npc_1: makeMockAgent('npc_1', 'Eldric', 30, 'NPC'),
    mob_1: makeMockAgent('mob_1', 'Goblin', 20, 'MONSTER'),
    mob_dead: makeMockAgent('mob_dead', 'Dead Goblin', 0, 'MONSTER'),
    city_1: makeMockAgent('city_1', 'Keep', 500, 'CITY'),
  };

  const deck = buildLocationDeck(mockNode, agents, 'player_valerius', () => 0.5);
  assert.equal(deck.length, 3);
  assert.equal(deck.includes('player_valerius'), false);
  assert.equal(deck.includes('mob_dead'), false);
  assert.equal(new Set(deck).size, 3);
});

test('getActiveDeckCard and advanceDeckIndex skip defeated agents and detect exhaustion', () => {
  const agents: Record<string, Agent> = {
    npc_1: makeMockAgent('npc_1', 'Eldric', 30, 'NPC'),
    mob_1: makeMockAgent('mob_1', 'Goblin', 0, 'MONSTER'), // defeated mid-deck
    mob_2: makeMockAgent('mob_2', 'Dire Wolf', 25, 'MONSTER'),
  };

  const deck = ['npc_1', 'mob_1', 'mob_2'];
  const first = getActiveDeckCard(deck, 0, agents, 'player_valerius');
  assert.equal(first.agent?.id, 'npc_1');
  assert.equal(first.remainingCount, 2);

  // Advancing from index 0 should skip dead mob_1 at index 1 and land on mob_2 at index 2
  const step1 = advanceDeckIndex(deck, 0, agents, 'player_valerius');
  assert.equal(step1.nextIndex, 2);
  assert.equal(step1.isExhausted, false);

  const second = getActiveDeckCard(deck, step1.nextIndex, agents, 'player_valerius');
  assert.equal(second.agent?.id, 'mob_2');
  assert.equal(second.remainingCount, 1);

  // Advancing past index 2 exhausts the deck
  const step2 = advanceDeckIndex(deck, step1.nextIndex, agents, 'player_valerius');
  assert.equal(step2.isExhausted, true);
});

test('shuffleArray preserves all elements deterministically with custom rng', () => {
  const input = ['a', 'b', 'c', 'd'];
  const out = shuffleArray(input, () => 0.1);
  assert.equal(out.length, 4);
  assert.deepEqual([...out].sort(), ['a', 'b', 'c', 'd']);
});

test('reconcileDeckState anchors active card when quest starters are prepended and advances cleanly when removed', () => {
  // Active card is npc_2 at index 1; quest starter prepended at index 0 -> index shifts to 2 so npc_2 stays visible
  assert.equal(
    reconcileDeckState(['npc_1', 'npc_2', 'mob_1'], 1, ['quest_1', 'npc_1', 'npc_2', 'mob_1']),
    2
  );

  // Active card quest_1 at index 0 is accepted/removed -> advances cleanly to surviving next card npc_1
  assert.equal(
    reconcileDeckState(['quest_1', 'npc_1', 'mob_1'], 0, ['npc_1', 'mob_1']),
    0
  );

  // Active card mob_1 at index 1 is defeated/removed -> advances cleanly to mob_2
  assert.equal(
    reconcileDeckState(['npc_1', 'mob_1', 'mob_2'], 1, ['npc_1', 'mob_2']),
    1
  );

  // Last card removed -> marks deck exhausted (index === nextDeck.length)
  assert.equal(
    reconcileDeckState(['npc_1', 'mob_1'], 1, ['npc_1']),
    1
  );

  // Previously exhausted deck wakes up cleanly when a brand-new unseen card arrives
  assert.equal(
    reconcileDeckState(['npc_1', 'npc_2'], 2, ['quest_new', 'npc_1', 'npc_2']),
    0
  );

  // Empty nextDeck returns 0 safely
  assert.equal(reconcileDeckState(['npc_1'], 0, []), 0);
});

test('isDirectModalAction accurately distinguishes modal/leave triggers from inline card actions', () => {
  assert.equal(
    isDirectModalAction({
      id: 'opt_trade',
      text: 'Trade',
      action: { id: 'act_trade', type: 'TRADE', label: 'Trade' },
    } as any),
    true
  );
  assert.equal(
    isDirectModalAction({
      id: 'opt_combat',
      text: 'Fight',
      action: { id: 'act_fight', type: 'SKILL_CHECK', isCheck: false, success: { trigger: 'COMBAT_START' } },
    } as any),
    true
  );
  assert.equal(
    isDirectModalAction({
      id: 'opt_leave',
      text: 'Move On',
      action: { id: 'act_leave', type: 'CUSTOM', label: 'Leave' },
    } as any),
    true
  );
  assert.equal(
    isDirectModalAction({
      id: 'opt_persuade',
      text: 'Persuade',
      action: { id: 'act_persuade', type: 'SKILL_CHECK', isCheck: true, success: { trigger: 'COMBAT_START' } },
    } as any),
    false
  );
});

