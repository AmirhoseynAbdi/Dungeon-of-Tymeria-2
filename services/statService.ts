
import { Agent, CharacterStats, EquipmentSlot } from '../types';
import { ITEM_DEFINITIONS } from '../static/itemData';

export const statService = {
  /**
   * Calculates Derived Stats (MaxHP, MaxMana, MaxStamina, AC) based on Attributes and Gear.
   * Call this whenever equipment changes, level changes, or attributes change.
   */
  recalculateDerivedStats: (agent: Agent): Agent => {
    const updatedAgent = JSON.parse(JSON.stringify(agent)) as Agent;
    const { stats, equipment } = updatedAgent;

    // 1. Armor Class (AC)
    // Formula: Base 10 + DEX Mod + ArmorBonuses
    let armorAc = 0;

    if (equipment) {
        Object.values(equipment).forEach(id => {
             if (id) {
                 const item = ITEM_DEFINITIONS[id];
                 if (item && item.bonuses && item.bonuses.ac) armorAc += item.bonuses.ac;
             }
        });
    }

    const dexMod = Math.floor((stats.dex - 10) / 2);
    updatedAgent.stats.ac = 10 + dexMod + armorAc;

    // 2. Max HP
    // Player Formula: 18 + (Level * 4) + (CON * 2)
    const baseHpForClass = 18; 
    let calculatedMaxHp = baseHpForClass + (stats.level * 4) + (stats.con * 2);
    
    // Apply Gear MaxHP Bonuses first to calc
    if (equipment) {
        Object.values(equipment).forEach(id => {
            if (id) {
                const item = ITEM_DEFINITIONS[id];
                if (item?.bonuses?.maxHp) calculatedMaxHp += item.bonuses.maxHp;
            }
        });
    }

    if (updatedAgent.type === 'PLAYER') {
        updatedAgent.stats.maxHp = calculatedMaxHp;
    } else if (updatedAgent.type === 'CITY') {
        updatedAgent.stats.maxHp = Math.max(agent.stats.maxHp || 0, Math.floor(calculatedMaxHp * 1.5));
    } else {
        // Respect tuned monster & NPC maxHp rather than inflating early enemies via player HP formula
        updatedAgent.stats.maxHp = agent.stats.maxHp > 0 ? agent.stats.maxHp : calculatedMaxHp;
    }
    
    // Cap current HP
    updatedAgent.stats.hp = Math.min(updatedAgent.stats.hp, updatedAgent.stats.maxHp);


    // 3. Max Mana
    // Formula: Base 20 + (Level * 2) + (INT * 3)
    let calculatedMaxMana = 20 + (stats.level * 2) + (stats.int * 3);

    // Apply Gear MaxMana
    if (equipment) {
        Object.values(equipment).forEach(id => {
            if (id) {
                const item = ITEM_DEFINITIONS[id];
                if (item?.bonuses?.maxMana) calculatedMaxMana += item.bonuses.maxMana;
            }
        });
    }

    if (updatedAgent.type === 'PLAYER') {
        updatedAgent.stats.maxMana = calculatedMaxMana;
    } else {
        // Mobs get a 3x multiplier to base mana so they can cast freely, 
        // OR we use the manual value if it's even higher (e.g. 5000 for Towers)
        updatedAgent.stats.maxMana = Math.max(agent.stats.maxMana, calculatedMaxMana * 3);
    }
    
    updatedAgent.stats.mana = Math.min(updatedAgent.stats.mana, updatedAgent.stats.maxMana);


    // 4. Max Stamina
    // Formula: (STR * 0.5) - Range 1 to 10 usually.
    let calculatedMaxStamina = Math.max(1, Math.floor(stats.str * 0.5));
    
    // Apply Gear MaxStamina
    if (equipment) {
        Object.values(equipment).forEach(id => {
            if (id) {
                const item = ITEM_DEFINITIONS[id];
                // @ts-ignore
                if (item?.bonuses?.maxStamina) calculatedMaxStamina += item.bonuses.maxStamina;
            }
        });
    }
    
    if (updatedAgent.type === 'PLAYER') {
        updatedAgent.stats.maxStamina = calculatedMaxStamina;
    } else {
        // Respect manual Agent Data overrides for bosses/NPCs
        updatedAgent.stats.maxStamina = Math.max(agent.stats.maxStamina, calculatedMaxStamina);
    }
    
    if (updatedAgent.stats.stamina === undefined) updatedAgent.stats.stamina = updatedAgent.stats.maxStamina;
    updatedAgent.stats.stamina = Math.min(updatedAgent.stats.stamina, updatedAgent.stats.maxStamina);

    // 5. Concentration (Action Points)
    // Players start with 3+ AP for snappy combos; Monsters/NPCs keep 1 AP early and 2 AP at elite/boss tier
    if (updatedAgent.type === 'PLAYER') {
        updatedAgent.stats.maxConcentration = Math.max(3, 1 + Math.floor(stats.wis / 5));
    } else if (updatedAgent.role === 'BOSS') {
        updatedAgent.stats.maxConcentration = Math.min(2, Math.max(2, agent.stats.maxConcentration || 2));
    } else {
        const defaultEnemyAp = (updatedAgent.stats.level || 1) >= 5 ? 2 : 1;
        const explicitAp = agent.stats.maxConcentration;
        updatedAgent.stats.maxConcentration = explicitAp && explicitAp >= 1 && explicitAp <= 2 ? explicitAp : defaultEnemyAp;
    }
    if (updatedAgent.stats.concentration === undefined) {
        updatedAgent.stats.concentration = updatedAgent.stats.maxConcentration;
    } else {
        updatedAgent.stats.concentration = Math.min(updatedAgent.stats.concentration, updatedAgent.stats.maxConcentration);
    }

    return updatedAgent;
  },

  /**
   * Helper to get displayable stats with active temporary buffs applied
   */
  getBuffedStats: (agent: Agent): CharacterStats => {
    // Clone current stats (which are already derived maxes)
    const buffedStats = { ...agent.stats };
    
    // Add Active Buffs
    if (agent.activeBuffs && agent.activeBuffs.length > 0) {
        agent.activeBuffs.forEach(buff => {
            if (buff.effects) {
                Object.entries(buff.effects).forEach(([key, val]) => {
                    if (typeof val === 'number') {
                        if (key === 'ac') buffedStats.ac += val;
                        else if (key === 'maxHp') buffedStats.maxHp += val;
                        else if (key === 'maxMana') buffedStats.maxMana += val;
                        else if (key === 'maxStamina') buffedStats.maxStamina = (buffedStats.maxStamina || 0) + val;
                        else if (key in buffedStats) {
                            // @ts-ignore
                            buffedStats[key] += val;
                        }
                    }
                });
            }
        });
    }

    return buffedStats;
  },

  /**
   * Returns the base stats of the agent, subtracting any active temporary buffs.
   * Useful for UI comparison (green/red numbers).
   */
  getBaseStats: (agent: Agent): CharacterStats => {
      const base = { ...agent.stats };
      
      // Revert active buffs to find base
      if (agent.activeBuffs) {
          agent.activeBuffs.forEach(buff => {
              if (!buff.isDot && buff.effects) {
                  Object.entries(buff.effects).forEach(([key, val]) => {
                      if (typeof val === 'number') {
                           // @ts-ignore
                           if (base[key] !== undefined) {
                              // @ts-ignore
                              base[key] -= val;
                           }
                      }
                  });
              }
          });
      }
      return base;
  },

  /**
   * Start Turn: Reset Concentration and Regenerate Stamina
   */
  startTurn: (agent: Agent): Agent => {
      const updated = JSON.parse(JSON.stringify(agent));
      
      // 1. Reset Concentration (AP)
      updated.stats.concentration = updated.stats.maxConcentration;

      // 2. Regenerate Stamina
      // Formula: MaxStamina * 0.5 * (CurrentHP / MaxHP)
      const hpPercent = updated.stats.hp / updated.stats.maxHp;
      const regenAmount = Math.floor(updated.stats.maxStamina * 0.5 * hpPercent);
      
      updated.stats.stamina = Math.min(updated.stats.maxStamina, updated.stats.stamina + regenAmount);

      return updated;
  },

  /**
   * Checks if an equipment slot is blocked (e.g., Offhand blocked by 2H Weapon)
   */
  isSlotBlocked: (agent: Agent, slot: EquipmentSlot): boolean => {
      if (slot !== 'offHand') return false;
      const mainHandId = agent.equipment.mainHand;
      if (!mainHandId) return false;
      const weapon = ITEM_DEFINITIONS[mainHandId];
      return !!(weapon && weapon.isTwoHanded);
  }
};
