
import { Agent, InventoryItem, WorldNode, ItemDefinition, EquipmentSlot } from '../types';
import { ITEM_DEFINITIONS } from '../static/itemData';
import { RECIPES } from '../static/recipeData';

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
    const isProducer = node.resources.includes(itemId) || (node.producedItemTypes && node.producedItemTypes.includes(itemDef.type));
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
      sellMultiplier: number
  ): TradeTotals {
      const getPrice = (itemId: string) => this.calculatePrice(itemId, location, agents, nodes);

      const playerValue = Math.floor(playerOffer.reduce((acc, item) => acc + getPrice(item.itemId), 0) * sellMultiplier);
      const merchantValue = Math.floor(merchantOffer.reduce((acc, item) => acc + getPrice(item.itemId), 0) * buyMultiplier);
      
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
   * Merges equipment back into inventory to generate a full loot list.
   * Does not modify the agent, returns a new inventory array.
   */
  public getLootableInventory(agent: Agent): InventoryItem[] {
    // Clone inventory
    const loot: InventoryItem[] = JSON.parse(JSON.stringify(agent.inventory));
    
    // Add equipped items
    if (agent.equipment) {
        Object.values(agent.equipment).forEach(itemId => {
            if (!itemId) return;
            const def = ITEM_DEFINITIONS[itemId];
            if (!def) return; // Skip unknown items

            const existing = loot.find(i => i.itemId === itemId);
            
            if (existing && def.stackable) {
                existing.quantity += 1;
            } else {
                if (def.stackable) {
                    loot.push({ itemId, quantity: 1 });
                } else {
                    loot.push({ itemId, quantity: 1 });
                }
            }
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

  // BFS for Pathfinding
  private getNextStepTowards(startId: string, targetId: string, nodes: Record<string, WorldNode>): string {
     if (startId === targetId) return startId;
     const queue: {id: string, path: string[]}[] = [{ id: startId, path: [] }];
     const visited = new Set<string>();
     visited.add(startId);
     while (queue.length > 0) {
        const current = queue.shift();
        if (!current) break;
        const neighbors = nodes[current.id].neighbors;
        for (const nId of neighbors) {
           if (nId === targetId) return current.path.length > 0 ? current.path[0] : nId;
           if (!visited.has(nId)) {
              visited.add(nId);
              const newPath = [...current.path];
              if (newPath.length === 0) newPath.push(nId);
              queue.push({ id: nId, path: newPath });
           }
        }
     }
     return startId;
  }

  // --- CITY SIMULATION ---
  
  public processCityTurn(cityId: string, agents: Record<string, Agent>, nodes: Record<string, WorldNode>): { updatedCity: Agent, logs: string[] } | null {
      const city = agents[cityId];
      if (!city) return null;
      
      const node = nodes[city.locationId];
      if (!node) return null;

      let updatedCity = JSON.parse(JSON.stringify(city)) as Agent;
      const logs: string[] = [];

      // 1. Natural Resource Generation
      node.resources.forEach(resId => {
          this.addItemToAgent(updatedCity, resId, Math.floor(Math.random() * 10) + 5); 
      });

      // 2. Consumption Sink
      if (node.consumedItemTypes && node.consumedItemTypes.length > 0) {
          updatedCity.inventory.forEach((item: InventoryItem) => {
              const def = ITEM_DEFINITIONS[item.itemId];
              if (def && node.consumedItemTypes!.includes(def.type)) {
                  const consumeChance = def.type === 'CONSUMABLE' ? 0.3 : 0.05; 
                  if (Math.random() < consumeChance) {
                      const amount = Math.ceil(item.quantity * 0.1); // Eat 10%
                      this.removeItemFromAgent(updatedCity, item.itemId, amount);
                  }
              }
          });
      }

      // 3. Economy Cleanup (Decay Excess Cheap Items)
      updatedCity.inventory.forEach(item => {
          const def = ITEM_DEFINITIONS[item.itemId];
          if (def && def.value < 10 && item.quantity > 50) {
              const decay = Math.floor(item.quantity * 0.1);
              if (decay > 0) this.removeItemFromAgent(updatedCity, item.itemId, decay);
          }
      });

      // 4. Industry / Crafting (Including High Tier Chance)
      if (node.producedItemTypes) {
          const rawMaterials = updatedCity.inventory.filter((i: InventoryItem) => {
              const def = ITEM_DEFINITIONS[i.itemId];
              return def && def.type === 'RESOURCE';
          });
          
          if (rawMaterials.length > 0) {
              const material = rawMaterials[Math.floor(Math.random() * rawMaterials.length)];
              
              if (material.quantity > 20) {
                   const potentialProducts = Object.values(ITEM_DEFINITIONS).filter(def => 
                       node.producedItemTypes!.includes(def.type) && def.rarity !== 'legendary'
                   );
                   
                   if (potentialProducts.length > 0) {
                       const product = potentialProducts[Math.floor(Math.random() * potentialProducts.length)];
                       this.removeItemFromAgent(updatedCity, material.itemId, 10);
                       this.addItemToAgent(updatedCity, product.id, 1);
                       logs.push(`${city.name} manufactured ${product.name}.`);
                   }
              }
          }

          // High Tier Production Chance (15% per turn)
          if (Math.random() < 0.15) {
             const rareProducts = Object.values(ITEM_DEFINITIONS).filter(def => 
                node.producedItemTypes!.includes(def.type) && 
                (def.rarity === 'uncommon' || def.rarity === 'rare')
             );

             if (rareProducts.length > 0) {
                 const rare = rareProducts[Math.floor(Math.random() * rareProducts.length)];
                 this.addItemToAgent(updatedCity, rare.id, 1);
                 logs.push(`Rare goods arrived at ${city.name}: ${rare.name}`);
             }
          }
      }

      return { updatedCity, logs };
  }

  // --- MERCHANT AI ---

  public processMerchantTurn(
    merchantId: string,
    agents: Record<string, Agent>,
    nodes: Record<string, WorldNode>
  ): { 
    updatedMerchant: Agent, 
    updatedCity?: Agent, 
    newLocationId: string, 
    logs: string[] 
  } | null {
    
    const merchant = agents[merchantId];
    if (!merchant) return null;

    let updatedMerchant = JSON.parse(JSON.stringify(merchant)) as Agent;
    if (!updatedMerchant.aiState) updatedMerchant.aiState = {};

    const currentNode = nodes[updatedMerchant.locationId];
    const logs: string[] = [];
    let updatedCity: Agent | undefined = undefined;

    // --- ALCHEMIST LOGIC CYCLE ---
    if (updatedMerchant.role === 'ALCHEMIST') {
        
        // 1. Gather Ingredients (Nature Nodes)
        if (currentNode.resources && currentNode.resources.length > 0) {
             currentNode.resources.forEach(resId => {
                 const def = ITEM_DEFINITIONS[resId];
                 // Only gather alchemy-relevant resources (herbs/parts)
                 if (def && def.type === 'RESOURCE') {
                     const gatherAmount = Math.floor(Math.random() * 3) + 1;
                     this.addItemToAgent(updatedMerchant, resId, gatherAmount);
                     logs.push(`${merchant.name} gathered ${gatherAmount}x ${def.name}.`);
                 }
             });
        }

        // 2. Conservative Brewing
        // Only brew if surplus of ingredients exists (keep 3 for sale)
        RECIPES.forEach(recipe => {
            const quantities = recipe.ingredients.map(ingId => {
                const item = updatedMerchant.inventory.find(i => i.itemId === ingId);
                return item ? item.quantity : 0;
            });

            const minQty = Math.min(...quantities);
            const keepThreshold = 3;

            if (minQty > keepThreshold) {
                const availableToCraft = minQty - keepThreshold;
                // Only convert half the surplus to keep stock high, min 1
                const toCraft = Math.max(1, Math.floor(availableToCraft * 0.5));

                recipe.ingredients.forEach(ingId => {
                    this.removeItemFromAgent(updatedMerchant, ingId, toCraft);
                });
                this.addItemToAgent(updatedMerchant, recipe.result, toCraft);
                const resultDef = ITEM_DEFINITIONS[recipe.result];
                if (resultDef) logs.push(`${merchant.name} brewed ${toCraft}x ${resultDef.name}.`);
            }
        });

        // 3. Cycle Movement (Gather vs Sell)
        const potionCount = updatedMerchant.inventory.reduce((acc, i) => {
            const def = ITEM_DEFINITIONS[i.itemId];
            return def && def.type === 'CONSUMABLE' ? acc + i.quantity : acc;
        }, 0);

        if (potionCount > 15) {
            // High stock -> Go to nearest CITY to sell
            const cities = Object.values(nodes).filter(n => n.type === 'CITY');
            if (cities.length > 0) {
                // Find closest
                updatedMerchant.aiState.targetLocationId = cities[0].id; // Simplified closest
            }
        } else if (potionCount < 5) {
            // Low stock -> Go to nearest Nature Node (Dungeon/Village with resources)
            const natureNodes = Object.values(nodes).filter(n => n.resources.length > 0);
            if (natureNodes.length > 0) {
                updatedMerchant.aiState.targetLocationId = natureNodes[Math.floor(Math.random() * natureNodes.length)].id;
            }
        }
    }

    // --- TRADE PHASE (All Merchants) ---
    if (currentNode.type === 'CITY' && currentNode.associatedAgentId) {
       const cityId = currentNode.associatedAgentId;
       const cityAgent = agents[cityId];
       
       if (cityAgent) {
          const itemsToSell: InventoryItem[] = [];
          const itemsToBuy: InventoryItem[] = [];
          let goldBalance = 0;

          // INTELLIGENT SELLING
          updatedMerchant.inventory.forEach(item => {
             const itemDef = ITEM_DEFINITIONS[item.itemId];
             if (!itemDef) return;
             if (updatedMerchant.tradeConfig && !updatedMerchant.tradeConfig.sells.includes(itemDef.type)) return;

             const price = this.calculatePrice(item.itemId, currentNode, agents, nodes);
             
             const isConsumedHere = currentNode.consumedItemTypes?.includes(itemDef.type);
             const isOverstocked = item.quantity > 20 && itemDef.value < 50;
             // Alchemist shouldn't sell ALL ingredients to city, keep logic above handles brewing, 
             // but here we ensure she doesn't dump stock unless overflow.
             
             if (price > itemDef.value * 1.15 || isConsumedHere || isOverstocked) {
                 const amount = isOverstocked ? Math.ceil(item.quantity / 2) : item.quantity;
                 itemsToSell.push({ itemId: item.itemId, quantity: amount });
                 goldBalance -= (price * amount); 
             }
          });

          // INTELLIGENT BUYING
          const cityClone = JSON.parse(JSON.stringify(cityAgent));
          cityClone.inventory.forEach((item: InventoryItem) => {
             const itemDef = ITEM_DEFINITIONS[item.itemId];
             if (!itemDef) return;
             if (updatedMerchant.tradeConfig && !updatedMerchant.tradeConfig.buys.includes(itemDef.type)) return;

             const price = this.calculatePrice(item.itemId, currentNode, agents, nodes);
             const currentStock = updatedMerchant.inventory.find(i => i.itemId === item.itemId)?.quantity || 0;

             if (currentStock > 10 && itemDef.value < 50) return; 

             const isBargain = price < itemDef.value * 0.9;
             const isHighValue = itemDef.value > 100 && updatedMerchant.gold > 1000;
             const isProducerHere = currentNode.producedItemTypes?.includes(itemDef.type);
             
             if (isBargain || (isHighValue && isProducerHere)) {
                let buyQty = 1;
                if (itemDef.stackable) {
                    const maxAfford = Math.floor(updatedMerchant.gold / price);
                    buyQty = Math.min(maxAfford, Math.floor(item.quantity * 0.5), 10);
                }
                
                if (buyQty > 0 && updatedMerchant.gold >= (price * buyQty)) {
                   itemsToBuy.push({ itemId: item.itemId, quantity: buyQty });
                   goldBalance += (price * buyQty);
                }
             }
          });

          if (itemsToSell.length > 0 || itemsToBuy.length > 0) {
             const result = this.executeTrade(cityAgent, updatedMerchant, itemsToBuy, itemsToSell, -goldBalance);
             if (result) {
                updatedCity = result.updatedPlayer;
                updatedMerchant = result.updatedMerchant;
                logs.push(`${merchant.name} traded at ${currentNode.name} (Profit seeking).`);
                
                // If standard merchant, drift; Alchemist has specific target logic above
                if (updatedMerchant.role !== 'ALCHEMIST') {
                    updatedMerchant.aiState.targetLocationId = undefined; 
                }
             }
          }
       }
    }

    // --- MOVEMENT PHASE (Non-Alchemist Random Drift) ---
    if (updatedMerchant.role !== 'ALCHEMIST') {
        if (!updatedMerchant.aiState.targetLocationId || updatedMerchant.aiState.targetLocationId === updatedMerchant.locationId) {
           let bestTargetId = null;
           
           const topItem = updatedMerchant.inventory
               .filter(i => ITEM_DEFINITIONS[i.itemId]) // Filter known items
               .sort((a,b) => 
                   (b.quantity * ITEM_DEFINITIONS[b.itemId].value) - (a.quantity * ITEM_DEFINITIONS[a.itemId].value)
               )[0];

           if (topItem) {
               const topDef = ITEM_DEFINITIONS[topItem.itemId];
               const consumers = Object.values(nodes).filter(n => 
                   n.type === 'CITY' && 
                   n.id !== updatedMerchant.locationId &&
                   n.consumedItemTypes?.includes(topDef.type)
               );
               
               if (consumers.length > 0) {
                   bestTargetId = consumers[Math.floor(Math.random() * consumers.length)].id;
               }
           }

           if (!bestTargetId) {
               const cities = Object.values(nodes).filter(n => n.type === 'CITY' && n.id !== updatedMerchant.locationId);
               if (cities.length > 0) bestTargetId = cities[Math.floor(Math.random() * cities.length)].id;
           }

           if (bestTargetId) updatedMerchant.aiState.targetLocationId = bestTargetId;
           else {
               const neighbors = nodes[updatedMerchant.locationId].neighbors;
               updatedMerchant.aiState.targetLocationId = neighbors[Math.floor(Math.random() * neighbors.length)];
           }
        }
    }

    // Execution of movement for ALL
    const target = updatedMerchant.aiState.targetLocationId;
    let newLocationId = updatedMerchant.locationId;
    if (target) {
       newLocationId = this.getNextStepTowards(updatedMerchant.locationId, target, nodes);
    }

    if (newLocationId !== updatedMerchant.locationId) {
       updatedMerchant.locationId = newLocationId;
       logs.push(`${merchant.name} moved to ${nodes[newLocationId].name}.`);
    }

    return { updatedMerchant, updatedCity, newLocationId, logs };
  }
}

export const economyService = new EconomyService();
