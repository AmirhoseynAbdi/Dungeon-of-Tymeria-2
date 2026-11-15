import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_PLAYER } from '../static/agentData';
import {
  computePlayerGains,
  buildEncounterOutcomeReport,
} from './encounterOutcomeService';
import { Agent } from '../types';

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

test('buildEncounterOutcomeReport formats narrative messages and roll summary', () => {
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

  assert.equal(report.actionLabel, 'Search Chest');
  assert.equal(report.headline, 'Found 15 Gold inside the chest.');
  assert.equal(report.narrativeMessages.length, 2);
  assert.equal(report.gains.length, 1);
  assert.equal(report.gains[0].amountText, '+15 Gold');
});
