import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_PLAYER } from '../static/agentData';
import {
  computePlayerGains,
  buildEncounterOutcomeReport,
  parseCustomOutcomeLines,
  computeMarqueeMetrics,
} from './encounterOutcomeService';
import { actionService, hasConfiguredOutcome } from './actionService';
import { ActionDefinition, Agent, WorldNode } from '../types';

test('computePlayerGains detects gained items, gold, XP, and HP changes accurately', () => {
  const before: Agent = JSON.parse(JSON.stringify(INITIAL_PLAYER));
  before.gold = 50;
  before.stats.xp = 10;
  before.stats.hp = 20;
  before.inventory = [{ itemId: 'red_herb', quantity: 1 }];

  const after: Agent = JSON.parse(JSON.stringify(before));
  after.gold = 75;
  after.stats.xp = 40;
  after.stats.hp = 28;
  after.inventory = [
    { itemId: 'red_herb', quantity: 4 },
    { itemId: 'iron_ore', quantity: 2 },
  ];

  const gains = computePlayerGains(before, after);
  assert.ok(gains.some((g) => g.kind === 'gold' && g.amountText === '+25 Gold'));
  assert.ok(gains.some((g) => g.kind === 'xp' && g.amountText === '+30 XP'));
  assert.ok(gains.some((g) => g.kind === 'hp' && g.amountText === '+8 HP'));
  assert.ok(gains.some((g) => g.kind === 'item_gain' && g.amountText.includes('+3x')));
  assert.ok(gains.some((g) => g.kind === 'item_gain' && g.amountText.includes('+2x')));
});

test('buildEncounterOutcomeReport formats narrative messages and roll summary in AUTO mode', () => {
  const before: Agent = JSON.parse(JSON.stringify(INITIAL_PLAYER));
  const after: Agent = JSON.parse(JSON.stringify(INITIAL_PLAYER));
  after.gold = before.gold + 15;

  const report = buildEncounterOutcomeReport({
    beforePlayer: before,
    afterPlayer: after,
    targetAgent: before,
    actionLabel: 'Search Chest (DEX)',
    logs: ['Check DEX: 14 + 2 = 16 (DC 12) - SUCCESS!', 'Found 15 Gold inside the chest.'],
    rollSummary: 'Rolled 14 (1-20) + 2 = 16 vs DC 12',
    success: true,
  });

  assert.equal(report.outcomeDisplayMode, 'AUTO');
  assert.equal(report.actionLabel, 'Search Chest');
  assert.equal(report.headline, 'Found 15 Gold inside the chest.');
  assert.equal(report.narrativeMessages.length, 2);
  assert.equal(report.gains.length, 1);
  assert.equal(report.gains[0].amountText, '+15 Gold');
});

test('buildEncounterOutcomeReport supports CUSTOM mode replacing systemic gains with designer text', () => {
  const before: Agent = JSON.parse(JSON.stringify(INITIAL_PLAYER));
  const after: Agent = JSON.parse(JSON.stringify(INITIAL_PLAYER));
  after.gold = before.gold + 40;
  after.stats.xp = before.stats.xp + 25;

  const report = buildEncounterOutcomeReport({
    beforePlayer: before,
    afterPlayer: after,
    targetAgent: before,
    effectNotes: ['Faction Gotham GCPD +15', 'World Gotham Fear -5'],
    actionLabel: 'Strike a Deal',
    logs: [],
    outcomeDisplayMode: 'CUSTOM',
    customOutcomeText: '  Gordon pockets the ledger quietly.\n\nBack-alley patrol routes are now unlocked.  ',
    success: true,
  });

  assert.equal(report.outcomeDisplayMode, 'CUSTOM');
  assert.equal(report.gains.length, 0);
  assert.deepEqual(report.customOutcomeLines, [
    'Gordon pockets the ledger quietly.',
    'Back-alley patrol routes are now unlocked.',
  ]);
  assert.equal(report.narrativeMessages.length, 0);
  assert.equal(report.headline, 'Gordon pockets the ledger quietly.');
});

test('buildEncounterOutcomeReport falls back safely to AUTO mode when CUSTOM text is blank', () => {
  const before: Agent = JSON.parse(JSON.stringify(INITIAL_PLAYER));
  const after: Agent = JSON.parse(JSON.stringify(INITIAL_PLAYER));
  after.gold = before.gold + 10;

  const report = buildEncounterOutcomeReport({
    beforePlayer: before,
    afterPlayer: after,
    targetAgent: before,
    actionLabel: 'Collect Bounty',
    logs: ['Collected bounty.'],
    outcomeDisplayMode: 'CUSTOM',
    customOutcomeText: '   \n  ',
    success: true,
  });

  assert.equal(report.outcomeDisplayMode, 'AUTO');
  assert.equal(report.customOutcomeLines, undefined);
  assert.equal(report.gains.length, 1);
  assert.equal(report.gains[0].amountText, '+10 Gold');
});

test('parseCustomOutcomeLines splits lines and drops blanks', () => {
  assert.deepEqual(parseCustomOutcomeLines('Line A\r\n\n  Line B  \n'), ['Line A', 'Line B']);
  assert.deepEqual(parseCustomOutcomeLines(''), []);
  assert.deepEqual(parseCustomOutcomeLines(undefined), []);
});

test('computeMarqueeMetrics only animates when content actually overflows viewport', () => {
  const fits = computeMarqueeMetrics(120, 140);
  assert.equal(fits.isOverflowing, false);
  assert.equal(fits.shiftPx, 0);

  const barelyFits = computeMarqueeMetrics(142, 140);
  assert.equal(barelyFits.isOverflowing, false);

  const overflows = computeMarqueeMetrics(260, 140);
  assert.equal(overflows.isOverflowing, true);
  assert.equal(overflows.overflowPx, 120);
  assert.equal(overflows.shiftPx, -130);
  assert.ok(overflows.durationSec >= 4 && overflows.durationSec <= 14);
});

test('actionService propagates outcomeDisplayMode and interpolates customOutcomeText', () => {
  const player: Agent = JSON.parse(JSON.stringify(INITIAL_PLAYER));
  player.name = 'Batman';
  const target: Agent = {
    ...JSON.parse(JSON.stringify(INITIAL_PLAYER)),
    id: 'npc_gordon',
    name: 'Commissioner Gordon',
  };
  const location: WorldNode = {
    id: 'loc_gcpd',
    name: 'GCPD Rooftop',
    type: 'CITY',
    description: 'Rain-swept rooftop.',
    x: 10,
    y: 10,
    neighbors: [],
    backgroundImage: '',
    presentAgentIds: ['npc_gordon'],
    stability: 60,
    controllingFaction: 'fac_gcpd',
    resources: [],
  };

  const action: ActionDefinition = {
    id: 'act_signal_custom',
    isCheck: true,
    checkAttribute: 'int',
    difficultyClass: 12,
    success: {
      title: 'Silent Pact',
      log: 'Signal answered.',
      outcomeDisplayMode: 'CUSTOM',
      customOutcomeText: '{{target.name}} trusts {{player.name}} on {{location.name}}.',
      effects: [{ target: 'PLAYER', field: 'gold', op: 'ADD', value: 25 }],
      trigger: 'CLOSE',
    },
    failure: {
      title: 'Static Interference',
      log: 'Signal jammed.',
      outcomeDisplayMode: 'CUSTOM',
      customOutcomeText: '{{target.name}} loses the frequency across {{location.name}}.',
      trigger: 'CLOSE',
    },
  };

  assert.equal(hasConfiguredOutcome({ customOutcomeText: 'Custom note' }), true);

  const passRes = actionService.executeAction(action, player, target, location, {
    roll: 16,
    total: 18,
  });
  assert.equal(passRes.success, true);
  assert.equal(passRes.outcomeDisplayMode, 'CUSTOM');
  assert.equal(passRes.customOutcomeText, 'Commissioner Gordon trusts Batman on GCPD Rooftop.');

  const failRes = actionService.executeAction(action, player, target, location, {
    roll: 3,
    total: 5,
  });
  assert.equal(failRes.success, false);
  assert.equal(failRes.outcomeDisplayMode, 'CUSTOM');
  assert.equal(
    failRes.customOutcomeText,
    'Commissioner Gordon loses the frequency across GCPD Rooftop.'
  );
});
