import { Agent, ItemDefinition } from '../types';
import { ITEM_DEFINITIONS } from '../static/itemData';

export interface EncounterGainEntry {
  id: string;
  kind: 'item_gain' | 'item_loss' | 'gold' | 'xp' | 'hp' | 'mana' | 'stamina' | 'level' | 'stat';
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
  gains: EncounterGainEntry[];
  success: boolean;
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
  actionLabel: string;
  logs: string[];
  rollSummary?: string;
  success?: boolean;
  itemsCatalog?: Record<string, ItemDefinition>;
}): EncounterOutcomeReport {
  const {
    beforePlayer,
    afterPlayer,
    targetAgent,
    actionLabel,
    logs,
    rollSummary,
    success = true,
    itemsCatalog = ITEM_DEFINITIONS,
  } = params;

  const cleanActionLabel = actionLabel.replace(/\s*\([A-Z]{3}\)\s*/g, '').trim();
  const gains = computePlayerGains(beforePlayer, afterPlayer, itemsCatalog);

  const cleanedLogs = logs
    .map((l) => l.trim())
    .filter(Boolean);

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
    gains,
    success,
  };
}
