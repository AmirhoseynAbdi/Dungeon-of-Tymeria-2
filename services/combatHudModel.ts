import {
  Ability,
  Agent,
  AgentAction,
  CharacterStats,
  DamageType,
  EnemyPlannedIntent,
  Spell,
} from '../types';
import { ABILITIES } from '../static/abilityData';
import { combatService, isAgentGuarding } from './combatService';
import {
  formatRemainingTurnsLabel,
  getAbilityCooldownRemaining,
  getAbilityCooldownTurns,
} from './abilityCooldownService';

export type HpTier = 'DEFEATED' | 'CRITICAL' | 'BLOODIED' | 'HEALTHY';

export interface HpTierInfo {
  percent: number;
  tier: HpTier;
  label: string;
}

export interface EnemyThreatMeta {
  hpTier: HpTierInfo;
  headline: string | null;
  detail: string | null;
  tone: 'crimson' | 'amber' | 'indigo' | 'emerald' | 'sky';
  isHighThreat: boolean;
  tacticalHint: string | null;
  weaknesses: DamageType[];
  resistances: DamageType[];
}

export interface PlayerVitalState {
  hp: number;
  maxHp: number;
  hpPercent: number;
  hpTier: HpTierInfo;
  isLowHp: boolean;
  mana: number;
  maxMana: number;
  mpPercent: number;
  stamina: number;
  maxStamina: number;
  staPercent: number;
  apCurrent: number;
  apMax: number;
  canSpendAp: boolean;
  isGuarding: boolean;
}

export interface CombatCommandEntry {
  id: string;
  hotkey: number;
  kind: 'ATTACK' | 'ABILITY' | 'SPELL';
  label: string;
  subtitle: string;
  damage: string;
  damageType?: DamageType;
  hitChance?: number;
  targetType: 'single' | 'aoe' | 'self';
  intent: 'harm' | 'help';
  costText: string;
  canAfford: boolean;
  disabled: boolean;
  disabledReason?: string;
  cooldownTurns?: number;
  cooldownRemaining?: number;
  rawAction?: AgentAction;
  rawAbility?: Ability;
  rawSpell?: Spell;
}

export interface CombatCommandSummary {
  primaryAttack: CombatCommandEntry | null;
  attacks: CombatCommandEntry[];
  skills: CombatCommandEntry[];
  spells: CombatCommandEntry[];
  consumables: Array<{ item: { itemId: string; quantity: number }; def: any; isEquipped: boolean }>;
  gear: Array<{ item: { itemId: string; quantity: number }; def: any; isEquipped: boolean }>;
  counts: {
    attacks: number;
    skills: number;
    skillsReady: number;
    spells: number;
    items: number;
  };
}

export const clampPercent = (current: number, max: number): number => {
  if (!Number.isFinite(current) || !Number.isFinite(max) || max <= 0) return 0;
  return Math.max(0, Math.min(100, (current / max) * 100));
};

export const formatActionCost = (costs?: Partial<CharacterStats>): string => {
  if (!costs) return '1 AP';
  const parts = Object.entries(costs)
    .filter(([key, val]) => Number(val) > 0 && key !== 'concentration')
    .map(([key, val]) => {
      if (key === 'mana') return `${val} MP`;
      if (key === 'stamina') return `${val} STA`;
      if (key === 'hp') return `${val} HP`;
      return `${val} ${key.toUpperCase()}`;
    });
  return parts.length > 0 ? parts.join(' · ') : '1 AP';
};

export const getHpTier = (hp: number, maxHp: number): HpTierInfo => {
  const percent = clampPercent(hp, maxHp);
  if (hp <= 0 || percent <= 0) {
    return { percent: 0, tier: 'DEFEATED', label: 'Defeated' };
  }
  if (percent <= 25) {
    return { percent, tier: 'CRITICAL', label: 'Critical' };
  }
  if (percent <= 55) {
    return { percent, tier: 'BLOODIED', label: 'Bloodied' };
  }
  return { percent, tier: 'HEALTHY', label: 'Steady' };
};

export const getEnemyThreatMeta = (
  enemy: Agent,
  plannedIntent?: EnemyPlannedIntent
): EnemyThreatMeta => {
  const hpTier = getHpTier(enemy.stats.hp, enemy.stats.maxHp);
  const weaknesses = Array.isArray(enemy.weaknesses) ? enemy.weaknesses : [];
  const resistances = Array.isArray(enemy.resistances) ? enemy.resistances : [];

  if (!plannedIntent) {
    return {
      hpTier,
      headline: null,
      detail: null,
      tone: 'crimson',
      isHighThreat: false,
      tacticalHint: null,
      weaknesses,
      resistances,
    };
  }

  let tone: EnemyThreatMeta['tone'] = 'crimson';
  let isHighThreat = false;
  let tacticalHint: string | null = null;

  switch (plannedIntent.category) {
    case 'HEAVY_ATTACK':
      tone = 'crimson';
      isHighThreat = true;
      tacticalHint = 'Guard [G] Recommended';
      break;
    case 'ATTACK':
      tone = 'crimson';
      break;
    case 'SPELL':
      tone = 'indigo';
      isHighThreat = true;
      tacticalHint = 'Arcane Threat';
      break;
    case 'DEBUFF':
      tone = 'amber';
      tacticalHint = 'Affliction Incoming';
      break;
    case 'HEAL':
      tone = 'emerald';
      tacticalHint = 'Mending Self';
      break;
    case 'DEFEND':
      tone = 'sky';
      tacticalHint = 'Fortified Stance';
      break;
  }

  return {
    hpTier,
    headline: plannedIntent.label,
    detail: plannedIntent.detail,
    tone,
    isHighThreat,
    tacticalHint,
    weaknesses,
    resistances,
  };
};

export const getPlayerVitalState = (player: Agent): PlayerVitalState => {
  const hp = Math.max(0, Math.round(player.stats.hp));
  const maxHp = Math.max(1, Math.round(player.stats.maxHp));
  const mana = Math.max(0, Math.round(player.stats.mana));
  const maxMana = Math.max(1, Math.round(player.stats.maxMana));
  const stamina = Math.max(0, Math.round(player.stats.stamina));
  const maxStamina = Math.max(1, Math.round(player.stats.maxStamina));
  const apCurrent = Math.max(0, Math.round(player.stats.concentration));
  const apMax = Math.max(1, Math.round(player.stats.maxConcentration || 1));
  const hpTier = getHpTier(hp, maxHp);

  return {
    hp,
    maxHp,
    hpPercent: hpTier.percent,
    hpTier,
    isLowHp: hp > 0 && hpTier.percent <= 35,
    mana,
    maxMana,
    mpPercent: clampPercent(mana, maxMana),
    stamina,
    maxStamina,
    staPercent: clampPercent(stamina, maxStamina),
    apCurrent,
    apMax,
    canSpendAp: apCurrent > 0,
    isGuarding: isAgentGuarding(player),
  };
};

export const cleanAttackLabel = (rawName: string): string =>
  rawName.replace(/^Attack\s*\(/i, '').replace(/\)$/, '').trim() || 'Strike';

export const buildCombatCommandSummary = (
  player: Agent,
  lockedTarget?: Agent
): CombatCommandSummary => {
  const availableActions = combatService.getAvailableCombatActions(player);
  const { consumables, gear } = combatService.getCombatInventory(player);

  const attacks: CombatCommandEntry[] = availableActions
    .filter((a) => a.type === 'attack')
    .map((action, idx) => {
      const canAfford = combatService.canAfford(player, action.costs);
      const hitChance = combatService.getEstimatedHitChance(player, lockedTarget, action);
      return {
        id: action.id,
        hotkey: idx + 1,
        kind: 'ATTACK',
        label: cleanAttackLabel(action.name),
        subtitle: action.description || 'Primary weapon strike',
        damage: action.damage || '1d4',
        damageType: action.damageType,
        hitChance,
        targetType: 'single',
        intent: 'harm',
        costText: formatActionCost(action.costs),
        canAfford,
        disabled: !canAfford || !!action.disabled,
        disabledReason: action.disabledReason || (!canAfford ? 'No AP' : undefined),
        rawAction: action,
      };
    });

  const skills: CombatCommandEntry[] = availableActions
    .filter((a) => a.type === 'ability')
    .reduce<CombatCommandEntry[]>((acc, action) => {
      const ab = ABILITIES[action.id];
      if (!ab) return acc;
      const fullCosts = { ...ab.costs, concentration: 1 };
      const canAfford = combatService.canAfford(player, fullCosts);
      const cooldownTurns = getAbilityCooldownTurns(ab);
      const cooldownRemaining = getAbilityCooldownRemaining(player, ab.id);
      const onCooldown = cooldownRemaining > 0;
      const intent = combatService.determineActionIntent(action);
      const hitChance =
        intent === 'harm'
          ? combatService.getEstimatedHitChance(player, lockedTarget, action)
          : undefined;

      acc.push({
        id: ab.id,
        hotkey: acc.length + 1,
        kind: 'ABILITY',
        label: ab.name,
        subtitle: ab.description,
        damage: ab.damage || '0',
        damageType: ab.damageType,
        hitChance,
        targetType: ab.targetType,
        intent,
        costText: formatActionCost(fullCosts),
        canAfford,
        disabled: !!action.disabled || onCooldown || !canAfford,
        disabledReason: onCooldown
          ? formatRemainingTurnsLabel(cooldownRemaining)
          : action.disabledReason || (!canAfford ? 'Low STA / AP' : undefined),
        cooldownTurns,
        cooldownRemaining,
        rawAction: action,
        rawAbility: ab,
      });
      return acc;
    }, []);

  const spells: CombatCommandEntry[] = (player.knownSpells || []).map((spell, idx) => {
    const fullCosts = { ...spell.costs, concentration: 1 };
    const canAfford = combatService.canAfford(player, fullCosts);
    const intent = combatService.determineActionIntent(spell);
    const hitChance =
      intent === 'harm'
        ? combatService.getEstimatedHitChance(
            player,
            lockedTarget,
            combatService.createActionFromSelection('SPELL', spell, [])
          )
        : undefined;

    return {
      id: spell.id,
      hotkey: idx + 1,
      kind: 'SPELL',
      label: spell.name,
      subtitle: spell.description,
      damage: spell.damage || '0',
      damageType: spell.damageType,
      hitChance,
      targetType: spell.targetType,
      intent,
      costText: formatActionCost(fullCosts),
      canAfford,
      disabled: !canAfford,
      disabledReason: !canAfford ? 'Low Mana / AP' : undefined,
      rawSpell: spell,
    };
  });

  const skillsReady = skills.filter((s) => !(s.cooldownRemaining && s.cooldownRemaining > 0)).length;

  return {
    primaryAttack: attacks[0] || null,
    attacks,
    skills,
    spells,
    consumables,
    gear,
    counts: {
      attacks: attacks.length,
      skills: skills.length,
      skillsReady,
      spells: spells.length,
      items: consumables.length + gear.length,
    },
  };
};
