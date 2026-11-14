import {
  Agent,
  AgentAction,
  InventoryItem,
  ItemDefinition,
  LootDropEntry,
  MonsterBehaviorProfile
} from '../types';

export type ThreatTier = 'MINION' | 'SKIRMISHER' | 'ELITE' | 'APEX' | 'OVERLORD';

export interface ThreatAssessment {
  score: number;
  tier: ThreatTier;
}

/**
 * Computes a deterministic Threat Rating & Tier for a monster template based on
 * its HP, AC, core attributes, spells, abilities, and elemental affinities.
 */
export function computeMonsterThreatRating(mob: Agent): ThreatAssessment {
  const hpScore = (mob.stats.maxHp || mob.stats.hp || 10) * 0.8;
  const acScore = Math.max(0, (mob.stats.ac || 10) - 10) * 6;
  const statBonus =
    Math.max(0, (mob.stats.str || 10) - 10) * 2 +
    Math.max(0, (mob.stats.dex || 10) - 10) * 2 +
    Math.max(0, (mob.stats.con || 10) - 10) * 1.5 +
    Math.max(0, (mob.stats.int || 10) - 10) * 2;
  const kitBonus =
    (mob.knownSpells?.length || 0) * 10 +
    (mob.knownAbilities?.length || 0) * 8 +
    (mob.resistances?.length || 0) * 5;
  const roleMult = mob.role === 'BOSS' ? 1.35 : mob.role === 'BLIGHT' ? 1.15 : 1;

  const raw = Math.round((hpScore + acScore + statBonus + kitBonus + (mob.level || 1) * 5) * roleMult);

  let tier: ThreatTier = 'MINION';
  if (raw >= 110) tier = 'OVERLORD';
  else if (raw >= 75) tier = 'APEX';
  else if (raw >= 48) tier = 'ELITE';
  else if (raw >= 28) tier = 'SKIRMISHER';

  return { score: raw, tier };
}

/**
 * Rolls a monster's custom `lootTable` entries using `rng` and merges them with any
 * guaranteed items or equipment.
 */
export function rollMonsterLootTable(
  lootTable: LootDropEntry[] | undefined,
  allItems: Record<string, ItemDefinition>,
  rng: () => number = Math.random
): InventoryItem[] {
  if (!lootTable || lootTable.length === 0) return [];

  const dropped: InventoryItem[] = [];

  for (const entry of lootTable) {
    const def = allItems[entry.itemId];
    if (!def) continue;
    const chance = Math.max(0, Math.min(100, entry.dropChance));
    if (rng() * 100 < chance) {
      const minQ = Math.max(1, Math.floor(entry.minQuantity || 1));
      const maxQ = Math.max(minQ, Math.floor(entry.maxQuantity || minQ));
      const qty =
        minQ === maxQ ? minQ : minQ + Math.floor(rng() * (maxQ - minQ + 1));

      const existing = dropped.find(i => i.itemId === entry.itemId);
      if (existing && def.stackable) {
        existing.quantity += qty;
      } else {
        dropped.push({ itemId: entry.itemId, quantity: qty });
      }
    }
  }

  return dropped;
}

/**
 * Calculates a combat action score modifier from a monster's custom `behaviorProfile`
 * so Bestiary behavior settings directly shape enemy combat decisions.
 */
export function evaluateBehaviorActionBonus(
  behavior: MonsterBehaviorProfile | undefined,
  actor: Agent,
  action: AgentAction,
  target: Agent | null,
  isHelpIntent: boolean
): number {
  if (!behavior) return 0;

  let bonus = 0;
  const hpPct = (actor.stats.hp / Math.max(1, actor.stats.maxHp)) * 100;

  // Flee / Defensive threshold check
  if (behavior.fleeThresholdPct > 0 && hpPct <= behavior.fleeThresholdPct) {
    if (isHelpIntent) {
      bonus += 45;
    }
  }

  if (behavior.preferSpellcasting && action.type === 'spell') {
    bonus += 30;
  }

  switch (behavior.combatTactic) {
    case 'SPELLCASTER':
      if (action.type === 'spell') bonus += 35;
      if (action.type === 'attack') bonus -= 10;
      break;
    case 'MELEE_RUSH':
      if (action.type === 'attack' || action.type === 'ability') bonus += 25;
      break;
    case 'DEBUFFER':
      if (action.status && action.status.length > 0) bonus += 40;
      if (
        action.effects &&
        Object.values(action.effects).some(v => Number(v) < 0)
      ) {
        bonus += 35;
      }
      break;
    case 'EXECUTIONER':
      if (target && target.stats.hp <= target.stats.maxHp * 0.4 && !isHelpIntent) {
        bonus += 45;
      }
      break;
    case 'TANK':
      if (isHelpIntent || (action.effects && Number(action.effects.ac) > 0)) {
        bonus += 35;
      }
      break;
    case 'BALANCED':
    default:
      break;
  }

  if (behavior.aggression === 'BERSERK' && !isHelpIntent) {
    bonus += 25;
  } else if (behavior.aggression === 'DEFENSIVE' && isHelpIntent) {
    bonus += 20;
  }

  return bonus;
}
