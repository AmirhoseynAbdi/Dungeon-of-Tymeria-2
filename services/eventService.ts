
import { Agent, WorldNode, GameEvent, Condition } from '../types';
import { EVENT_DEFINITIONS } from '../static/eventData';

class EventService {
  
  private checkCondition(cond: Condition, agent: Agent, player: Agent, location: WorldNode): boolean {
    switch (cond.type) {
      case 'AGENT_TYPE':
        return agent.type === cond.value;
      case 'AGENT_ROLE':
        return agent.role === cond.value;
      case 'HAS_FACTION':
        return agent.factions && agent.factions.includes(cond.value);
      case 'MIN_POWER':
        return player.power >= cond.value;
      case 'MAX_POWER':
        return player.power <= cond.value;
      case 'MIN_LOCATION_BLIGHT':
        return location.blightLevel >= cond.value;
      case 'MAX_LOCATION_BLIGHT':
        return location.blightLevel <= cond.value;
      case 'MIN_LOCATION_STABILITY':
        return location.stability >= cond.value;
      case 'MAX_LOCATION_STABILITY':
        return location.stability <= cond.value;
      case 'HAS_ITEM':
        return player.inventory.some(i => i.itemId === cond.value);
      case 'HAS_QUEST':
        // Safety check: questIds might be undefined in old saves
        return Array.isArray(player.questIds) && player.questIds.includes(cond.value);
      case 'IS_UNDER_SIEGE':
        return !!location.isUnderSiege === cond.value;
      default:
        return false;
    }
  }

  public getEvent(targetAgent: Agent, playerAgent: Agent, location: WorldNode): GameEvent {
    // 1. Filter events that match conditions
    const validEvents = EVENT_DEFINITIONS.filter(def => {
      if (!def.conditions || def.conditions.length === 0) return true;
      return def.conditions.every(cond => this.checkCondition(cond, targetAgent, playerAgent, location));
    });

    // 2. Sort by priority (descending)
    validEvents.sort((a, b) => b.priority - a.priority);

    // 3. Pick top
    const definition = validEvents[0]; 

    // 4. Instantiate GameEvent
    return {
      id: Math.random().toString(36).substr(2, 9),
      definitionId: definition.id,
      targetAgentId: targetAgent.id,
      locationId: location.id,
      description: definition.description,
      options: definition.options.filter(opt => {
        if (!opt.reqCondition) return true;
        return opt.reqCondition.every(c => this.checkCondition(c, targetAgent, playerAgent, location));
      })
    };
  }

  /**
   * Scans all agents at a location (including the location itself and the player)
   * to find the single highest priority event to trigger.
   */
  public findBestEventForLocation(
      location: WorldNode, 
      agents: Record<string, Agent>, 
      player: Agent
  ): GameEvent | null {
      
      const potentialTargets: Agent[] = [];

      // 1. Add Present Agents (NPCs, Mobs)
      location.presentAgentIds.forEach(id => {
          if (agents[id]) potentialTargets.push(agents[id]);
      });

      // 2. Add Location Agent (City/Dungeon entity)
      if (location.associatedAgentId && agents[location.associatedAgentId]) {
          potentialTargets.push(agents[location.associatedAgentId]);
      }

      // 3. Add Player (For Introspection)
      potentialTargets.push(player);

      let bestEvent: GameEvent | null = null;
      let highestPriority = -1;

      // Check every target for their best event
      for (const target of potentialTargets) {
          const event = this.getEvent(target, player, location);
          const def = EVENT_DEFINITIONS.find(d => d.id === event.definitionId);
          
          if (def) {
              if (def.priority > highestPriority) {
                  highestPriority = def.priority;
                  bestEvent = event;
              }
          }
      }

      return bestEvent;
  }
}

export const eventService = new EventService();
