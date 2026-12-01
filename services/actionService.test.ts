import test from 'node:test';
import assert from 'node:assert/strict';
import {
  actionService,
  hasConfiguredOutcome,
  resolveSkillCheckBranch,
} from './actionService';
import { resolveDynamicOption } from './variableEngine';
import {
  ACT_FORAGE_SUPPLIES,
  ACT_MINE,
  ACT_PERSUADE_GUARD,
  ACT_PICKPOCKET,
  ACTION_TEMPLATES,
} from '../static/actionData';
import { ActionDefinition, Agent, EventOption, WorldNode } from '../types';

const makePlayer = (): Agent => ({
  id: 'player',
  name: 'Alden',
  type: 'PLAYER',
  role: 'HERO',
  level: 1,
  icon: 'hero',
  locationId: 'loc_crossroads',
  gold: 100,
  power: 1,
  stats: {
    name: 'Alden',
    class: 'Vanguard',
    level: 1,
    str: 12,
    dex: 14,
    con: 12,
    int: 10,
    wis: 12,
    cha: 14,
    hp: 30,
    maxHp: 30,
    mana: 20,
    maxMana: 20,
    stamina: 25,
    maxStamina: 25,
    concentration: 10,
    maxConcentration: 10,
    xp: 0,
    maxXp: 100,
    ac: 12,
  },
  inventory: [],
  equipment: {},
  activeBuffs: [],
  knownSpells: [],
  knownAbilities: [],
  factions: ['KINGDOM'],
  resistances: [],
  weaknesses: [],
  relationships: [],
  questIds: [],
  variables: { relation: 0, trust: 0, fear: 0, debt: 0, mood: 'calm', timesMet: 0 },
});

const makeGuard = (): Agent => ({
  id: 'npc_guard_gorim',
  name: 'Guard Gorim',
  type: 'NPC',
  role: 'GUARD',
  level: 2,
  icon: 'guard',
  locationId: 'loc_crossroads',
  gold: 40,
  power: 1,
  stats: {
    name: 'Guard Gorim',
    class: 'Guard',
    level: 2,
    str: 14,
    dex: 10,
    con: 14,
    int: 10,
    wis: 10,
    cha: 10,
    hp: 35,
    maxHp: 35,
    mana: 0,
    maxMana: 0,
    stamina: 20,
    maxStamina: 20,
    concentration: 10,
    maxConcentration: 10,
    xp: 0,
    maxXp: 100,
    ac: 14,
  },
  inventory: [],
  equipment: {},
  activeBuffs: [],
  knownSpells: [],
  knownAbilities: [],
  factions: ['KINGDOM'],
  resistances: [],
  weaknesses: [],
  relationships: [],
  questIds: [],
  variables: { relation: 10, trust: 10, fear: 0, debt: 0, mood: 'calm', timesMet: 0 },
});

const makeLocation = (): WorldNode => ({
  id: 'loc_crossroads',
  name: 'Crossroads',
  type: 'CITY',
  description: 'A busy intersection.',
  x: 0,
  y: 0,
  neighbors: [],
  presentAgentIds: ['npc_guard_gorim'],
  stability: 60,
  backgroundImage: '',
  controllingFaction: 'KINGDOM',
});

test('hasConfiguredOutcome detects populated vs empty outcomes', () => {
  assert.equal(hasConfiguredOutcome(undefined), false);
  assert.equal(hasConfiguredOutcome({}), false);
  assert.equal(hasConfiguredOutcome({ log: '   ', effects: [] }), false);
  assert.equal(hasConfiguredOutcome({ title: 'Warrant Alert!' }), true);
  assert.equal(hasConfiguredOutcome({ trigger: 'COMBAT' }), true);
  assert.equal(
    hasConfiguredOutcome({
      effects: [{ target: 'PLAYER', field: 'stats.hp', op: 'SUB', value: 5 }],
    }),
    true
  );
});

test('resolveSkillCheckBranch handles BY_MARGIN dual outcomes for Success #1/#2 and Failure #1/#2', () => {
  // ACT_PERSUADE_GUARD: DC 11, margin 4 on both successAlt and failureAlt
  const normalSuccess = resolveSkillCheckBranch(ACT_PERSUADE_GUARD, 11, 13);
  assert.equal(normalSuccess.passed, true);
  assert.equal(normalSuccess.branch, 'success');
  assert.equal(normalSuccess.outcomeTitle, 'Trusted Ally');
  assert.equal(normalSuccess.outcomeTier, 'SUCCESS');

  const greatSuccess = resolveSkillCheckBranch(ACT_PERSUADE_GUARD, 14, 15);
  assert.equal(greatSuccess.passed, true);
  assert.equal(greatSuccess.branch, 'successAlt');
  assert.equal(greatSuccess.outcomeTitle, 'Watch Commendation');
  assert.equal(greatSuccess.outcomeTier, 'CRITICAL_SUCCESS');

  const normalFail = resolveSkillCheckBranch(ACT_PERSUADE_GUARD, 8, 9);
  assert.equal(normalFail.passed, false);
  assert.equal(normalFail.branch, 'failure');
  assert.equal(normalFail.outcomeTitle, 'Road Inspection Fine');
  assert.equal(normalFail.outcomeTier, 'FAILURE');

  const criticalFail = resolveSkillCheckBranch(ACT_PERSUADE_GUARD, 5, 7);
  assert.equal(criticalFail.passed, false);
  assert.equal(criticalFail.branch, 'failureAlt');
  assert.equal(criticalFail.outcomeTitle, 'Warrant Alert!');
  assert.equal(criticalFail.outcomeTier, 'CRITICAL_FAILURE');
});

test('resolveSkillCheckBranch enforces Nat 20 auto-pass and Nat 1 auto-fail', () => {
  const highDcAction: ActionDefinition = {
    ...ACT_PERSUADE_GUARD,
    difficultyClass: 30,
  };
  const nat20 = resolveSkillCheckBranch(highDcAction, 20, 21);
  assert.equal(nat20.passed, true);
  assert.equal(nat20.branch, 'successAlt');
  assert.equal(nat20.outcomeTier, 'CRITICAL_SUCCESS');

  const lowDcAction: ActionDefinition = {
    ...ACT_PERSUADE_GUARD,
    difficultyClass: 2,
  };
  const nat1 = resolveSkillCheckBranch(lowDcAction, 1, 10);
  assert.equal(nat1.passed, false);
  assert.equal(nat1.branch, 'failureAlt');
  assert.equal(nat1.outcomeTier, 'CRITICAL_FAILURE');
});

test('resolveSkillCheckBranch handles RANDOM_CHANCE dual outcomes deterministically', () => {
  // ACT_PICKPOCKET has failureAltMode: 'RANDOM_CHANCE', failureAltChance: 50
  const failAlt = resolveSkillCheckBranch(ACT_PICKPOCKET, 5, 7, () => 0.1);
  assert.equal(failAlt.passed, false);
  assert.equal(failAlt.branch, 'failureAlt');
  assert.equal(failAlt.outcomeTitle, 'Alarm Raised!');
  assert.equal(failAlt.outcomeTier, 'ALT_FAILURE');

  const failPrimary = resolveSkillCheckBranch(ACT_PICKPOCKET, 5, 7, () => 0.8);
  assert.equal(failPrimary.passed, false);
  assert.equal(failPrimary.branch, 'failure');
  assert.equal(failPrimary.outcomeTitle, 'Caught & Fined');
  assert.equal(failPrimary.outcomeTier, 'FAILURE');

  // ACT_FORAGE_SUPPLIES has successAltMode: 'RANDOM_CHANCE', successAltChance: 40
  const forageAlt = resolveSkillCheckBranch(ACT_FORAGE_SUPPLIES, 12, 13, () => 0.2);
  assert.equal(forageAlt.passed, true);
  assert.equal(forageAlt.branch, 'successAlt');
  assert.equal(forageAlt.outcomeTitle, 'Hidden Ranger Cache');
  assert.equal(forageAlt.outcomeTier, 'ALT_SUCCESS');

  const foragePrimary = resolveSkillCheckBranch(ACT_FORAGE_SUPPLIES, 12, 13, () => 0.7);
  assert.equal(foragePrimary.passed, true);
  assert.equal(foragePrimary.branch, 'success');
  assert.equal(foragePrimary.outcomeTitle, 'Fresh Herbs');
});

test('executeAction applies meaningful failure penalties and dual success rewards', () => {
  const player = makePlayer();
  const guard = makeGuard();
  const loc = makeLocation();

  // Failure #1 on Persuade Guard: Road Inspection Fine (-10g, -15 relation, CLOSE)
  const fail1 = actionService.executeAction(
    ACT_PERSUADE_GUARD,
    player,
    guard,
    loc,
    { roll: 8, total: 9 }
  );
  assert.equal(fail1.success, false);
  assert.equal(fail1.outcomeBranch, 'failure');
  assert.equal(fail1.outcomeTitle, 'Road Inspection Fine');
  assert.equal(fail1.updatedPlayer?.gold, 90);
  assert.equal(fail1.updatedTarget?.variables?.relation, -5);
  assert.equal(fail1.triggerUi, 'CLOSE');

  // Failure #2 on Persuade Guard: Warrant Alert! (-5 HP, COMBAT)
  const fail2 = actionService.executeAction(
    ACT_PERSUADE_GUARD,
    player,
    guard,
    loc,
    { roll: 4, total: 6 }
  );
  assert.equal(fail2.success, false);
  assert.equal(fail2.outcomeBranch, 'failureAlt');
  assert.equal(fail2.outcomeTitle, 'Warrant Alert!');
  assert.equal(fail2.updatedPlayer?.stats.hp, 25);
  assert.equal(fail2.triggerUi, 'COMBAT');

  // Success #2 on Persuade Guard: Watch Commendation (+15g, +1 Healing Potion, +20 XP)
  const succ2 = actionService.executeAction(
    ACT_PERSUADE_GUARD,
    player,
    guard,
    loc,
    { roll: 16, total: 18 }
  );
  assert.equal(succ2.success, true);
  assert.equal(succ2.outcomeBranch, 'successAlt');
  assert.equal(succ2.outcomeTitle, 'Watch Commendation');
  assert.equal(succ2.updatedPlayer?.gold, 115);
  assert.equal(succ2.updatedPlayer?.stats.xp, 20);
  assert.ok(
    succ2.updatedPlayer?.inventory.some((i) => i.itemId === 'potion_heal' && i.quantity === 1)
  );
});

test('executeAction applies debuff on meaningful mine failure #2', () => {
  const player = makePlayer();
  const loc = makeLocation();
  const res = actionService.executeAction(
    ACT_MINE,
    player,
    player,
    loc,
    { roll: 4, total: 5 },
    { rng: () => 0.1 }
  );
  assert.equal(res.success, false);
  assert.equal(res.outcomeBranch, 'failureAlt');
  assert.equal(res.outcomeTitle, 'Collapsed Pocket & Sprain');
  assert.equal(res.updatedPlayer?.stats.hp, 21);
  assert.ok(
    res.updatedPlayer?.activeBuffs.some(
      (b: any) => b.name === 'Sprained Wrist' && (b.amount === -2 || b.effects?.str === -2)
    )
  );
});

test('resolveDynamicOption merges template dual outcomes with inline overrides', () => {
  const player = makePlayer();
  const guard = makeGuard();
  const loc = makeLocation();

  const option: EventOption = {
    id: 'opt_guard_persuade',
    label: 'Salute & Chat (CHA)',
    action: {
      id: 'act_persuade_guard',
      failureAlt: {
        title: 'Custom Lockdown!',
        log: 'Guard calls backup immediately!',
        trigger: 'COMBAT',
      },
    },
  };

  const resolved = resolveDynamicOption(
    option,
    { player, target: guard, location: loc },
    ACTION_TEMPLATES
  );

  assert.ok(resolved);
  // Preserves template successAlt and failure
  assert.equal(resolved.action.successAlt?.title, 'Watch Commendation');
  assert.equal(resolved.action.failure?.title, 'Road Inspection Fine');
  // Overrides failureAlt title & log while keeping template failureAlt effects!
  assert.equal(resolved.action.failureAlt?.title, 'Custom Lockdown!');
  assert.equal(resolved.action.failureAlt?.log, 'Guard calls backup immediately!');
  assert.ok((resolved.action.failureAlt?.effects?.length || 0) > 0);
});

test('executeAction carries combat Victory/Defeat/Flee outcomes and executes universal effects on both check success and failure', () => {
  const player = makePlayer();
  const guard = makeGuard();
  const loc = makeLocation();

  const duelAction: ActionDefinition = {
    id: 'act_duel_gate',
    isCheck: true,
    checkAttribute: 'cha',
    difficultyClass: 12,
    success: {
      title: 'Diplomatic Passage',
      log: 'Gorim steps aside and reveals a hidden road.',
      effects: [
        { target: 'TARGET', field: 'icon', op: 'SET', value: 'https://example.com/gorim_ally.png' },
        {
          target: 'LOCATION_CREATE',
          field: 'create',
          op: 'SET',
          value: { id: 'loc_secret_pass', name: 'Secret Pass', neighbors: ['loc_crossroads'] },
        },
        { target: 'AUDIO', field: 'ambientState', op: 'SET', value: 'town' },
        { target: 'CINEMATIC', field: 'sceneId', op: 'SET', value: 'nar_secret_pass' },
        { target: 'QUEST', targetId: 'q_pass', field: 'start', op: 'SET', value: true },
      ],
    },
    failure: {
      title: 'Steel Drawn!',
      log: 'Gorim raises his halberd!',
      trigger: 'COMBAT',
      effects: [
        { target: 'AUDIO', field: 'ambientState', op: 'SET', value: 'combat' },
        { target: 'TARGET', field: 'variables.relation', op: 'SUB', value: 25 },
      ],
      combatVictoryOutcome: {
        title: 'Gate Liberated',
        log: 'Gorim yields and pledges his blade.',
        effects: [
          { target: 'WORLD', field: 'controllingFaction', op: 'SET', value: 'REBELS' },
          {
            target: 'TARGET',
            field: 'attachedOptions',
            op: 'PUSH',
            value: { id: 'opt_gorim_recruit', label: 'Recruit Gorim', actionId: 'act_guard_salute' },
          },
          { target: 'CINEMATIC', field: 'sceneId', op: 'SET', value: 'nar_victory_gate' },
        ],
      },
      combatDefeatOutcome: {
        title: 'Thrown in the Dungeon',
        log: 'You awaken bruised in a cellar instead of perishing.',
        effects: [
          { target: 'PLAYER', field: 'stats.hp', op: 'SET', value: 10 },
          {
            target: 'LOCATION_CREATE',
            field: 'create',
            op: 'SET',
            value: {
              id: 'loc_cellar_prison',
              name: 'Guard Cellar',
              neighbors: ['loc_crossroads'],
              teleportPlayer: true,
            },
          },
          {
            target: 'CINEMATIC',
            field: 'inline',
            op: 'SET',
            value: { title: 'Captured!', text: 'Iron bars slam shut above you.' },
          },
        ],
      },
      combatFleeOutcome: {
        title: 'Escaped into the Fog',
        log: 'You vanish before the watch closes in.',
        effects: [
          { target: 'GAME', field: 'variables.bountyLevel', op: 'ADD', value: 2 },
          { target: 'AUDIO', field: 'playSfx', op: 'SET', value: 'wind' },
        ],
      },
    },
  };

  // 1. Skill check SUCCESS triggers universal effects (NPC PNG, new location, audio, cinematic, quest)
  const passRes = actionService.executeAction(duelAction, player, guard, loc, { roll: 15, total: 17 });
  assert.equal(passRes.success, true);
  assert.equal(passRes.updatedTarget?.icon, 'https://example.com/gorim_ally.png');
  assert.ok(passRes.createdLocations?.['loc_secret_pass']);
  assert.equal(passRes.audioDirectives?.[0]?.value, 'town');
  assert.equal(passRes.cinematicDirectives?.[0]?.sceneId, 'nar_secret_pass');
  assert.equal(passRes.questDirectives?.[0]?.questId, 'q_pass');

  // 2. Skill check FAILURE triggers COMBAT + attaches Victory/Defeat/Flee outcomes
  const failRes = actionService.executeAction(duelAction, player, guard, loc, { roll: 3, total: 5 });
  assert.equal(failRes.success, false);
  assert.equal(failRes.triggerUi, 'COMBAT');
  assert.equal(failRes.audioDirectives?.[0]?.value, 'combat');
  assert.ok(failRes.combatOutcomes?.victoryOutcome);
  assert.ok(failRes.combatOutcomes?.defeatOutcome);
  assert.ok(failRes.combatOutcomes?.fleeOutcome);

  // 3. Combat VICTORY resolves through actionService.executeOutcome
  const vicRes = actionService.executeOutcome(
    failRes.combatOutcomes!.victoryOutcome!,
    player,
    guard,
    loc,
    { agents: { [player.id]: player, [guard.id]: guard }, worldNodes: { [loc.id]: loc } },
    true
  );
  assert.equal(vicRes.success, true);
  assert.equal(vicRes.updatedLocation?.controllingFaction, 'REBELS');
  assert.ok(vicRes.updatedTarget?.attachedOptions?.some((o) => o.id === 'opt_gorim_recruit'));
  assert.equal(vicRes.cinematicDirectives?.[0]?.sceneId, 'nar_victory_gate');

  // 4. Combat DEFEAT supports scripted survival (restores HP > 0, creates prison, teleports player, triggers inline cinematic)
  const knockedOutPlayer = makePlayer();
  knockedOutPlayer.stats.hp = 0;
  const defRes = actionService.executeOutcome(
    failRes.combatOutcomes!.defeatOutcome!,
    knockedOutPlayer,
    guard,
    loc,
    { agents: { [knockedOutPlayer.id]: knockedOutPlayer, [guard.id]: guard }, worldNodes: { [loc.id]: loc } },
    false
  );
  assert.equal(defRes.success, false);
  assert.equal(defRes.updatedPlayer?.stats.hp, 10);
  assert.equal(defRes.playerTeleportLocationId, 'loc_cellar_prison');
  assert.ok(defRes.createdLocations?.['loc_cellar_prison']);
  assert.equal(defRes.cinematicDirectives?.[0]?.inline?.title, 'Captured!');

  // 5. Combat FLEE mutates world variables and plays SFX
  const fleeRes = actionService.executeOutcome(
    failRes.combatOutcomes!.fleeOutcome!,
    player,
    guard,
    loc,
    { worldVariables: { bountyLevel: 1 } },
    false
  );
  assert.equal(fleeRes.worldVariables?.bountyLevel, 3);
  assert.equal(fleeRes.audioDirectives?.[0]?.value, 'wind');
});

