import { Agent, ItemDefinition, OutcomeDisplayMode, SkillCheckOutcomeTier } from '../types';
import { ITEM_DEFINITIONS } from '../static/itemData';
import { getCustomNpcVariables, normalizeAgentVariables } from './variableEngine';

export interface EncounterGainEntry {
  id: string;
  kind:
    | 'item_gain'
    | 'item_loss'
    | 'gold'
    | 'xp'
    | 'hp'
    | 'mana'
    | 'stamina'
    | 'level'
    | 'stat'
    | 'relation'
    | 'variable';
  label: string;
  amountText: string;
  isPositive: boolean;
  icon?: string;
}

export interface EncounterOutcomeReport {
  id: string;
  agentId: string;
  agentName: string;
  agentIcon: string;
  actionLabel: string;
  headline: string;
  narrativeMessages: string[];
  rollSummary?: string;
  outcomeTitle?: string;
  outcomeTier?: SkillCheckOutcomeTier;
  outcomeDisplayMode: OutcomeDisplayMode;
  customOutcomeText?: string;
  customOutcomeLines?: string[];
  gains: EncounterGainEntry[];
  success: boolean;
}

export function parseCustomOutcomeLines(raw?: string): string[] {
  if (!raw) return [];
  return raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

export interface MarqueeMetrics {
  isOverflowing: boolean;
  overflowPx: number;
  shiftPx: number;
  durationSec: number;
}

export function computeMarqueeMetrics(
  contentWidth: number,
  viewportWidth: number
): MarqueeMetrics {
  const safeContent = Number.isFinite(contentWidth) ? Math.max(0, contentWidth) : 0;
  const safeViewport = Number.isFinite(viewportWidth) ? Math.max(0, viewportWidth) : 0;
  if (safeViewport <= 0) {
    return { isOverflowing: false, overflowPx: 0, shiftPx: 0, durationSec: 0 };
  }
  const overflowPx = Math.ceil(safeContent - safeViewport);
  if (overflowPx <= 2) {
    return { isOverflowing: false, overflowPx: 0, shiftPx: 0, durationSec: 0 };
  }
  const shiftPx = -(overflowPx + 10);
  const durationSec = Math.max(4, Math.min(14, Number((2.4 + overflowPx / 28).toFixed(2))));
  return { isOverflowing: true, overflowPx, shiftPx, durationSec };
}

export function computeTargetVariableGains(
  beforeTarget?: Agent,
  afterTarget?: Agent
): EncounterGainEntry[] {
  if (!beforeTarget || !afterTarget || beforeTarget.id === 'player') return [];
  const beforeVars = normalizeAgentVariables(beforeTarget);
  const afterVars = normalizeAgentVariables(afterTarget);
  const gains: EncounterGainEntry[] = [];

  const relDiff = afterVars.relation - beforeVars.relation;
  if (relDiff !== 0) {
    gains.push({
      id: 'npc_var_relation',
      kind: 'relation',
      label: 'Relation',
      amountText: relDiff > 0 ? `Relation +${relDiff}` : `Relation ${relDiff}`,
      isPositive: relDiff > 0,
    });
  }

  const trustDiff = afterVars.trust - beforeVars.trust;
  if (trustDiff !== 0) {
    gains.push({
      id: 'npc_var_trust',
      kind: 'variable',
      label: 'Trust',
      amountText: trustDiff > 0 ? `Trust +${trustDiff}` : `Trust ${trustDiff}`,
      isPositive: trustDiff > 0,
    });
  }

  const fearDiff = afterVars.fear - beforeVars.fear;
  if (fearDiff !== 0) {
    gains.push({
      id: 'npc_var_fear',
      kind: 'variable',
      label: 'Fear',
      amountText: fearDiff > 0 ? `Fear +${fearDiff}` : `Fear ${fearDiff}`,
      isPositive: fearDiff > 0,
    });
  }

  const debtDiff = afterVars.debt - beforeVars.debt;
  if (debtDiff !== 0) {
    gains.push({
      id: 'npc_var_debt',
      kind: 'variable',
      label: 'Debt',
      amountText: debtDiff > 0 ? `Debt +${debtDiff}g` : `Debt ${debtDiff}g`,
      isPositive: debtDiff < 0,
    });
  }

  if (afterVars.mood !== beforeVars.mood) {
    const prettyMood = afterVars.mood
      ? afterVars.mood.charAt(0).toUpperCase() + afterVars.mood.slice(1)
      : afterVars.mood;
    gains.push({
      id: 'npc_var_mood',
      kind: 'variable',
      label: 'Mood',
      amountText: `Mood: ${prettyMood}`,
      isPositive: !['angry', 'hostile', 'suspicious', 'wary'].includes(afterVars.mood.toLowerCase()),
    });
  }

  // Surface any changed custom personal NPC variables
  const beforeCustomMap = new Map(getCustomNpcVariables(beforeVars));
  const afterCustomMap = new Map(getCustomNpcVariables(afterVars));
  const allCustomKeys = Array.from(
    new Set([...beforeCustomMap.keys(), ...afterCustomMap.keys()])
  );

  allCustomKeys.forEach((key) => {
    const prevVal = beforeCustomMap.get(key);
    const nextVal = afterCustomMap.get(key);
    if (prevVal === nextVal || nextVal === undefined) return;
    const prettyKey = key
      .replace(/([A-Z])/g, ' $1')
      .replace(/_/g, ' ')
      .trim()
      .replace(/^\w/, (c) => c.toUpperCase());

    if (typeof nextVal === 'number' && typeof prevVal === 'number') {
      const diff = nextVal - prevVal;
      gains.push({
        id: `npc_custom_${key}`,
        kind: 'variable',
        label: prettyKey,
        amountText: diff > 0 ? `${prettyKey} +${diff}` : `${prettyKey} ${diff}`,
        isPositive: diff > 0,
      });
    } else {
      gains.push({
        id: `npc_custom_${key}`,
        kind: 'variable',
        label: prettyKey,
        amountText: `${prettyKey}: ${typeof nextVal === 'boolean' ? (nextVal ? 'Yes' : 'No') : String(nextVal)}`,
        isPositive: typeof nextVal === 'boolean' ? nextVal : true,
      });
    }
  });

  return gains;
}

export function computePlayerGains(
  beforePlayer: Agent,
  afterPlayer: Agent,
  itemsCatalog: Record<string, ItemDefinition> = ITEM_DEFINITIONS
): EncounterGainEntry[] {
  const gains: EncounterGainEntry[] = [];

  // 1. Level Up
  const levelDiff = (afterPlayer.level || 1) - (beforePlayer.level || 1);
  if (levelDiff > 0) {
    gains.push({
      id: 'level',
      kind: 'level',
      label: `Reached Level ${afterPlayer.level}`,
      amountText: `+${levelDiff} Lv`,
      isPositive: true,
    });
  }

  // 2. Gold delta
  const goldDiff = (afterPlayer.gold || 0) - (beforePlayer.gold || 0);
  if (goldDiff !== 0) {
    gains.push({
      id: 'gold',
      kind: 'gold',
      label: 'Gold',
      amountText: goldDiff > 0 ? `+${goldDiff} Gold` : `${goldDiff} Gold`,
      isPositive: goldDiff > 0,
    });
  }

  // 3. XP delta (handle level-up rollover gracefully)
  let xpDiff = (afterPlayer.stats?.xp || 0) - (beforePlayer.stats?.xp || 0);
  if (levelDiff > 0 && xpDiff <= 0) {
    xpDiff =
      (beforePlayer.stats?.maxXp || 100) -
      (beforePlayer.stats?.xp || 0) +
      (afterPlayer.stats?.xp || 0);
  }
  if (xpDiff > 0) {
    gains.push({
      id: 'xp',
      kind: 'xp',
      label: 'Experience',
      amountText: `+${xpDiff} XP`,
      isPositive: true,
    });
  }

  // 4. HP delta
  const hpDiff = (afterPlayer.stats?.hp || 0) - (beforePlayer.stats?.hp || 0);
  if (hpDiff !== 0) {
    gains.push({
      id: 'hp',
      kind: 'hp',
      label: 'Health',
      amountText: hpDiff > 0 ? `+${hpDiff} HP` : `${hpDiff} HP`,
      isPositive: hpDiff > 0,
    });
  }

  // 5. Mana delta
  const manaDiff = (afterPlayer.stats?.mana || 0) - (beforePlayer.stats?.mana || 0);
  if (manaDiff !== 0) {
    gains.push({
      id: 'mana',
      kind: 'mana',
      label: 'Mana',
      amountText: manaDiff > 0 ? `+${manaDiff} MP` : `${manaDiff} MP`,
      isPositive: manaDiff > 0,
    });
  }

  // 5b. Stamina delta
  const staminaDiff = (afterPlayer.stats?.stamina || 0) - (beforePlayer.stats?.stamina || 0);
  if (staminaDiff !== 0) {
    gains.push({
      id: 'stamina',
      kind: 'stamina',
      label: 'Stamina',
      amountText: staminaDiff > 0 ? `+${staminaDiff} STA` : `${staminaDiff} STA`,
      isPositive: staminaDiff > 0,
    });
  }

  // 6. Inventory items added or removed
  const beforeCounts: Record<string, number> = {};
  (beforePlayer.inventory || []).forEach((it) => {
    beforeCounts[it.itemId] = (beforeCounts[it.itemId] || 0) + it.quantity;
  });

  const afterCounts: Record<string, number> = {};
  (afterPlayer.inventory || []).forEach((it) => {
    afterCounts[it.itemId] = (afterCounts[it.itemId] || 0) + it.quantity;
  });

  const allItemIds = Array.from(
    new Set([...Object.keys(beforeCounts), ...Object.keys(afterCounts)])
  );

  allItemIds.forEach((itemId) => {
    const diff = (afterCounts[itemId] || 0) - (beforeCounts[itemId] || 0);
    if (diff !== 0) {
      const def = itemsCatalog[itemId];
      const itemName = def?.name || itemId;
      gains.push({
        id: `item_${itemId}`,
        kind: diff > 0 ? 'item_gain' : 'item_loss',
        label: itemName,
        amountText: diff > 0 ? `+${diff}x ${itemName}` : `${diff}x ${itemName}`,
        isPositive: diff > 0,
        icon: def?.icon,
      });
    }
  });

  // 7. Core attribute changes
  const statKeys = ['str', 'dex', 'con', 'int', 'wis', 'cha'] as const;
  statKeys.forEach((stat) => {
    const diff = (afterPlayer.stats?.[stat] || 0) - (beforePlayer.stats?.[stat] || 0);
    if (diff !== 0) {
      gains.push({
        id: `stat_${stat}`,
        kind: 'stat',
        label: stat.toUpperCase(),
        amountText: diff > 0 ? `+${diff} ${stat.toUpperCase()}` : `${diff} ${stat.toUpperCase()}`,
        isPositive: diff > 0,
      });
    }
  });

  return gains;
}

export function buildEncounterOutcomeReport(params: {
  beforePlayer: Agent;
  afterPlayer: Agent;
  targetAgent: Agent;
  beforeTarget?: Agent;
  afterTarget?: Agent;
  effectNotes?: string[];
  actionLabel: string;
  logs: string[];
  rollSummary?: string;
  outcomeTitle?: string;
  outcomeTier?: SkillCheckOutcomeTier;
  outcomeDisplayMode?: OutcomeDisplayMode;
  customOutcomeText?: string;
  success?: boolean;
  itemsCatalog?: Record<string, ItemDefinition>;
}): EncounterOutcomeReport {
  const {
    beforePlayer,
    afterPlayer,
    targetAgent,
    beforeTarget,
    afterTarget,
    effectNotes = [],
    actionLabel,
    logs,
    rollSummary,
    outcomeTitle,
    outcomeTier,
    outcomeDisplayMode = 'AUTO',
    customOutcomeText,
    success = true,
    itemsCatalog = ITEM_DEFINITIONS,
  } = params;

  const cleanActionLabel = actionLabel.replace(/\s*\([A-Z]{3}\)\s*/g, '').trim();
  const customLines = parseCustomOutcomeLines(customOutcomeText);
  const effectiveDisplayMode: OutcomeDisplayMode =
    outcomeDisplayMode === 'CUSTOM' && customLines.length > 0 ? 'CUSTOM' : 'AUTO';

  const gains: EncounterGainEntry[] =
    effectiveDisplayMode === 'CUSTOM'
      ? []
      : [
          ...computePlayerGains(beforePlayer, afterPlayer, itemsCatalog),
          ...computeTargetVariableGains(beforeTarget, afterTarget),
        ];

  if (effectiveDisplayMode === 'AUTO') {
    // Append faction / world variable notes cleanly without duplicating relation/trust/fear
    effectNotes
      .filter((note) => note.startsWith('Faction ') || note.startsWith('World '))
      .forEach((note, idx) => {
        gains.push({
          id: `world_note_${idx}`,
          kind: 'variable',
          label: note.startsWith('Faction ') ? 'Faction' : 'World',
          amountText: note,
          isPositive: !note.includes('-'),
        });
      });
  }

  const cleanedLogs = logs.map((l) => l.trim()).filter(Boolean);

  const headline =
    cleanedLogs.length > 0
      ? cleanedLogs[cleanedLogs.length - 1]
      : effectiveDisplayMode === 'CUSTOM'
        ? customLines[0]
        : `You chose "${cleanActionLabel}" with ${targetAgent.name}.`;

  const narrativeMessages =
    cleanedLogs.length > 0
      ? cleanedLogs
      : effectiveDisplayMode === 'CUSTOM'
        ? []
        : [headline];

  return {
    id: `outcome_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    agentId: targetAgent.id,
    agentName: targetAgent.name,
    agentIcon: targetAgent.icon,
    actionLabel: cleanActionLabel,
    headline,
    narrativeMessages,
    rollSummary,
    outcomeTitle,
    outcomeTier,
    outcomeDisplayMode: effectiveDisplayMode,
    customOutcomeText: effectiveDisplayMode === 'CUSTOM' ? customLines.join('\n') : undefined,
    customOutcomeLines: effectiveDisplayMode === 'CUSTOM' ? customLines : undefined,
    gains,
    success,
  };
}
