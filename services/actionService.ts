import {
  ActionDefinition,
  Agent,
  AudioEffectDirective,
  CinematicEffectDirective,
  CombatOutcomesPayload,
  WorldNode,
  ActionOutcome,
  OutcomeDisplayMode,
  QuestEffectDirective,
  QuestPathShift,
  SkillCheckOutcomeTier,
  StoryWorldChange,
  VariableValue,
} from '../types';
import {
  applyUniversalEffects,
  interpolateTemplate,
  normalizeAgentVariables,
} from './variableEngine';

export type SkillCheckBranchKey = 'success' | 'successAlt' | 'failure' | 'failureAlt';

export interface ResolvedSkillCheckBranch {
  passed: boolean;
  branch: SkillCheckBranchKey;
  outcome?: ActionOutcome;
  outcomeTitle?: string;
  outcomeTier: SkillCheckOutcomeTier;
  isCriticalSuccess: boolean;
  isCriticalFailure: boolean;
}

export const hasConfiguredOutcome = (outcome?: ActionOutcome): boolean => {
  if (!outcome) return false;
  return Boolean(
    (outcome.title && outcome.title.trim()) ||
      (outcome.log && outcome.log.trim()) ||
      (outcome.customOutcomeText && outcome.customOutcomeText.trim()) ||
      outcome.trigger ||
      (outcome.cutsceneId && outcome.cutsceneId.trim()) ||
      (outcome.effects && outcome.effects.length > 0) ||
      (outcome.nextDialogues && outcome.nextDialogues.length > 0) ||
      (outcome.setStoryFlags && outcome.setStoryFlags.length > 0) ||
      (outcome.worldChanges && outcome.worldChanges.length > 0) ||
      outcome.completeStoryNodeId ||
      outcome.activateStoryNodeId ||
      outcome.questShift ||
      hasConfiguredOutcome(outcome.combatVictoryOutcome) ||
      hasConfiguredOutcome(outcome.combatDefeatOutcome) ||
      hasConfiguredOutcome(outcome.combatFleeOutcome)
  );
};

export const resolveSkillCheckBranch = (
  action: ActionDefinition,
  roll: number,
  total: number,
  rng: () => number = Math.random
): ResolvedSkillCheckBranch => {
  const dc = action.difficultyClass ?? 10;
  const isCriticalSuccess = roll === 20;
  const isCriticalFailure = roll === 1;
  const passed = isCriticalSuccess || (!isCriticalFailure && total >= dc);

  if (passed) {
    const hasAlt = hasConfiguredOutcome(action.successAlt);
    if (hasAlt) {
      const mode = action.successAltMode || 'BY_MARGIN';
      if (mode === 'RANDOM_CHANCE') {
        const chance = Math.max(1, Math.min(99, action.successAltChance ?? 50));
        if (rng() * 100 < chance) {
          return {
            passed: true,
            branch: 'successAlt',
            outcome: action.successAlt,
            outcomeTitle: action.successAlt?.title,
            outcomeTier: isCriticalSuccess ? 'CRITICAL_SUCCESS' : 'ALT_SUCCESS',
            isCriticalSuccess,
            isCriticalFailure: false,
          };
        }
      } else {
        const margin = Math.max(1, action.successAltMargin ?? 4);
        if (isCriticalSuccess || total - dc >= margin) {
          return {
            passed: true,
            branch: 'successAlt',
            outcome: action.successAlt,
            outcomeTitle: action.successAlt?.title,
            outcomeTier: 'CRITICAL_SUCCESS',
            isCriticalSuccess,
            isCriticalFailure: false,
          };
        }
      }
    }

    return {
      passed: true,
      branch: 'success',
      outcome: action.success,
      outcomeTitle: action.success?.title,
      outcomeTier: isCriticalSuccess ? 'CRITICAL_SUCCESS' : 'SUCCESS',
      isCriticalSuccess,
      isCriticalFailure: false,
    };
  }

  // Failure path
  const hasFailAlt = hasConfiguredOutcome(action.failureAlt);
  if (hasFailAlt) {
    const mode = action.failureAltMode || 'BY_MARGIN';
    if (mode === 'RANDOM_CHANCE') {
      const chance = Math.max(1, Math.min(99, action.failureAltChance ?? 50));
      if (rng() * 100 < chance) {
        return {
          passed: false,
          branch: 'failureAlt',
          outcome: action.failureAlt,
          outcomeTitle: action.failureAlt?.title,
          outcomeTier: isCriticalFailure ? 'CRITICAL_FAILURE' : 'ALT_FAILURE',
          isCriticalSuccess: false,
          isCriticalFailure,
        };
      }
    } else {
      const margin = Math.max(1, action.failureAltMargin ?? 4);
      if (isCriticalFailure || dc - total >= margin) {
        return {
          passed: false,
          branch: 'failureAlt',
          outcome: action.failureAlt,
          outcomeTitle: action.failureAlt?.title,
          outcomeTier: 'CRITICAL_FAILURE',
          isCriticalSuccess: false,
          isCriticalFailure,
        };
      }
    }
  }

  return {
    passed: false,
    branch: 'failure',
    outcome: action.failure,
    outcomeTitle: action.failure?.title,
    outcomeTier: isCriticalFailure ? 'CRITICAL_FAILURE' : 'FAILURE',
    isCriticalSuccess: false,
    isCriticalFailure,
  };
};

export interface ActionExecutionContext {
  agents?: Record<string, Agent>;
  worldNodes?: Record<string, WorldNode>;
  factionStandings?: Record<string, number>;
  worldVariables?: Record<string, VariableValue>;
  storyFlags?: string[];
  turnCount?: number;
  rng?: () => number;
}

export interface ActionResult {
  success: boolean;
  logs: string[];
  outcomeBranch?: SkillCheckBranchKey;
  outcomeTitle?: string;
  outcomeTier?: SkillCheckOutcomeTier;
  outcomeDisplayMode?: OutcomeDisplayMode;
  customOutcomeText?: string;
  updatedPlayer?: Agent;
  updatedTarget?: Agent;
  updatedLocation?: WorldNode;
  updatedOtherAgents?: Record<string, Agent>;
  updatedOtherLocations?: Record<string, WorldNode>;
  createdLocations?: Record<string, WorldNode>;
  spawnedAgents?: Record<string, Agent>;
  despawnedAgentIds?: string[];
  playerTeleportLocationId?: string;
  factionChanges?: Record<string, { op: 'ADD' | 'SUB' | 'SET'; value: number }>;
  worldVariables?: Record<string, VariableValue>;
  worldVariablesChanged?: boolean;
  storyFlagsAdded?: string[];
  storyFlagsRemoved?: string[];
  turnDelta?: number;
  turnSet?: number;
  audioDirectives?: AudioEffectDirective[];
  cinematicDirectives?: CinematicEffectDirective[];
  questDirectives?: QuestEffectDirective[];
  combatOutcomes?: CombatOutcomesPayload;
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

    const resolvedLocation = l || location;
    const templateCtx = {
      player: p,
      target: t,
      location: resolvedLocation as WorldNode,
      factionStandings: extraCtx.factionStandings,
      worldVariables: mutation.worldVariables,
      turnCount: extraCtx.turnCount,
    };

    if (outcome.log) {
      const resolvedLog = interpolateTemplate(outcome.log, templateCtx);
      logs.push(resolvedLog);
    }

    const resolvedCustomOutcomeText =
      outcome.customOutcomeText && outcome.customOutcomeText.trim().length > 0
        ? interpolateTemplate(outcome.customOutcomeText, templateCtx)
        : undefined;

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
      resolvedCustomOutcomeText,
    };
  }

  /**
   * Executes a single ActionOutcome directly (reused for Combat Victory / Defeat / Flee outcomes).
   */
  public executeOutcome(
    outcome: ActionOutcome,
    player: Agent,
    target: Agent,
    location?: WorldNode,
    extraCtx: ActionExecutionContext = {},
    isSuccess = true
  ): ActionResult {
    const result: ActionResult = {
      success: isSuccess,
      logs: [],
      outcomeTitle: outcome.title,
    };
    const tempPlayer = JSON.parse(JSON.stringify(player)) as Agent;
    const outcomeRes = this.processOutcome(outcome, tempPlayer, target, location, extraCtx);
    this.populateResultFromOutcome(result, outcome, outcomeRes);
    return result;
  }

  private populateResultFromOutcome(
    result: ActionResult,
    activeOutcome: ActionOutcome,
    outcomeRes: ReturnType<ActionService['processOutcome']>
  ) {
    result.updatedPlayer = outcomeRes.player;
    result.updatedTarget = outcomeRes.target;
    result.updatedLocation = outcomeRes.location;
    result.updatedOtherAgents = outcomeRes.updatedOtherAgents;
    result.updatedOtherLocations = outcomeRes.updatedOtherLocations;
    result.createdLocations = outcomeRes.createdLocations;
    result.spawnedAgents = outcomeRes.spawnedAgents;
    result.despawnedAgentIds = outcomeRes.despawnedAgentIds;
    result.playerTeleportLocationId = outcomeRes.playerTeleportLocationId;
    result.factionChanges = outcomeRes.factionChanges;
    result.worldVariables = outcomeRes.worldVariables;
    result.worldVariablesChanged = outcomeRes.worldVariablesChanged;
    result.storyFlagsAdded = outcomeRes.storyFlagsAdded;
    result.storyFlagsRemoved = outcomeRes.storyFlagsRemoved;
    result.turnDelta = outcomeRes.turnDelta;
    result.turnSet = outcomeRes.turnSet;
    result.audioDirectives = outcomeRes.audioDirectives;
    const mergedCinematics: CinematicEffectDirective[] = [...(outcomeRes.cinematicDirectives || [])];
    const directCutsceneId = activeOutcome.cutsceneId?.trim();
    if (
      directCutsceneId &&
      !mergedCinematics.some((d) => d.kind === 'PLAY_SCENE_ID' && d.sceneId === directCutsceneId)
    ) {
      mergedCinematics.push({ kind: 'PLAY_SCENE_ID', sceneId: directCutsceneId });
    }
    if (mergedCinematics.length > 0) {
      result.cinematicDirectives = mergedCinematics;
    }
    result.questDirectives = outcomeRes.questDirectives;
    result.effectNotes = outcomeRes.effectNotes;
    result.logs.push(...outcomeRes.logs);
    result.outcomeDisplayMode = activeOutcome.outcomeDisplayMode;
    result.customOutcomeText = outcomeRes.resolvedCustomOutcomeText;

    if (activeOutcome.trigger) {
      result.triggerUi = activeOutcome.trigger;
    }
    if (
      hasConfiguredOutcome(activeOutcome.combatVictoryOutcome) ||
      hasConfiguredOutcome(activeOutcome.combatDefeatOutcome) ||
      hasConfiguredOutcome(activeOutcome.combatFleeOutcome)
    ) {
      result.combatOutcomes = {
        victoryOutcome: activeOutcome.combatVictoryOutcome,
        defeatOutcome: activeOutcome.combatDefeatOutcome,
        fleeOutcome: activeOutcome.combatFleeOutcome,
      };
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
    const rng = extraCtx.rng || Math.random;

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

    // 2. Resolve Check (including dual success/failure outcomes + Nat 20 / Nat 1 rules)
    let activeOutcome: ActionOutcome | undefined;
    let isSuccess = true;

    if (action.isCheck) {
      const dc = action.difficultyClass ?? 10;
      let roll = 10;
      let total = 10;

      if (dieResult) {
        roll = dieResult.roll;
        total = dieResult.total;
      } else {
        const attr = action.checkAttribute || 'str';
        const mod = Math.floor(((tempPlayer.stats[attr] || 10) - 10) / 2);
        roll = Math.floor(rng() * 20) + 1;
        total = roll + mod;
        result.logs.push(`[${attr.toUpperCase()}] Rolled ${roll} -> ${total} (DC ${dc})`);
      }

      const resolved = resolveSkillCheckBranch(action, roll, total, rng);
      activeOutcome = resolved.outcome;
      isSuccess = resolved.passed;
      result.outcomeBranch = resolved.branch;
      result.outcomeTitle = resolved.outcomeTitle;
      result.outcomeTier = resolved.outcomeTier;
    } else {
      activeOutcome = action.success;
      result.outcomeBranch = 'success';
      result.outcomeTitle = action.success?.title;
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
      this.populateResultFromOutcome(result, activeOutcome, outcomeRes);
    }

    result.success = isSuccess;
    result.nextActionId = action.nextActionId;

    return result;
  }
}

export const actionService = new ActionService();
