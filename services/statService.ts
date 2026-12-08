
import { Agent, Attribute, CharacterStats, EquipmentSlot } from '../types';
import { ITEM_DEFINITIONS } from '../static/itemData';
import {
  FIXED_ACTIONS_PER_TURN,
  applyStatUpgrade,
  getAttributeMod,
  getTurnManaRegen,
  getTurnStaminaRegen,
  processXpAndLevelUps,
} from './statRules';

export const statService = {
  /**
   * Calculates Derived Stats (MaxHP, MaxMana, MaxStamina, AC) based on Attributes and Gear.
   * Call this whenever equipment changes, level changes, or attributes change.
   */
  recalculateDerivedStats: (
    agent: Agent,
    itemRegistry: Record<string, { bonuses?: Partial<CharacterStats> }> = ITEM_DEFINITIONS
  ): Agent => {
    const updatedAgent = JSON.parse(JSON.stringify(agent)) as Agent;
    const { stats, equipment } = updatedAgent;

    // 1. Armor Class (AC): Base 10 + DEX Mod + ArmorBonuses
    let armorAc = 0;

    if (equipment) {
        Object.values(equipment).forEach(id => {
             if (id) {
                 const item = itemRegistry[id];
                 if (item && item.bonuses && item.bonuses.ac) armorAc += item.bonuses.ac;
             }
        });
    }

    const dexMod = getAttributeMod(stats.dex);
    updatedAgent.stats.ac = 10 + dexMod + armorAc;

    // 2. Max HP (CON): 20 + (Level * 5) + (CON * 2) + Gear
    let calculatedMaxHp = 20 + (stats.level * 5) + (stats.con * 2);

    if (equipment) {
        Object.values(equipment).forEach(id => {
            if (id) {
                const item = itemRegistry[id];
                if (item?.bonuses?.maxHp) calculatedMaxHp += item.bonuses.maxHp;
            }
        });
    }

    if (updatedAgent.type === 'PLAYER') {
        updatedAgent.stats.maxHp = calculatedMaxHp;
    } else if (updatedAgent.type === 'CITY') {
        updatedAgent.stats.maxHp = Math.max(agent.stats.maxHp || 0, Math.floor(calculatedMaxHp * 1.5));
    } else {
        updatedAgent.stats.maxHp = agent.stats.maxHp > 0 ? agent.stats.maxHp : calculatedMaxHp;
    }

    updatedAgent.stats.hp = Math.min(updatedAgent.stats.hp, updatedAgent.stats.maxHp);

    // 3. Max Mana (INT): 20 + (Level * 3) + (INT * 3) + Gear
    let calculatedMaxMana = 20 + (stats.level * 3) + (stats.int * 3);

    if (equipment) {
        Object.values(equipment).forEach(id => {
            if (id) {
                const item = itemRegistry[id];
                if (item?.bonuses?.maxMana) calculatedMaxMana += item.bonuses.maxMana;
            }
        });
    }

    if (updatedAgent.type === 'PLAYER') {
        updatedAgent.stats.maxMana = calculatedMaxMana;
    } else {
        updatedAgent.stats.maxMana = Math.max(agent.stats.maxMana, calculatedMaxMana * 3);
    }

    updatedAgent.stats.mana = Math.min(updatedAgent.stats.mana, updatedAgent.stats.maxMana);

    // 4. Max Stamina (STR): 6 + floor(STR / 2) + Level + Gear
    let calculatedMaxStamina = 6 + Math.floor(stats.str / 2) + (stats.level || 1);

    if (equipment) {
        Object.values(equipment).forEach(id => {
            if (id) {
                const item = itemRegistry[id];
                if (item?.bonuses?.maxStamina) calculatedMaxStamina += item.bonuses.maxStamina;
            }
        });
    }

    if (updatedAgent.type === 'PLAYER') {
        updatedAgent.stats.maxStamina = calculatedMaxStamina;
    } else {
        updatedAgent.stats.maxStamina = Math.max(agent.stats.maxStamina, calculatedMaxStamina);
    }

    if (updatedAgent.stats.stamina === undefined) updatedAgent.stats.stamina = updatedAgent.stats.maxStamina;
    updatedAgent.stats.stamina = Math.min(updatedAgent.stats.stamina, updatedAgent.stats.maxStamina);

    // 5. Actions Per Turn: Strictly 1 action per turn for every side & combatant (independent of DEX/WIS/any stat)
    updatedAgent.stats.maxConcentration = FIXED_ACTIONS_PER_TURN;
    if (updatedAgent.stats.concentration === undefined) {
        updatedAgent.stats.concentration = FIXED_ACTIONS_PER_TURN;
    } else {
        updatedAgent.stats.concentration = Math.min(updatedAgent.stats.concentration, FIXED_ACTIONS_PER_TURN);
    }

    return updatedAgent;
  },

  /**
   * Helper to get displayable stats with active temporary buffs applied
   */
  getBuffedStats: (agent: Agent): CharacterStats => {
    const buffedStats = { ...agent.stats };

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
   */
  getBaseStats: (agent: Agent): CharacterStats => {
      const base = { ...agent.stats };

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
   * Start Turn: Reset Action Point to 1 and Regenerate Stamina & Mana (powered by WIS)
   */
  startTurn: (agent: Agent): Agent => {
      const updated = JSON.parse(JSON.stringify(agent)) as Agent;

      // 1. Reset Actions Per Turn (strictly 1)
      updated.stats.maxConcentration = FIXED_ACTIONS_PER_TURN;
      updated.stats.concentration = FIXED_ACTIONS_PER_TURN;

      // 2. Regenerate Stamina & Mana based on WIS
      const hpPercent = updated.stats.hp / Math.max(1, updated.stats.maxHp);
      const staminaRegen = getTurnStaminaRegen(updated.stats.wis, updated.stats.maxStamina, hpPercent);
      updated.stats.stamina = Math.min(updated.stats.maxStamina, updated.stats.stamina + staminaRegen);

      const manaRegen = getTurnManaRegen(updated.stats.wis, updated.stats.maxMana);
      updated.stats.mana = Math.min(updated.stats.maxMana, updated.stats.mana + manaRegen);

      return updated;
  },

  /**
   * Grants XP, resolves any level-ups (incrementing unspentStatPoints),
   * recalculates derived stats, and restores vitals on level-up.
   */
  grantXp: (agent: Agent, gainedXp: number): { updatedAgent: Agent; levelsGained: number; pointsGained: number } => {
      const { updatedAgent, levelsGained, pointsGained } = processXpAndLevelUps(agent, gainedXp);
      const recalculated = statService.recalculateDerivedStats(updatedAgent);
      if (levelsGained > 0) {
          recalculated.stats.hp = recalculated.stats.maxHp;
          recalculated.stats.mana = recalculated.stats.maxMana;
          recalculated.stats.stamina = recalculated.stats.maxStamina;
      }
      return { updatedAgent: recalculated, levelsGained, pointsGained };
  },

  /**
   * Spends 1 unspent stat point to increment an attribute (+1) and recalculates derived stats.
   */
  upgradeAttribute: (agent: Agent, attribute: Attribute): { updatedAgent: Agent; applied: boolean } => {
      const { updatedAgent, applied } = applyStatUpgrade(agent, attribute);
      if (!applied) return { updatedAgent: agent, applied: false };
      const prevMaxHp = agent.stats.maxHp;
      const prevMaxMana = agent.stats.maxMana;
      const prevMaxSta = agent.stats.maxStamina;
      const recalculated = statService.recalculateDerivedStats(updatedAgent);
      // Grant the delta gained in max resources to current resources immediately
      if (recalculated.stats.maxHp > prevMaxHp) {
          recalculated.stats.hp = Math.min(recalculated.stats.maxHp, recalculated.stats.hp + (recalculated.stats.maxHp - prevMaxHp));
      }
      if (recalculated.stats.maxMana > prevMaxMana) {
          recalculated.stats.mana = Math.min(recalculated.stats.maxMana, recalculated.stats.mana + (recalculated.stats.maxMana - prevMaxMana));
      }
      if (recalculated.stats.maxStamina > prevMaxSta) {
          recalculated.stats.stamina = Math.min(recalculated.stats.maxStamina, recalculated.stats.stamina + (recalculated.stats.maxStamina - prevMaxSta));
      }
      return { updatedAgent: recalculated, applied: true };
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
