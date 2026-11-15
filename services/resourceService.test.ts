import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canGatherFromResourceNpc,
  gatherFromResourceNpc,
  getEffectiveYieldRange,
  isResourceNpc,
} from './resourceService';
import { getResourceGatherBonus } from './statRules';
import { populateAgentInventoryWithChance, isItemSpawnableInNpcInventory } from './spawnService';
import { eventService } from './eventService';
import { economyService } from './economyService';
import { INITIAL_AGENTS } from '../static/agentData';
import { INITIAL_WORLD_NODES } from '../static/worldData';
import { ITEM_DEFINITIONS } from '../static/itemData';

test('gatherFromResourceNpc rolls within configured min/max and applies stat bonus (STR default)', () => {
  const playerLow = JSON.parse(JSON.stringify(INITIAL_AGENTS.player));
  playerLow.stats.str = 10; // mod = 0 -> bonus 0
  playerLow.inventory = [];

  const mine = JSON.parse(JSON.stringify(INITIAL_AGENTS.fac_deep_mine));
  assert.equal(isResourceNpc(mine), true);

  assert.equal(getResourceGatherBonus(10), 0);
  assert.equal(getResourceGatherBonus(14), 1);
  assert.equal(getResourceGatherBonus(16), 1);
  assert.equal(getResourceGatherBonus(18), 2);

  // RNG = 0 picks first item and minAmount
  const resLow = gatherFromResourceNpc({
    player: playerLow,
    resourceAgent: mine,
    currentTurn: 0,
    lastGatheredMap: {},
    itemsCatalog: ITEM_DEFINITIONS,
    rng: () => 0,
  });
  assert.equal(resLow.success, true);
  assert.equal(resLow.baseQuantity, mine.resourceConfig!.minAmount);
  assert.equal(resLow.statBonus, 0);
  assert.equal(resLow.totalQuantity, mine.resourceConfig!.minAmount);

  // High STR player (STR 18 -> +2 bonus) at max RNG roll
  const playerHigh = JSON.parse(JSON.stringify(INITIAL_AGENTS.player));
  playerHigh.stats.str = 18;
  playerHigh.inventory = [];

  const effective = getEffectiveYieldRange(mine.resourceConfig, playerHigh.stats);
  assert.equal(effective.statBonus, 2);
  assert.equal(effective.min, 3);
  assert.equal(effective.max, 5);

  const resHigh = gatherFromResourceNpc({
    player: playerHigh,
    resourceAgent: mine,
    currentTurn: 1,
    lastGatheredMap: {},
    itemsCatalog: ITEM_DEFINITIONS,
    rng: () => 0.99,
  });
  assert.equal(resHigh.success, true);
  assert.equal(resHigh.baseQuantity, mine.resourceConfig!.maxAmount);
  assert.equal(resHigh.statBonus, 2);
  assert.equal(resHigh.totalQuantity, mine.resourceConfig!.maxAmount + 2);
});

test('RESOURCE_NPC enforces per-turn cooldown and resets when turn advances', () => {
  const player = JSON.parse(JSON.stringify(INITIAL_AGENTS.player));
  const camp = JSON.parse(JSON.stringify(INITIAL_AGENTS.fac_woodcutting_station));
  assert.equal(isResourceNpc(camp), true);

  const first = gatherFromResourceNpc({
    player,
    resourceAgent: camp,
    currentTurn: 3,
    lastGatheredMap: {},
    itemsCatalog: ITEM_DEFINITIONS,
    rng: () => 0.25,
  });
  assert.equal(first.success, true);
  assert.equal(first.updatedLastGatheredMap[camp.id], 3);

  // Same turn -> blocked
  const checkSameTurn = canGatherFromResourceNpc(camp.id, camp.resourceConfig, 3, first.updatedLastGatheredMap);
  assert.equal(checkSameTurn.allowed, false);
  assert.equal(checkSameTurn.remainingTurns, 1);

  const secondSameTurn = gatherFromResourceNpc({
    player: first.updatedPlayer,
    resourceAgent: camp,
    currentTurn: 3,
    lastGatheredMap: first.updatedLastGatheredMap,
    itemsCatalog: ITEM_DEFINITIONS,
    rng: () => 0.25,
  });
  assert.equal(secondSameTurn.success, false);

  // Turn 4 -> allowed again
  const checkNextTurn = canGatherFromResourceNpc(camp.id, camp.resourceConfig, 4, first.updatedLastGatheredMap);
  assert.equal(checkNextTurn.allowed, true);
});

test('eventService builds single-option gathering event for RESOURCE_NPC cards', () => {
  const player = JSON.parse(JSON.stringify(INITIAL_AGENTS.player));
  const pond = INITIAL_AGENTS.fac_fishing_pond;
  const silverlake = INITIAL_WORLD_NODES.silverlake;

  const evt = eventService.getEvent(pond, player, silverlake, {
    currentTurn: 0,
    resourceNpcLastGatheredTurn: {},
  });

  assert.equal(evt.definitionId, 'evt_resource_npc_gather');
  assert.equal(evt.options.length, 2);
  assert.equal(evt.options[0].action.type, 'GATHER_RESOURCE_NPC');
  assert.equal(evt.options[1].action.id, 'act_leave');
});

test('populateAgentInventoryWithChance spawns crafting materials into NPCs while leaving RESOURCE_NPC & PLAYER untouched', () => {
  const eldric = JSON.parse(JSON.stringify(INITIAL_AGENTS.npc_merchant_eldric));
  const initialCount = eldric.inventory.length;
  const populated = populateAgentInventoryWithChance(eldric, ITEM_DEFINITIONS, 3, () => 0.01);

  assert.ok(populated.inventory.length >= initialCount);
  for (const entry of populated.inventory) {
    assert.equal(isItemSpawnableInNpcInventory(ITEM_DEFINITIONS[entry.itemId]), true);
  }

  // Crafting materials are marked spawnable in NPC inventories
  assert.equal(isItemSpawnableInNpcInventory(ITEM_DEFINITIONS.iron_ingot), true);
  assert.equal(isItemSpawnableInNpcInventory(ITEM_DEFINITIONS.timber_log), true);
  assert.equal(isItemSpawnableInNpcInventory(ITEM_DEFINITIONS.fresh_fish), true);

  // RESOURCE_NPC inventory remains empty / untouched
  const mine = JSON.parse(JSON.stringify(INITIAL_AGENTS.fac_deep_mine));
  const mineAfter = populateAgentInventoryWithChance(mine, ITEM_DEFINITIONS, 4, () => 0.01);
  assert.equal(mineAfter.inventory.length, 0);
});

test('economyService pricing no longer depends on WorldNode.resources', () => {
  const ironhold = INITIAL_WORLD_NODES.ironhold;
  const eldoria = INITIAL_WORLD_NODES.eldoria;
  assert.deepEqual(ironhold.resources, []);

  // Ironhold produces RESOURCE item types, Eldoria consumes RESOURCE item types
  const priceAtIronhold = economyService.calculatePrice('iron_ingot', ironhold, INITIAL_AGENTS, INITIAL_WORLD_NODES);
  const priceAtEldoria = economyService.calculatePrice('iron_ingot', eldoria, INITIAL_AGENTS, INITIAL_WORLD_NODES);
  assert.ok(priceAtIronhold < priceAtEldoria);
  assert.ok(economyService.calculatePrice('timber_log', INITIAL_WORLD_NODES.alerion, INITIAL_AGENTS, INITIAL_WORLD_NODES) > 0);
});
