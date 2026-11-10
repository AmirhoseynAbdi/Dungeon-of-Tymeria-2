import { Agent, WorldNode } from '../types';
import { MOB_SPAWN_TABLE, MOB_TEMPLATES } from '../static/mobData';
import { statService } from './statService';

class SpawnService {
  public processSpawns(
    node: WorldNode,
    currentAgents: Record<string, Agent>
  ): { updatedNode: WorldNode; updatedAgents: Record<string, Agent>; logs: string[] } {
    const logs: string[] = [];
    const updatedAgents: Record<string, Agent> = {};

    // Filter out dead monsters from the location's presentAgentIds
    const livingPresentIds = node.presentAgentIds.filter(id => {
      const a = currentAgents[id];
      return a && a.stats.hp > 0;
    });

    const livingMonsters = livingPresentIds.filter(id => {
      const a = currentAgents[id];
      return a && a.type === 'MONSTER';
    });

    const maxMobsForNode = node.type === 'CITY' ? 1 : 3;
    const spawnPool = MOB_SPAWN_TABLE[node.id] || ['mob_goblin_scavenger'];

    // Replenish location deck with a new monster if below cap
    if (livingMonsters.length < maxMobsForNode && spawnPool.length > 0 && Math.random() < 0.7) {
      const templateId = spawnPool[Math.floor(Math.random() * spawnPool.length)];
      const template = MOB_TEMPLATES[templateId];

      if (template) {
        const newId = `${template.id}_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
        const rawMob: Agent = {
          ...JSON.parse(JSON.stringify(template)),
          id: newId,
          locationId: node.id
        };
        const hydratedMob = statService.recalculateDerivedStats(rawMob);
        updatedAgents[newId] = hydratedMob;
        livingPresentIds.push(newId);
        logs.push(`A ${hydratedMob.name} was spotted near ${node.name}.`);
      }
    }

    const updatedNode: WorldNode = {
      ...node,
      presentAgentIds: livingPresentIds
    };

    return { updatedNode, updatedAgents, logs };
  }
}

export const spawnService = new SpawnService();
