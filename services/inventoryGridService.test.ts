import assert from 'node:assert/strict';
import test from 'node:test';
import { ItemDefinition } from '../types';
import {
  buildEquipmentComparison,
  buildGroupedInventoryTiles,
  formatItemStatLines,
  parseDiceAverage,
} from './inventoryGridService';

const MOCK_ITEMS: Record<string, ItemDefinition> = {
  rusty_sword: {
    id: 'rusty_sword',
    name: 'Rusty Shortsword',
    type: 'WEAPON',
    description: 'A worn blade.',
    stackable: false,
    value: 15,
    icon: 'sword',
    rarity: 'common',
    equipSlot: 'mainHand',
    damageDice: '1d6',
    damageType: 'slashing',
    bonuses: { str: 1 },
  },
  steel_blade: {
    id: 'steel_blade',
    name: 'Tempered Steel Blade',
    type: 'WEAPON',
    description: 'Keen and balanced.',
    stackable: false,
    value: 85,
    icon: 'sword_steel',
    rarity: 'rare',
    equipSlot: 'mainHand',
    damageDice: '1d8+2',
    damageType: 'slashing',
    bonuses: { str: 2, dex: 1 },
  },
  great_axe: {
    id: 'great_axe',
    name: 'Warlord Greataxe',
    type: 'WEAPON',
    description: 'Massive two-handed axe.',
    stackable: false,
    value: 120,
    icon: 'axe',
    rarity: 'epic',
    equipSlot: 'mainHand',
    isTwoHanded: true,
    damageDice: '2d6+1',
    damageType: 'slashing',
    bonuses: { str: 4 },
  },
  oak_shield: {
    id: 'oak_shield',
    name: 'Oak Buckler',
    type: 'ARMOR',
    description: 'Reliable wooden shield.',
    stackable: false,
    value: 30,
    icon: 'shield',
    rarity: 'common',
    equipSlot: 'offHand',
    bonuses: { ac: 2 },
  },
  health_potion: {
    id: 'health_potion',
    name: 'Health Potion',
    type: 'CONSUMABLE',
    description: 'Restores vitality.',
    stackable: true,
    value: 25,
    icon: 'potion',
    rarity: 'common',
    effect: { hp: 25 },
  },
  ancient_note: {
    id: 'ancient_note',
    name: 'Tattered Letter',
    type: 'LORE',
    description: 'A faded message.',
    stackable: false,
    value: 5,
    icon: 'scroll',
    rarity: 'uncommon',
    loreText: 'Meet at dusk.',
  },
};

test('parseDiceAverage computes expected averages accurately', () => {
  assert.equal(parseDiceAverage('1d6'), 3.5);
  assert.equal(parseDiceAverage('1d8+2'), 6.5);
  assert.equal(parseDiceAverage('2d6+1'), 8);
  assert.equal(parseDiceAverage('1d4-1'), 1.5);
  assert.equal(parseDiceAverage(undefined), 0);
});

test('buildGroupedInventoryTiles stacks duplicate bag items and groups similar items together', () => {
  const groups = buildGroupedInventoryTiles(
    {
      equipment: { mainHand: 'rusty_sword', offHand: 'oak_shield' },
      inventory: [
        { itemId: 'health_potion', quantity: 2 },
        { itemId: 'health_potion', quantity: 3 },
        { itemId: 'steel_blade', quantity: 1 },
        { itemId: 'ancient_note', quantity: 1 },
      ],
    },
    MOCK_ITEMS,
    'ALL'
  );

  assert.deepEqual(
    groups.map((g) => g.id),
    ['weapons', 'armor', 'consumables', 'lore']
  );

  // Weapons group has equipped weapon first, then rare bag weapon
  assert.equal(groups[0].items.length, 2);
  assert.equal(groups[0].items[0].itemId, 'rusty_sword');
  assert.equal(groups[0].items[0].isEquipped, true);
  assert.equal(groups[0].items[1].itemId, 'steel_blade');
  assert.equal(groups[0].items[1].isEquipped, false);

  // Duplicate health_potion entries are stacked into a single tile with quantity 5
  const consumablesGroup = groups.find((g) => g.id === 'consumables');
  assert.ok(consumablesGroup);
  assert.equal(consumablesGroup.items.length, 1);
  assert.equal(consumablesGroup.items[0].quantity, 5);
});

test('buildEquipmentComparison computes upgrade deltas vs currently equipped weapon', () => {
  const cmp = buildEquipmentComparison(
    MOCK_ITEMS.steel_blade,
    { mainHand: 'rusty_sword', offHand: 'oak_shield' },
    MOCK_ITEMS
  );

  assert.ok(cmp);
  assert.equal(cmp.targetSlot, 'mainHand');
  assert.equal(cmp.equippedDef?.id, 'rusty_sword');
  assert.equal(cmp.verdict, 'upgrade');

  const dmgRow = cmp.rows.find((r) => r.key === 'damageDice');
  assert.ok(dmgRow);
  assert.equal(dmgRow.equippedDisplay, '1d6');
  assert.equal(dmgRow.candidateDisplay, '1d8+2');
  assert.equal(dmgRow.deltaDisplay, '+3 avg');
  assert.equal(dmgRow.sentiment, 'better');

  const strRow = cmp.rows.find((r) => r.key === 'str');
  assert.ok(strRow);
  assert.equal(strRow.deltaDisplay, '+1');
  assert.equal(strRow.sentiment, 'better');
});

test('buildEquipmentComparison accounts for off-hand loss when equipping a two-handed weapon', () => {
  const cmp = buildEquipmentComparison(
    MOCK_ITEMS.great_axe,
    { mainHand: 'rusty_sword', offHand: 'oak_shield' },
    MOCK_ITEMS
  );

  assert.ok(cmp);
  assert.equal(cmp.replacesOffHandDueToTwoHanded, true);
  assert.equal(cmp.offHandDef?.id, 'oak_shield');
  const acRow = cmp.rows.find((r) => r.key === 'ac');
  assert.ok(acRow);
  assert.equal(acRow.equippedDisplay, '+2');
  assert.equal(acRow.candidateDisplay, '0');
  assert.equal(acRow.deltaDisplay, '-2');
  assert.equal(acRow.sentiment, 'worse');
  assert.equal(cmp.verdict, 'sidegrade');
});

test('formatItemStatLines formats weapon damage, bonuses, and consumable restore effects', () => {
  const potionLines = formatItemStatLines(MOCK_ITEMS.health_potion);
  assert.deepEqual(potionLines, ['Restores +25 HP']);

  const bladeLines = formatItemStatLines(MOCK_ITEMS.steel_blade);
  assert.equal(bladeLines[0], 'DMG 1d8+2 (slashing)');
  assert.ok(bladeLines.includes('+2 STR'));
  assert.ok(bladeLines.includes('+1 DEX'));
});
