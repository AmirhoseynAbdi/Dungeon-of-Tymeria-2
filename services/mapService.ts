
import { Agent, WorldNode } from '../types';

export interface TravelResult {
  allowed: boolean;
  reason?: string;
  cost?: {
    gold?: number;
    turns?: number;
  };
}

class MapService {
  /**
   * Checks if an agent can travel from their current location to a target node.
   */
  public canTravel(
    agent: Agent,
    toNodeId: string,
    nodes: Record<string, WorldNode>
  ): TravelResult {
    // 1. Status Check (Root/Stun)
    if (agent.activeBuffs) {
        const isRooted = agent.activeBuffs.some(b => b.status?.includes('root'));
        if (isRooted) return { allowed: false, reason: "You are rooted and cannot move!" };
        
        const isStunned = agent.activeBuffs.some(b => b.status?.includes('stun'));
        if (isStunned) return { allowed: false, reason: "You are stunned and cannot move!" };
    }

    const fromNodeId = agent.locationId;
    const fromNode = nodes[fromNodeId];
    const toNode = nodes[toNodeId];

    if (!fromNode || !toNode) {
      return { allowed: false, reason: "Unknown location." };
    }

    if (fromNodeId === toNodeId) {
       return { allowed: false, reason: "You are currently here." };
    }

    // Adjacency check
    // We check if the target is in the neighbor list of the current node
    if (!fromNode.neighbors.includes(toNodeId)) {
        return { allowed: false, reason: "Too far to travel directly." };
    }

    // Future: Check for forced events or locks here

    return { 
        allowed: true, 
        cost: { turns: 1 } 
    };
  }

  /**
   * Get valid neighbors for UI highlighting
   */
  public getValidNeighbors(currentLocationId: string, nodes: Record<string, WorldNode>): string[] {
      const node = nodes[currentLocationId];
      return node ? node.neighbors : [];
  }
}

export const mapService = new MapService();
