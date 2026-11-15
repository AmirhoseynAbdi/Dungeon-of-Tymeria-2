
import { Agent, Spell, ActiveBuff, VFXType, CharacterStats, ItemBuff, StatusEffectType } from '../types';
import { getDebuffResistChance, getHealingBonus } from './statRules';

interface CastResult {
  success: boolean;
  updatedCaster: Agent;
  updatedTargets: Agent[]; 
  logs: string[];
  vfx: VFXType;
}

interface TurnResult {
    updatedAgent: Agent;
    logs: string[];
}

const HOSTILE_STATUSES: StatusEffectType[] = [
    'stun', 'root', 'blind', 'silence', 'charm', 'poison', 'burn', 'knockback', 'bleed'
];

class SpellService {

    // --- HELPER: Modify Stats based on Effects ---
    // isRemoval: Inverts the effect (for removing stat buffs)
    public applyStatChanges(agent: Agent, changes: Partial<CharacterStats>, isRemoval: boolean = false): Agent {
        const newAgent = JSON.parse(JSON.stringify(agent)) as Agent;
        const multiplier = isRemoval ? -1 : 1;

        Object.entries(changes).forEach(([key, value]) => {
            if (typeof value === 'number') {
                const val = value * multiplier;
                
                // Specific bounds checking for resources
                if (key === 'hp') {
                    newAgent.stats.hp = Math.min(newAgent.stats.maxHp, newAgent.stats.hp + val);
                } else if (key === 'mana') {
                    newAgent.stats.mana = Math.min(newAgent.stats.maxMana, newAgent.stats.mana + val);
                } else if (key === 'stamina') {
                    newAgent.stats.stamina = Math.min(newAgent.stats.maxStamina, newAgent.stats.stamina + val);
                } else if (key === 'ac') {
                    newAgent.stats.ac += val;
                } else if (key === 'maxHp') {
                    newAgent.stats.maxHp += val;
                } else if (key in newAgent.stats) {
                    // @ts-ignore
                    newAgent.stats[key] += val;
                }
            }
        });

        return newAgent;
    }

    public canCast(agent: Agent, spell: Spell): boolean {
        if (!spell.costs) return true;
        return Object.entries(spell.costs).every(([key, val]) => {
            // @ts-ignore
            return (agent.stats[key] || 0) >= val;
        });
    }

    // --- MAIN ACTION: Cast Spell ---
    public castSpell(
        caster: Agent,
        spell: Spell,
        targetAgents: Agent[] = [],
        rng: () => number = Math.random
    ): CastResult {
        let newCaster = JSON.parse(JSON.stringify(caster)) as Agent;
        
        // Clone all targets
        const newTargets = targetAgents.map(t => {
            if (t.id === newCaster.id) return newCaster; 
            return JSON.parse(JSON.stringify(t)) as Agent;
        });

        const logs: string[] = [];
        
        // 1. Check Costs
        if (!this.canCast(newCaster, spell)) {
            return { success: false, updatedCaster: caster, updatedTargets: targetAgents, logs: ["Not enough resources!"], vfx: null };
        }

        // 2. Consume Costs
        if (spell.costs) {
            Object.entries(spell.costs).forEach(([key, cost]) => {
                const k = key as keyof CharacterStats;
                // @ts-ignore
                newCaster.stats[k] -= cost;
                // Clamp 0 for resources
                if (['hp', 'mana', 'stamina', 'gold'].includes(key)) {
                    // @ts-ignore
                    newCaster.stats[k] = Math.max(0, newCaster.stats[k]);
                }
            });
        }

        // 3. Determine VFX
        let vfxType: VFXType = spell.vfx || 'force';

        // Reworked WIS scaling for healing effects
        const wisHealBonus = getHealingBonus(newCaster.stats.wis);
        const scaledEffects: Partial<CharacterStats> | undefined = spell.effects
            ? {
                ...spell.effects,
                ...(typeof spell.effects.hp === 'number' && spell.effects.hp > 0
                    ? { hp: spell.effects.hp + wisHealBonus }
                    : {})
              }
            : undefined;

        const hasHostileStatus = Boolean(spell.status?.some(s => HOSTILE_STATUSES.includes(s)));
        const hasNegativeStatEffect = Boolean(
            scaledEffects && Object.values(scaledEffects).some(v => typeof v === 'number' && v < 0)
        );
        const isHostileDebuff = hasHostileStatus || hasNegativeStatEffect;

        // 4. APPLY EFFECTS (To Targets)
        newTargets.forEach(actualTarget => {
            // Reworked CHA Resolve: Target can resist incoming hostile debuffs/status effects
            if (isHostileDebuff && actualTarget.id !== newCaster.id) {
                const resistPct = getDebuffResistChance(actualTarget.stats.cha);
                if (resistPct > 0 && rng() * 100 < resistPct) {
                    logs.push(`${actualTarget.name} resisted ${spell.name} debuff (${resistPct}% CHA Resolve)!`);
                    return;
                }
            }

            // A. Duration Effects (Buffs / DoTs)
            if (spell.duration > 0 && (scaledEffects || spell.status)) {
                const isDot = scaledEffects ? Object.keys(scaledEffects).some(k => ['hp', 'mana', 'stamina'].includes(k)) : false;

                const newBuff: ActiveBuff = {
                    id: Math.random().toString(36).substr(2, 9),
                    sourceId: spell.id,
                    name: spell.name,
                    remainingTurns: spell.duration,
                    maxTurns: spell.duration,
                    effects: scaledEffects || {},
                    status: spell.status || [],
                    isDot: isDot
                };
                
                actualTarget.activeBuffs.push(newBuff);
                
                if (!isDot && scaledEffects) {
                    const buffedTarget = this.applyStatChanges(actualTarget, scaledEffects, false);
                    Object.assign(actualTarget, buffedTarget);
                }

                logs.push(`${actualTarget.name} is affected by ${spell.name} (${spell.duration} turns).`);
            }
            // B. Instant Effects (Duration 0)
            else if (spell.duration === 0 && scaledEffects) {
                const changedTarget = this.applyStatChanges(actualTarget, scaledEffects, false);
                if (scaledEffects.hp) {
                    const diff = changedTarget.stats.hp - actualTarget.stats.hp;
                    if (diff > 0) logs.push(`${actualTarget.name} healed for ${diff} HP.`);
                    if (diff < 0) logs.push(`${actualTarget.name} takes ${Math.abs(diff)} damage.`);
                }
                if (scaledEffects.mana && scaledEffects.mana > 0) logs.push(`${actualTarget.name} recovered mana.`);
                if (scaledEffects.stamina && scaledEffects.stamina > 0) logs.push(`${actualTarget.name} recovered stamina.`);
                
                Object.assign(actualTarget, changedTarget);
            }
        });

        // 5. Generic Log
        if (targetAgents.length === 0 && spell.targetType !== 'single') {
             logs.push(`You cast ${spell.name}, but it affected no one.`);
        } 

        const finalTargets = newTargets.filter(t => t.id !== newCaster.id);

        return {
            success: true,
            updatedCaster: newCaster,
            updatedTargets: finalTargets,
            logs,
            vfx: vfxType
        };
    }

    // --- TURN PROCESSING ---
    public processTurnBuffs(agent: Agent): TurnResult {
        let newAgent = JSON.parse(JSON.stringify(agent)) as Agent;
        const logs: string[] = [];

        if (newAgent.activeBuffs.length > 0) {
            const remainingBuffs: ActiveBuff[] = [];

            newAgent.activeBuffs.forEach(buff => {
                // 1. Process Explicit Resource Effects (DoT/HoT defined in JSON)
                if (buff.isDot && buff.effects) {
                    newAgent = this.applyStatChanges(newAgent, buff.effects, false);
                    if (buff.effects.hp && buff.effects.hp < 0) logs.push(`${newAgent.name} takes ${Math.abs(buff.effects.hp)} damage from ${buff.name}.`);
                    if (buff.effects.hp && buff.effects.hp > 0) logs.push(`${newAgent.name} regenerates ${buff.effects.hp} HP from ${buff.name}.`);
                }

                // 2. Process Status Effects (Intrinsic Mechanics)
                if (buff.status && buff.status.length > 0) {
                    // Burn: 3 Fire Damage per turn
                    if (buff.status.includes('burn')) {
                        const dmg = 3;
                        newAgent.stats.hp = Math.max(0, newAgent.stats.hp - dmg);
                        logs.push(`${newAgent.name} burns for ${dmg} damage.`);
                    }
                    // Poison: 2 Poison Damage per turn
                    if (buff.status.includes('poison')) {
                        const dmg = 2;
                        newAgent.stats.hp = Math.max(0, newAgent.stats.hp - dmg);
                        logs.push(`${newAgent.name} suffers ${dmg} poison damage.`);
                    }
                    // Bleed: 2 Physical Damage per turn
                    if (buff.status.includes('bleed')) {
                        const dmg = 2;
                        newAgent.stats.hp = Math.max(0, newAgent.stats.hp - dmg);
                        logs.push(`${newAgent.name} bleeds for ${dmg} damage.`);
                    }
                    // Regen: Heal 3 HP per turn
                    if (buff.status.includes('regen')) {
                        const heal = 3;
                        if (newAgent.stats.hp < newAgent.stats.maxHp) {
                            newAgent.stats.hp = Math.min(newAgent.stats.maxHp, newAgent.stats.hp + heal);
                            logs.push(`${newAgent.name} regenerates ${heal} HP.`);
                        }
                    }
                }

                buff.remainingTurns -= 1;
                
                if (buff.remainingTurns <= 0) {
                    logs.push(`Effect of ${buff.name} has expired.`);
                    // If it was a Stat Buff (not DoT), revert changes
                    if (!buff.isDot && buff.effects) {
                        newAgent = this.applyStatChanges(newAgent, buff.effects, true); // True = remove
                    }
                } else {
                    remainingBuffs.push(buff);
                }
            });
            
            newAgent.activeBuffs = remainingBuffs;
        }

        return { updatedAgent: newAgent, logs };
    }

    // Legacy support wrapper for ItemBuffs to generic ActiveBuffs
    public applyBuff(agent: Agent, buff: ItemBuff, sourceName: string, sourceId: string): Agent {
        let newAgent = JSON.parse(JSON.stringify(agent)) as Agent;
        
        const effects: Partial<CharacterStats> = {};
        if (buff.attribute) {
            // @ts-ignore
            effects[buff.attribute] = buff.amount || 0;
        }

        const isDot = ['hp', 'mana', 'stamina'].includes(buff.attribute || '');
        const status = buff.specialEffect ? [buff.specialEffect as any] : [];

        const newActiveBuff: ActiveBuff = {
            id: Math.random().toString(36).substr(2, 9),
            sourceId,
            name: sourceName,
            remainingTurns: buff.duration,
            maxTurns: buff.duration,
            effects,
            status,
            isDot
        };

        newAgent.activeBuffs.push(newActiveBuff);
        
        // Immediate apply if stat buff
        if (!isDot) {
            newAgent = this.applyStatChanges(newAgent, effects, false);
        }
        
        return newAgent;
    }
}

export const spellService = new SpellService();
