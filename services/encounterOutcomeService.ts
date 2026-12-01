import { Agent, ItemDefinition, SkillCheckOutcomeTier } from '../types';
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
  gains: EncounterGainEntry[];
  success: boolean;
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
    success = true,
    itemsCatalog = ITEM_DEFINITIONS,
  } = params;

  const cleanActionLabel = actionLabel.replace(/\s*\([A-Z]{3}\)\s*/g, '').trim();
  const gains = [
    ...computePlayerGains(beforePlayer, afterPlayer, itemsCatalog),
    ...computeTargetVariableGains(beforeTarget, afterTarget),
  ];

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

  const cleanedLogs = logs.map((l) => l.trim()).filter(Boolean);

  const headline =
    cleanedLogs.length > 0
      ? cleanedLogs[cleanedLogs.length - 1]
      : `You chose "${cleanActionLabel}" with ${targetAgent.name}.`;

  return {
    id: `outcome_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    agentId: targetAgent.id,
    agentName: targetAgent.name,
    agentIcon: targetAgent.icon,
    actionLabel: cleanActionLabel,
    headline,
    narrativeMessages: cleanedLogs.length > 0 ? cleanedLogs : [headline],
    rollSummary,
    outcomeTitle,
    outcomeTier,
    gains,
    success,
  };
}
