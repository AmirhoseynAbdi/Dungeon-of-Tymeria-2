import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeEntityRecord, mergeEventDefinitions } from './modService';
import { EventDefinition, ItemDefinition } from '../types';

test('mergeEntityRecord merges custom additions, overrides existing entities, and removes deletedIds', () => {
  const base: Record<string, ItemDefinition> = {
    sword_1: {
      id: 'sword_1',
      name: 'Iron Sword',
      type: 'WEAPON',
      description: 'Base sword',
      stackable: false,
      value: 10,
      icon: 'sword',
      rarity: 'common'
    },
    potion_1: {
      id: 'potion_1',
      name: 'Minor Potion',
      type: 'CONSUMABLE',
      description: 'Base potion',
      stackable: true,
      value: 5,
      icon: 'potion_red',
      rarity: 'common'
    }
  };

  const custom: ItemDefinition[] = [
    {
      id: 'sword_1',
      name: 'Masterwork Iron Sword',
      type: 'WEAPON',
      description: 'Upgraded sword',
      stackable: false,
      value: 50,
      icon: 'sword',
      rarity: 'rare'
    },
    {
      id: 'ring_custom',
      name: 'Ring of Ember',
      type: 'ACCESSORY',
      description: 'New custom ring',
      stackable: false,
      value: 120,
      icon: 'ring',
      rarity: 'epic'
    }
  ];

  const merged = mergeEntityRecord(base, custom, ['potion_1']);
  assert.equal(Object.keys(merged).length, 2);
  assert.equal(merged['sword_1'].name, 'Masterwork Iron Sword');
  assert.equal(merged['ring_custom'].name, 'Ring of Ember');
  assert.equal(merged['potion_1'], undefined);
});

test('mergeEventDefinitions supports adding, editing, and deleting card events and options', () => {
  const baseEvents: EventDefinition[] = [
    {
      id: 'evt_1',
      priority: 50,
      title: 'Merchant Card',
      description: 'Trade wares',
      conditions: [],
      options: [{ id: 'opt_1', label: 'Trade', action: { id: 'act_trade' } }]
    },
    {
      id: 'evt_2',
      priority: 40,
      title: 'Ambush Card',
      description: 'Fight mob',
      conditions: [],
      options: [{ id: 'opt_2', label: 'Fight', action: { id: 'act_fight' } }]
    }
  ];

  const customEvents: EventDefinition[] = [
    {
      id: 'evt_1',
      priority: 60,
      title: 'Updated Merchant Card',
      description: 'Trade or gamble',
      conditions: [],
      options: [
        { id: 'opt_1', label: 'Trade', action: { id: 'act_trade' } },
        { id: 'opt_1b', label: 'Leave', action: { id: 'act_leave' } }
      ]
    },
    {
      id: 'evt_3',
      priority: 90,
      title: 'New Shrine Card',
      description: 'Pray at shrine',
      conditions: [],
      options: [{ id: 'opt_3', label: 'Pray', action: { id: 'act_pray' } }]
    }
  ];

  const result = mergeEventDefinitions(baseEvents, customEvents, ['evt_2']);
  assert.equal(result.length, 2);
  assert.equal(result[0].id, 'evt_3'); // Sorted by priority desc (90 > 60)
  assert.equal(result[1].id, 'evt_1');
  assert.equal(result[1].options.length, 2);
});
