import { Agent, InventoryItem, ItemDefinition, ItemRarity, WorldNode } from '../types';
import { MOB_SPAWN_TABLE, MOB_TEMPLATES } from '../static/mobData';
import { ITEM_DEFINITIONS } from '../static/itemData';
import { statService } from './statService';
import { selectThemedSpawnPoolForNode } from './packContentService';

export const RARITY_SPAWN_WEIGHTS: Record<ItemRarity, number> = {
  common: 50,
  uncommon: 25,
  rare: 12,
  epic: 5,
  legendary: 2
};

export function isItemSpawnableInNpcInventory(item: ItemDefinition | undefined): boolean {
  if (!item) return false;
  if (item.craftableOnly === true) return false;
  if (item.spawnable === false) return false;
  if (item.type === 'QUEST' && item.spawnable !== true) return false;
  if (item.id === 'gold') return false;
  return true;
}

export function getItemSpawnChance(item: ItemDefinition): number {
  if (!isItemSpawnableInNpcInventory(item)) return 0;
  if (typeof item.spawnChance === 'number' && !Number.isNaN(item.spawnChance)) {
    return Math.max(0, Math.min(100, item.spawnChance));
  }
  return RARITY_SPAWN_WEIGHTS[item.rarity] ?? 25;
}

export function rollNpcSpawnItems(
  allItems: Record<string, ItemDefinition>,
  maxItems: number = 2,
  rng: () => number = Math.random
): InventoryItem[] {
  const eligible = Object.values(allItems).filter(isItemSpawnableInNpcInventory);
  if (eligible.length === 0 || maxItems <= 0) return [];

  const spawned: InventoryItem[] = [];
  // Shuffle eligible candidates deterministically with rng so each item gets a fair rarity roll
  const pool = [...eligible].sort(() => rng() - 0.5);

  for (const item of pool) {
    if (spawned.length >= maxItems) break;
    const chancePct = getItemSpawnChance(item);
    if (rng() * 100 < chancePct) {
      spawned.push({ itemId: item.id, quantity: 1 });
    }
  }

  return spawned;
}

/**
 * Generates chance-based items (including crafting materials) into an NPC/Trader/Monster inventory.
 * Leaves PLAYER and RESOURCE_NPC entities untouched.
 */
export function populateAgentInventoryWithChance(
  agent: Agent,
  allItems: Record<string, ItemDefinition>,
  bonusRollCount: number = 2,
  rng: () => number = Math.random
): Agent {
  if (
    !agent ||
    agent.type === 'PLAYER' ||
    agent.type === 'RESOURCE_NPC' ||
    String(agent.type).toLowerCase() === 'resource_npc'
  ) {
    return agent;
  }

  const nextInventory: InventoryItem[] = (agent.inventory || [])
    .filter((inv) => {
      if (inv.itemId === 'gold') return true;
      const def = allItems[inv.itemId];
      return def ? isItemSpawnableInNpcInventory(def) : true;
    })
    .map((i) => ({ ...i }));

  const rolledItems = rollNpcSpawnItems(allItems, bonusRollCount, rng);
  rolledItems.forEach((rolled) => {
    const def = allItems[rolled.itemId];
    const rollQty = def?.type === 'RESOURCE' && def?.stackable ? 1 + Math.floor(rng() * 3) : rolled.quantity;
    const existing = nextInventory.find((i) => i.itemId === rolled.itemId);
    if (existing && def?.stackable) {
      existing.quantity += rollQty;
    } else if (!existing) {
      nextInventory.push({ itemId: rolled.itemId, quantity: rollQty });
    }
  });

  return {
    ...agent,
    inventory: nextInventory,
  };
}

class SpawnService {
  public processSpawns(
    node: WorldNode,
    currentAgents: Record<string, Agent>,
    customItems?: Record<string, ItemDefinition>
  ): { updatedNode: WorldNode; updatedAgents: Record<string, Agent>; logs: string[] } {
    const logs: string[] = [];
    const updatedAgents: Record<string, Agent> = {};
    const itemsCatalog = customItems || ITEM_DEFINITIONS;

    // Filter out dead monsters from the location's presentAgentIds
    const livingPresentIds = node.presentAgentIds.filter(id => {
      const a = currentAgents[id];
      return a && a.stats.hp > 0;
    });

    const livingMonsters = livingPresentIds.filter(id => {
      const a = currentAgents[id];
      return a && a.type === 'MONSTER';
    });

    const maxMobsForNode = node.type === 'CITY' ? 1 : 3;
    const explicitPool = MOB_SPAWN_TABLE[node.id];
    const spawnPool =
      explicitPool && explicitPool.length > 0
        ? explicitPool
        : selectThemedSpawnPoolForNode(node, MOB_TEMPLATES);

    // Replenish location deck with a new monster if below cap
    if (livingMonsters.length < maxMobsForNode && spawnPool.length > 0 && Math.random() < 0.7) {
      const templateId = spawnPool[Math.floor(Math.random() * spawnPool.length)];
      const template = MOB_TEMPLATES[templateId];

      if (template) {
        const newId = `${template.id}_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
        const rawMob: Agent = {
          ...JSON.parse(JSON.stringify(template)),
          id: newId,
          locationId: node.id
        };

        // Filter out any non-spawnable or craftable-only items from base template inventory
        rawMob.inventory = (rawMob.inventory || []).filter(inv => {
          if (inv.itemId === 'gold') return true;
          const def = itemsCatalog[inv.itemId];
          return def ? isItemSpawnableInNpcInventory(def) : true;
        });

        // Roll rarity-weighted bonus spawnable items for NPC inventory
        const rolledItems = rollNpcSpawnItems(itemsCatalog, 2);
        rolledItems.forEach(rolled => {
          const existing = rawMob.inventory.find(i => i.itemId === rolled.itemId);
          const def = itemsCatalog[rolled.itemId];
          if (existing && def?.stackable) {
            existing.quantity += rolled.quantity;
          } else if (!existing) {
            rawMob.inventory.push({ ...rolled });
          }
        });

        const hydratedMob = statService.recalculateDerivedStats(rawMob);
        updatedAgents[newId] = hydratedMob;
        livingPresentIds.push(newId);
        logs.push(`A ${hydratedMob.name} was spotted near ${node.name}.`);
      }
    }

    const updatedNode: WorldNode = {
      ...node,
      presentAgentIds: livingPresentIds
    };

    return { updatedNode, updatedAgents, logs };
  }
}

export const spawnService = new SpawnService();
