import React, { useState, useEffect, useMemo, useCallback } from 'react';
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
import { assetService } from '../services/assetService';
import { CardTransition } from './CardTransition';
import { CharacterHeader } from './CharacterHeader';
import { Shuffle, Compass, Layers } from 'lucide-react';

interface LocationExplorerProps {
  location: WorldNode;
  agents: Agent[];
  agentsMap?: Record<string, Agent>;
  playerAgent?: Agent;
  quests?: QuestDefinition[];
  questState?: PlayerQuestState;
  activeQuestCount?: number;
  onAcceptQuest?: (questId: string) => void;
  onRefuseQuest?: (questId: string) => void;
  onAgentClick: (agentId: string) => void;
  onEventAction?: (option: EventOption, event: GameEvent) => void;
  onPassTurn?: () => void;
  onOpenMap?: () => void;
  onOpenHero?: () => void;
  onOpenInventory?: () => void;
  onOpenQuests?: () => void;
  onOpenSpells?: () => void;
  onOpenSettings?: () => void;
  onReset?: () => void;
  controlMode?: 'swipe' | 'button' | 'hunter';
}

const EMPTY_QUEST_STATE: PlayerQuestState = {
  activeQuests: {},
  completedQuestIds: [],
  activeTheaterQuestId: null,
  refusedQuestIdsThisTurn: [],
};

export const LocationExplorer: React.FC<LocationExplorerProps> = ({
  location,
  agents,
  agentsMap,
  playerAgent,
  quests = [],
  questState = EMPTY_QUEST_STATE,
  activeQuestCount = 0,
  onAcceptQuest,
  onRefuseQuest,
  onAgentClick,
  onEventAction,
  onPassTurn,
  onOpenMap,
  onOpenHero,
  onOpenInventory,
  onOpenQuests,
  onOpenSpells,
  onOpenSettings,
  onReset,
  controlMode = 'swipe',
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
    return eventService.getEvent(activeCardAgent, playerAgent, location);
  }, [activeCardAgent, playerAgent, location, deckSeed, questStarterCardsMap]);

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

    if (onEventAction) {
      onEventAction(option, activeCardEvent);
    } else {
      onAgentClick(activeCardAgent.id);
    }

    const { nextIndex } = advanceDeckIndex(deckIds, resolvedIndex, resolvedAgentsMap, playerAgentId);
    setCurrentIndex(nextIndex);
  };

  const handleSkipToNextCard = () => {
    const { nextIndex } = advanceDeckIndex(deckIds, resolvedIndex, resolvedAgentsMap, playerAgentId);
    setCurrentIndex(nextIndex);
  };

  const handleShuffleNextTurn = () => {
    if (onPassTurn) {
      onPassTurn();
    }
    const freshIds = buildCombinedDeck();
    setDeckIds(freshIds);
    setCurrentIndex(0);
    setDeckSeed((prev) => prev + 1);
  };

  const isDeckExhausted = !activeCardAgent || resolvedIndex >= deckIds.length;

  return (
    <div className="relative w-full h-full flex flex-col justify-between overflow-hidden select-none bg-[#0d1c16]">
      {/* Reference-Matched Top-Left Portrait/Stats Panel & Top-Right MENU Tablet */}
      {playerAgent && (
        <CharacterHeader
          agent={playerAgent}
          location={location}
          activeQuestCount={activeQuestCount}
          onReset={onReset || (() => {})}
          onOpenHero={onOpenHero}
          onOpenInventory={onOpenInventory}
          onOpenMap={onOpenMap}
          onOpenQuests={onOpenQuests}
          onOpenSpells={onOpenSpells}
          onOpenSettings={onOpenSettings}
          onShuffleTurn={handleShuffleNextTurn}
          onSkipCard={handleSkipToNextCard}
          canSkipCard={!isDeckExhausted && remainingCount > 1}
        />
      )}

      {/* Main Full-Screen Interactive Perspective Stage */}
      <div className="relative flex-1 w-full h-full overflow-hidden flex items-center justify-center">
        {!isDeckExhausted && activeCardAgent && activeCardEvent ? (
          <CardTransition
            key={`${activeCardAgent.id}_${resolvedIndex}_${deckSeed}`}
            event={activeCardEvent}
            agent={activeCardAgent}
            location={location}
            mode={controlMode}
            onAction={handleCardOption}
            deckPositionLabel={`${resolvedIndex + 1}/${deckIds.length}`}
            remainingCards={Math.max(0, remainingCount - 1)}
          />
        ) : (
          <div className="relative w-full h-full flex items-center justify-center">
            <div
              className="absolute inset-0 transition-all duration-700"
              style={assetService.getBackgroundStyle(location.backgroundImage)}
            />
            <div className="relative z-30 w-full max-w-md mx-4 bg-[#38342e] border-[3px] border-[#6e675b] rounded-[6px] p-6 text-center shadow-2xl flex flex-col items-center gap-4">
              <div className="w-12 h-12 rounded-full bg-amber-950/50 border border-rpg-gold/60 flex items-center justify-center text-rpg-gold">
                <Layers size={22} />
              </div>
              <div>
                <h3 className="text-lg font-serif font-bold text-[#e6c473]">
                  {location.name} Cleared
                </h3>
                <p className="text-xs text-stone-300 mt-1 leading-relaxed">
                  All encounters in <span className="text-amber-200 font-bold">{location.name}</span> have been resolved.
                </p>
              </div>

              <div className="flex gap-2.5 w-full pt-1">
                <button
                  type="button"
                  onClick={handleShuffleNextTurn}
                  className="flex-1 flex items-center justify-center gap-1.5 py-2.5 px-4 rounded bg-rpg-gold hover:bg-amber-400 text-black font-bold text-xs uppercase tracking-wider shadow-lg transition-transform active:scale-95"
                >
                  <Shuffle size={14} />
                  Next Turn
                </button>
                {onOpenMap && (
                  <button
                    type="button"
                    onClick={onOpenMap}
                    className="flex-1 flex items-center justify-center gap-1.5 py-2.5 px-4 rounded bg-stone-900 hover:bg-stone-800 text-stone-200 border border-stone-700 font-bold text-xs uppercase tracking-wider transition-transform active:scale-95"
                  >
                    <Compass size={14} />
                    Open Map
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
