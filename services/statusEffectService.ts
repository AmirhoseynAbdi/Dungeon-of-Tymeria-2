import { ActiveBuff, Agent, CharacterStats, StatusEffectType } from '../types';

export type StatusPolarity = 'buff' | 'debuff';

export type StatusIconKey =
  | 'poison'
  | 'burn'
  | 'weakened'
  | 'stun'
  | 'bleed'
  | 'blind'
  | 'root'
  | 'silence'
  | 'charm'
  | 'knockback'
  | 'regen'
  | 'invisible'
  | 'armor'
  | 'might'
  | 'arcane'
  | 'buff';

export interface PortraitStatusIndicator {
  id: string;
  key: string;
  label: string;
  shortLabel: string;
  sourceName: string;
  polarity: StatusPolarity;
  iconKey: StatusIconKey;
  remainingTurns: number;
  maxTurns: number;
  progressPct: number;
  detail: string;
  statTag?: string;
  badgeBg: string;
  badgeBorder: string;
  badgeText: string;
  barFill: string;
  glowColor: string;
}

interface StatusStyleMeta {
  label: string;
  shortLabel: string;
  polarity: StatusPolarity;
  iconKey: StatusIconKey;
  defaultDetail: string;
  badgeBg: string;
  badgeBorder: string;
  badgeText: string;
  barFill: string;
  glowColor: string;
}

const STATUS_STYLE_MAP: Record<StatusEffectType, StatusStyleMeta> = {
  poison: {
    label: 'Poison',
    shortLabel: 'Psn',
    polarity: 'debuff',
    iconKey: 'poison',
    defaultDetail: '2 Poison DMG / turn',
    badgeBg: 'bg-emerald-950/95',
    badgeBorder: 'border-emerald-500/80',
    badgeText: 'text-emerald-200',
    barFill: 'bg-emerald-400',
    glowColor: 'rgba(16, 185, 129, 0.5)'
  },
  burn: {
    label: 'Burning',
    shortLabel: 'Burn',
    polarity: 'debuff',
    iconKey: 'burn',
    defaultDetail: '3 Fire DMG / turn',
    badgeBg: 'bg-orange-950/95',
    badgeBorder: 'border-orange-500/85',
    badgeText: 'text-orange-200',
    barFill: 'bg-orange-400',
    glowColor: 'rgba(249, 115, 22, 0.55)'
  },
  bleed: {
    label: 'Bleeding',
    shortLabel: 'Bld',
    polarity: 'debuff',
    iconKey: 'bleed',
    defaultDetail: '2 Bleed DMG / turn',
    badgeBg: 'bg-rose-950/95',
    badgeBorder: 'border-rose-500/85',
    badgeText: 'text-rose-200',
    barFill: 'bg-rose-500',
    glowColor: 'rgba(244, 63, 94, 0.55)'
  },
  stun: {
    label: 'Stunned',
    shortLabel: 'Stun',
    polarity: 'debuff',
    iconKey: 'stun',
    defaultDetail: 'Cannot act this turn',
    badgeBg: 'bg-amber-950/95',
    badgeBorder: 'border-amber-400/85',
    badgeText: 'text-amber-200',
    barFill: 'bg-amber-400',
    glowColor: 'rgba(251, 191, 36, 0.55)'
  },
  blind: {
    label: 'Blinded',
    shortLabel: 'Blnd',
    polarity: 'debuff',
    iconKey: 'blind',
    defaultDetail: '-5 Attack Roll',
    badgeBg: 'bg-slate-900/95',
    badgeBorder: 'border-slate-400/80',
    badgeText: 'text-slate-200',
    barFill: 'bg-slate-300',
    glowColor: 'rgba(148, 163, 184, 0.45)'
  },
  root: {
    label: 'Rooted',
    shortLabel: 'Root',
    polarity: 'debuff',
    iconKey: 'root',
    defaultDetail: 'Immobilized by vines',
    badgeBg: 'bg-amber-950/95',
    badgeBorder: 'border-amber-700',
    badgeText: 'text-amber-200',
    barFill: 'bg-amber-600',
    glowColor: 'rgba(180, 83, 9, 0.45)'
  },
  silence: {
    label: 'Silenced',
    shortLabel: 'Mute',
    polarity: 'debuff',
    iconKey: 'silence',
    defaultDetail: 'Spells suppressed',
    badgeBg: 'bg-indigo-950/95',
    badgeBorder: 'border-indigo-400/80',
    badgeText: 'text-indigo-200',
    barFill: 'bg-indigo-400',
    glowColor: 'rgba(129, 140, 248, 0.5)'
  },
  charm: {
    label: 'Charmed',
    shortLabel: 'Chrm',
    polarity: 'debuff',
    iconKey: 'charm',
    defaultDetail: 'Bewitched mind',
    badgeBg: 'bg-pink-950/95',
    badgeBorder: 'border-pink-400/80',
    badgeText: 'text-pink-200',
    barFill: 'bg-pink-400',
    glowColor: 'rgba(244, 114, 182, 0.5)'
  },
  knockback: {
    label: 'Staggered',
    shortLabel: 'Stgr',
    polarity: 'debuff',
    iconKey: 'knockback',
    defaultDetail: 'Off-balance',
    badgeBg: 'bg-stone-900/95',
    badgeBorder: 'border-amber-600/80',
    badgeText: 'text-amber-200',
    barFill: 'bg-amber-500',
    glowColor: 'rgba(217, 119, 6, 0.45)'
  },
  regen: {
    label: 'Regenerating',
    shortLabel: 'Rgn',
    polarity: 'buff',
    iconKey: 'regen',
    defaultDetail: '+3 HP / turn',
    badgeBg: 'bg-emerald-950/95',
    badgeBorder: 'border-emerald-400/85',
    badgeText: 'text-emerald-200',
    barFill: 'bg-emerald-400',
    glowColor: 'rgba(52, 211, 153, 0.5)'
  },
  invisible: {
    label: 'Invisible',
    shortLabel: 'Invis',
    polarity: 'buff',
    iconKey: 'invisible',
    defaultDetail: '50% Attack Evasion',
    badgeBg: 'bg-cyan-950/95',
    badgeBorder: 'border-cyan-400/85',
    badgeText: 'text-cyan-200',
    barFill: 'bg-cyan-400',
    glowColor: 'rgba(34, 211, 238, 0.5)'
  }
};

const STAT_SHORT_LABEL: Record<string, string> = {
  hp: 'HP',
  maxHp: 'MaxHP',
  mana: 'MP',
  maxMana: 'MaxMP',
  stamina: 'STA',
  maxStamina: 'MaxSTA',
  ac: 'AC',
  str: 'STR',
  dex: 'DEX',
  con: 'CON',
  int: 'INT',
  wis: 'WIS',
  cha: 'CHA',
  damage: 'DMG'
};

type RawActiveBuff = ActiveBuff & {
  attribute?: keyof CharacterStats;
  amount?: number;
  specialEffect?: StatusEffectType | string;
  duration?: number;
};

function normalizeBuffEffects(buff: RawActiveBuff): Partial<CharacterStats> {
  const normalized: Partial<CharacterStats> = { ...(buff.effects || {}) };
  if (buff.attribute && typeof buff.amount === 'number' && normalized[buff.attribute] === undefined) {
    // @ts-ignore
    normalized[buff.attribute] = buff.amount;
  }
  return normalized;
}

function normalizeBuffStatuses(buff: RawActiveBuff): StatusEffectType[] {
  const list: StatusEffectType[] = Array.isArray(buff.status) ? [...buff.status] : [];
  if (buff.specialEffect && !list.includes(buff.specialEffect as StatusEffectType)) {
    if (STATUS_STYLE_MAP[buff.specialEffect as StatusEffectType]) {
      list.push(buff.specialEffect as StatusEffectType);
    }
  }
  return list;
}

/**
 * Extracts structured, visual status badges and turn-progress bar data from any Agent's activeBuffs
 * (supporting both DoT/status-flag conditions like Poison/Burning and stat debuffs/buffs like Weakened or Mage Armor).
 */
export function extractPortraitStatusIndicators(
  agent: Pick<Agent, 'activeBuffs'> | undefined | null
): PortraitStatusIndicator[] {
  if (!agent || !Array.isArray(agent.activeBuffs) || agent.activeBuffs.length === 0) {
    return [];
  }

  const indicators: PortraitStatusIndicator[] = [];

  agent.activeBuffs.forEach((raw, idx) => {
    const buff = raw as RawActiveBuff;
    const remainingTurns = Math.max(0, buff.remainingTurns ?? buff.duration ?? 1);
    const maxTurns = Math.max(buff.maxTurns ?? buff.duration ?? 0, remainingTurns, 1);
    const progressPct = Math.max(8, Math.min(100, Math.round((remainingTurns / maxTurns) * 100)));

    const effects = normalizeBuffEffects(buff);
    const statuses = normalizeBuffStatuses(buff);

    const negDeltas: string[] = [];
    const posDeltas: string[] = [];
    let hasAcBuff = false;
    let hasHpHoT = false;
    let hasMightBuff = false;
    let hasArcaneBuff = false;

    Object.entries(effects).forEach(([key, val]) => {
      if (typeof val !== 'number' || val === 0) return;
      const shortKey = STAT_SHORT_LABEL[key] || key.toUpperCase();
      if (val < 0) {
        negDeltas.push(`${val} ${shortKey}`);
      } else {
        posDeltas.push(`+${val} ${shortKey}`);
        if (key === 'ac') hasAcBuff = true;
        if (key === 'hp') hasHpHoT = true;
        if (key === 'str' || key === 'damage' || key === 'dex') hasMightBuff = true;
        if (key === 'int' || key === 'wis' || key === 'mana') hasArcaneBuff = true;
      }
    });

    // 1. Emit explicit Status Effects (Burn, Poison, Stun, Blind, Root, Bleed, Regen, Invisible, etc.)
    statuses.forEach((st) => {
      const meta = STATUS_STYLE_MAP[st];
      if (!meta) return;
      const statNote =
        meta.polarity === 'debuff' && negDeltas.length > 0
          ? negDeltas.join(' · ')
          : meta.polarity === 'buff' && posDeltas.length > 0
            ? posDeltas.join(' · ')
            : undefined;

      indicators.push({
        id: `${buff.id || idx}-${st}`,
        key: st,
        label: meta.label,
        shortLabel: meta.shortLabel,
        sourceName: buff.name || meta.label,
        polarity: meta.polarity,
        iconKey: meta.iconKey,
        remainingTurns,
        maxTurns,
        progressPct,
        detail: `${buff.name || meta.label}: ${meta.defaultDetail}${statNote ? ` (${statNote})` : ''}`,
        statTag: statNote,
        badgeBg: meta.badgeBg,
        badgeBorder: meta.badgeBorder,
        badgeText: meta.badgeText,
        barFill: meta.barFill,
        glowColor: meta.glowColor
      });
    });

    // 2. Emit Weakened / Stat Debuff badge if negative stat modifiers exist (e.g. -2 DEX, -2 CON, Corruption)
    if (negDeltas.length > 0 && (statuses.length === 0 || negDeltas.some(d => !d.includes('HP')))) {
      const isExplicitWeakened =
        buff.name?.toLowerCase().includes('weak') ||
        buff.name?.toLowerCase().includes('corrupt') ||
        buff.name?.toLowerCase().includes('curse') ||
        buff.name?.toLowerCase().includes('frost');

      const label = isExplicitWeakened
        ? buff.name.toLowerCase().includes('weak')
          ? buff.name
          : `Weakened`
        : buff.name || 'Weakened';

      indicators.push({
        id: `${buff.id || idx}-weakened`,
        key: 'weakened',
        label,
        shortLabel: 'Weak',
        sourceName: buff.name || 'Weakened',
        polarity: 'debuff',
        iconKey: 'weakened',
        remainingTurns,
        maxTurns,
        progressPct,
        detail: `${buff.name || 'Weakened'}: ${negDeltas.join(', ')} (${remainingTurns} turns left)`,
        statTag: negDeltas.join(' · '),
        badgeBg: 'bg-purple-950/95',
        badgeBorder: 'border-purple-500/80',
        badgeText: 'text-purple-200',
        barFill: 'bg-purple-400',
        glowColor: 'rgba(168, 85, 247, 0.5)'
      });
    }

    // 3. Emit Buff badge for positive stat / ward buffs (Mage Armor, Shield of Faith, Divine Blessing, etc.)
    if (posDeltas.length > 0 || (statuses.length === 0 && negDeltas.length === 0)) {
      const iconKey: StatusIconKey = hasAcBuff
        ? 'armor'
        : hasHpHoT
          ? 'regen'
          : hasMightBuff
            ? 'might'
            : hasArcaneBuff
              ? 'arcane'
              : 'buff';

      const style = hasAcBuff
        ? {
            badgeBg: 'bg-sky-950/95',
            badgeBorder: 'border-sky-400/85',
            badgeText: 'text-sky-200',
            barFill: 'bg-sky-400',
            glowColor: 'rgba(56, 189, 248, 0.5)'
          }
        : hasHpHoT
          ? {
              badgeBg: 'bg-emerald-950/95',
              badgeBorder: 'border-emerald-400/85',
              badgeText: 'text-emerald-200',
              barFill: 'bg-emerald-400',
              glowColor: 'rgba(52, 211, 153, 0.5)'
            }
          : {
              badgeBg: 'bg-amber-950/95',
              badgeBorder: 'border-amber-400/85',
              badgeText: 'text-amber-200',
              barFill: 'bg-amber-400',
              glowColor: 'rgba(251, 191, 36, 0.5)'
            };

      indicators.push({
        id: `${buff.id || idx}-buff`,
        key: `${buff.sourceId || buff.name || 'buff'}`,
        label: buff.name || 'Blessed',
        shortLabel: hasAcBuff ? 'Ward' : buff.name?.slice(0, 6) || 'Buff',
        sourceName: buff.name || 'Buff',
        polarity: 'buff',
        iconKey,
        remainingTurns,
        maxTurns,
        progressPct,
        detail: `${buff.name || 'Buff'}${posDeltas.length > 0 ? `: ${posDeltas.join(', ')}` : ''} (${remainingTurns} turns left)`,
        statTag: posDeltas.join(' · ') || undefined,
        ...style
      });
    }
  });

  return indicators;
}

export function splitPortraitIndicators(agent: Pick<Agent, 'activeBuffs'> | undefined | null): {
  debuffs: PortraitStatusIndicator[];
  buffs: PortraitStatusIndicator[];
  all: PortraitStatusIndicator[];
} {
  const all = extractPortraitStatusIndicators(agent);
  return {
    debuffs: all.filter(i => i.polarity === 'debuff'),
    buffs: all.filter(i => i.polarity === 'buff'),
    all
  };
}
