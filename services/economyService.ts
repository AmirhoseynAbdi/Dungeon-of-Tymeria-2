
import { Agent, InventoryItem, WorldNode, ItemDefinition, EquipmentSlot, ItemType, ItemRarity } from '../types';
import { ITEM_DEFINITIONS } from '../static/itemData';
import { RECIPES } from '../static/recipeData';
import { getTradeFavorPct } from './statRules';
import { parseDiceRange } from './diceService';

export const TRADE_TYPE_ORDER: ItemType[] = [
  'WEAPON',
  'ARMOR',
  'ACCESSORY',
  'CONSUMABLE',
  'RESOURCE',
  'LUXURY',
  'LORE',
  'QUEST',
];

export const TRADE_TYPE_LABELS: Record<ItemType, string> = {
  WEAPON: 'Weapons',
  ARMOR: 'Armor & Shields',
  ACCESSORY: 'Accessories',
  CONSUMABLE: 'Consumables & Scrolls',
  RESOURCE: 'Materials & Reagents',
  LUXURY: 'Trade Goods & Valuables',
  LORE: 'Lore & Notebooks',
  QUEST: 'Quest Items',
};

export interface GroupedTradeItem {
  itemId: string;
  name: string;
  icon: string;
  type: ItemType;
  rarity: ItemRarity;
  totalQuantity: number;
  def: ItemDefinition;
}

export interface TradeTypeGroup {
  type: ItemType;
  label: string;
  items: GroupedTradeItem[];
}

export interface StagedTradeItemGroup {
  itemId: string;
  name: string;
  icon: string;
  type: ItemType;
  rarity: ItemRarity;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
}

interface TradeTotals {
    playerValue: number;
    merchantValue: number;
    goldDifference: number; // Positive means merchant pays player, negative means player pays merchant
}

interface HaggleResult {
    success: boolean;
    buyMultiplier: number;
    sellMultiplier: number;
    message: string;
}

class EconomyService {
  
  /**
   * Calculate the dynamic price of an item at a specific location.
   */
  public calculatePrice(
    itemId: string, 
    node: WorldNode, 
    agents: Record<string, Agent>, 
    nodes: Record<string, WorldNode>
  ): number {
    const itemDef = ITEM_DEFINITIONS[itemId];
    if (!itemDef) return 0;

    let multiplier = 1.0;

    // 1. Stability Factor: Lower stability = Higher prices (Risk premium)
    multiplier += (100 - node.stability) / 200;

    // 2. Supply & Demand
    let localSupply = 0;
    if (node.associatedAgentId && agents[node.associatedAgentId]) {
      const cityAgent = agents[node.associatedAgentId];
      const item = cityAgent.inventory.find(i => i.itemId === itemId);
      if (item) localSupply += item.quantity;
    }

    // Is this node a PRODUCER?
    const isProducer = Boolean(node.producedItemTypes && node.producedItemTypes.includes(itemDef.type));
    if (isProducer) {
       localSupply += 500; // Artificial supply buffer
    }

    // Is this node a CONSUMER? (High Demand)
    const isConsumer = node.consumedItemTypes && node.consumedItemTypes.includes(itemDef.type);
    if (isConsumer) {
       multiplier += 0.5; // High demand premium
       localSupply = Math.max(0, localSupply - 20); // Effective scarcity
    }

    const supplyMultiplier = 150 / (localSupply + 50);
    const finalPrice = Math.ceil(itemDef.value * multiplier * supplyMultiplier);
    
    return Math.max(1, finalPrice); 
  }

  // --- UI HELPERS ---

  public calculateTradeTotals(
      playerOffer: {itemId: string}[],
      merchantOffer: {itemId: string}[],
      location: WorldNode,
      agents: Record<string, Agent>,
      nodes: Record<string, WorldNode>,
      buyMultiplier: number,
      sellMultiplier: number,
      playerCha: number = 10
  ): TradeTotals {
      const getPrice = (itemId: string) => this.calculatePrice(itemId, location, agents, nodes);
      const chaFavorPct = getTradeFavorPct(playerCha);
      const effectiveSellMult = sellMultiplier * (1 + chaFavorPct / 100);
      const effectiveBuyMult = buyMultiplier * (1 - chaFavorPct / 100);

      const playerValue = Math.floor(playerOffer.reduce((acc, item) => acc + getPrice(item.itemId), 0) * effectiveSellMult);
      const merchantValue = Math.floor(merchantOffer.reduce((acc, item) => acc + getPrice(item.itemId), 0) * effectiveBuyMult);
      
      return {
          playerValue,
          merchantValue,
          goldDifference: merchantValue - playerValue
      };
  }

  public resolveHaggle(totalRoll: number, naturalRoll?: number): HaggleResult {
      const isCritSuccess = naturalRoll === 20;
      const isCritFail = naturalRoll === 1;
      const succeeded = isCritSuccess || (!isCritFail && totalRoll >= 15);

      if (succeeded) {
          // SUCCESS: Buy for less, Sell for more
          return {
              success: true,
              buyMultiplier: isCritSuccess ? 0.85 : 0.9,
              sellMultiplier: isCritSuccess ? 1.15 : 1.1,
              message: isCritSuccess
                ? `Natural 20! Master bargain (Rolled ${totalRoll})`
                : `Success! (Rolled ${totalRoll})`,
          };
      } else {
          // FAILURE: Buy for more, Sell for less
          return {
              success: false,
              buyMultiplier: 1.1, // 10% Markup on buying
              sellMultiplier: 0.9, // 10% Penalty on selling
              message: isCritFail
                ? `Natural 1! Merchant offended (Rolled ${totalRoll})`
                : `Failed... (Rolled ${totalRoll})`,
          };
      }
  }

  public filterTradableItems(
      agent: Agent,
      merchantRole: string,
      merchantTradeConfig: Agent['tradeConfig'],
      source: 'player' | 'merchant',
      buyCheck: boolean,
      itemsCatalog: Record<string, ItemDefinition> = ITEM_DEFINITIONS
  ): InventoryItem[] {
      return agent.inventory.filter(item => {
          const def = itemsCatalog[item.itemId];
          if (!def) return false;

          let allowed = true;
          if (merchantRole === 'ALCHEMIST') {
              // Alchemist Strict Filter (Only alchemy ingredients or products)
              const isAlchemy = RECIPES.some(r => r.result === item.itemId || r.ingredients.includes(item.itemId)) || item.itemId === 'alchemy_kit';
              if (!isAlchemy) allowed = false;
          } else {
              // Standard Merchant Filter
              if (buyCheck) {
                  // Merchant is Buying (Player is Selling): Check merchant's buys list
                  allowed = !merchantTradeConfig || merchantTradeConfig.buys.includes(def.type);
              } else if (source === 'merchant') {
                  // Merchant is Selling: Check merchant's sells list
                  allowed = !merchantTradeConfig || merchantTradeConfig.sells.includes(def.type);
              }
          }
          
          // Hide merchant items they don't sell
          if (!allowed && source === 'merchant') return false; 
          
          return true;
      });
  }

  /**
   * Consolidates duplicate item rows by itemId/name, groups them into ordered ItemType sections,
   * and sorts items alphabetically by name within each type section.
   */
  public groupAndCategorizeTradableItems(
      agent: Agent,
      merchantRole: string,
      merchantTradeConfig: Agent['tradeConfig'],
      source: 'player' | 'merchant',
      buyCheck: boolean,
      itemsCatalog: Record<string, ItemDefinition> = ITEM_DEFINITIONS
  ): TradeTypeGroup[] {
      const filtered = this.filterTradableItems(agent, merchantRole, merchantTradeConfig, source, buyCheck, itemsCatalog);

      // 1. Merge by itemId so identical items (including unstackable gear duplicates) form one grouped row
      const mergedById = new Map<string, GroupedTradeItem>();
      for (const invItem of filtered) {
          if (!invItem || invItem.quantity <= 0) continue;
          const def = itemsCatalog[invItem.itemId];
          if (!def) continue;
          const existing = mergedById.get(invItem.itemId);
          if (existing) {
              existing.totalQuantity += invItem.quantity;
          } else {
              mergedById.set(invItem.itemId, {
                  itemId: invItem.itemId,
                  name: def.name,
                  icon: def.icon,
                  type: def.type,
                  rarity: def.rarity,
                  totalQuantity: invItem.quantity,
                  def,
              });
          }
      }

      // 2. Bucket by ItemType in canonical order and sort by name inside each bucket
      const byType = new Map<ItemType, GroupedTradeItem[]>();
      for (const grouped of mergedById.values()) {
          const list = byType.get(grouped.type) || [];
          list.push(grouped);
          byType.set(grouped.type, list);
      }

      const groups: TradeTypeGroup[] = [];
      for (const type of TRADE_TYPE_ORDER) {
          const items = byType.get(type);
          if (items && items.length > 0) {
              items.sort((a, b) => a.name.localeCompare(b.name));
              groups.push({
                  type,
                  label: TRADE_TYPE_LABELS[type] || type,
                  items,
              });
          }
      }

      return groups;
  }

  /**
   * Groups flat staged offer arrays ({ itemId }[]) by itemId and sorts by ItemType + Name,
   * calculating unit and total prices for the staged tray.
   */
  public groupStagedOfferItems(
      offerList: { itemId: string }[],
      getUnitPrice: (itemId: string) => number,
      itemsCatalog: Record<string, ItemDefinition> = ITEM_DEFINITIONS
  ): StagedTradeItemGroup[] {
      const counts = new Map<string, number>();
      for (const entry of offerList) {
          counts.set(entry.itemId, (counts.get(entry.itemId) || 0) + 1);
      }

      const result: StagedTradeItemGroup[] = [];
      for (const [itemId, quantity] of counts.entries()) {
          const def = itemsCatalog[itemId];
          const unitPrice = Math.max(0, Math.floor(getUnitPrice(itemId)));
          result.push({
              itemId,
              name: def?.name || itemId,
              icon: def?.icon || 'wooden_stick',
              type: def?.type || 'RESOURCE',
              rarity: def?.rarity || 'common',
              quantity,
              unitPrice,
              totalPrice: unitPrice * quantity,
          });
      }

      result.sort((a, b) => {
          const typeDiff = TRADE_TYPE_ORDER.indexOf(a.type) - TRADE_TYPE_ORDER.indexOf(b.type);
          if (typeDiff !== 0) return typeDiff;
          return a.name.localeCompare(b.name);
      });

      return result;
  }

  public scoreEquipmentItem(itemId: string): number {
      const def = ITEM_DEFINITIONS[itemId];
      if (!def || !def.equipSlot) return 0;

      let score = 0;
      if (def.damageDice) {
          const rng = parseDiceRange(def.damageDice);
          const avg = (rng.min + rng.max) / 2 + rng.flatBonus;
          score += avg * 3.5;
      }
      if (def.bonuses) {
          score += (def.bonuses.ac || 0) * 5;
          score += (def.bonuses.damage || 0) * 3.5;
          score += (def.bonuses.str || 0) * 2.5;
          score += (def.bonuses.dex || 0) * 2.5;
          score += (def.bonuses.con || 0) * 2.5;
          score += (def.bonuses.int || 0) * 2.5;
          score += (def.bonuses.wis || 0) * 2.5;
          score += (def.bonuses.cha || 0) * 2.0;
          score += (def.bonuses.maxHp || 0) * 0.45;
          score += (def.bonuses.maxMana || 0) * 0.35;
          score += (def.bonuses.maxStamina || 0) * 0.6;
      }
      score += (def.value || 0) * 0.01;
      return score;
  }

  public getBestEquipmentPlan(agent: Agent): {
      recommendedSlots: Partial<Record<EquipmentSlot, string>>;
      upgrades: { slot: EquipmentSlot; itemId: string; itemName: string }[];
  } {
      const pool: string[] = [];
      if (agent.equipment) {
          Object.values(agent.equipment).forEach((id) => {
              if (id) pool.push(id);
          });
      }
      (agent.inventory || []).forEach((inv) => {
          const def = ITEM_DEFINITIONS[inv.itemId];
          if (def?.equipSlot) {
              for (let i = 0; i < Math.max(1, inv.quantity); i++) {
                  pool.push(inv.itemId);
              }
          }
      });

      const pickBestForSlot = (slot: EquipmentSlot, predicate?: (def: ItemDefinition) => boolean): string | undefined => {
          let bestId: string | undefined;
          let bestScore = -Infinity;
          const currentId = agent.equipment?.[slot];

          for (const itemId of pool) {
              const def = ITEM_DEFINITIONS[itemId];
              if (!def || def.equipSlot !== slot) continue;
              if (predicate && !predicate(def)) continue;
              const s = this.scoreEquipmentItem(itemId);
              // Slight tie-breaker preference for keeping currently equipped item on exact ties
              const adjusted = s + (itemId === currentId ? 0.001 : 0);
              if (adjusted > bestScore) {
                  bestScore = adjusted;
                  bestId = itemId;
              }
          }
          return bestId;
      };

      const recommendedSlots: Partial<Record<EquipmentSlot, string>> = {};
      (['head', 'amulet', 'body', 'ring', 'legs'] as EquipmentSlot[]).forEach((slot) => {
          const chosen = pickBestForSlot(slot);
          if (chosen) recommendedSlots[slot] = chosen;
      });

      // Compare best 1H + Offhand pair vs best 2H MainHand
      const best1H = pickBestForSlot('mainHand', (d) => !d.isTwoHanded);
      const bestOff = pickBestForSlot('offHand');
      const best2H = pickBestForSlot('mainHand', (d) => Boolean(d.isTwoHanded));

      const pairScore = (best1H ? this.scoreEquipmentItem(best1H) : 0) + (bestOff ? this.scoreEquipmentItem(bestOff) : 0);
      const twoHandScore = best2H ? this.scoreEquipmentItem(best2H) : -Infinity;

      if (twoHandScore > pairScore && best2H) {
          recommendedSlots.mainHand = best2H;
      } else {
          if (best1H) recommendedSlots.mainHand = best1H;
          if (bestOff) recommendedSlots.offHand = bestOff;
      }

      const upgrades: { slot: EquipmentSlot; itemId: string; itemName: string }[] = [];
      const allSlots: EquipmentSlot[] = ['head', 'amulet', 'mainHand', 'body', 'offHand', 'ring', 'legs'];
      allSlots.forEach((slot) => {
          const targetId = recommendedSlots[slot];
          if (targetId && agent.equipment?.[slot] !== targetId) {
              upgrades.push({
                  slot,
                  itemId: targetId,
                  itemName: ITEM_DEFINITIONS[targetId]?.name || targetId,
              });
          }
      });

      return { recommendedSlots, upgrades };
  }

  public categorizeInventory(
    agent: Agent,
    itemsCatalog: Record<string, ItemDefinition> = ITEM_DEFINITIONS
  ): { gear: any[]; consumables: any[]; materials: any[]; lore: any[] } {
      const gear: any[] = [];
      const consumables: any[] = [];
      const materials: any[] = [];
      const lore: any[] = [];
      
      // Add equipped items
      if (agent.equipment) {
        Object.entries(agent.equipment).forEach(([slot, itemId]) => {
          if (itemId) gear.push({ itemId, isEquipped: true, slot: slot as EquipmentSlot, quantity: 1 });
        });
      }
      
      // Add inventory items
      agent.inventory.forEach(item => {
        const def = itemsCatalog[item.itemId] || ITEM_DEFINITIONS[item.itemId];
        if (def) {
            if (def.type === 'LORE' || Boolean(def.loreText) || Boolean(def.loreImage)) {
                lore.push({ ...item, isEquipped: false });
            } else if (def.equipSlot) {
                gear.push({ ...item, isEquipped: false });
            } else if (def.type === 'CONSUMABLE' || def.consumeOnUse || def.teachesSpellId) {
                consumables.push({ ...item, isEquipped: false });
            } else {
                materials.push({ ...item, isEquipped: false });
            }
        }
      });

      return { gear, consumables, materials, lore };
  }

  /**
   * Helper: Add item to agent inventory
   */
  public addItemToAgent(agent: Agent, itemId: string, quantity: number) {
    const def = ITEM_DEFINITIONS[itemId];
    if (!def) {
      console.warn(`EconomyService: Attempted to add unknown item '${itemId}' to agent '${agent.id}'`);
      return;
    }

    const existing = agent.inventory.find(i => i.itemId === itemId);
    
    if (existing && def.stackable) {
      existing.quantity += quantity;
    } else {
      if (def.stackable) {
          agent.inventory.push({ itemId, quantity });
      } else {
          for(let i=0; i<quantity; i++) {
              agent.inventory.push({ itemId, quantity: 1 });
          }
      }
    }
  }

  /**
   * Helper: Remove item from agent inventory
   */
  public removeItemFromAgent(agent: Agent, itemId: string, quantity: number) {
    const existingIndex = agent.inventory.findIndex(i => i.itemId === itemId);
    if (existingIndex > -1) {
      agent.inventory[existingIndex].quantity -= quantity;
      if (agent.inventory[existingIndex].quantity <= 0) {
        agent.inventory.splice(existingIndex, 1);
      }
    }
  }

  /**
   * Merges equipment and rolled custom lootTable drops into inventory to generate a full loot list.
   * Does not modify the agent, returns a new inventory array.
   */
  public getLootableInventory(agent: Agent, rng: () => number = Math.random): InventoryItem[] {
    // Clone base guaranteed inventory
    const loot: InventoryItem[] = JSON.parse(JSON.stringify(agent.inventory || []));

    const mergeItemIntoLoot = (itemId: string, quantity: number) => {
      if (!itemId || quantity <= 0) return;
      const def = ITEM_DEFINITIONS[itemId];
      if (!def) return;
      const existing = loot.find(i => i.itemId === itemId);
      if (existing && def.stackable) {
        existing.quantity += quantity;
      } else {
        loot.push({ itemId, quantity });
      }
    };

    // Roll weighted custom lootTable entries if present on monster template
    if (agent.lootTable && agent.lootTable.length > 0) {
      for (const entry of agent.lootTable) {
        const def = ITEM_DEFINITIONS[entry.itemId];
        if (!def) continue;
        const chance = Math.max(0, Math.min(100, entry.dropChance));
        if (rng() * 100 < chance) {
          const minQ = Math.max(1, Math.floor(entry.minQuantity || 1));
          const maxQ = Math.max(minQ, Math.floor(entry.maxQuantity || minQ));
          const qty = minQ === maxQ ? minQ : minQ + Math.floor(rng() * (maxQ - minQ + 1));
          mergeItemIntoLoot(entry.itemId, qty);
        }
      }
    }

    // Add equipped items
    if (agent.equipment) {
      Object.values(agent.equipment).forEach(itemId => {
        if (itemId) mergeItemIntoLoot(itemId, 1);
      });
    }
    return loot;
  }

  /**
   * Core Trade Execution
   */
  public executeTrade(
    player: Agent,
    merchant: Agent,
    playerOffer: InventoryItem[], 
    merchantOffer: InventoryItem[], 
    goldTransfer: number 
  ): { updatedPlayer: Agent; updatedMerchant: Agent } | null {
    
    if (player.gold < goldTransfer) return null;
    if (merchant.gold < -goldTransfer) return null;

    const p = JSON.parse(JSON.stringify(player)) as Agent;
    const m = JSON.parse(JSON.stringify(merchant)) as Agent;

    p.gold -= goldTransfer;
    m.gold += goldTransfer;

    for (const item of playerOffer) {
      this.removeItemFromAgent(p, item.itemId, item.quantity);
      this.addItemToAgent(m, item.itemId, item.quantity);
    }

    for (const item of merchantOffer) {
      this.removeItemFromAgent(m, item.itemId, item.quantity);
      this.addItemToAgent(p, item.itemId, item.quantity);
    }

    return { updatedPlayer: p, updatedMerchant: m };
  }
}

export const economyService = new EconomyService();
