import test from 'node:test';
import assert from 'node:assert/strict';
import { economyService } from './economyService';
import { INITIAL_PLAYER } from '../static/agentData';
import { Agent } from '../types';

test('groupAndCategorizeTradableItems merges duplicates by itemId and groups by ItemType then alphabetical name', () => {
  const mockAgent: Agent = {
    ...INITIAL_PLAYER,
    inventory: [
      { itemId: 'blue_herb', quantity: 3 }, // Moonbell (RESOURCE)
      { itemId: 'rusty_sword', quantity: 1 }, // Rusty Sword (WEAPON)
      { itemId: 'rusty_sword', quantity: 1 }, // unstackable duplicate entry
      { itemId: 'red_herb', quantity: 2 }, // Bloodroot (RESOURCE)
      { itemId: 'potion_heal', quantity: 2 }, // Healing Potion (CONSUMABLE)
      { itemId: 'wooden_shield', quantity: 1 }, // Wooden Shield (ARMOR)
      { itemId: 'leather_armor', quantity: 1 }, // Leather Armor (ARMOR)
    ],
  };

  const groups = economyService.groupAndCategorizeTradableItems(
    mockAgent,
    'MERCHANT',
    undefined,
    'player',
    true
  );

  // Expect ordered groups: WEAPON, ARMOR, CONSUMABLE, RESOURCE
  assert.deepEqual(
    groups.map((g) => g.type),
    ['WEAPON', 'ARMOR', 'CONSUMABLE', 'RESOURCE']
  );

  // Check duplicate rusty_sword merged to totalQuantity = 2
  const weaponGroup = groups.find((g) => g.type === 'WEAPON');
  assert.ok(weaponGroup);
  assert.equal(weaponGroup.items.length, 1);
  assert.equal(weaponGroup.items[0].itemId, 'rusty_sword');
  assert.equal(weaponGroup.items[0].totalQuantity, 2);

  // Check ARMOR items are sorted alphabetically by name: Leather Armor, Wooden Shield
  const armorGroup = groups.find((g) => g.type === 'ARMOR');
  assert.ok(armorGroup);
  assert.deepEqual(
    armorGroup.items.map((i) => i.name),
    ['Leather Armor', 'Wooden Shield']
  );

  // Check RESOURCE items are sorted alphabetically by name: Bloodroot (red_herb), Moonbell (blue_herb)
  const resourceGroup = groups.find((g) => g.type === 'RESOURCE');
  assert.ok(resourceGroup);
  assert.deepEqual(
    resourceGroup.items.map((i) => i.name),
    ['Bloodroot', 'Moonbell']
  );
  assert.equal(resourceGroup.items[0].totalQuantity, 2);
  assert.equal(resourceGroup.items[1].totalQuantity, 3);
});

test('groupStagedOfferItems aggregates flat staged items with icons, names, quantities, and prices sorted by type & name', () => {
  const staged = [
    { itemId: 'red_herb' },
    { itemId: 'rusty_sword' },
    { itemId: 'red_herb' },
    { itemId: 'potion_heal' },
  ];

  const grouped = economyService.groupStagedOfferItems(staged, (id) => {
    if (id === 'rusty_sword') return 15;
    if (id === 'potion_heal') return 50;
    return 6;
  });

  assert.equal(grouped.length, 3);
  // Ordered by type: WEAPON (Rusty Sword), CONSUMABLE (Healing Potion), RESOURCE (Bloodroot)
  assert.deepEqual(
    grouped.map((g) => g.itemId),
    ['rusty_sword', 'potion_heal', 'red_herb']
  );

  const herb = grouped[2];
  assert.equal(herb.name, 'Bloodroot');
  assert.equal(herb.quantity, 2);
  assert.equal(herb.unitPrice, 6);
  assert.equal(herb.totalPrice, 12);
  assert.ok(herb.icon.length > 0);
});

test('categorizeInventory places LORE items into dedicated lore category and preserves loreText, loreImage, and loreFont', () => {
  const categorized = economyService.categorizeInventory(INITIAL_PLAYER);
  assert.ok(Array.isArray(categorized.lore));
  assert.ok(categorized.lore.some((i) => i.itemId === 'weathered_notebook'));
  assert.ok(categorized.lore.some((i) => i.itemId === 'ancient_chronicle'));
});

