
import { ActionDefinition, Agent, WorldNode, ActionOutcome, ActionEffect, InventoryItem } from '../types';
import { ITEM_DEFINITIONS } from '../static/itemData';

export interface ActionResult {
  success: boolean;
  logs: string[];
  updatedPlayer?: Agent;
  updatedTarget?: Agent;
  updatedLocation?: WorldNode; 
  triggerUi?: string; 
  nextActionId?: string; 
}

class ActionService {

  /**
   * Applies a single generic effect to an entity.
   * Includes strict type checking to prevent state corruption (e.g. NaN gold, or pushing numbers to string arrays).
   */
  private applyEffect(entity: any, effect: ActionEffect): any {
      if (!entity) return null;
      let target = JSON.parse(JSON.stringify(entity)); // Deep clone
      
      const path = effect.field.split('.');
      const lastKey = path.pop();
      let current = target;

      // Navigate to the object holding the property
      for (const key of path) {
          if (current[key] === undefined) current[key] = {};
          current = current[key];
      }

      if (!lastKey) return target;

      // --- AUTO-INIT MISSING ARRAYS ---
      // If we are pushing/adding/setting to an array field that is currently undefined, initialize it as array
      if (current[lastKey] === undefined && (effect.op === 'PUSH' || effect.op === 'ADD' || effect.op === 'REMOVE' || (effect.op === 'SET' && lastKey === 'dialogues'))) {
          // Heuristic: If value is object with itemId, it's inventory. Otherwise generic array.
          if (lastKey === 'inventory') current[lastKey] = [];
          else if (lastKey === 'activeBuffs') current[lastKey] = [];
          else if (lastKey === 'questIds') current[lastKey] = [];
          else if (lastKey === 'factions') current[lastKey] = [];
          else if (lastKey === 'dialogues') current[lastKey] = [];
      }

      const currentVal = current[lastKey];

      // --- 0. DIALOGUES ARRAY HANDLING (Silent Narrative State) ---
      if (lastKey === 'dialogues') {
          const existingLines: string[] = Array.isArray(currentVal) ? [...currentVal] : [];
          const incomingLines: string[] = Array.isArray(effect.value)
              ? effect.value.map((v: any) => String(v).trim()).filter(Boolean)
              : typeof effect.value === 'string'
              ? effect.value
                    .split(/[|\n]/)
                    .map((s) => s.trim())
                    .filter(Boolean)
              : [];

          if (effect.op === 'SET') {
              current[lastKey] = incomingLines;
          } else if (effect.op === 'PUSH' || effect.op === 'ADD') {
              incomingLines.forEach((line) => {
                  if (!existingLines.includes(line)) {
                      existingLines.push(line);
                  }
              });
              current[lastKey] = existingLines;
          } else if (effect.op === 'REMOVE') {
              current[lastKey] = existingLines.filter((line) => !incomingLines.includes(line));
          }
          return target;
      }

      // --- 1. INVENTORY HANDLING (Special Object Array) ---
      if (lastKey === 'inventory' && Array.isArray(currentVal)) {
          // Normalize Value: Ensure it's an object { itemId, quantity }
          let itemPayload: InventoryItem | null = null;
          
          if (typeof effect.value === 'string') {
              itemPayload = { itemId: effect.value, quantity: 1 };
          } else if (typeof effect.value === 'object' && effect.value.itemId) {
              itemPayload = { 
                  itemId: effect.value.itemId, 
                  quantity: typeof effect.value.quantity === 'number' ? effect.value.quantity : 1 
              };
          }

          if (!itemPayload) return target; // Invalid payload

          if (effect.op === 'ADD' || effect.op === 'PUSH') {
              const def = ITEM_DEFINITIONS[itemPayload.itemId];
              const existing = currentVal.find((i: any) => i.itemId === itemPayload!.itemId);
              
              if (existing && def?.stackable) {
                  existing.quantity += itemPayload.quantity;
              } else {
                  currentVal.push(itemPayload);
              }
          } 
          else if (effect.op === 'SUB' || effect.op === 'REMOVE') {
              const idx = currentVal.findIndex((i: any) => i.itemId === itemPayload!.itemId);
              if (idx > -1) {
                  currentVal[idx].quantity -= itemPayload.quantity;
                  if (currentVal[idx].quantity <= 0) currentVal.splice(idx, 1);
              }
          }
          return target;
      }

      // --- 2. GENERIC ARRAY HANDLING (Strings/Tags) ---
      if (Array.isArray(currentVal)) {
          // Special Case: Active Buffs
          if (lastKey === 'activeBuffs') {
              if (effect.op === 'PUSH' && typeof effect.value === 'object') {
                  // Validate Buff Object
                  const buff = effect.value;
                  if (buff.duration || buff.attribute || buff.specialEffect) {
                      const duration = buff.duration || 3;
                      const effects = buff.effects || (buff.attribute ? { [buff.attribute]: buff.amount || 0 } : {});
                      const status = buff.status || (buff.specialEffect ? [buff.specialEffect] : []);
                      currentVal.push({
                          ...buff,
                          id: `buff_${Date.now()}_${Math.random()}`,
                          sourceId: buff.sourceId || 'action',
                          name: buff.name || 'Effect',
                          remainingTurns: duration,
                          maxTurns: duration,
                          effects,
                          status,
                          isDot: Boolean(buff.isDot || (effects && (effects.hp !== undefined || effects.mana !== undefined || effects.stamina !== undefined)))
                      });
                  }
              }
              return target;
          }

          // Standard Strings (Factions, Quests)
          const strValue = String(effect.value);
          
          if (effect.op === 'PUSH' || effect.op === 'ADD') {
              if (!currentVal.includes(strValue)) currentVal.push(strValue);
          } else if (effect.op === 'REMOVE') {
              const idx = currentVal.indexOf(strValue);
              if (idx > -1) currentVal.splice(idx, 1);
          }
          return target;
      }

      // --- 3. NUMERIC HANDLING ---
      if (typeof currentVal === 'number') {
          const numValue = Number(effect.value);
          
          // Safety Check: Prevent NaN corruption
          if (isNaN(numValue)) {
              console.warn(`ActionService: Attempted to apply non-number '${effect.value}' to numeric field '${lastKey}'.`);
              return target;
          }

          switch (effect.op) {
              case 'SET':
                  current[lastKey] = numValue;
                  break;
              case 'ADD':
                  current[lastKey] = currentVal + numValue;
                  break;
              case 'SUB':
                  current[lastKey] = currentVal - numValue;
                  break;
          }

          // Bounds Checking
          if (lastKey === 'hp' && current['maxHp']) current[lastKey] = Math.min(current[lastKey], current['maxHp']);
          if (lastKey === 'mana' && current['maxMana']) current[lastKey] = Math.min(current[lastKey], current['maxMana']);
          
          // Floor check for standard resources
          if (['hp', 'mana', 'gold', 'xp', 'stability', 'blightLevel'].includes(lastKey)) {
              current[lastKey] = Math.max(0, current[lastKey]);
          }
          
          // Percentage Caps
          if (lastKey === 'stability' || lastKey === 'blightLevel') {
              current[lastKey] = Math.min(100, current[lastKey]);
          }
      }

      return target;
  }

  private processOutcome(outcome: ActionOutcome, player: Agent, targetAgent: Agent, location?: WorldNode): { player: Agent, target: Agent, location?: WorldNode, logs: string[] } {
      const logs: string[] = [];
      let p = player;
      let t = targetAgent;
      let l = location;

      if (outcome.log) logs.push(outcome.log);

      if (outcome.effects) {
          outcome.effects.forEach(eff => {
              if (eff.target === 'PLAYER') {
                  p = this.applyEffect(p, eff);
              } else if (eff.target === 'TARGET') {
                  t = this.applyEffect(t, eff);
              } else if (eff.target === 'WORLD' && l) {
                  l = this.applyEffect(l, eff);
              }
          });
      }

      // Silent narrative dialogue evolution for the next time the player meets this NPC
      if (Array.isArray(outcome.nextDialogues)) {
          const cleaned = outcome.nextDialogues.map(line => String(line).trim()).filter(Boolean);
          if (cleaned.length > 0 && t) {
              t = {
                  ...JSON.parse(JSON.stringify(t)),
                  dialogues: cleaned,
              };
          }
      }

      return { player: p, target: t, location: l, logs };
  }

  public executeAction(
    action: ActionDefinition, 
    player: Agent, 
    target: Agent,
    location?: WorldNode,
    dieResult?: { roll: number, total: number } // Optional passed result if UI handled the roll
  ): ActionResult {
    
    let result: ActionResult = { success: true, logs: [] };
    let tempPlayer = JSON.parse(JSON.stringify(player)) as Agent;

    // 1. Costs
    if (action.reqGold && tempPlayer.gold < action.reqGold) {
        return { success: false, logs: ["Not enough gold."] };
    }
    const hasExplicitGoldSubInSuccess = Boolean(
        action.success?.effects?.some(
            (e) => e.target === 'PLAYER' && e.field === 'gold' && e.op === 'SUB'
        )
    );
    if (action.reqGold && !hasExplicitGoldSubInSuccess) {
        tempPlayer.gold -= action.reqGold;
        result.logs.push(`Paid ${action.reqGold} gold.`);
    }

    if (action.reqItemId) {
        const hasItem = tempPlayer.inventory.some((i: any) => i.itemId === action.reqItemId);
        if (!hasItem) return { success: false, logs: ["Missing required item."] };
    }

    // 2. Resolve Check
    let activeOutcome: ActionOutcome | undefined;
    let isSuccess = true;

    if (action.isCheck) {
        const dc = action.difficultyClass || 10;
        let total = 0;
        
        if (dieResult) {
            total = dieResult.total;
        } else {
            const attr = action.checkAttribute || 'str';
            // @ts-ignore
            const mod = Math.floor((tempPlayer.stats[attr] - 10) / 2);
            const roll = Math.floor(Math.random() * 20) + 1;
            total = roll + mod;
            result.logs.push(`[${attr.toUpperCase()}] Rolled ${total} (DC ${dc})`);
        }

        if (total >= dc) {
            activeOutcome = action.success;
        } else {
            activeOutcome = action.failure;
            isSuccess = false;
        }
    } else {
        activeOutcome = action.success;
    }

    // 3. Process Outcome
    if (activeOutcome) {
        const outcomeRes = this.processOutcome(activeOutcome, tempPlayer, target, location);
        result.updatedPlayer = outcomeRes.player;
        result.updatedTarget = outcomeRes.target;
        result.updatedLocation = outcomeRes.location;
        result.logs.push(...outcomeRes.logs);
        
        if (activeOutcome.trigger) {
            result.triggerUi = activeOutcome.trigger;
        }
    }

    result.success = isSuccess;
    result.nextActionId = action.nextActionId;

    return result;
  }
}

export const actionService = new ActionService();
