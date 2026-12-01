import {
  Agent,
  Condition,
  EventDefinition,
  GameEvent,
  PlayerQuestState,
  QuestDefinition,
  StoryTreeState,
  VariableValue,
  WorldNode,
} from '../types';
import { modService } from './modService';
import {
  canGatherFromResourceNpc,
  getEffectiveYieldRange,
  isResourceNpc,
  normalizeResourceConfig,
} from './resourceService';
import { getActiveStoryOptionForAgent } from './storyTreeService';
import { getQuestCardOptionsForAgent } from './questService';
import {
  evaluateCondition as evaluateUniversalCondition,
  interpolateTemplate,
  resolveEventOptions,
  VariableEvalContext,
} from './variableEngine';
import { ACT_LEAVE } from '../static/actionData';

export interface GetEventContextOptions {
  currentTurn?: number;
  resourceNpcLastGatheredTurn?: Record<string, number>;
  storyTreeState?: StoryTreeState;
  factionStandings?: Record<string, number>;
  worldVariables?: Record<string, VariableValue>;
  allAgents?: Record<string, Agent>;
  quests?: QuestDefinition[];
  questState?: PlayerQuestState;
}

class EventService {
  private evaluateCondition(
    cond: Condition,
    ctx: VariableEvalContext
  ): boolean {
    return evaluateUniversalCondition(cond, ctx);
  }

  public getEvent(
    target: Agent,
    player: Agent,
    location: WorldNode,
    options: GetEventContextOptions = {}
  ): GameEvent {
    const evalCtx: VariableEvalContext = {
      target,
      player,
      location,
      storyTreeState: options.storyTreeState,
      factionStandings: options.factionStandings,
      worldVariables: options.worldVariables,
      turnCount: options.currentTurn ?? 0,
      allAgents: options.allAgents,
    };

    const activeStoryInjection = getActiveStoryOptionForAgent(
      target.id,
      options.storyTreeState,
      modService.getMergedStoryNodes()
    );

    if (isResourceNpc(target)) {
      const config = normalizeResourceConfig(target.resourceConfig);
      const effective = getEffectiveYieldRange(config, player.stats);
      const currentTurn = options.currentTurn ?? 0;
      const lastMap = options.resourceNpcLastGatheredTurn || {};
      const cooldown = canGatherFromResourceNpc(target.id, config, currentTurn, lastMap);
      const itemsCatalog = modService.getMergedItems();
      const itemNames = config.yieldItems
        .map((id) => itemsCatalog[id]?.name || id)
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

      const resourceOptions = [
        {
          id: 'opt_resource_gather',
          label: cooldown.allowed
            ? `${gatherActionLabel} (${rangeText})`
            : `Cooldown (${cooldown.remainingTurns}t)`,
          action: {
            id: 'act_gather_resource_npc',
            type: 'GATHER_RESOURCE_NPC',
            success: { trigger: 'CLOSE' as const },
          },
        },
        {
          id: 'opt_resource_leave',
          label: 'Leave',
          action: ACT_LEAVE,
        },
      ];

      if (activeStoryInjection) {
        resourceOptions.push(activeStoryInjection.option);
      }

      return {
        id: `evt_resource_${target.id}_t${currentTurn}_${cooldown.allowed ? 'ready' : 'cd'}`,
        definitionId: 'evt_resource_npc_gather',
        targetAgentId: target.id,
        locationId: location.id,
        description: activeStoryInjection
          ? `${activeStoryInjection.node.summary} Possible yields: ${itemNames}.`
          : cooldown.allowed
            ? `Possible yields: ${itemNames}. Collects ${rangeText} units per visit${bonusNote}.`
            : `Possible yields: ${itemNames}. Already gathered recently — ready again in ${cooldown.remainingTurns} turn${cooldown.remainingTurns === 1 ? '' : 's'}.`,
        options: resourceOptions,
        storyNodeId: activeStoryInjection?.node.id,
        storyNodeTitle: activeStoryInjection?.node.title,
      };
    }

    const definitions: EventDefinition[] = modService.getMergedEvents();
    const actionsMap = modService.getMergedActions();

    const matched =
      definitions.find((def) =>
        def.conditions.every((c) => this.evaluateCondition(c, evalCtx))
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
            action: { id: 'act_leave', success: { log: 'You step away.', trigger: 'CLOSE' } },
          },
        ],
      };

    const removedSet = new Set(target.removedOptionIds || []);
    const baseOptions = (matched.options || []).filter((opt) => !removedSet.has(opt.id));
    const npcAttached = Array.isArray(target.attachedOptions)
      ? target.attachedOptions.filter((opt) => !removedSet.has(opt.id))
      : [];
    // Merge NPC-attached options ahead/alongside event options without mutating global EventDefinition
    const combinedRawOptions = [...baseOptions];
    npcAttached.forEach((npcOpt) => {
      const existingIdx = combinedRawOptions.findIndex((o) => o.id === npcOpt.id);
      if (existingIdx >= 0) {
        combinedRawOptions[existingIdx] = npcOpt;
      } else {
        combinedRawOptions.push(npcOpt);
      }
    });

    const validOptions = resolveEventOptions(combinedRawOptions, evalCtx, actionsMap, 4);

    // Inject active Story Focus action & active Nonlinear Quest card options (capped at 4 directional options)
    const finalOptions = [...validOptions];
    const injectOption = (opt: (typeof finalOptions)[number], preferredIndex = 2) => {
      if (finalOptions.some((o) => o.id === opt.id)) return;
      if (finalOptions.length >= 4) {
        const idx = Math.min(preferredIndex, finalOptions.length - 1);
        finalOptions[idx] = opt;
      } else {
        finalOptions.push(opt);
      }
    };

    if (activeStoryInjection) {
      injectOption(activeStoryInjection.option, 2);
    }

    const activeQuestsCatalog = options.quests || modService.getMergedQuests();
    const questCardInjections = getQuestCardOptionsForAgent(
      target,
      activeQuestsCatalog,
      options.questState
    );
    questCardInjections.forEach((entry, idx) => {
      // Place on UP (index 2) or DOWN (index 3) so primary interaction (LEFT) and leave (RIGHT) stay intact
      const slotIndex = activeStoryInjection ? 3 : idx === 0 ? 2 : 3;
      injectOption(entry.option, slotIndex);
    });

    const resolvedDescription = interpolateTemplate(matched.description, evalCtx);

    return {
      id: `evt_${target.id}_${matched.id}${activeStoryInjection ? `_story_${activeStoryInjection.node.id}` : ''}${questCardInjections.length > 0 ? `_q_${questCardInjections.map((q) => q.override.id).join('_')}` : ''}`,
      definitionId: matched.id,
      targetAgentId: target.id,
      locationId: location.id,
      description: resolvedDescription,
      options: finalOptions,
      storyNodeId: activeStoryInjection?.node.id,
      storyNodeTitle: activeStoryInjection?.node.title,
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
      .filter((id) => id !== player.id)
      .map((id) => agents[id])
      .filter((a) => a && a.stats.hp > 0);

    if (candidates.length === 0) return null;

    const hostile = candidates.find((a) => a.type === 'MONSTER');
    const chosen = hostile || candidates[0];
    return this.getEvent(chosen, player, location, {
      ...options,
      allAgents: options.allAgents || agents,
    });
  }
}

export const eventService = new EventService();
