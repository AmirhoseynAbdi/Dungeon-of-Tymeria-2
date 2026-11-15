
import { Agent, InventoryItem, WorldNode, ItemDefinition, EquipmentSlot } from '../types';
import { ITEM_DEFINITIONS } from '../static/itemData';
import { RECIPES } from '../static/recipeData';
import { getTradeFavorPct } from './statRules';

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

  public resolveHaggle(totalRoll: number): HaggleResult {
      if (totalRoll >= 15) {
          // SUCCESS: Buy for less, Sell for more
          return {
              success: true,
              buyMultiplier: 0.9, // 10% Discount on buying
              sellMultiplier: 1.1, // 10% Bonus on selling
              message: `Success! (Rolled ${totalRoll})`
          };
      } else {
          // FAILURE: Buy for more, Sell for less
          return {
              success: false,
              buyMultiplier: 1.1, // 10% Markup on buying
              sellMultiplier: 0.9, // 10% Penalty on selling
              message: `Failed... (Rolled ${totalRoll})`
          };
      }
  }

  public filterTradableItems(
      agent: Agent,
      merchantRole: string,
      merchantTradeConfig: Agent['tradeConfig'],
      source: 'player' | 'merchant',
      buyCheck: boolean
  ): InventoryItem[] {
      return agent.inventory.filter(item => {
          const def = ITEM_DEFINITIONS[item.itemId];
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

  public categorizeInventory(agent: Agent): { gear: any[], consumables: any[] } {
      const gear: any[] = [];
      const consumables: any[] = [];
      
      // Add equipped items
      if (agent.equipment) {
        Object.entries(agent.equipment).forEach(([slot, itemId]) => {
          if (itemId) gear.push({ itemId, isEquipped: true, slot: slot as EquipmentSlot, quantity: 1 });
        });
      }
      
      // Add inventory items
      agent.inventory.forEach(item => {
        const def = ITEM_DEFINITIONS[item.itemId];
        if (def) {
            if (def.equipSlot) gear.push({ ...item, isEquipped: false });
            else consumables.push({ ...item, isEquipped: false });
        }
      });

      return { gear, consumables };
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
