import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildVisibleCardActionItems,
  classifyCardOptionTone,
  isCharacterHubOpen,
  isJournalHubOpen,
  resolveCharacterHubTab,
  resolveJournalHubTab,
} from './hubNavigationService';
import { EventOption } from '../types';

test('hubNavigationService resolves unified Character Hub tabs and open states cleanly', () => {
  assert.equal(isCharacterHubOpen({}), false);
  assert.equal(isCharacterHubOpen({ isHeroOpen: true }), true);
  assert.equal(isCharacterHubOpen({ isInventoryOpen: true }), true);
  assert.equal(isCharacterHubOpen({ isSpellBookOpen: true }), true);

  assert.equal(resolveCharacterHubTab({ isHeroOpen: true }), 'stats');
  assert.equal(resolveCharacterHubTab({ isInventoryOpen: true }), 'inventory');
  assert.equal(resolveCharacterHubTab({ isSpellBookOpen: true }), 'magic');
  assert.equal(resolveCharacterHubTab({}, 'inventory'), 'inventory');
});

test('hubNavigationService resolves unified Journal Hub tabs across Objectives, Story Tree, and Chronicle', () => {
  assert.equal(isJournalHubOpen({}), false);
  assert.equal(isJournalHubOpen({ isQuestJournalOpen: true }), true);
  assert.equal(isJournalHubOpen({ isChronicleOpen: true }), true);

  assert.equal(resolveJournalHubTab({ isChronicleOpen: true }), 'chronicle');
  assert.equal(resolveJournalHubTab({ isQuestJournalOpen: true }, 'objectives'), 'objectives');
  assert.equal(resolveJournalHubTab({ isQuestJournalOpen: true }, 'story'), 'story');
  assert.equal(resolveJournalHubTab({ isQuestJournalOpen: true }, 'chronicle'), 'objectives');
});

test('hubNavigationService classifies quest-shifting, story, combat, and leave options accurately for card action bar', () => {
  const options: EventOption[] = [
    {
      id: 'opt_trade',
      label: 'Trade Wares',
      action: { id: 'a1', success: { log: 'Trade', trigger: 'TRADE' } },
    },
    {
      id: 'opt_leave',
      label: 'Leave',
      action: { id: 'a2', success: { log: 'Leave', trigger: 'CLOSE' } },
    },
    {
      id: 'opt_quest_shift',
      label: "Quest: Ask Eldric About Elspeth's Buyer",
      action: {
        id: 'a3',
        success: {
          log: 'Shifted',
          trigger: 'CLOSE',
          questShift: {
            questId: 'quest_farmers_missing_wife',
            targetStepId: 'step_black_market_broker',
            logNote: 'Shifted to broker',
          },
        },
      },
    },
    {
      id: 'opt_attack',
      label: 'Attack Bandit',
      action: { id: 'a4', success: { log: 'Fight', trigger: 'COMBAT' } },
    },
  ];

  assert.equal(classifyCardOptionTone(options[0]), 'default');
  assert.equal(classifyCardOptionTone(options[1]), 'leave');
  assert.equal(classifyCardOptionTone(options[2]), 'quest');
  assert.equal(classifyCardOptionTone(options[3]), 'combat');

  const items = buildVisibleCardActionItems(options);
  assert.equal(items.length, 4);
  assert.deepEqual(
    items.map((i) => ({ dir: i.direction, arrow: i.arrow, tone: i.tone })),
    [
      { dir: 'LEFT', arrow: '←', tone: 'default' },
      { dir: 'RIGHT', arrow: '→', tone: 'leave' },
      { dir: 'UP', arrow: '↑', tone: 'quest' },
      { dir: 'DOWN', arrow: '↓', tone: 'combat' },
    ]
  );
});

test('hubNavigationService honors explicit option.slot directions even with fewer than 4 actions', () => {
  const options: EventOption[] = [
    {
      id: 'opt_up',
      label: 'Ascend Tower',
      slot: 'UP',
      action: { id: 'a_up' },
    },
    {
      id: 'opt_down',
      label: 'Retreat',
      slot: 'DOWN',
      action: { id: 'a_down' },
    },
  ];

  const items = buildVisibleCardActionItems(options);
  assert.equal(items.length, 2);
  assert.deepEqual(
    items.map((i) => ({ id: i.option.id, dir: i.direction, arrow: i.arrow })),
    [
      { id: 'opt_up', dir: 'UP', arrow: '↑' },
      { id: 'opt_down', dir: 'DOWN', arrow: '↓' },
    ]
  );
});
