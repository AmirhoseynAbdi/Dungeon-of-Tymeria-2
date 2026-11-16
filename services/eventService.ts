import { Agent, Condition, EventDefinition, GameEvent, WorldNode } from '../types';
import { modService } from './modService';
import {
  canGatherFromResourceNpc,
  getEffectiveYieldRange,
  isResourceNpc,
  normalizeResourceConfig,
} from './resourceService';
import { ACT_LEAVE } from '../static/actionData';

export interface GetEventContextOptions {
  currentTurn?: number;
  resourceNpcLastGatheredTurn?: Record<string, number>;
}

class EventService {
  private evaluateCondition(cond: Condition, target: Agent, player: Agent, location: WorldNode): boolean {
    switch (cond.type) {
      case 'AGENT_TYPE':
        return String(target.type).toUpperCase() === String(cond.value).toUpperCase();
      case 'AGENT_ROLE':
        return target.role === cond.value;
      case 'HAS_FACTION':
        return Array.isArray(target.factions) && target.factions.includes(cond.value);
      case 'MIN_POWER':
        return (target.power || 0) >= Number(cond.value);
      case 'MAX_POWER':
        return (target.power || 0) <= Number(cond.value);
      case 'MIN_LOCATION_BLIGHT':
        return (location.blightLevel || 0) >= Number(cond.value);
      case 'MAX_LOCATION_BLIGHT':
        return (location.blightLevel || 0) <= Number(cond.value);
      case 'MIN_LOCATION_STABILITY':
        return (location.stability || 0) >= Number(cond.value);
      case 'MAX_LOCATION_STABILITY':
        return (location.stability || 0) <= Number(cond.value);
      case 'HAS_ITEM':
        return player.inventory.some(i => i.itemId === cond.value && i.quantity > 0);
      case 'HAS_QUEST':
        return Array.isArray(player.questIds) && player.questIds.includes(cond.value);
      case 'IS_UNDER_SIEGE':
        return Boolean(location.isUnderSiege) === Boolean(cond.value);
      default:
        return true;
    }
  }

  public getEvent(
    target: Agent,
    player: Agent,
    location: WorldNode,
    options: GetEventContextOptions = {}
  ): GameEvent {
    if (isResourceNpc(target)) {
      const config = normalizeResourceConfig(target.resourceConfig);
      const effective = getEffectiveYieldRange(config, player.stats);
      const currentTurn = options.currentTurn ?? 0;
      const lastMap = options.resourceNpcLastGatheredTurn || {};
      const cooldown = canGatherFromResourceNpc(target.id, config, currentTurn, lastMap);
      const itemsCatalog = modService.getMergedItems();
      const itemNames = config.yieldItems
        .map(id => itemsCatalog[id]?.name || id)
        .join(', ');
      const rangeText =
        effective.min === effective.max
          ? `${effective.min}`
          : `${effective.min}–${effective.max}`;
      const bonusNote =
        effective.statBonus > 0
          ? ` (includes +${effective.statBonus} ${effective.scalingStat.toUpperCase()} bonus)`
          : '';
      const gatherActionLabel = config.gatherLabel || 'Gather Materials';

      return {
        id: `evt_resource_${target.id}_t${currentTurn}_${cooldown.allowed ? 'ready' : 'cd'}`,
        definitionId: 'evt_resource_npc_gather',
        targetAgentId: target.id,
        locationId: location.id,
        description: cooldown.allowed
          ? `Possible yields: ${itemNames}. Collects ${rangeText} units per visit${bonusNote}.`
          : `Possible yields: ${itemNames}. Already gathered recently — ready again in ${cooldown.remainingTurns} turn${cooldown.remainingTurns === 1 ? '' : 's'}.`,
        options: [
          {
            id: 'opt_resource_gather',
            label: cooldown.allowed
              ? `${gatherActionLabel} (${rangeText})`
              : `Cooldown (${cooldown.remainingTurns}t)`,
            action: {
              id: 'act_gather_resource_npc',
              type: 'GATHER_RESOURCE_NPC',
              success: { trigger: 'CLOSE' },
            },
          },
          {
            id: 'opt_resource_leave',
            label: 'Leave',
            action: ACT_LEAVE,
          },
        ],
      };
    }

    const definitions: EventDefinition[] = modService.getMergedEvents();
    const actionsMap = modService.getMergedActions();

    const matched =
      definitions.find(def =>
        def.conditions.every(c => this.evaluateCondition(c, target, player, location))
      ) ||
      definitions[definitions.length - 1] || {
        id: 'evt_fallback',
        priority: 0,
        title: target.name,
        description: 'You encounter a figure along the road.',
        conditions: [],
        options: [
          {
            id: 'opt_fallback_leave',
            label: 'Step Away',
            action: { id: 'act_leave', success: { log: 'You step away.', trigger: 'CLOSE' } }
          }
        ]
      };

    const validOptions = matched.options
      .filter(opt => {
        if (!opt.reqCondition || opt.reqCondition.length === 0) return true;
        return opt.reqCondition.every(c => this.evaluateCondition(c, target, player, location));
      })
      .map(opt => {
        const resolvedTemplate = opt.action?.id ? actionsMap[opt.action.id] : undefined;
        return {
          ...opt,
          action: resolvedTemplate ? { ...resolvedTemplate, ...opt.action } : opt.action
        };
      });

    return {
      id: `evt_${target.id}_${matched.id}`,
      definitionId: matched.id,
      targetAgentId: target.id,
      locationId: location.id,
      description: matched.description,
      options: validOptions
    };
  }

  public findBestEventForLocation(
    location: WorldNode,
    agents: Record<string, Agent>,
    player: Agent,
    options: GetEventContextOptions = {}
  ): GameEvent | null {
    if (!location) return null;
    const candidates = location.presentAgentIds
      .filter(id => id !== player.id)
      .map(id => agents[id])
      .filter(a => a && a.stats.hp > 0);

    if (candidates.length === 0) return null;

    const hostile = candidates.find(a => a.type === 'MONSTER');
    const chosen = hostile || candidates[0];
    return this.getEvent(chosen, player, location, options);
  }
}

export const eventService = new EventService();
