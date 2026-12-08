import { Agent, Attribute, Attributes, ItemDefinition } from '../types';

export interface StatRoleSummary {
  key: Attribute;
  shortLabel: string;
  name: string;
  primaryRole: string;
  effectsSummary: string;
}

export const STAT_ROLE_SUMMARIES: StatRoleSummary[] = [
  {
    key: 'str',
    shortLabel: 'STR',
    name: 'Strength',
    primaryRole: 'Melee, Stamina & Gathering',
    effectsSummary: 'Boosts heavy/melee hit & damage, Max Stamina, and Resource NPC gather yields.',
  },
  {
    key: 'dex',
    shortLabel: 'DEX',
    name: 'Dexterity',
    primaryRole: 'Evasion, Crit & Finesse',
    effectsSummary: 'Raises AC, widens Critical Hit range, and scales light/ranged weapons.',
  },
  {
    key: 'con',
    shortLabel: 'CON',
    name: 'Constitution',
    primaryRole: 'Vitality & Fortitude',
    effectsSummary: 'Increases Max HP and reduces flat incoming hit damage (Fortitude).',
  },
  {
    key: 'int',
    shortLabel: 'INT',
    name: 'Intelligence',
    primaryRole: 'Arcane & Mana',
    effectsSummary: 'Increases Max Mana and empowers spell hit chance & spell damage.',
  },
  {
    key: 'wis',
    shortLabel: 'WIS',
    name: 'Wisdom',
    primaryRole: 'Restoration & Recovery',
    effectsSummary: 'Boosts healing power, per-turn Mana/Stamina regen, and alchemy success.',
  },
  {
    key: 'cha',
    shortLabel: 'CHA',
    name: 'Charisma',
    primaryRole: 'Resolve & Trade',
    effectsSummary: 'Grants debuff resistance in battle and better merchant haggle & prices.',
  },
];

export const getAttributeMod = (value: number): number => Math.floor((value - 10) / 2);

/**
 * Bonus material quantity yielded from Resource NPCs based on scaling attribute (default STR).
 * Yields +1 bonus material per +2 attribute modifier (14-17 => +1, 18-21 => +2, etc.).
 */
export const getResourceGatherBonus = (statValue: number): number => {
  const mod = getAttributeMod(statValue);
  return mod >= 2 ? Math.floor(mod / 2) : 0;
};

/**
 * Action Points are strictly 1 per turn for every combatant,
 * completely independent of DEX, WIS, or any other attribute.
 */
export const FIXED_ACTIONS_PER_TURN = 1;

/**
 * Builds a strict alternating turn queue between the allied/player side and enemy side,
 * completely independent of DEX or any character attribute.
 */
export const interleaveSideQueues = (allySideIds: string[], enemySideIds: string[]): string[] => {
  const uniqueAllies = Array.from(new Set(allySideIds)).filter(Boolean);
  const uniqueEnemies = Array.from(new Set(enemySideIds)).filter(id => id && !uniqueAllies.includes(id));

  const queue: string[] = [];
  const maxLen = Math.max(uniqueAllies.length, uniqueEnemies.length);
  for (let i = 0; i < maxLen; i++) {
    if (i < uniqueAllies.length) queue.push(uniqueAllies[i]);
    if (i < uniqueEnemies.length) queue.push(uniqueEnemies[i]);
  }
  return queue;
};

export const getCritMinRoll = (dex: number): number => {
  const dexMod = getAttributeMod(dex);
  // 20 (5%) baseline; DEX 14+ -> 19-20 (10%); DEX 18+ -> 18-20 (15%); DEX 22+ -> 17-20 (20%)
  const reduction = dexMod > 0 ? Math.floor(dexMod / 2) : 0;
  return Math.max(17, 20 - reduction);
};

export const getCritChancePercent = (dex: number): number => {
  const minRoll = getCritMinRoll(dex);
  return (21 - minRoll) * 5;
};

export const getFortitudeMitigation = (con: number): number => {
  return Math.max(0, Math.floor((con - 10) / 3));
};

export const getHealingBonus = (wis: number): number => {
  return Math.max(0, getAttributeMod(wis) * 2);
};

export const getTurnManaRegen = (wis: number, maxMana: number): number => {
  if (maxMana <= 0) return 0;
  return Math.max(1, Math.floor(wis / 5));
};

export const getTurnStaminaRegen = (wis: number, maxStamina: number, hpRatio: number): number => {
  if (maxStamina <= 0) return 0;
  const wisBonus = Math.max(0, getAttributeMod(wis));
  const raw = Math.floor(maxStamina * 0.45 * Math.max(0.25, hpRatio)) + wisBonus;
  return Math.max(1, raw);
};

export const getDebuffResistChance = (cha: number): number => {
  const mod = getAttributeMod(cha);
  if (mod <= 0) return 0;
  return Math.min(35, mod * 5);
};

export const getTradeFavorPct = (cha: number): number => {
  const mod = getAttributeMod(cha);
  // +/- 2% per CHA mod point, clamped between -12% and +16%
  return Math.max(-12, Math.min(16, mod * 2));
};

export const getWeaponAttackAttribute = (
  attacker: Pick<Agent, 'stats'>,
  weapon?: ItemDefinition | null
): 'str' | 'dex' => {
  if (!weapon) return 'str';
  if (weapon.attackAttribute === 'dex') return 'dex';
  if (weapon.attackAttribute === 'str') return 'str';

  const isFinesseOrRanged = Boolean(
    weapon.tags?.some((t) => t === 'light' || t === 'dagger' || t === 'bow' || t === 'ranged' || t === 'finesse')
  );
  if (isFinesseOrRanged && attacker.stats.dex > attacker.stats.str) {
    return 'dex';
  }
  return 'str';
};

export const calculateDerivedSummary = (stats: Attributes & { level: number; maxHp: number; maxMana: number; maxStamina: number; ac: number }) => ({
  critChancePct: getCritChancePercent(stats.dex),
  critMinRoll: getCritMinRoll(stats.dex),
  fortitude: getFortitudeMitigation(stats.con),
  healingBonus: getHealingBonus(stats.wis),
  manaRegen: getTurnManaRegen(stats.wis, stats.maxMana),
  debuffResistPct: getDebuffResistChance(stats.cha),
  tradeFavorPct: getTradeFavorPct(stats.cha),
  meleeHitBonus: getAttributeMod(stats.str),
  spellPowerBonus: getAttributeMod(stats.int),
  gatherBonus: getResourceGatherBonus(stats.str),
});

export const STAT_POINTS_PER_LEVEL = 2;

export const getNextLevelXpThreshold = (level: number): number => {
  const safeLevel = Math.max(1, Math.floor(level));
  // Steep progressive leveling curve: Lv1->2: 250, Lv2->3: 525, Lv3->4: 950, Lv4->5: 1525
  return Math.round(250 + (safeLevel - 1) * 200 + (safeLevel - 1) * (safeLevel - 1) * 75);
};

export const processXpAndLevelUps = (
  agent: Agent,
  gainedXp: number
): { updatedAgent: Agent; levelsGained: number; pointsGained: number } => {
  const updated = JSON.parse(JSON.stringify(agent)) as Agent;
  const safeGain = Math.max(0, Math.floor(gainedXp || 0));
  updated.stats.xp = Math.max(0, (updated.stats.xp || 0) + safeGain);
  if (!updated.stats.maxXp || updated.stats.maxXp <= 0) {
    updated.stats.maxXp = getNextLevelXpThreshold(updated.stats.level || 1);
  }

  let levelsGained = 0;
  let pointsGained = 0;

  while (updated.stats.xp >= updated.stats.maxXp) {
    updated.stats.xp -= updated.stats.maxXp;
    updated.stats.level = (updated.stats.level || 1) + 1;
    updated.level = updated.stats.level;
    updated.stats.maxXp = getNextLevelXpThreshold(updated.stats.level);
    updated.stats.unspentStatPoints = (updated.stats.unspentStatPoints || 0) + STAT_POINTS_PER_LEVEL;
    levelsGained += 1;
    pointsGained += STAT_POINTS_PER_LEVEL;
  }

  return { updatedAgent: updated, levelsGained, pointsGained };
};

export const applyStatUpgrade = (
  agent: Agent,
  attribute: Attribute
): { updatedAgent: Agent; applied: boolean } => {
  const available = agent.stats.unspentStatPoints || 0;
  if (available <= 0) {
    return { updatedAgent: agent, applied: false };
  }
  const updated = JSON.parse(JSON.stringify(agent)) as Agent;
  updated.stats[attribute] = (updated.stats[attribute] || 10) + 1;
  updated.stats.unspentStatPoints = available - 1;
  return { updatedAgent: updated, applied: true };
};

export const getStatUpgradePreview = (
  stats: Attributes & { maxMana?: number },
  attribute: Attribute
): string[] => {
  const current = stats[attribute];
  const next = current + 1;
  const curMod = getAttributeMod(current);
  const nextMod = getAttributeMod(next);
  const benefits: string[] = [];

  switch (attribute) {
    case 'str': {
      const curSta = Math.floor(current / 2);
      const nextSta = Math.floor(next / 2);
      if (nextSta > curSta) benefits.push(`+${nextSta - curSta} Max Stamina`);
      if (nextMod > curMod) benefits.push(`+1 Melee Hit & Damage`);
      const curGather = getResourceGatherBonus(current);
      const nextGather = getResourceGatherBonus(next);
      if (nextGather > curGather) benefits.push(`Gather Yield +${curGather} → +${nextGather}`);
      if (benefits.length === 0) benefits.push(`+1 toward next Melee, Stamina & Gather tier`);
      break;
    }
    case 'dex': {
      if (nextMod > curMod) benefits.push(`+1 AC & Finesse Hit/Dmg`);
      const curCrit = getCritChancePercent(current);
      const nextCrit = getCritChancePercent(next);
      if (nextCrit > curCrit) benefits.push(`Crit ${curCrit}% → ${nextCrit}%`);
      if (benefits.length === 0) benefits.push(`+1 toward next AC & Crit tier`);
      break;
    }
    case 'con': {
      benefits.push(`+2 Max HP`);
      const curFort = getFortitudeMitigation(current);
      const nextFort = getFortitudeMitigation(next);
      if (nextFort > curFort) benefits.push(`Fortitude -${curFort} → -${nextFort} dmg`);
      break;
    }
    case 'int': {
      benefits.push(`+2 Max Mana`);
      if (nextMod > curMod) benefits.push(`+1 Spell Hit & Spell Damage`);
      break;
    }
    case 'wis': {
      const curHeal = getHealingBonus(current);
      const nextHeal = getHealingBonus(next);
      if (nextHeal > curHeal) benefits.push(`Heal Bonus +${curHeal} → +${nextHeal}`);
      const curRegen = getTurnManaRegen(current, stats.maxMana || 50);
      const nextRegen = getTurnManaRegen(next, stats.maxMana || 50);
      if (nextRegen > curRegen) benefits.push(`MP Regen +${curRegen}/t → +${nextRegen}/t`);
      benefits.push(`+5% Alchemy Discovery`);
      break;
    }
    case 'cha': {
      const curRes = getDebuffResistChance(current);
      const nextRes = getDebuffResistChance(next);
      if (nextRes > curRes) benefits.push(`Debuff Resist ${curRes}% → ${nextRes}%`);
      const curFavor = getTradeFavorPct(current);
      const nextFavor = getTradeFavorPct(next);
      if (nextFavor > curFavor) benefits.push(`Trade Favor +${curFavor}% → +${nextFavor}%`);
      if (benefits.length === 0) benefits.push(`+1 toward next Resolve & Trade tier`);
      break;
    }
  }

  return benefits;
};
