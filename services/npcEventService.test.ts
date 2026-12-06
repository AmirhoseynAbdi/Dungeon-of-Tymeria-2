import test from 'node:test';
import assert from 'node:assert/strict';
import { Agent, EventDefinition, WorldNode } from '../types';
import { INITIAL_PLAYER } from '../static/agentData';
import {
  createNpcAttachedEvent,
  createNpcDirectOption,
  normalizeNpcAttachedEvents,
  resolveNpcEncounter,
} from './npcEventService';
import { resolveEventOptions } from './variableEngine';
import { eventService } from './eventService';
import { modService } from './modService';

const makeAgent = (overrides: Partial<Agent> = {}): Agent => ({
  ...INITIAL_PLAYER,
  id: 'npc_test_guard',
  name: 'Captain Rowan',
  type: 'NPC',
  role: 'GUARD',
  level: 5,
  icon: 'guard.png',
  locationId: 'oakhaven',
  gold: 100,
  power: 20,
  stats: { ...INITIAL_PLAYER.stats, name: 'Captain Rowan', hp: 50, maxHp: 50 },
  inventory: [],
  equipment: {},
  activeBuffs: [],
  knownSpells: [],
  knownAbilities: [],
  resistances: [],
  weaknesses: [],
  factions: ['kingdom'],
  relationships: [],
  questIds: [],
  variables: {
    relation: 0,
    trust: 10,
    fear: 0,
    debt: 0,
    mood: 'calm',
    timesMet: 0,
  },
  ...overrides,
});

const makeLocation = (): WorldNode => ({
  id: 'oakhaven',
  name: 'Oakhaven',
  type: 'CITY',
  description: 'A quiet trade town.',
  x: 50,
  y: 50,
  neighbors: [],
  environmentTheme: 'town',
  backgroundImage: '',
  presentAgentIds: ['npc_test_guard'],
  stability: 70,
  controllingFaction: 'KINGDOM',
  resources: [],
  isUnderSiege: false,
});

const baseDefinitions: EventDefinition[] = [
  {
    id: 'evt_guard_default',
    priority: 10,
    title: 'Town Watch',
    description: 'The watchman eyes the square.',
    conditions: [{ type: 'AGENT_ROLE', value: 'GUARD' }],
    options: [
      {
        id: 'opt_guard_talk',
        label: 'Ask for Rumors',
        slot: 'LEFT',
        action: { id: 'act_talk', success: { log: 'All quiet.', trigger: 'CLOSE' } },
      },
      {
        id: 'opt_guard_leave',
        label: 'Move Along',
        slot: 'RIGHT',
        action: { id: 'act_leave', success: { log: 'You walk on.', trigger: 'CLOSE' } },
      },
    ],
  },
  {
    id: 'evt_secret_alliance',
    priority: 5,
    title: 'Secret Alliance',
    description: 'Trusted ally lowers their voice.',
    conditions: [],
    options: [
      {
        id: 'opt_secret_vault',
        label: 'Open Secret Vault',
        slot: 'LEFT',
        action: { id: 'act_vault', success: { log: 'Vault opened.', trigger: 'TRADE' } },
      },
      {
        id: 'opt_secret_leave',
        label: 'Part Ways',
        slot: 'RIGHT',
        action: { id: 'act_leave', success: { log: 'You nod and depart.', trigger: 'CLOSE' } },
      },
    ],
  },
  {
    id: 'evt_hostile_confrontation',
    priority: 5,
    title: 'Hostile Stand-Off',
    description: 'Steel clears leather.',
    conditions: [],
    options: [
      {
        id: 'opt_fight_now',
        label: 'Draw Steel',
        slot: 'LEFT',
        action: { id: 'act_fight', success: { log: 'Battle begins!', trigger: 'COMBAT' } },
      },
    ],
  },
  {
    id: 'evt_bounty_board_addon',
    priority: 5,
    title: 'Bounty Contract Options',
    description: 'Extra bounty contract choices.',
    conditions: [],
    options: [
      {
        id: 'opt_claim_bounty',
        label: 'Claim Bandit Bounty',
        slot: 'UP',
        action: { id: 'act_bounty', success: { log: 'Bounty claimed!', trigger: 'CLOSE' } },
      },
    ],
  },
  {
    id: 'evt_faction_favor_addon',
    priority: 5,
    title: 'Faction Favor Options',
    description: 'Extra faction perk choices.',
    conditions: [],
    options: [
      {
        id: 'opt_request_escort',
        label: 'Request Royal Escort',
        slot: 'DOWN',
        action: { id: 'act_escort', success: { log: 'Escort assigned.', trigger: 'CLOSE' } },
      },
    ],
  },
];

test('multiple OVERRIDE attached events switch dynamically based on NPC conditions and priority', () => {
  const player = makeAgent({ id: 'player', name: 'Hero', type: 'PLAYER', role: 'HERO' });
  const location = makeLocation();
  const npc = makeAgent({
    attachedEvents: [
      {
        id: 'att_friendly',
        eventId: 'evt_secret_alliance',
        priority: 30,
        mode: 'OVERRIDE',
        conditions: [{ type: 'NPC_VAR', key: 'relation', op: '>=', value: 40 }],
        enabled: true,
      },
      {
        id: 'att_hostile',
        eventId: 'evt_hostile_confrontation',
        priority: 50,
        mode: 'OVERRIDE',
        conditions: [{ type: 'NPC_VAR', key: 'relation', op: '<=', value: -20 }],
        enabled: true,
      },
    ],
  });

  // Neutral relation (0): neither override matches -> falls back to global GUARD event
  const neutralRes = resolveNpcEncounter(npc, baseDefinitions, {
    target: npc,
    player,
    location,
  });
  assert.equal(neutralRes.matchedEvent.id, 'evt_guard_default');
  assert.equal(neutralRes.matchedOverrideAttachment, null);

  // Friendly relation (+50): switches to Secret Alliance event
  const friendlyNpc = makeAgent({
    ...npc,
    variables: { ...npc.variables!, relation: 50 },
  });
  const friendlyRes = resolveNpcEncounter(friendlyNpc, baseDefinitions, {
    target: friendlyNpc,
    player,
    location,
  });
  assert.equal(friendlyRes.matchedEvent.id, 'evt_secret_alliance');
  assert.equal(friendlyRes.matchedOverrideAttachment?.id, 'att_friendly');
  assert.ok(friendlyRes.combinedRawOptions.some((o) => o.id === 'opt_secret_vault'));

  // Hostile relation (-30): switches to Hostile Stand-Off event
  const hostileNpc = makeAgent({
    ...npc,
    variables: { ...npc.variables!, relation: -30 },
  });
  const hostileRes = resolveNpcEncounter(hostileNpc, baseDefinitions, {
    target: hostileNpc,
    player,
    location,
  });
  assert.equal(hostileRes.matchedEvent.id, 'evt_hostile_confrontation');
  assert.equal(hostileRes.matchedOverrideAttachment?.id, 'att_hostile');
});

test('priority breaks ties when multiple OVERRIDE attached events pass simultaneously', () => {
  const player = makeAgent({ id: 'player', name: 'Hero', type: 'PLAYER', role: 'HERO' });
  const location = makeLocation();
  const npc = makeAgent({
    attachedEvents: [
      {
        id: 'att_low',
        eventId: 'evt_secret_alliance',
        priority: 10,
        mode: 'OVERRIDE',
        conditions: [{ type: 'HAS_STORY_FLAG', value: 'gate_open' }],
      },
      {
        id: 'att_high',
        eventId: 'evt_hostile_confrontation',
        priority: 90,
        mode: 'OVERRIDE',
        conditions: [{ type: 'HAS_STORY_FLAG', value: 'gate_open' }],
      },
    ],
  });

  const res = resolveNpcEncounter(npc, baseDefinitions, {
    target: npc,
    player,
    location,
    storyTreeState: {
      activeNodeId: null,
      completedNodeIds: [],
      lockedNodeIds: [],
      storyFlags: ['gate_open'],
      nodeHistory: [],
    },
  });

  assert.equal(res.matchedEvent.id, 'evt_hostile_confrontation');
  assert.equal(res.matchedOverrideAttachment?.id, 'att_high');
});

test('multiple MERGE_OPTIONS attached events stack conditional options onto one NPC card', () => {
  const player = makeAgent({
    id: 'player',
    name: 'Hero',
    type: 'PLAYER',
    role: 'HERO',
    inventory: [{ itemId: 'bandit_crest', quantity: 1 }],
  });
  const location = makeLocation();
  const npc = makeAgent({
    attachedEvents: [
      {
        id: 'att_bounty',
        eventId: 'evt_bounty_board_addon',
        priority: 40,
        mode: 'MERGE_OPTIONS',
        conditions: [{ type: 'HAS_ITEM', value: 'bandit_crest' }],
      },
      {
        id: 'att_faction',
        eventId: 'evt_faction_favor_addon',
        priority: 30,
        mode: 'MERGE_OPTIONS',
        conditions: [{ type: 'FACTION_STANDING', key: 'KINGDOM', op: '>=', value: 25 }],
      },
    ],
  });

  // Only item condition matches -> gets base guard options + bounty option (3 total)
  const itemOnly = resolveNpcEncounter(npc, baseDefinitions, {
    target: npc,
    player,
    location,
    factionStandings: { KINGDOM: 5 },
  });
  assert.equal(itemOnly.matchedEvent.id, 'evt_guard_default');
  assert.equal(itemOnly.matchedMergeAttachments.length, 1);
  assert.deepEqual(
    itemOnly.combinedRawOptions.map((o) => o.id),
    ['opt_guard_talk', 'opt_guard_leave', 'opt_claim_bounty']
  );

  // Both item and faction conditions match -> stacks both conditional events onto card (4 total)
  const bothMatch = resolveNpcEncounter(npc, baseDefinitions, {
    target: npc,
    player,
    location,
    factionStandings: { KINGDOM: 40 },
  });
  assert.equal(bothMatch.matchedMergeAttachments.length, 2);
  const finalOptions = resolveEventOptions(
    bothMatch.combinedRawOptions,
    { target: npc, player, location, factionStandings: { KINGDOM: 40 } },
    {},
    4
  );
  assert.equal(finalOptions.length, 4);
  assert.ok(finalOptions.some((o) => o.id === 'opt_claim_bounty'));
  assert.ok(finalOptions.some((o) => o.id === 'opt_request_escort'));
});

test('disabled attached events are skipped and direct conditional attachedOptions respect reqCondition', () => {
  const player = makeAgent({ id: 'player', name: 'Hero', type: 'PLAYER', role: 'HERO' });
  const location = makeLocation();

  const directOpt = createNpcDirectOption(0);
  directOpt.id = 'opt_direct_vip';
  directOpt.label = 'Secret Handshake';
  directOpt.reqCondition = [{ type: 'NPC_VAR', key: 'trust', op: '>=', value: 50 }];

  const npc = makeAgent({
    variables: { relation: 0, trust: 20, fear: 0, debt: 0, mood: 'calm', timesMet: 0 },
    attachedEvents: [
      {
        id: 'att_paused',
        eventId: 'evt_hostile_confrontation',
        priority: 100,
        mode: 'OVERRIDE',
        conditions: [],
        enabled: false,
      },
    ],
    attachedOptions: [directOpt],
  });

  const lowTrust = resolveNpcEncounter(npc, baseDefinitions, {
    target: npc,
    player,
    location,
  });
  assert.equal(lowTrust.matchedEvent.id, 'evt_guard_default');
  const lowTrustOpts = resolveEventOptions(
    lowTrust.combinedRawOptions,
    { target: npc, player, location },
    {},
    4
  );
  assert.ok(!lowTrustOpts.some((o) => o.id === 'opt_direct_vip'));

  const highTrustNpc = makeAgent({
    ...npc,
    variables: { ...npc.variables!, trust: 65 },
  });
  const highTrust = resolveNpcEncounter(highTrustNpc, baseDefinitions, {
    target: highTrustNpc,
    player,
    location,
  });
  const highTrustOpts = resolveEventOptions(
    highTrust.combinedRawOptions,
    { target: highTrustNpc, player, location },
    {},
    4
  );
  assert.ok(highTrustOpts.some((o) => o.id === 'opt_direct_vip'));
});

test('eventService.getEvent integrates NPC attachedEvents end-to-end with merged realm events', () => {
  const player = makeAgent({ id: 'player', name: 'Hero', type: 'PLAYER', role: 'HERO' });
  const location = makeLocation();
  const mergedEvents = modService.getMergedEvents();
  assert.ok(mergedEvents.length >= 2, 'Expected built-in events to exist');

  const primaryEvt = mergedEvents[0];
  const secondaryEvt = mergedEvents[1];

  const npc = makeAgent({
    role: 'VILLAGER',
    attachedEvents: [
      {
        ...createNpcAttachedEvent(primaryEvt.id, 0, 'OVERRIDE'),
        conditions: [{ type: 'HAS_STORY_FLAG', value: 'vip_flag' }],
      },
      {
        ...createNpcAttachedEvent(secondaryEvt.id, 1, 'OVERRIDE'),
        conditions: [],
      },
    ],
  });

  const withoutFlag = eventService.getEvent(npc, player, location, {
    storyTreeState: {
      activeNodeId: null,
      completedNodeIds: [],
      lockedNodeIds: [],
      storyFlags: [],
      nodeHistory: [],
    },
  });
  assert.equal(withoutFlag.definitionId, secondaryEvt.id);

  const withFlag = eventService.getEvent(npc, player, location, {
    storyTreeState: {
      activeNodeId: null,
      completedNodeIds: [],
      lockedNodeIds: [],
      storyFlags: ['vip_flag'],
      nodeHistory: [],
    },
  });
  assert.equal(withFlag.definitionId, primaryEvt.id);
});

test('normalizeNpcAttachedEvents sanitizes malformed entries safely', () => {
  const normalized = normalizeNpcAttachedEvents([
    { id: '', eventId: 'evt_a', priority: Number.NaN, mode: 'OVERRIDE', conditions: [] },
    { id: 'x', eventId: 'evt_b', priority: 25, mode: 'MERGE_OPTIONS', conditions: [], enabled: false },
  ]);
  assert.equal(normalized.length, 2);
  assert.equal(normalized[0].id, 'npc_evt_1');
  assert.equal(normalized[0].priority, 10);
  assert.equal(normalized[0].enabled, true);
  assert.equal(normalized[1].mode, 'MERGE_OPTIONS');
  assert.equal(normalized[1].enabled, false);
});
