import {
  ActionDefinition,
  Agent,
  WorldNode,
  ActionOutcome,
  QuestPathShift,
  StoryWorldChange,
  VariableValue,
} from '../types';
import {
  applyUniversalEffects,
  interpolateTemplate,
  normalizeAgentVariables,
} from './variableEngine';

export interface ActionExecutionContext {
  agents?: Record<string, Agent>;
  worldNodes?: Record<string, WorldNode>;
  factionStandings?: Record<string, number>;
  worldVariables?: Record<string, VariableValue>;
  storyFlags?: string[];
  turnCount?: number;
}

export interface ActionResult {
  success: boolean;
  logs: string[];
  updatedPlayer?: Agent;
  updatedTarget?: Agent;
  updatedLocation?: WorldNode;
  updatedOtherAgents?: Record<string, Agent>;
  updatedOtherLocations?: Record<string, WorldNode>;
  factionChanges?: Record<string, { op: 'ADD' | 'SUB' | 'SET'; value: number }>;
  worldVariables?: Record<string, VariableValue>;
  worldVariablesChanged?: boolean;
  storyFlagsAdded?: string[];
  storyFlagsRemoved?: string[];
  turnDelta?: number;
  turnSet?: number;
  effectNotes?: string[];
  triggerUi?: string;
  nextActionId?: string;
  completeStoryNodeId?: string;
  activateStoryNodeId?: string;
  setStoryFlags?: string[];
  worldChanges?: StoryWorldChange[];
  questShift?: QuestPathShift;
}

class ActionService {
  private processOutcome(
    outcome: ActionOutcome,
    player: Agent,
    targetAgent: Agent,
    location?: WorldNode,
    extraCtx: ActionExecutionContext = {}
  ) {
    const logs: string[] = [];

    const mutation = applyUniversalEffects(outcome.effects || [], {
      player,
      target: targetAgent,
      location,
      agents: extraCtx.agents,
      worldNodes: extraCtx.worldNodes,
      factionStandings: extraCtx.factionStandings,
      worldVariables: extraCtx.worldVariables,
      storyFlags: extraCtx.storyFlags,
      turnCount: extraCtx.turnCount,
    });

    let p = mutation.player;
    let t = mutation.target;
    const l = mutation.location;

    if (outcome.log) {
      const resolvedLog = location
        ? interpolateTemplate(outcome.log, {
            player: p,
            target: t,
            location: l || location,
            factionStandings: extraCtx.factionStandings,
            worldVariables: mutation.worldVariables,
            turnCount: extraCtx.turnCount,
          })
        : outcome.log;
      logs.push(resolvedLog);
    }

    // Silent narrative dialogue evolution for the next time the player meets this NPC
    if (Array.isArray(outcome.nextDialogues)) {
      const cleaned = outcome.nextDialogues.map((line) => String(line).trim()).filter(Boolean);
      if (cleaned.length > 0 && t) {
        t = {
          ...JSON.parse(JSON.stringify(t)),
          dialogues: cleaned,
        };
      }
    }

    // Track encounter count on NPC variables whenever player interacts meaningfully
    if (t && t.id !== p.id && outcome.trigger !== 'CLOSE') {
      const currentVars = normalizeAgentVariables(t);
      t = {
        ...t,
        variables: {
          ...currentVars,
          timesMet: (currentVars.timesMet || 0) + 1,
        },
      };
    }

    return {
      ...mutation,
      player: p,
      target: t,
      location: l,
      logs,
    };
  }

  public executeAction(
    action: ActionDefinition,
    player: Agent,
    target: Agent,
    location?: WorldNode,
    dieResult?: { roll: number; total: number },
    extraCtx: ActionExecutionContext = {}
  ): ActionResult {
    const result: ActionResult = { success: true, logs: [] };
    const tempPlayer = JSON.parse(JSON.stringify(player)) as Agent;

    // 1. Costs
    if (action.reqGold && tempPlayer.gold < action.reqGold) {
      return { success: false, logs: ['Not enough gold.'] };
    }
    const hasExplicitGoldSubInSuccess = Boolean(
      action.success?.effects?.some(
        (e) => e.target === 'PLAYER' && e.field === 'gold' && e.op === 'SUB'
      )
    );
    if (action.reqGold && !hasExplicitGoldSubInSuccess) {
      tempPlayer.gold -= action.reqGold;
      result.logs.push(`Paid ${action.reqGold} gold.`);
    }

    if (action.reqItemId) {
      const hasItem = tempPlayer.inventory.some((i: any) => i.itemId === action.reqItemId);
      if (!hasItem) return { success: false, logs: ['Missing required item.'] };
    }

    // 2. Resolve Check
    let activeOutcome: ActionOutcome | undefined;
    let isSuccess = true;

    if (action.isCheck) {
      const dc = action.difficultyClass || 10;
      let total = 0;

      if (dieResult) {
        total = dieResult.total;
      } else {
        const attr = action.checkAttribute || 'str';
        const mod = Math.floor(((tempPlayer.stats[attr] || 10) - 10) / 2);
        const roll = Math.floor(Math.random() * 20) + 1;
        total = roll + mod;
        result.logs.push(`[${attr.toUpperCase()}] Rolled ${total} (DC ${dc})`);
      }

      if (total >= dc) {
        activeOutcome = action.success;
      } else {
        activeOutcome = action.failure;
        isSuccess = false;
      }
    } else {
      activeOutcome = action.success;
    }

    // 3. Process Outcome
    if (activeOutcome) {
      const outcomeRes = this.processOutcome(
        activeOutcome,
        tempPlayer,
        target,
        location,
        extraCtx
      );
      result.updatedPlayer = outcomeRes.player;
      result.updatedTarget = outcomeRes.target;
      result.updatedLocation = outcomeRes.location;
      result.updatedOtherAgents = outcomeRes.updatedOtherAgents;
      result.updatedOtherLocations = outcomeRes.updatedOtherLocations;
      result.factionChanges = outcomeRes.factionChanges;
      result.worldVariables = outcomeRes.worldVariables;
      result.worldVariablesChanged = outcomeRes.worldVariablesChanged;
      result.storyFlagsAdded = outcomeRes.storyFlagsAdded;
      result.storyFlagsRemoved = outcomeRes.storyFlagsRemoved;
      result.turnDelta = outcomeRes.turnDelta;
      result.turnSet = outcomeRes.turnSet;
      result.effectNotes = outcomeRes.effectNotes;
      result.logs.push(...outcomeRes.logs);

      if (activeOutcome.trigger) {
        result.triggerUi = activeOutcome.trigger;
      }
      if (activeOutcome.completeStoryNodeId || outcomeRes.completeStoryNodeId) {
        result.completeStoryNodeId =
          activeOutcome.completeStoryNodeId || outcomeRes.completeStoryNodeId;
      }
      if (activeOutcome.activateStoryNodeId || outcomeRes.activateStoryNodeId) {
        result.activateStoryNodeId =
          activeOutcome.activateStoryNodeId || outcomeRes.activateStoryNodeId;
      }

      const mergedStoryFlags = Array.from(
        new Set([...(activeOutcome.setStoryFlags || []), ...(outcomeRes.storyFlagsAdded || [])])
      );
      if (mergedStoryFlags.length > 0) {
        result.setStoryFlags = mergedStoryFlags;
      }
      if (Array.isArray(activeOutcome.worldChanges) && activeOutcome.worldChanges.length > 0) {
        result.worldChanges = activeOutcome.worldChanges;
      }
      if (activeOutcome.questShift) {
        result.questShift = activeOutcome.questShift;
      }
    }

    result.success = isSuccess;
    result.nextActionId = action.nextActionId;

    return result;
  }
}

export const actionService = new ActionService();
