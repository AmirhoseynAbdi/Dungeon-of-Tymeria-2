import { Agent, Condition, EventDefinition, GameEvent, WorldNode } from '../types';
import { modService } from './modService';

class EventService {
  private evaluateCondition(cond: Condition, target: Agent, player: Agent, location: WorldNode): boolean {
    switch (cond.type) {
      case 'AGENT_TYPE':
        return target.type === cond.value;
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

  public getEvent(target: Agent, player: Agent, location: WorldNode): GameEvent {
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
        // Resolve latest action template by ID if it exists in merged action templates
        const resolvedTemplate = opt.action?.id ? actionsMap[opt.action.id] : undefined;
        return {
          ...opt,
          action: resolvedTemplate ? { ...resolvedTemplate, ...opt.action } : opt.action
        };
      });

    return {
      id: `evt_${target.id}_${Date.now()}`,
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
    player: Agent
  ): GameEvent | null {
    if (!location) return null;
    const candidates = location.presentAgentIds
      .filter(id => id !== player.id)
      .map(id => agents[id])
      .filter(a => a && a.stats.hp > 0);

    if (candidates.length === 0) return null;

    const hostile = candidates.find(a => a.type === 'MONSTER');
    const chosen = hostile || candidates[0];
    return this.getEvent(chosen, player, location);
  }
}

export const eventService = new EventService();
