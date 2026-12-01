
import {
  Agent,
  AgentAction,
  DamageType,
  VFXType,
  Ability,
  InventoryItem,
  Spell,
  CharacterStats,
  StatusEffectType,
  ItemDefinition,
  FloatingText,
  EnemyPlannedIntent,
  CombatIntentCategory,
} from '../types';
import { ITEM_DEFINITIONS } from '../static/itemData';
import { SPELLS } from '../static/spellData';
import { ABILITIES } from '../static/abilityData';
import { spellService } from './spellService';
import {
  getAttributeMod,
  getCritMinRoll,
  getFortitudeMitigation,
  getWeaponAttackAttribute,
} from './statRules';
import {
  formatRemainingTurnsLabel,
  getAbilityCooldownRemaining,
  getAbilityCooldownTurns,
  isAbilityOnCooldown,
  setAbilityCooldown,
  tickAbilityCooldowns,
} from './abilityCooldownService';

export const GUARD_BUFF_SOURCE_ID = 'tactical_guard_stance';

export const isAgentGuarding = (agent: Agent | undefined): boolean =>
  Boolean(agent?.activeBuffs?.some((b) => b.sourceId === GUARD_BUFF_SOURCE_ID));

export interface CombatRollBreakdown {
  baseDiceRoll: number;
  attributeMod: number;
  bonusDamage: number;
  baseTotal: number;
  isCritical: boolean;
  resisted: boolean;
  weakened: boolean;
  fortitudeBlocked: number;
  guardedReduction?: number;
  finalDamage: number;
  hitD20: number;
  hitMod: number;
  hitTotal: number;
  targetAc: number;
  isMiss: boolean;
}

interface CombatResult {
  hit: boolean;
  damage: number;
  isCritical: boolean;
  logs: string[];
  vfx: VFXType;
  floatingTexts: Record<string, FloatingText[]>;
  rollBreakdown?: CombatRollBreakdown;
}

interface CombatTurnResult {
  updatedPlayer?: Agent;
  updatedOpponents: Record<string, Agent>;
  updatedAllies: Record<string, Agent>;
  logs: string[];
  vfx: VFXType;
  combatStatus: 'CONTINUE' | 'VICTORY' | 'DEFEAT' | 'CITY_FALLEN';
  floatingTexts: Record<string, FloatingText[]>;
  triggerShake: boolean;
  rollBreakdown?: CombatRollBreakdown;
}

class CombatService {
  
  // --- FIXED TURN ORDER PRIORITY (Completely decoupled from DEX or any stat) ---
  public rollInitiative(agent: Agent): number {
      if (agent.type === 'PLAYER') return 2;
      if (agent.type === 'NPC') return 1;
      return 0;
  }

  // --- REQUIREMENT CHECKING ---
  private checkRequirement(agent: Agent, ability: Ability): { allowed: boolean, reason?: string } {
      if (!ability.reqTags || ability.reqTags.length === 0) return { allowed: true };

      const slot = ability.reqSlot || 'mainHand';
      const equippedId = agent.equipment[slot];
      const equippedItem = equippedId ? ITEM_DEFINITIONS[equippedId] : null;

      if (ability.reqTags.includes('none')) {
          if (equippedItem) return { allowed: false, reason: `Requires free ${slot}` };
          return { allowed: true };
      }

      if (!equippedItem) {
          return { allowed: false, reason: `Requires ${ability.reqTags.join(' or ')}` };
      }

      const hasTag = ability.reqTags.some(tag => equippedItem.tags?.includes(tag));
      if (!hasTag) {
          return { allowed: false, reason: `Requires ${ability.reqTags.join(' or ')}` };
      }

      return { allowed: true };
  }

  public getAvailableCombatActions(agent: Agent): AgentAction[] {
    const actions: AgentAction[] = [];

    if (agent.knownAbilities) {
        agent.knownAbilities.forEach(abId => {
            const ability = ABILITIES[abId];
            if (ability) {
                const reqCheck = this.checkRequirement(agent, ability);
                const cooldownTurns = getAbilityCooldownTurns(ability);
                const cooldownRemaining = getAbilityCooldownRemaining(agent, ability.id);
                const onCooldown = cooldownRemaining > 0;
                const disabled = !reqCheck.allowed || onCooldown;
                const disabledReason = !reqCheck.allowed
                    ? reqCheck.reason
                    : onCooldown
                        ? formatRemainingTurnsLabel(cooldownRemaining)
                        : undefined;
                
                actions.push({
                    id: ability.id,
                    name: ability.name,
                    type: 'ability',
                    damage: ability.damage || '',
                    damageType: ability.damageType || 'physical',
                    description: ability.description,
                    costs: { ...ability.costs, concentration: 1 },
                    effects: ability.effects,
                    status: ability.status,
                    disabled,
                    disabledReason,
                    cooldownTurns,
                    cooldownRemaining
                });
            }
        });
    }

    if (agent.equipment.mainHand) {
      const weaponDef = ITEM_DEFINITIONS[agent.equipment.mainHand];
      if (weaponDef && weaponDef.type === 'WEAPON') {
        actions.push({
          id: `atk_main_${weaponDef.id}`,
          name: `Attack (${weaponDef.name})`,
          type: 'attack',
          damage: weaponDef.damageDice || '1d4',
          damageType: weaponDef.damageType || 'physical',
          description: `Strike with ${weaponDef.name}.`,
          sourceItemId: weaponDef.id,
          costs: { concentration: 1 }
        });
      }
    }

    if (agent.knownSpells) {
      agent.knownSpells.forEach(spell => {
        actions.push({
          id: spell.id,
          name: `Cast ${spell.name}`,
          type: 'spell',
          damage: spell.damage || '',
          damageType: spell.damageType || 'force',
          description: spell.description,
          costs: { ...spell.costs, concentration: 1 },
          effects: spell.effects,
          status: spell.status
        });
      });
    }

    agent.inventory.forEach(inv => {
        const def = ITEM_DEFINITIONS[inv.itemId];
        if (def && (def.type === 'CONSUMABLE' || def.consumeOnUse)) {
            actions.push({
                id: `use_${inv.itemId}`,
                name: `Use ${def.name}`,
                type: 'item',
                damage: def.damageDice || '0',
                damageType: def.damageType || 'physical',
                description: def.description,
                sourceItemId: inv.itemId,
                costs: {}
            });
        }
    });

    if (!actions.some((a) => a.type === 'attack')) {
      actions.unshift({
        id: 'unarmed_strike',
        name: 'Unarmed Strike',
        type: 'attack',
        damage: '1d4',
        damageType: 'bludgeoning',
        description: 'Punch or kick.',
        costs: { concentration: 1 }
      });
    }

    return actions;
  }

  public getCombatInventory(agent: Agent): { consumables: any[], gear: any[] } {
      const consumables: any[] = [];
      const gear: any[] = [];
      const processedIds = new Set<string>();

      agent.inventory.forEach(item => {
          const def = ITEM_DEFINITIONS[item.itemId];
          if (!def) return;
          processedIds.add(item.itemId);

          if (def.type === 'CONSUMABLE' || def.consumeOnUse) {
              consumables.push({ item, def, isEquipped: false });
          } else if (def.equipSlot) {
              const isEquipped = Object.values(agent.equipment).includes(item.itemId);
              gear.push({ item, def, isEquipped });
          }
      });

      Object.entries(agent.equipment).forEach(([slot, itemId]) => {
          if (!itemId) return;
          if (processedIds.has(itemId)) {
              const existing = gear.find(g => g.item.itemId === itemId);
              if (existing) existing.isEquipped = true;
          } else {
              const def = ITEM_DEFINITIONS[itemId];
              if (def) {
                  gear.push({ 
                      item: { itemId, quantity: 1 }, 
                      def, 
                      isEquipped: true 
                  });
              }
          }
      });

      return { consumables, gear };
  }

  public createActionFromSelection(
      type: 'SPELL' | 'ABILITY' | 'ATTACK', 
      data: Spell | Ability | AgentAction, 
      targetIds: string[]
  ): AgentAction {
      if (type === 'ATTACK') {
          return { ...(data as AgentAction), targetIds };
      }
      
      const def = data as Spell | Ability;
      return {
          id: def.id,
          name: type === 'SPELL' ? `Cast ${def.name}` : def.name,
          type: type === 'SPELL' ? 'spell' : 'ability',
          damage: def.damage || '0',
          damageType: def.damageType || 'force',
          costs: { ...def.costs, concentration: 1 },
          description: def.description,
          effects: def.effects,
          status: def.status,
          targetIds: targetIds
      };
  }

  public canAfford(agent: Agent, costs?: Partial<CharacterStats>): boolean {
      if (!costs) return true;
      return Object.entries(costs).every(([key, val]) => {
          // @ts-ignore
          return (agent.stats[key] || 0) >= val;
      });
  }

  public determineActionIntent(data: Spell | Ability | AgentAction): 'harm' | 'help' {
      if ((data as AgentAction).type === 'attack') return 'harm';
      if ((data as any).damage && (data as any).damage !== '0') return 'harm';
      const hostileStatus: StatusEffectType[] = ['stun', 'root', 'blind', 'silence', 'charm', 'poison', 'burn', 'knockback', 'bleed'];
      const statusList = (data as AgentAction).status; 
      if (statusList && statusList.length > 0) {
          if (statusList.some((s: StatusEffectType) => hostileStatus.includes(s))) return 'harm';
      }
      const effects = (data as AgentAction).effects;
      if (effects) {
          const hasNegative = Object.values(effects).some((val: any) => (typeof val === 'number' && val < 0));
          if (hasNegative) return 'harm';
          const hasPositive = Object.values(effects).some((val: any) => (typeof val === 'number' && val > 0));
          if (hasPositive) return 'help';
      }
      return 'help'; 
  }

  private rollDice(diceString: string): { total: number, rolls: number[] } {
    if (!diceString || diceString === '0') return { total: 0, rolls: [] };
    const parts = diceString.toLowerCase().split('+').map(p => p.trim());
    let grandTotal = 0;
    const allRolls: number[] = [];
    parts.forEach(part => {
        if (part.includes('d')) {
            const [countStr, dieStr] = part.split('d');
            const count = parseInt(countStr) || 1;
            const die = parseInt(dieStr) || 6;
            for (let i=0; i<count; i++) {
                const r = Math.floor(Math.random() * die) + 1;
                allRolls.push(r);
                grandTotal += r;
            }
        } else {
            const mod = parseInt(part);
            if (!isNaN(mod)) grandTotal += mod;
        }
    });
    return { total: grandTotal, rolls: allRolls };
  }

  private estimateAverageDamage(diceString: string): number {
      if (!diceString || diceString === '0') return 0;
      try {
          const parts = diceString.toLowerCase().split('+').map(p => p.trim());
          let total = 0;
          for (const part of parts) {
              if (part.includes('d')) {
                  const [countStr, faceStr] = part.split('d');
                  const count = parseInt(countStr) || 1;
                  const face = parseInt(faceStr) || 6;
                  total += count * ((face + 1) / 2);
              } else {
                  total += parseInt(part) || 0;
              }
          }
          return total;
      } catch (e) {
          return 0;
      }
  }

  public getDefinition(id: string): Spell | Ability | undefined {
      let spell = Object.values(SPELLS).find(s => s.id === id);
      if (spell) return spell;
      return Object.values(ABILITIES).find(a => a.id === id);
  }

  public getAiDecision(ai: Agent, hostiles: Agent[], friendlies: Agent[]): AgentAction {
      const livingEnemies = hostiles.filter(h => h.stats.hp > 0);
      const livingFriends = friendlies.filter(f => f.stats.hp > 0);
      if (livingEnemies.length === 0) return { id: 'wait', name: 'Wait', type: 'wait', damage: '0', damageType: 'force', costs: { concentration: 1 } };

      const allActions = this.getAvailableCombatActions(ai);
      const scoredActions: { action: AgentAction, score: number }[] = [];

      for (const action of allActions) {
          if (action.disabled) continue; 
          if (!this.canAfford(ai, action.costs)) continue;
          if (action.type === 'item') continue; 

          const intent = this.determineActionIntent(action);
          let score = 0;
          let targetIds: string[] = [];

          if (intent === 'help') {
              let criticalTarget: Agent | null = null;
              let highestUrgency = 0;
              const potentialTargets = [ai, ...livingFriends];
              for (const ally of potentialTargets) {
                  const hpPct = ally.stats.hp / ally.stats.maxHp;
                  let urgency = 0;
                  if (hpPct < 0.3) urgency = 100 + (100 - (hpPct * 100));
                  else if (hpPct < 0.6) urgency = 50 + (60 - (hpPct * 100));
                  if (ally.type === 'PLAYER') urgency *= 1.5;
                  if (urgency > highestUrgency) {
                      highestUrgency = urgency;
                      criticalTarget = ally;
                  }
              }
              const isHeal = action.effects && action.effects.hp && action.effects.hp > 0;
              if (isHeal && criticalTarget && (criticalTarget.stats.hp / Math.max(1, criticalTarget.stats.maxHp)) < 0.5) {
                  score = highestUrgency; 
                  targetIds = [criticalTarget.id];
              } else if (!isHeal) {
                  score = 35; 
                  const randAlly = potentialTargets[Math.floor(Math.random() * potentialTargets.length)];
                  targetIds = [randAlly.id];
              } else {
                  score = 5;
                  targetIds = [ai.id];
              }
              if (ai.behaviorProfile) {
                  const hpPct = (ai.stats.hp / Math.max(1, ai.stats.maxHp)) * 100;
                  if (ai.behaviorProfile.fleeThresholdPct > 0 && hpPct <= ai.behaviorProfile.fleeThresholdPct) {
                      score += 45;
                  }
                  if (ai.behaviorProfile.combatTactic === 'TANK' || ai.behaviorProfile.aggression === 'DEFENSIVE') {
                      score += 30;
                  }
              }
          } else {
              let bestTarget = livingEnemies[0];
              let bestTargetScore = -1;
              for (const enemy of livingEnemies) {
                  let tScore = 0;
                  if (enemy.stats.hp < enemy.stats.maxHp * 0.2) tScore += 50;
                  if (ai.behaviorProfile?.preferWeakestTarget) {
                      tScore += Math.round((1 - enemy.stats.hp / Math.max(1, enemy.stats.maxHp)) * 60);
                  }
                  if (enemy.type === 'PLAYER') tScore += 10;
                  if (tScore > bestTargetScore) {
                      bestTargetScore = tScore;
                      bestTarget = enemy;
                  }
              }
              targetIds = [bestTarget.id];
              score = 40; 
              const def = this.getDefinition(action.id);
              if (def) {
                  if (def.targetType === 'aoe') score += 30; 
                  score += 10; 
              }
              if (action.damage && action.damage !== '0') {
                  const avgDmg = this.estimateAverageDamage(action.damage);
                  score += avgDmg * 2;
              }
              if (action.status && action.status.length > 0) score += 20;
              if (action.effects && Object.values(action.effects).some((val: any) => typeof val === 'number' && val < 0)) {
                  score += 20; 
              }
              if (ai.behaviorProfile) {
                  if (ai.behaviorProfile.preferSpellcasting && action.type === 'spell') score += 30;
                  if (ai.behaviorProfile.combatTactic === 'SPELLCASTER' && action.type === 'spell') score += 35;
                  if (ai.behaviorProfile.combatTactic === 'MELEE_RUSH' && (action.type === 'attack' || action.type === 'ability')) score += 25;
                  if (ai.behaviorProfile.combatTactic === 'DEBUFFER' && ((action.status && action.status.length > 0) || (action.effects && Object.values(action.effects).some((val: any) => Number(val) < 0)))) score += 40;
                  if (ai.behaviorProfile.combatTactic === 'EXECUTIONER' && bestTarget.stats.hp <= bestTarget.stats.maxHp * 0.4) score += 45;
                  if (ai.behaviorProfile.aggression === 'BERSERK') score += 25;
              }
              score += Math.random() * 20;
          }
          if (targetIds.length > 0) {
              action.targetIds = targetIds;
              scoredActions.push({ action, score });
          }
      }

      scoredActions.sort((a, b) => b.score - a.score);
      if (scoredActions.length > 0) {
          const topScore = scoredActions[0].score;
          if (topScore > 80) return scoredActions[0].action;
          const candidates = scoredActions.slice(0, 3);
          return candidates[Math.floor(Math.random() * candidates.length)].action;
      }
      return { id: 'wait', name: 'Wait', type: 'wait', damage: '0', damageType: 'force', costs: { concentration: 1 } };
  }

  public createGuardAction(actor: Agent): AgentAction {
    return {
      id: 'tactical_guard',
      name: 'Guard & Brace',
      type: 'guard',
      damage: '0',
      damageType: 'physical',
      description: 'Raise guard (+4 AC, halve incoming damage, counter-riposte melee hits until next turn).',
      costs: { concentration: 1 },
      targetIds: [actor.id],
    };
  }

  /**
   * Plans and telegraphs an enemy's upcoming action before the player commits their turn,
   * honoring editable behaviorProfile.telegraphStyle and guardThresholdPct settings.
   */
  public planEnemyIntent(
    enemy: Agent,
    hostiles: Agent[],
    friendlies: Agent[],
    roundNumber = 1
  ): EnemyPlannedIntent {
    const livingEnemies = hostiles.filter((h) => h.stats.hp > 0);
    const hpPct = (enemy.stats.hp / Math.max(1, enemy.stats.maxHp)) * 100;
    const guardThreshold =
      enemy.behaviorProfile?.guardThresholdPct ??
      (enemy.behaviorProfile?.combatTactic === 'TANK' ||
      enemy.behaviorProfile?.telegraphStyle === 'WARDEN'
        ? 45
        : enemy.behaviorProfile?.aggression === 'DEFENSIVE'
          ? 35
          : 0);

    // Warden / Tank / Defensive enemies telegraph a Guard stance when wounded or on defensive cadence
    if (
      guardThreshold > 0 &&
      hpPct <= guardThreshold &&
      !isAgentGuarding(enemy) &&
      (roundNumber % 2 === 0 || enemy.behaviorProfile?.telegraphStyle === 'WARDEN')
    ) {
      const guardAction = this.createGuardAction(enemy);
      return {
        enemyId: enemy.id,
        category: 'DEFEND',
        label: 'Iron Guard',
        detail: '+4 AC · Counter Stance',
        targetIds: [enemy.id],
        action: guardAction,
      };
    }

    // Project start-of-turn concentration budget so Round 2+ telegraphs reflect the enemy's actual turn
    const projectedEnemy: Agent = {
      ...enemy,
      stats: {
        ...enemy.stats,
        concentration: Math.max(1, enemy.stats.concentration || 0, enemy.stats.maxConcentration || 1),
      },
    };
    const planned = this.getAiDecision(projectedEnemy, hostiles, friendlies);
    const intentKind = this.determineActionIntent(planned);
    const targetIds =
      planned.targetIds && planned.targetIds.length > 0
        ? planned.targetIds
        : livingEnemies[0]
          ? [livingEnemies[0].id]
          : [];

    // Estimate expected damage cleanly for the telegraph indicator
    let estimatedDamage: number | undefined;
    if (planned.damage && planned.damage !== '0') {
      const weapon = this.resolveWeapon(enemy, planned);
      const attr =
        planned.type === 'spell'
          ? getAttributeMod(enemy.stats.int)
          : getAttributeMod(enemy.stats[getWeaponAttackAttribute(enemy, weapon)]);
      const avg = Math.round(
        this.estimateAverageDamage(planned.damage) + attr + (enemy.stats.damage || 0)
      );
      estimatedDamage = Math.max(1, avg);
    }

    let category: CombatIntentCategory = 'ATTACK';
    let label = planned.name.replace(/^Attack \((.+)\)$/, '$1 Strike');
    let detail = estimatedDamage ? `~${estimatedDamage} dmg` : 'Preparing move';

    if (planned.type === 'guard') {
      category = 'DEFEND';
      label = 'Iron Guard';
      detail = '+4 AC · Counter Stance';
    } else if (intentKind === 'help') {
      const isHeal = Boolean(planned.effects && (planned.effects.hp || 0) > 0);
      category = isHeal ? 'HEAL' : 'DEFEND';
      label = isHeal ? 'Mend Wounds' : planned.name;
      detail = isHeal ? `+${planned.effects?.hp || 8} HP` : 'Protective Ward';
    } else if (planned.status && planned.status.length > 0) {
      category = 'DEBUFF';
      label = planned.name;
      detail = estimatedDamage
        ? `~${estimatedDamage} dmg · ${planned.status[0]}`
        : `Inflicts ${planned.status[0]}`;
    } else if (planned.type === 'spell') {
      category = 'SPELL';
      label = planned.name.replace(/^Cast\s+/i, '');
      detail = estimatedDamage ? `~${estimatedDamage} ${planned.damageType}` : 'Arcane Cast';
    } else if (
      (estimatedDamage && estimatedDamage >= 10) ||
      planned.type === 'ability' ||
      enemy.behaviorProfile?.telegraphStyle === 'HEAVY_HITTER'
    ) {
      category = 'HEAVY_ATTACK';
      label =
        enemy.behaviorProfile?.telegraphStyle === 'HEAVY_HITTER' && planned.type === 'attack'
          ? 'Heavy Cleave'
          : label;
      detail = estimatedDamage ? `~${estimatedDamage} dmg · Heavy` : 'Heavy Blow';
    }

    return {
      enemyId: enemy.id,
      category,
      label,
      detail,
      estimatedDamage,
      targetIds,
      action: { ...planned, targetIds },
    };
  }

  private resolveWeapon(attacker: Agent, action: AgentAction): ItemDefinition | null {
    const weaponId = action.sourceItemId || attacker.equipment?.mainHand;
    return weaponId ? ITEM_DEFINITIONS[weaponId] || null : null;
  }

  public getEstimatedHitChance(attacker: Agent, target: Agent | undefined, action: AgentAction): number {
    if (!target) return 100;
    const intent = this.determineActionIntent(action);
    if (intent === 'help' || attacker.id === target.id || action.id === 'magic_missile') return 100;

    let hitMod = 0;
    if (action.type === 'spell') {
      hitMod = getAttributeMod(attacker.stats.int);
    } else {
      const weapon = this.resolveWeapon(attacker, action);
      const atkAttr = getWeaponAttackAttribute(attacker, weapon);
      hitMod = getAttributeMod(attacker.stats[atkAttr]);
    }
    hitMod += attacker.type === 'PLAYER' ? Math.floor(attacker.level / 2) + 4 : Math.floor(attacker.level / 3) + 1;

    const isBlind = attacker.activeBuffs && attacker.activeBuffs.some(b => b.status?.includes('blind'));
    if (isBlind) hitMod -= 5;

    const critMinRoll = getCritMinRoll(attacker.stats.dex);
    // d20 >= critMinRoll always hits (and crits), d20 === 1 always misses
    const neededRoll = target.stats.ac - hitMod;
    const acWinningFaces = Math.max(1, Math.min(19, 21 - neededRoll));
    const critFaces = 21 - critMinRoll;
    const winningFaces = Math.max(acWinningFaces, critFaces);
    let chance = Math.round((winningFaces / 20) * 100);

    const targetInvisible = target.activeBuffs && target.activeBuffs.some(b => b.status?.includes('invisible'));
    if (targetInvisible) {
      chance = Math.round(chance * 0.5);
    }
    return Math.max(5, Math.min(95, chance));
  }

  private resolveAction(attacker: Agent, target: Agent, action: AgentAction): CombatResult {
    const logs: string[] = [];
    const floatingTexts: Record<string, FloatingText[]> = {};
    let actionVfx: VFXType = null;

    const weapon = this.resolveWeapon(attacker, action);
    const weaponAtkAttr = getWeaponAttackAttribute(attacker, weapon);

    let hitMod = 0;
    if (action.type === 'spell') {
      hitMod = getAttributeMod(attacker.stats.int);
      const spellDef = Object.values(SPELLS).find(s => s.id === action.id);
      if (spellDef && spellDef.vfx) actionVfx = spellDef.vfx;
      else actionVfx = action.damageType === 'fire' ? 'fire' : 'force';
    } else {
        hitMod = getAttributeMod(attacker.stats[weaponAtkAttr]);
        if (action.type === 'ability') {
            const ability = ABILITIES[action.id];
            if (ability && ability.vfx) actionVfx = ability.vfx;
        }
    }

    hitMod += attacker.type === 'PLAYER' ? Math.floor(attacker.level / 2) + 4 : Math.floor(attacker.level / 3) + 1;
    const isBlind = attacker.activeBuffs && attacker.activeBuffs.some(b => b.status?.includes('blind'));
    if (isBlind) {
        hitMod -= 5;
        logs.push(`${attacker.name} attacks wildly (Blind)!`);
    }

    const d20 = Math.floor(Math.random() * 20) + 1;
    let hitRoll = d20 + hitMod;
    const isAutoHit = action.id === 'magic_missile';
    const targetInvisible = target.activeBuffs && target.activeBuffs.some(b => b.status?.includes('invisible'));
    if (targetInvisible && !isAutoHit) {
        if (Math.random() < 0.5) {
            logs.push(`${attacker.name} misses invisible ${target.name}!`);
            if (!floatingTexts[target.id]) floatingTexts[target.id] = [];
            floatingTexts[target.id].push({ id: Math.random().toString(), text: 'EVADED', color: 'text-stone-400' });
            return { hit: false, damage: 0, isCritical: false, logs, vfx: 'miss', floatingTexts };
        }
    }

    const isSelfTarget = attacker.id === target.id;
    const critMinRoll = getCritMinRoll(attacker.stats.dex);
    const isCritical = d20 >= critMinRoll;
    const isMiss = d20 === 1;

    if (!isSelfTarget && !isAutoHit && !isCritical && (isMiss || hitRoll < target.stats.ac)) {
      logs.push(`${attacker.name} used ${action.name} on ${target.name} — Missed (🎲 ${hitRoll} vs AC ${target.stats.ac})!`);
      if (!floatingTexts[target.id]) floatingTexts[target.id] = [];
      floatingTexts[target.id].push({ id: Math.random().toString(), text: 'MISS', color: 'text-stone-400' });
      return {
        hit: false,
        damage: 0,
        isCritical: false,
        logs,
        vfx: 'miss',
        floatingTexts,
        rollBreakdown: {
          baseDiceRoll: 0,
          attributeMod: 0,
          bonusDamage: 0,
          baseTotal: 0,
          isCritical: false,
          resisted: false,
          weakened: false,
          fortitudeBlocked: 0,
          finalDamage: 0,
          hitD20: d20,
          hitMod,
          hitTotal: hitRoll,
          targetAc: target.stats.ac,
          isMiss: true,
        },
      }; 
    }

    let damage = 0;
    let baseDiceRoll = 0;
    let attributeMod = 0;
    let bonusDamage = 0;
    let baseTotal = 0;
    let resisted = false;
    let weakened = false;
    let finalDiceString = action.damage;
    
    if (action.type === 'ability') {
        const abilityDef = ABILITIES[action.id];
        if (abilityDef && abilityDef.weaponDamageMult && abilityDef.weaponDamageMult > 0) {
            const weaponId = attacker.equipment.mainHand;
            const equippedWeapon = weaponId ? ITEM_DEFINITIONS[weaponId] : null;
            if (equippedWeapon && equippedWeapon.damageDice) {
                if (abilityDef.weaponDamageMult === 1) {
                    finalDiceString = `${action.damage}+${equippedWeapon.damageDice}`;
                } else {
                    const wRoll = this.rollDice(equippedWeapon.damageDice);
                    const scaledDmg = Math.floor(wRoll.total * abilityDef.weaponDamageMult);
                    finalDiceString = `${action.damage}+${scaledDmg}`;
                }
            }
        }
    }

    if (finalDiceString && finalDiceString !== '0') {
      const roll = this.rollDice(finalDiceString);
      baseDiceRoll = roll.total;
      attributeMod = action.type === 'spell'
        ? getAttributeMod(attacker.stats.int)
        : getAttributeMod(attacker.stats[weaponAtkAttr]);
      bonusDamage = attacker.stats.damage || 0;
      baseTotal = baseDiceRoll + attributeMod + bonusDamage;
      damage = baseTotal;
      if (isCritical) {
        damage = damage * 2; 
        logs.push(critMinRoll < 20 ? `Critical Hit! (🎲 ${d20} ≥ ${critMinRoll})` : 'Critical Hit!');
      }
    }

    if (action.damageType) {
      if (target.resistances.includes(action.damageType)) {
        resisted = true;
        damage = Math.floor(damage / 2);
        logs.push(`Resisted (${action.damageType})`);
        if (!floatingTexts[target.id]) floatingTexts[target.id] = [];
        floatingTexts[target.id].push({ id: Math.random().toString(), text: 'Resist', color: 'text-blue-300' });
      }
      if (target.weaknesses.includes(action.damageType)) {
        weakened = true;
        damage = damage * 2;
        logs.push(`Weakness (${action.damageType})`);
        if (!floatingTexts[target.id]) floatingTexts[target.id] = [];
        floatingTexts[target.id].push({ id: Math.random().toString(), text: 'Weak!', color: 'text-red-300', isCrit: true });
      }
    }

    // Reworked CON Fortitude mitigation: reduces flat incoming damage (minimum 1 if hit dealt damage)
    let fortitudeBlocked = 0;
    if (damage > 0 && !isSelfTarget) {
      const fortitude = getFortitudeMitigation(target.stats.con);
      if (fortitude > 0) {
        const afterMitigation = Math.max(1, damage - fortitude);
        fortitudeBlocked = damage - afterMitigation;
        damage = afterMitigation;
      }
    }

    // Tactical Guard Stance mitigation: halves incoming damage (min 1)
    let guardedReduction = 0;
    if (damage > 0 && !isSelfTarget && isAgentGuarding(target)) {
      const halved = Math.max(1, Math.floor(damage * 0.5));
      guardedReduction = damage - halved;
      damage = halved;
      if (!floatingTexts[target.id]) floatingTexts[target.id] = [];
      floatingTexts[target.id].push({
        id: Math.random().toString(),
        text: 'GUARDED',
        color: 'text-sky-300',
      });
    }

    damage = Math.max(0, damage);
    if (damage > 0) {
        const critLabel = isCritical ? (critMinRoll < 20 ? `CRIT ${d20}!` : 'NAT 20 CRIT!') : `🎲 ${hitRoll} vs AC ${target.stats.ac}`;
        const fortNote = fortitudeBlocked > 0 ? `, -${fortitudeBlocked} Fortitude` : '';
        const guardNote = guardedReduction > 0 ? `, -${guardedReduction} Guard` : '';
        logs.push(`${attacker.name} struck ${target.name} with ${action.name} for ${damage} dmg (${critLabel}${fortNote}${guardNote}).`);
        if (!floatingTexts[target.id]) floatingTexts[target.id] = [];
        floatingTexts[target.id].push({ 
            id: Math.random().toString(), 
            text: isCritical ? `CRIT -${damage}` : `-${damage}`, 
            color: isCritical ? 'text-amber-300' : 'text-red-400',
            isCrit: isCritical
        });
    } else {
        if (!action.type.includes('wait')) {
            logs.push(`${attacker.name} used ${action.name} on ${target.name}.`);
        }
    }
    if (action.type !== 'spell' && !actionVfx && action.type !== 'item') {
        actionVfx = 'slash';
    }
    return {
      hit: true,
      damage,
      isCritical,
      logs,
      vfx: actionVfx,
      floatingTexts,
      rollBreakdown: {
        baseDiceRoll,
        attributeMod,
        bonusDamage,
        baseTotal,
        isCritical,
        resisted,
        weakened,
        fortitudeBlocked,
        guardedReduction,
        finalDamage: damage,
        hitD20: d20,
        hitMod,
        hitTotal: hitRoll,
        targetAc: target.stats.ac,
        isMiss: false,
      },
    };
  }

  public processTurn(
      actor: Agent, 
      action: AgentAction, 
      opponents: Record<string, Agent>,
      allies: Record<string, Agent>, 
      isPlayerTurn: boolean
  ): CombatTurnResult {
      const logs: string[] = [];
      let updatedActor = JSON.parse(JSON.stringify(actor)) as Agent;
      const updatedOpponents = { ...opponents };
      const updatedAllies = { ...allies };
      let vfx: VFXType = null;
      let floatingTexts: Record<string, FloatingText[]> = {};
      let triggerShake = false;

      if (updatedActor.stats.hp <= 0) {
          return { updatedPlayer: isPlayerTurn ? updatedActor : undefined, updatedOpponents, updatedAllies, logs: [], vfx: null, combatStatus: 'CONTINUE', floatingTexts: {}, triggerShake: false };
      }

      const allParticipants: Record<string, Agent> = { 
          [actor.id]: updatedActor,
          ...updatedOpponents, 
          ...updatedAllies 
      };

      if (isPlayerTurn && action.type === 'ability' && isAbilityOnCooldown(updatedActor, action.id)) {
          const remaining = getAbilityCooldownRemaining(updatedActor, action.id);
          logs.push(`${action.name} is on cooldown (${formatRemainingTurnsLabel(remaining)}).`);
          return { updatedPlayer: updatedActor, updatedOpponents, updatedAllies, logs, vfx: null, combatStatus: 'CONTINUE', floatingTexts: {}, triggerShake: false };
      }

      if (!this.canAfford(updatedActor, action.costs)) {
          if (isPlayerTurn) logs.push("Not enough resources!");
          return { updatedPlayer: isPlayerTurn ? updatedActor : undefined, updatedOpponents, updatedAllies, logs, vfx: null, combatStatus: 'CONTINUE', floatingTexts: {}, triggerShake: false };
      }

      const isStunned = updatedActor.activeBuffs && updatedActor.activeBuffs.some(b => b.status?.includes('stun'));
      if (isStunned) {
          logs.push(`${actor.name} is stunned! Turn skipped.`);
          updatedActor.stats.concentration = 0; 
          if (isPlayerTurn) {
              updatedActor = tickAbilityCooldowns(updatedActor);
          }
          floatingTexts[actor.id] = [{ id: Math.random().toString(), text: 'STUNNED', color: 'text-yellow-400' }];
          return { updatedPlayer: isPlayerTurn ? updatedActor : undefined, updatedOpponents, updatedAllies, logs, vfx: null, combatStatus: 'CONTINUE', floatingTexts, triggerShake: false };
      }

      const targetList: Agent[] = [];
      if (action.targetIds) {
          action.targetIds.forEach(tid => {
              if (allParticipants[tid]) targetList.push(allParticipants[tid]);
          });
      } else {
          const firstOp = Object.values(updatedOpponents).find(a => a.stats.hp > 0);
          if (firstOp) targetList.push(firstOp);
      }

      const isAttack = (action.damage && action.damage !== '0') || action.type === 'attack';
      let primaryBreakdown: CombatRollBreakdown | undefined;
      if (action.type === 'guard') {
          const existingBuffs = (updatedActor.activeBuffs || []).filter(
            (b) => b.sourceId !== GUARD_BUFF_SOURCE_ID
          );
          const alreadyGuarding = isAgentGuarding(updatedActor);
          updatedActor.activeBuffs = [
            ...existingBuffs,
            {
              id: `buff_guard_${Date.now()}`,
              sourceId: GUARD_BUFF_SOURCE_ID,
              name: 'Guarding',
              remainingTurns: 1,
              maxTurns: 1,
              effects: { ac: 4 },
              isDot: false,
            },
          ];
          if (!alreadyGuarding) {
            updatedActor.stats.ac = (updatedActor.stats.ac || 10) + 4;
          }
          vfx = 'shield';
          floatingTexts[updatedActor.id] = [
            { id: Math.random().toString(), text: 'GUARD +4 AC', color: 'text-sky-300' },
          ];
          logs.push(`${updatedActor.name} raises a Guard Stance (+4 AC, halves incoming damage, ready to Riposte).`);
      } else if (isAttack) {
          let atLeastOneHit = false;
          let tempVfx: VFXType = null;
          targetList.forEach((t, idx) => {
              const targetWasGuarding = isAgentGuarding(t);
              const result = this.resolveAction(updatedActor, t, action);
              if (idx === 0 && result.rollBreakdown) {
                primaryBreakdown = result.rollBreakdown;
              }
              logs.push(...result.logs);
              Object.entries(result.floatingTexts).forEach(([id, texts]) => {
                  if (!floatingTexts[id]) floatingTexts[id] = [];
                  floatingTexts[id].push(...texts);
              });
              if (result.hit) {
                  atLeastOneHit = true;
                  t.stats.hp = Math.max(0, t.stats.hp - result.damage);
                  if (result.vfx) tempVfx = result.vfx;
                  if (result.damage > 10 || result.isCritical) triggerShake = true;
              } else {
                  tempVfx = 'miss';
              }

              // Counter-Riposte: if a guarding defender is targeted by a melee/physical strike and survives
              if (
                targetWasGuarding &&
                t.stats.hp > 0 &&
                t.id !== updatedActor.id &&
                (action.type === 'attack' || action.type === 'ability')
              ) {
                const riposteMod = Math.max(
                  getAttributeMod(t.stats.str),
                  getAttributeMod(t.stats.dex),
                  0
                );
                const riposteDmg = Math.max(2, 2 + riposteMod);
                updatedActor.stats.hp = Math.max(0, updatedActor.stats.hp - riposteDmg);
                logs.push(`${t.name} executes a Counter-Riposte against ${updatedActor.name} for ${riposteDmg} dmg!`);
                if (!floatingTexts[updatedActor.id]) floatingTexts[updatedActor.id] = [];
                floatingTexts[updatedActor.id].push({
                  id: Math.random().toString(),
                  text: `RIPOSTE -${riposteDmg}`,
                  color: 'text-amber-300',
                  isCrit: true,
                });
                triggerShake = true;
              }
          });
          if (atLeastOneHit && (action.type === 'spell' || action.type === 'ability')) {
              const def = this.getDefinition(action.id);
              if (def) {
                  if (def.effects || (def.status && def.status.length > 0)) {
                      const castRes = spellService.castSpell(updatedActor, def as Spell, targetList);
                      castRes.updatedTargets.forEach(modT => {
                          if (modT.id === updatedActor.id) updatedActor = modT;
                          else if (updatedOpponents[modT.id]) updatedOpponents[modT.id] = modT;
                          else if (updatedAllies[modT.id]) updatedAllies[modT.id] = modT;
                      });
                      logs.push(...castRes.logs);
                  }
              }
          }
          vfx = tempVfx;
      } else {
          if (action.type === 'spell' || action.type === 'ability') {
              const def = this.getDefinition(action.id);
              if (def) {
                  const castResult = spellService.castSpell(updatedActor, def as Spell, targetList);
                  updatedActor = castResult.updatedCaster;
                  castResult.updatedTargets.forEach(modT => {
                        if (modT.id === updatedActor.id) updatedActor = modT; 
                        else if (updatedOpponents[modT.id]) updatedOpponents[modT.id] = modT;
                        else if (updatedAllies[modT.id]) updatedAllies[modT.id] = modT;
                  });
                  logs.push(...castResult.logs);
                  vfx = castResult.vfx;
                  castResult.updatedTargets.forEach(t => {
                      const oldT = allParticipants[t.id];
                      if (!oldT) return;
                      const hpDiff = t.stats.hp - oldT.stats.hp;
                      if (!floatingTexts[t.id]) floatingTexts[t.id] = [];
                      if (hpDiff > 0) {
                          floatingTexts[t.id].push({ id: Math.random().toString(), text: `+${hpDiff}`, color: 'text-green-400' });
                      } else if (def.effects) {
                          floatingTexts[t.id].push({ id: Math.random().toString(), text: 'BUFF', color: 'text-blue-400' });
                      }
                  });
              }
          } else {
              if (action.type === 'wait') logs.push(`${actor.name} waits.`);
          }
      }
      if (action.costs) {
          Object.entries(action.costs).forEach(([k, v]) => {
              // @ts-ignore
              updatedActor.stats[k] = Math.max(0, (updatedActor.stats[k] || 0) - v);
          });
      }
      if (isPlayerTurn && action.type !== 'item') {
          // Advance existing cooldowns as this turn finishes, then apply the newly used ability's cooldown
          updatedActor = tickAbilityCooldowns(updatedActor);
          if (action.type === 'ability') {
              const abilityDef = ABILITIES[action.id];
              const cooldownTurns = getAbilityCooldownTurns(abilityDef);
              if (cooldownTurns > 0) {
                  updatedActor = setAbilityCooldown(updatedActor, action.id, cooldownTurns);
              }
          }
      }
      let status: 'CONTINUE' | 'VICTORY' | 'DEFEAT' | 'CITY_FALLEN' = 'CONTINUE';
      const areOpponentsDefeated = Object.values(updatedOpponents).every(a => a.stats.hp <= 0);
      if (areOpponentsDefeated || (!isPlayerTurn && updatedActor.stats.hp <= 0 && Object.values(updatedAllies).every(a => a.id === updatedActor.id ? true : a.stats.hp <= 0))) {
          status = 'VICTORY';
      }
      return {
        updatedPlayer: isPlayerTurn ? updatedActor : undefined,
        updatedOpponents,
        updatedAllies: isPlayerTurn ? updatedAllies : { ...updatedAllies, [actor.id]: updatedActor },
        logs,
        vfx,
        combatStatus: status,
        floatingTexts,
        triggerShake,
        rollBreakdown: primaryBreakdown,
      };
  }

  public processPlayerTurn(player: Agent, opponents: Record<string, Agent>, allies: Record<string, Agent>, action: AgentAction): CombatTurnResult {
      return this.processTurn(player, action, opponents, allies, true);
  }

  public processAiTurn(ai: Agent, opponents: Agent[], allies: Agent[], isAlly: boolean, plannedAction?: AgentAction): CombatTurnResult {
      const action = plannedAction || this.getAiDecision(ai, opponents, allies);
      const opMap: Record<string, Agent> = {};
      opponents.forEach(a => opMap[a.id] = a);
      const alMap: Record<string, Agent> = {};
      allies.forEach(a => alMap[a.id] = a);
      const result = this.processTurn(ai, action, opMap, alMap, false);
      const playerInOpponents = opponents.find(a => a.type === 'PLAYER');
      const playerInAllies = allies.find(a => a.type === 'PLAYER');
      const playerRef = playerInOpponents || playerInAllies;
      if (playerRef && playerRef.stats.hp <= 0) {
          result.combatStatus = 'DEFEAT';
      }
      const cityInAllies = allies.find(a => a.type === 'CITY');
      if (cityInAllies && cityInAllies.stats.hp <= 0) {
          result.combatStatus = 'CITY_FALLEN';
      }
      return result;
  }
}

export const combatService = new CombatService();
