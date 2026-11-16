import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { AnimatePresence } from 'framer-motion';
import {
  Agent,
  EventOption,
  GameEvent,
  PlayerQuestState,
  QuestDefinition,
  WorldNode,
} from '../types';
import { eventService } from '../services/eventService';
import { buildLocationDeck, getActiveDeckCard, advanceDeckIndex } from '../services/deckService';
import {
  buildQuestStarterCardAgentAndEvent,
  getEligibleQuestStarters,
  getQuestIdFromStarterCardId,
  isQuestStarterCardId,
} from '../services/questService';
import { EncounterOutcomeReport } from '../services/encounterOutcomeService';
import { assetService } from '../services/assetService';
import { CardTransition } from './CardTransition';
import { EncounterOutcomeCard } from './EncounterOutcomeCard';
import { CharacterHeader } from './CharacterHeader';
import { Shuffle, Compass, Layers, Flame } from 'lucide-react';

interface LocationExplorerProps {
  location: WorldNode;
  agents: Agent[];
  agentsMap?: Record<string, Agent>;
  playerAgent?: Agent;
  quests?: QuestDefinition[];
  questState?: PlayerQuestState;
  activeQuestCount?: number;
  activeEncounterOutcome?: EncounterOutcomeReport | null;
  onDismissEncounterOutcome?: () => void;
  isDiceRolling?: boolean;
  isOverlayBlocked?: boolean;
  onAcceptQuest?: (questId: string) => void;
  onRefuseQuest?: (questId: string) => void;
  onAgentClick: (agentId: string) => void;
  onEventAction?: (option: EventOption, event: GameEvent) => void;
  onPassTurn?: () => void;
  onCampRest?: () => void;
  onOpenMap?: () => void;
  onOpenHero?: () => void;
  onOpenLevelUp?: () => void;
  onOpenInventory?: () => void;
  onOpenQuests?: () => void;
  onOpenSpells?: () => void;
  onOpenTutorials?: () => void;
  onOpenSettings?: () => void;
  onReset?: () => void;
  controlMode?: 'swipe' | 'button' | 'hunter';
  currentTurn?: number;
  resourceNpcLastGatheredTurn?: Record<string, number>;
}

const EMPTY_QUEST_STATE: PlayerQuestState = {
  activeQuests: {},
  completedQuestIds: [],
  activeTheaterQuestId: null,
  refusedQuestIdsThisTurn: [],
};

const MODAL_TRIGGER_ACTION_TYPES = new Set([
  'COMBAT_START',
  'SIEGE_START',
  'DEFEND_START',
  'TRADE_START',
  'ALCHEMY_START',
  'OPEN_MAP',
  'COMBAT',
  'SIEGE',
  'DEFEND',
  'TRADE',
  'ALCHEMY',
  'MAP',
  'GATHER_RESOURCE_NPC',
]);

function isDirectModalAction(option: EventOption): boolean {
  if (!option.action) return false;
  if (option.id === 'opt_resource_leave' || option.action.id === 'act_leave') {
    return true;
  }
  if (option.action.type && MODAL_TRIGGER_ACTION_TYPES.has(option.action.type)) {
    return true;
  }
  if (
    !option.action.isCheck &&
    option.action.success?.trigger &&
    MODAL_TRIGGER_ACTION_TYPES.has(option.action.success.trigger)
  ) {
    return true;
  }
  return false;
}

export const LocationExplorer: React.FC<LocationExplorerProps> = ({
  location,
  agents,
  agentsMap,
  playerAgent,
  quests = [],
  questState = EMPTY_QUEST_STATE,
  activeQuestCount = 0,
  activeEncounterOutcome = null,
  onDismissEncounterOutcome,
  isDiceRolling = false,
  isOverlayBlocked = false,
  onAcceptQuest,
  onRefuseQuest,
  onAgentClick,
  onEventAction,
  onPassTurn,
  onCampRest,
  onOpenMap,
  onOpenHero,
  onOpenLevelUp,
  onOpenInventory,
  onOpenQuests,
  onOpenSpells,
  onOpenTutorials,
  onOpenSettings,
  onReset,
  controlMode = 'swipe',
  currentTurn = 0,
  resourceNpcLastGatheredTurn = {},
}) => {
  const baseAgentsMap = useMemo(() => {
    if (agentsMap) return agentsMap;
    const map: Record<string, Agent> = {};
    agents.forEach((a) => {
      map[a.id] = a;
    });
    return map;
  }, [agentsMap, agents]);

  const eligibleQuestStarters = useMemo(
    () =>
      getEligibleQuestStarters(
        quests,
        playerAgent,
        location,
        baseAgentsMap,
        questState
      ),
    [quests, playerAgent, location, baseAgentsMap, questState]
  );

  const questStarterCardsMap = useMemo(() => {
    const map: Record<string, { cardId: string; agent: Agent; event: GameEvent }> = {};
    eligibleQuestStarters.forEach((q) => {
      const built = buildQuestStarterCardAgentAndEvent(q, location.id);
      map[built.cardId] = built;
    });
    return map;
  }, [eligibleQuestStarters, location.id]);

  const resolvedAgentsMap = useMemo(() => {
    const combined: Record<string, Agent> = { ...baseAgentsMap };
    Object.keys(questStarterCardsMap).forEach((cardId) => {
      combined[cardId] = questStarterCardsMap[cardId].agent;
    });
    return combined;
  }, [baseAgentsMap, questStarterCardsMap]);

  const playerAgentId = playerAgent?.id || 'player';

  const buildCombinedDeck = useCallback(() => {
    const baseIds = buildLocationDeck(location, baseAgentsMap, playerAgentId);
    const starterIds = Object.keys(questStarterCardsMap);
    return [...starterIds, ...baseIds];
  }, [location, baseAgentsMap, playerAgentId, questStarterCardsMap]);

  const [deckIds, setDeckIds] = useState<string[]>(() => buildCombinedDeck());
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [deckSeed, setDeckSeed] = useState<number>(0);
  const [awaitingCheckResolution, setAwaitingCheckResolution] = useState<boolean>(false);

  const shuffleNewLocationDeck = useCallback(() => {
    const freshIds = buildCombinedDeck();
    setDeckIds(freshIds);
    setCurrentIndex(0);
    setDeckSeed((prev) => prev + 1);
  }, [buildCombinedDeck]);

  useEffect(() => {
    shuffleNewLocationDeck();
  }, [location.id]);

  useEffect(() => {
    setDeckIds((prevIds) => {
      const starterIds = Object.keys(questStarterCardsMap);
      if (prevIds.length === 0) {
        return buildCombinedDeck();
      }
      const stillValid = prevIds.filter((id) => {
        if (isQuestStarterCardId(id)) {
          return Boolean(questStarterCardsMap[id]);
        }
        const a = resolvedAgentsMap[id];
        return a && a.id !== playerAgentId && a.stats.hp > 0;
      });

      const currentSet = new Set(stillValid);
      const newStarters: string[] = [];
      starterIds.forEach((sId) => {
        if (!currentSet.has(sId)) {
          newStarters.push(sId);
          currentSet.add(sId);
        }
      });

      const locationIds = [
        ...(location.associatedAgentId ? [location.associatedAgentId] : []),
        ...location.presentAgentIds,
        ...(Object.values(resolvedAgentsMap) as Agent[])
          .filter((a) => a && a.locationId === location.id && a.id !== playerAgentId)
          .map((a) => a.id),
      ];

      locationIds.forEach((id) => {
        const a = resolvedAgentsMap[id];
        if (a && a.id !== playerAgentId && a.stats.hp > 0 && !currentSet.has(id)) {
          stillValid.push(id);
          currentSet.add(id);
        }
      });

      return [...newStarters, ...stillValid];
    });
  }, [
    resolvedAgentsMap,
    questStarterCardsMap,
    location.presentAgentIds,
    location.associatedAgentId,
    playerAgentId,
    buildCombinedDeck,
  ]);

  const { agent: activeCardAgent, resolvedIndex, remainingCount } = useMemo(
    () => getActiveDeckCard(deckIds, currentIndex, resolvedAgentsMap, playerAgentId),
    [deckIds, currentIndex, resolvedAgentsMap, playerAgentId]
  );

  const activeCardEvent = useMemo(() => {
    if (!activeCardAgent || !playerAgent) return null;
    if (isQuestStarterCardId(activeCardAgent.id)) {
      return questStarterCardsMap[activeCardAgent.id]?.event || null;
    }
    return eventService.getEvent(activeCardAgent, playerAgent, location, {
      currentTurn,
      resourceNpcLastGatheredTurn,
    });
  }, [
    activeCardAgent,
    playerAgent,
    location,
    deckSeed,
    questStarterCardsMap,
    currentTurn,
    resourceNpcLastGatheredTurn,
  ]);

  const advanceToNextEncounter = useCallback(() => {
    setCurrentIndex((prevIdx) => {
      const currentResolved = getActiveDeckCard(
        deckIds,
        prevIdx,
        resolvedAgentsMap,
        playerAgentId
      ).resolvedIndex;
      const { nextIndex } = advanceDeckIndex(
        deckIds,
        currentResolved,
        resolvedAgentsMap,
        playerAgentId
      );
      return nextIndex;
    });
  }, [deckIds, resolvedAgentsMap, playerAgentId]);

  const [hasDiceRollStarted, setHasDiceRollStarted] = useState<boolean>(false);

  // If a D20 check finished rolling and went straight into Combat instead of an OutcomeCard, advance deck
  useEffect(() => {
    if (awaitingCheckResolution && isDiceRolling && !hasDiceRollStarted) {
      setHasDiceRollStarted(true);
      return;
    }
    if (awaitingCheckResolution && hasDiceRollStarted && !isDiceRolling) {
      setAwaitingCheckResolution(false);
      setHasDiceRollStarted(false);
      if (!activeEncounterOutcome) {
        advanceToNextEncounter();
      }
    }
  }, [awaitingCheckResolution, hasDiceRollStarted, isDiceRolling, activeEncounterOutcome, advanceToNextEncounter]);

  const handleContinueFromOutcome = useCallback(() => {
    onDismissEncounterOutcome?.();
    advanceToNextEncounter();
  }, [onDismissEncounterOutcome, advanceToNextEncounter]);

  const handleCardOption = (option: EventOption) => {
    if (!activeCardAgent || !activeCardEvent) return;

    if (isQuestStarterCardId(activeCardAgent.id)) {
      const questId = getQuestIdFromStarterCardId(activeCardAgent.id);
      if (questId) {
        if (option.action?.type === 'ACCEPT_QUEST' || option.id.startsWith('accept_')) {
          onAcceptQuest?.(questId);
        } else {
          onRefuseQuest?.(questId);
        }
      }
      return;
    }

    if (option.action?.isCheck) {
      setAwaitingCheckResolution(true);
      setHasDiceRollStarted(false);
    }

    if (onEventAction) {
      onEventAction(option, activeCardEvent);
    } else {
      onAgentClick(activeCardAgent.id);
    }

    // If the action opens a sub-modal directly (Combat, Trade, Alchemy, Map, Resource Gather, Leave), advance deck index now
    // Otherwise, wait for the player to read the EncounterOutcomeCard and click "Next Encounter"
    if (isDirectModalAction(option)) {
      advanceToNextEncounter();
    }
  };

  const handleSkipToNextCard = () => {
    onDismissEncounterOutcome?.();
    advanceToNextEncounter();
  };

  const handleShuffleNextTurn = () => {
    onDismissEncounterOutcome?.();
    if (onPassTurn) {
      onPassTurn();
    }
    const freshIds = buildCombinedDeck();
    setDeckIds(freshIds);
    setCurrentIndex(0);
    setDeckSeed((prev) => prev + 1);
  };

  const handleCampRestDeck = () => {
    onCampRest?.();
    const freshIds = buildCombinedDeck();
    setDeckIds(freshIds);
    setCurrentIndex(0);
    setDeckSeed((prev) => prev + 1);
  };

  const isDeckExhausted = !activeCardAgent || resolvedIndex >= deckIds.length;

  return (
    <div className="relative w-full h-full flex flex-col justify-between overflow-hidden select-none bg-[#0b0d0e]">
      {/* Top-Left Hero Summary & Top-Right Menu */}
      {playerAgent && (
        <CharacterHeader
          agent={playerAgent}
          location={location}
          activeQuestCount={activeQuestCount}
          onReset={onReset || (() => {})}
          onOpenHero={onOpenHero}
          onOpenLevelUp={onOpenLevelUp}
          onOpenInventory={onOpenInventory}
          onOpenMap={onOpenMap}
          onOpenQuests={onOpenQuests}
          onOpenSpells={onOpenSpells}
          onOpenTutorials={onOpenTutorials}
          onOpenSettings={onOpenSettings}
          onShuffleTurn={handleShuffleNextTurn}
          onSkipCard={handleSkipToNextCard}
          canSkipCard={!isDeckExhausted && remainingCount > 1 && !activeEncounterOutcome}
        />
      )}

      {/* Main Full-Screen Interactive Perspective Stage */}
      <div className="relative flex-1 w-full h-full overflow-hidden flex items-center justify-center">
        <AnimatePresence mode="wait">
          {activeEncounterOutcome && !isDiceRolling ? (
            <EncounterOutcomeCard
              key={activeEncounterOutcome.id}
              report={activeEncounterOutcome}
              location={location}
              onContinue={handleContinueFromOutcome}
              hasMoreEncounters={remainingCount > 1}
            />
          ) : !isDeckExhausted && activeCardAgent && activeCardEvent ? (
            <CardTransition
              key={`${activeCardAgent.id}_${resolvedIndex}_${deckSeed}`}
              event={activeCardEvent}
              agent={activeCardAgent}
              location={location}
              playerAgent={playerAgent}
              currentTurn={currentTurn}
              resourceNpcLastGatheredTurn={resourceNpcLastGatheredTurn}
              isOverlayBlocked={isOverlayBlocked}
              mode={controlMode}
              onAction={handleCardOption}
              deckPositionLabel={`${resolvedIndex + 1}/${deckIds.length}`}
              remainingCards={Math.max(0, remainingCount - 1)}
            />
          ) : (
            <div
              key="location-cleared"
              className="relative w-full h-full flex items-center justify-center"
            >
              <div
                className="absolute inset-0 transition-all duration-700 opacity-60"
                style={assetService.getBackgroundStyle(
                  location.backgroundImage,
                  location.name,
                  location.environmentTheme
                )}
              />
              <div className="relative z-30 w-full max-w-sm mx-4 bg-[#111316]/92 border border-white/12 rounded-2xl p-6 text-center shadow-2xl flex flex-col items-center gap-4">
                <div className="w-11 h-11 rounded-xl bg-[#181c21] border border-white/10 flex items-center justify-center text-[#d9b664]">
                  <Layers size={20} />
                </div>
                <div>
                  <h3 className="text-lg font-serif font-semibold text-stone-100">
                    {location.name} Cleared
                  </h3>
                  <p className="text-xs text-stone-400 mt-1 leading-relaxed">
                    All encounters in{' '}
                    <span className="text-stone-200 font-medium">{location.name}</span> have been
                    resolved.
                  </p>
                </div>

                <div className="flex flex-wrap gap-2.5 w-full pt-1">
                  {onCampRest && (
                    <button
                      type="button"
                      data-testid="camp-rest-btn"
                      onClick={handleCampRestDeck}
                      className="flex-1 min-w-[130px] flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-[#d9b664] hover:bg-[#e5c67a] text-[#0b0d0e] font-semibold text-xs transition-colors active:scale-95 cursor-pointer whitespace-nowrap"
                    >
                      <Flame size={14} />
                      Rest / Make Camp
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleShuffleNextTurn}
                    className={`flex-1 min-w-[120px] flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl font-semibold text-xs transition-colors active:scale-95 cursor-pointer whitespace-nowrap ${
                      onCampRest
                        ? 'bg-[#191d22] hover:bg-[#232830] text-stone-200 border border-white/10'
                        : 'bg-[#d9b664] hover:bg-[#e5c67a] text-[#0b0d0e]'
                    }`}
                  >
                    <Shuffle size={14} />
                    Next Turn
                  </button>
                  {onOpenMap && (
                    <button
                      type="button"
                      onClick={onOpenMap}
                      className="flex-1 min-w-[120px] flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-[#191d22] hover:bg-[#232830] text-stone-200 border border-white/10 font-semibold text-xs transition-colors active:scale-95 cursor-pointer whitespace-nowrap"
                    >
                      <Compass size={14} />
                      Open Map
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};
