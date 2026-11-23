import {
  Agent,
  GameEvent,
  StoryNodeStatus,
  StoryTreeNode,
  StoryTreeState,
  StoryWorldChange,
  WorldNode,
} from '../types';
import { ITEM_DEFINITIONS } from '../static/itemData';

export interface StoryNodeEvaluation {
  status: StoryNodeStatus;
  canChoose: boolean;
  lockReasons: string[];
  exclusiveConflictTitle?: string;
}

export interface StoryWorldMutationResult {
  agents: Record<string, Agent>;
  worldNodes: Record<string, WorldNode>;
  logs: string[];
  xpGranted: number;
}

export interface StoryNodeCompletionResult {
  storyTreeState: StoryTreeState;
  agents: Record<string, Agent>;
  worldNodes: Record<string, WorldNode>;
  logs: string[];
  xpGranted: number;
}

export function createInitialStoryTreeState(): StoryTreeState {
  return {
    activeNodeId: null,
    completedNodeIds: [],
    lockedNodeIds: [],
    storyFlags: [],
    nodeHistory: [],
  };
}

export function normalizeStoryTreeState(raw?: Partial<StoryTreeState> | null): StoryTreeState {
  return {
    activeNodeId: raw?.activeNodeId ?? null,
    completedNodeIds: Array.isArray(raw?.completedNodeIds) ? [...raw.completedNodeIds] : [],
    lockedNodeIds: Array.isArray(raw?.lockedNodeIds) ? [...raw.lockedNodeIds] : [],
    storyFlags: Array.isArray(raw?.storyFlags) ? [...raw.storyFlags] : [],
    nodeHistory: Array.isArray(raw?.nodeHistory) ? [...raw.nodeHistory] : [],
  };
}

export function evaluateStoryNode(
  node: StoryTreeNode,
  state: StoryTreeState,
  allNodes: StoryTreeNode[],
  player?: Agent
): StoryNodeEvaluation {
  const nodeMap = new Map(allNodes.map((n) => [n.id, n]));

  if (state.completedNodeIds.includes(node.id)) {
    return { status: 'completed', canChoose: false, lockReasons: [] };
  }

  // Check mutually exclusive lock (explicitly locked OR peer already completed)
  const conflictingPeerId = (node.mutuallyExclusiveWith || []).find((peerId) =>
    state.completedNodeIds.includes(peerId)
  );
  if (state.lockedNodeIds.includes(node.id) || conflictingPeerId) {
    const peerTitle = conflictingPeerId
      ? nodeMap.get(conflictingPeerId)?.title || conflictingPeerId
      : 'an opposing doctrine';
    return {
      status: 'exclusive_locked',
      canChoose: false,
      lockReasons: [`Mutually exclusive with "${peerTitle}"`],
      exclusiveConflictTitle: peerTitle,
    };
  }

  const lockReasons: string[] = [];

  // Prerequisites
  if (node.prerequisites.length > 0) {
    if (node.prereqMode === 'ANY') {
      const anyDone = node.prerequisites.some((id) => state.completedNodeIds.includes(id));
      if (!anyDone) {
        const names = node.prerequisites
          .map((id) => nodeMap.get(id)?.title || id)
          .join(' or ');
        lockReasons.push(`Requires one of: ${names}`);
      }
    } else {
      const missing = node.prerequisites.filter((id) => !state.completedNodeIds.includes(id));
      if (missing.length > 0) {
        const names = missing.map((id) => nodeMap.get(id)?.title || id).join(', ');
        lockReasons.push(`Requires: ${names}`);
      }
    }
  }

  // Player / flag requirements
  if (node.requirements && player) {
    if (
      typeof node.requirements.minLevel === 'number' &&
      (player.level || player.stats.level || 1) < node.requirements.minLevel
    ) {
      lockReasons.push(`Requires Hero Level ${node.requirements.minLevel}`);
    }
    if (typeof node.requirements.minGold === 'number' && player.gold < node.requirements.minGold) {
      lockReasons.push(`Requires ${node.requirements.minGold} Gold`);
    }
    if (
      node.requirements.reqItemId &&
      !player.inventory.some((i) => i.itemId === node.requirements!.reqItemId && i.quantity > 0)
    ) {
      const itemName = ITEM_DEFINITIONS[node.requirements.reqItemId]?.name || node.requirements.reqItemId;
      lockReasons.push(`Requires item: ${itemName}`);
    }
    if (
      node.requirements.reqStoryFlag &&
      !state.storyFlags.includes(node.requirements.reqStoryFlag)
    ) {
      lockReasons.push(`Requires realm condition: ${node.requirements.reqStoryFlag}`);
    }
  }

  if (state.activeNodeId === node.id) {
    return {
      status: 'active',
      canChoose: lockReasons.length === 0,
      lockReasons,
    };
  }

  if (lockReasons.length > 0) {
    return {
      status: 'locked',
      canChoose: false,
      lockReasons,
    };
  }

  return {
    status: 'available',
    canChoose: true,
    lockReasons: [],
  };
}

export function buildEventForStoryNode(
  node: StoryTreeNode,
  fallbackLocationId: string,
  agents: Record<string, Agent>,
  worldNodes: Record<string, WorldNode>,
  playerAgentId: string
): GameEvent {
  const resolvedLocationId = worldNodes[node.locationId] ? node.locationId : fallbackLocationId;
  const resolvedTargetId = agents[node.targetAgentId] ? node.targetAgentId : playerAgentId;

  return {
    id: `evt_story_${node.id}_${Date.now()}`,
    definitionId: `story_focus_${node.id}`,
    targetAgentId: resolvedTargetId,
    locationId: resolvedLocationId,
    description: node.eventDescription,
    options: node.eventOptions,
    storyNodeId: node.id,
    storyNodeTitle: node.eventTitle || node.title,
    storyDialogue: node.eventDialogue,
  };
}

export function applyStoryWorldChanges(
  changes: StoryWorldChange[],
  agents: Record<string, Agent>,
  worldNodes: Record<string, WorldNode>,
  playerAgentId: string
): StoryWorldMutationResult {
  const nextAgents: Record<string, Agent> = { ...agents };
  const nextWorldNodes: Record<string, WorldNode> = { ...worldNodes };
  const logs: string[] = [];
  let xpGranted = 0;

  const cloneAgent = (id: string): Agent | null => {
    const existing = nextAgents[id];
    if (!existing) return null;
    const copy = JSON.parse(JSON.stringify(existing)) as Agent;
    nextAgents[id] = copy;
    return copy;
  };

  for (const change of changes) {
    if (change.kind === 'LOCATION_MUTATION' && change.locationId && nextWorldNodes[change.locationId]) {
      const prevLoc = nextWorldNodes[change.locationId];
      const nextStability =
        typeof change.stabilityDelta === 'number'
          ? Math.max(0, Math.min(100, (prevLoc.stability || 0) + change.stabilityDelta))
          : prevLoc.stability;
      nextWorldNodes[change.locationId] = {
        ...prevLoc,
        stability: nextStability,
        controllingFaction: change.controllingFaction ?? prevLoc.controllingFaction,
        isUnderSiege:
          typeof change.isUnderSiege === 'boolean' ? change.isUnderSiege : prevLoc.isUnderSiege,
      };
      logs.push(`World Shift · ${change.summary}`);
    } else if (change.kind === 'AGENT_DIALOGUE' && change.agentId && change.dialogues?.length) {
      const target = cloneAgent(change.agentId);
      if (target) {
        target.dialogues = change.dialogues.map((d) => d.trim()).filter(Boolean);
        logs.push(`NPC Update · ${change.summary}`);
      }
    } else if (change.kind === 'PLAYER_FACTION' && change.faction) {
      const player = cloneAgent(playerAgentId);
      if (player) {
        const factions = Array.isArray(player.factions) ? [...player.factions] : [];
        if (!factions.includes(change.faction)) {
          factions.push(change.faction);
          player.factions = factions;
        }
        logs.push(`Allegiance · ${change.summary}`);
      }
    } else if (change.kind === 'PLAYER_ITEM' && change.itemId) {
      const player = cloneAgent(playerAgentId);
      if (player) {
        const qty = change.quantity ?? 1;
        const def = ITEM_DEFINITIONS[change.itemId];
        const inv = Array.isArray(player.inventory) ? [...player.inventory] : [];
        const existing = inv.find((i) => i.itemId === change.itemId);
        if (existing && def?.stackable) {
          existing.quantity += qty;
        } else {
          inv.push({ itemId: change.itemId, quantity: qty });
        }
        player.inventory = inv;
        logs.push(`Acquired · ${change.summary}`);
      }
    } else if (change.kind === 'PLAYER_RESOURCE') {
      const player = cloneAgent(playerAgentId);
      if (player) {
        if (typeof change.goldDelta === 'number') {
          player.gold = Math.max(0, (player.gold || 0) + change.goldDelta);
        }
        if (typeof change.xpDelta === 'number' && change.xpDelta > 0) {
          xpGranted += change.xpDelta;
        }
        logs.push(`Reward · ${change.summary}`);
      }
    }
  }

  return {
    agents: nextAgents,
    worldNodes: nextWorldNodes,
    logs,
    xpGranted,
  };
}

export function activateStoryNode(
  nodeId: string,
  state: StoryTreeState,
  allNodes: StoryTreeNode[],
  player?: Agent
): { storyTreeState: StoryTreeState; activated: boolean; reason?: string } {
  const node = allNodes.find((n) => n.id === nodeId);
  if (!node) {
    return { storyTreeState: state, activated: false, reason: 'Story node not found.' };
  }
  const evaluation = evaluateStoryNode(node, state, allNodes, player);
  if (!evaluation.canChoose) {
    return {
      storyTreeState: state,
      activated: false,
      reason: evaluation.lockReasons[0] || 'This focus is currently unavailable.',
    };
  }
  return {
    storyTreeState: {
      ...state,
      activeNodeId: node.id,
    },
    activated: true,
  };
}

export function completeStoryNode(
  nodeId: string,
  state: StoryTreeState,
  allNodes: StoryTreeNode[],
  agents: Record<string, Agent>,
  worldNodes: Record<string, WorldNode>,
  playerAgentId: string,
  turnCount: number,
  extraFlags: string[] = [],
  extraChanges: StoryWorldChange[] = [],
  outcomeNote?: string
): StoryNodeCompletionResult {
  const node = allNodes.find((n) => n.id === nodeId);
  if (!node) {
    return {
      storyTreeState: state,
      agents,
      worldNodes,
      logs: [],
      xpGranted: 0,
    };
  }

  const alreadyCompleted = state.completedNodeIds.includes(node.id);
  const completedNodeIds = alreadyCompleted
    ? [...state.completedNodeIds]
    : [...state.completedNodeIds, node.id];

  const lockedSet = new Set<string>(state.lockedNodeIds);
  (node.mutuallyExclusiveWith || []).forEach((peerId) => {
    if (!completedNodeIds.includes(peerId)) {
      lockedSet.add(peerId);
    }
  });

  const flagsSet = new Set<string>([
    ...state.storyFlags,
    ...(node.storyFlagsGranted || []),
    ...extraFlags,
  ]);

  const changesToApply = alreadyCompleted
    ? extraChanges
    : [...(node.worldChanges || []), ...extraChanges];

  const mutation = applyStoryWorldChanges(changesToApply, agents, worldNodes, playerAgentId);

  const nextHistory = alreadyCompleted
    ? [...state.nodeHistory]
    : [
        ...state.nodeHistory,
        {
          nodeId: node.id,
          turn: turnCount,
          outcome: outcomeNote || `Completed "${node.title}"`,
        },
      ];

  const nextActiveNodeId = state.activeNodeId === node.id ? null : state.activeNodeId;

  const logs = alreadyCompleted
    ? mutation.logs
    : [`Story Focus Completed: "${node.title}"`, ...mutation.logs];

  return {
    storyTreeState: {
      activeNodeId: nextActiveNodeId,
      completedNodeIds,
      lockedNodeIds: Array.from(lockedSet),
      storyFlags: Array.from(flagsSet),
      nodeHistory: nextHistory,
    },
    agents: mutation.agents,
    worldNodes: mutation.worldNodes,
    logs,
    xpGranted: mutation.xpGranted,
  };
}

export interface LocationStoryMarker {
  locationId: string;
  activeNode?: StoryTreeNode;
  availableNodes: StoryTreeNode[];
  completedCount: number;
}

export function getStoryLocationMarkers(
  allNodes: StoryTreeNode[],
  state: StoryTreeState,
  player?: Agent
): Record<string, LocationStoryMarker> {
  const markers: Record<string, LocationStoryMarker> = {};

  for (const node of allNodes) {
    const evalRes = evaluateStoryNode(node, state, allNodes, player);
    if (!markers[node.locationId]) {
      markers[node.locationId] = {
        locationId: node.locationId,
        availableNodes: [],
        completedCount: 0,
      };
    }
    const entry = markers[node.locationId];
    if (evalRes.status === 'active') {
      entry.activeNode = node;
    } else if (evalRes.status === 'available') {
      entry.availableNodes.push(node);
    } else if (evalRes.status === 'completed') {
      entry.completedCount += 1;
    }
  }

  return markers;
}

/**
 * Finds any active Story Tree node targeting a specific NPC in the world so EventService
 * can inject the live Story Focus option directly onto that NPC's encounter card.
 */
export function getActiveStoryOptionForAgent(
  targetAgentId: string,
  state: StoryTreeState | undefined,
  allNodes: StoryTreeNode[]
): { node: StoryTreeNode; option: NonNullable<StoryTreeNode['worldNpcOption']> } | null {
  if (!state?.activeNodeId) return null;
  if (state.completedNodeIds.includes(state.activeNodeId)) return null;
  const node = allNodes.find((n) => n.id === state.activeNodeId);
  if (!node || !node.worldNpcOption) return null;
  if (node.targetAgentId !== targetAgentId) return null;
  return { node, option: node.worldNpcOption };
}
