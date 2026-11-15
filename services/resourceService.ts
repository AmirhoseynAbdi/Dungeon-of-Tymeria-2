import {
  Agent,
  Attribute,
  CharacterStats,
  ItemDefinition,
  ResourceNpcConfig,
} from '../types';
import { ITEM_DEFINITIONS } from '../static/itemData';
import { getResourceGatherBonus } from './statRules';

export const DEFAULT_RESOURCE_CONFIG: ResourceNpcConfig = {
  yieldItems: ['red_herb'],
  minAmount: 1,
  maxAmount: 3,
  cooldownTurns: 1,
  scalingStat: 'str',
  gatherLabel: 'Gather Materials',
};

export function isResourceNpc(agent?: Pick<Agent, 'type'> | null): boolean {
  if (!agent) return false;
  return agent.type === 'RESOURCE_NPC' || String(agent.type).toLowerCase() === 'resource_npc';
}

export function normalizeResourceConfig(config?: Partial<ResourceNpcConfig>): ResourceNpcConfig {
  const minAmount = Math.max(1, Math.floor(config?.minAmount ?? DEFAULT_RESOURCE_CONFIG.minAmount));
  const maxAmount = Math.max(minAmount, Math.floor(config?.maxAmount ?? DEFAULT_RESOURCE_CONFIG.maxAmount));
  const cooldownTurns = Math.max(0, Math.floor(config?.cooldownTurns ?? DEFAULT_RESOURCE_CONFIG.cooldownTurns ?? 1));
  const yieldItems =
    Array.isArray(config?.yieldItems) && config.yieldItems.length > 0
      ? Array.from(new Set(config.yieldItems.filter(Boolean)))
      : [...DEFAULT_RESOURCE_CONFIG.yieldItems];
  const scalingStat: Attribute = config?.scalingStat || 'str';
  const gatherLabel = config?.gatherLabel?.trim() || DEFAULT_RESOURCE_CONFIG.gatherLabel!;

  return {
    yieldItems,
    minAmount,
    maxAmount,
    cooldownTurns,
    scalingStat,
    gatherLabel,
  };
}

export function getEffectiveYieldRange(
  config: ResourceNpcConfig | undefined,
  playerStats: Pick<CharacterStats, Attribute>
): { min: number; max: number; statBonus: number; scalingStat: Attribute } {
  const normalized = normalizeResourceConfig(config);
  const scalingStat = normalized.scalingStat || 'str';
  const statValue = playerStats[scalingStat] ?? 10;
  const statBonus = getResourceGatherBonus(statValue);
  return {
    min: normalized.minAmount + statBonus,
    max: normalized.maxAmount + statBonus,
    statBonus,
    scalingStat,
  };
}

export function canGatherFromResourceNpc(
  agentId: string,
  config: ResourceNpcConfig | undefined,
  currentTurn: number,
  lastGatheredMap: Record<string, number> = {}
): { allowed: boolean; remainingTurns: number } {
  const normalized = normalizeResourceConfig(config);
  const cooldown = normalized.cooldownTurns ?? 1;
  if (cooldown <= 0) {
    return { allowed: true, remainingTurns: 0 };
  }
  const lastTurn = lastGatheredMap[agentId];
  if (lastTurn === undefined || lastTurn === null) {
    return { allowed: true, remainingTurns: 0 };
  }
  const elapsed = currentTurn - lastTurn;
  if (elapsed >= cooldown) {
    return { allowed: true, remainingTurns: 0 };
  }
  return {
    allowed: false,
    remainingTurns: Math.max(1, cooldown - elapsed),
  };
}

export interface GatherResourceResult {
  success: boolean;
  itemId?: string;
  itemName?: string;
  baseQuantity: number;
  statBonus: number;
  totalQuantity: number;
  scalingStat: Attribute;
  updatedPlayer: Agent;
  updatedLastGatheredMap: Record<string, number>;
  logs: string[];
}

export function gatherFromResourceNpc(params: {
  player: Agent;
  resourceAgent: Agent;
  currentTurn: number;
  lastGatheredMap?: Record<string, number>;
  itemsCatalog?: Record<string, ItemDefinition>;
  rng?: () => number;
  predeterminedBaseRoll?: number;
}): GatherResourceResult {
  const {
    player,
    resourceAgent,
    currentTurn,
    lastGatheredMap = {},
    itemsCatalog = ITEM_DEFINITIONS,
    rng = Math.random,
    predeterminedBaseRoll,
  } = params;

  const config = normalizeResourceConfig(resourceAgent.resourceConfig);
  const cooldownCheck = canGatherFromResourceNpc(
    resourceAgent.id,
    config,
    currentTurn,
    lastGatheredMap
  );

  if (!cooldownCheck.allowed) {
    return {
      success: false,
      baseQuantity: 0,
      statBonus: 0,
      totalQuantity: 0,
      scalingStat: config.scalingStat || 'str',
      updatedPlayer: player,
      updatedLastGatheredMap: lastGatheredMap,
      logs: [
        `${resourceAgent.name} has already been harvested. Wait ${cooldownCheck.remainingTurns} more turn${
          cooldownCheck.remainingTurns === 1 ? '' : 's'
        } before gathering again.`,
      ],
    };
  }

  const validPool = config.yieldItems.filter((id) => Boolean(itemsCatalog[id]));
  const candidatePool = validPool.length > 0 ? validPool : ['red_herb'];
  const pickedIdx = Math.min(
    candidatePool.length - 1,
    Math.max(0, Math.floor(rng() * candidatePool.length))
  );
  const pickedItemId = candidatePool[pickedIdx];
  const itemDef = itemsCatalog[pickedItemId];

  const span = config.maxAmount - config.minAmount + 1;
  const baseQuantity =
    typeof predeterminedBaseRoll === 'number'
      ? Math.min(config.maxAmount, Math.max(config.minAmount, Math.floor(predeterminedBaseRoll)))
      : config.minAmount + Math.min(span - 1, Math.max(0, Math.floor(rng() * span)));
  const scalingStat = config.scalingStat || 'str';
  const statBonus = getResourceGatherBonus(player.stats[scalingStat] ?? 10);
  const totalQuantity = Math.max(1, baseQuantity + statBonus);

  const nextPlayer = JSON.parse(JSON.stringify(player)) as Agent;
  if (!Array.isArray(nextPlayer.inventory)) nextPlayer.inventory = [];

  if (itemDef?.stackable !== false) {
    const existing = nextPlayer.inventory.find((i) => i.itemId === pickedItemId);
    if (existing) {
      existing.quantity += totalQuantity;
    } else {
      nextPlayer.inventory.push({ itemId: pickedItemId, quantity: totalQuantity });
    }
  } else {
    for (let i = 0; i < totalQuantity; i++) {
      nextPlayer.inventory.push({ itemId: pickedItemId, quantity: 1 });
    }
  }

  const updatedLastGatheredMap = {
    ...lastGatheredMap,
    [resourceAgent.id]: currentTurn,
  };

  const itemName = itemDef?.name || pickedItemId;
  const bonusNote =
    statBonus > 0 ? ` (+${statBonus} ${scalingStat.toUpperCase()} bonus)` : '';

  return {
    success: true,
    itemId: pickedItemId,
    itemName,
    baseQuantity,
    statBonus,
    totalQuantity,
    scalingStat,
    updatedPlayer: nextPlayer,
    updatedLastGatheredMap,
    logs: [
      `Gathered ${totalQuantity}x ${itemName} from ${resourceAgent.name} [Rolled ${baseQuantity} (${config.minAmount}-${config.maxAmount})${bonusNote}].`,
    ],
  };
}
