import React, { useEffect, useState } from 'react';
import { MapModal } from './components/MapModal';
import { InventoryModal } from './components/InventoryModal';
import { TradeModal } from './components/TradeModal';
import { HeroModal } from './components/HeroModal';
import { EventModal } from './components/EventModal';
import { SettingsModal } from './components/SettingsModal';
import { SpellBookModal } from './components/SpellBookModal';
import { CombatModal } from './components/CombatModal';
import { AlchemyModal } from './components/AlchemyModal';
import { GameOverModal } from './components/GameOverModal';
import { QuestTheaterModal } from './components/QuestTheaterModal';
import { QuestJournalModal } from './components/QuestJournalModal';
import { VFXLayer } from './components/VFXLayer';
import { GameLogViewer } from './components/GameLogViewer';
import { D20Roller } from './components/D20Roller';
import { MainMenu } from './components/MainMenu';
import { LocationExplorer } from './components/LocationExplorer';
import { EditorDashboard } from './components/editor/EditorDashboard';
import { EntityManager } from './components/editor/EntityManager';
import { AgentEditor } from './components/editor/AgentEditor';
import { ItemEditor } from './components/editor/ItemEditor';
import { SpellEditor } from './components/editor/SpellEditor';
import { AbilityEditor } from './components/editor/AbilityEditor';
import { WorldEditor } from './components/editor/WorldEditor';
import { SpawnEditor } from './components/editor/SpawnEditor';
import { ActionEditor } from './components/editor/ActionEditor';
import { EventEditor } from './components/editor/EventEditor';
import { QuestEditor } from './components/editor/QuestEditor';
import { SimulationDashboard } from './components/simulation/SimulationDashboard';
import { useGame } from './context/GameContext';
import { ActiveQuestProgress } from './types';
import { X } from 'lucide-react';

type ViewState = 'MENU' | 'GAME' | 'EDITOR' | 'SIMULATION';
type EditorState =
  | 'DASHBOARD'
  | 'ENTITY_MANAGER'
  | 'AGENT_EDITOR'
  | 'ITEM_EDITOR'
  | 'SPELL_EDITOR'
  | 'ABILITY_EDITOR'
  | 'WORLD_EDITOR'
  | 'SPAWN_EDITOR'
  | 'ACTION_EDITOR'
  | 'EVENT_EDITOR'
  | 'QUEST_EDITOR';

const App: React.FC = () => {
  const { state, actions } = useGame();
  const [view, setView] = useState<ViewState>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') return 'GAME';
    }
    return 'MENU';
  });
  const [editorState, setEditorState] = useState<EditorState>('DASHBOARD');
  const [editorTargetId, setEditorTargetId] = useState<string | null>(null);
  const [showLog, setShowLog] = useState(false);

  const {
    agents,
    worldNodes,
    quests,
    questState,
    logs,
    isLoading,
    playerAgent,
    currentLocation,
    activeEvent,
    activeTradePartnerId,
    combatState,
    currentVfx,
    gameSettings,
    diceRollRequest,
    uiState,
  } = state;

  const {
    isMapOpen,
    isInventoryOpen,
    isHeroOpen,
    isSettingsOpen,
    isSpellBookOpen,
    isTradeOpen,
    isCombatOpen,
    isAlchemyOpen,
    isQuestJournalOpen,
  } = uiState;

  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (view === 'MENU') {
      document.body.dataset.state = 'title';
    } else if (playerAgent && playerAgent.stats.hp <= 0) {
      document.body.dataset.state = 'gameover';
    } else if (view === 'GAME') {
      document.body.dataset.state = 'playing';
    } else {
      document.body.dataset.state = view.toLowerCase();
    }
  }, [view, playerAgent]);

  useEffect(() => {
    const root = document.documentElement;
    let baseSize = 14;
    if (gameSettings.fontSize === 'large') baseSize = 15;
    else if (gameSettings.fontSize === 'huge') baseSize = 16;
    root.style.fontSize = `${baseSize}px`;
  }, [gameSettings.fontSize]);

  const openCategoryEditor = (cat: string, targetId: string | null = null) => {
    setEditorTargetId(targetId);
    if (cat === 'manager') setEditorState('ENTITY_MANAGER');
    else if (cat === 'quests') setEditorState('QUEST_EDITOR');
    else if (cat === 'agents') setEditorState('AGENT_EDITOR');
    else if (cat === 'items') setEditorState('ITEM_EDITOR');
    else if (cat === 'spells') setEditorState('SPELL_EDITOR');
    else if (cat === 'skills') setEditorState('ABILITY_EDITOR');
    else if (cat === 'world') setEditorState('WORLD_EDITOR');
    else if (cat === 'mobs') setEditorState('SPAWN_EDITOR');
    else if (cat === 'actions') setEditorState('ACTION_EDITOR');
    else if (cat === 'events') setEditorState('EVENT_EDITOR');
  };

  const renderContent = () => {
    if (isLoading) {
      return (
        <div className="h-full bg-rpg-dark flex items-center justify-center flex-col gap-4">
          <div className="w-10 h-10 border-2 border-rpg-gold border-t-transparent rounded-full animate-spin"></div>
          <p className="text-rpg-gold font-serif tracking-widest text-xs animate-pulse uppercase">
            Shuffling Realm Deck...
          </p>
        </div>
      );
    }

    if (view === 'SIMULATION') {
      return <SimulationDashboard onBack={() => setView('MENU')} />;
    }

    if (view === 'EDITOR') {
      if (editorState === 'ENTITY_MANAGER') {
        return (
          <EntityManager
            onBack={() => setEditorState('DASHBOARD')}
            onOpenEditor={(cat, targetId) => openCategoryEditor(cat, targetId || null)}
          />
        );
      }
      if (editorState === 'QUEST_EDITOR') {
        return (
          <QuestEditor
            initialSelectedId={editorTargetId}
            onBack={() => setEditorState('DASHBOARD')}
          />
        );
      }
      if (editorState === 'AGENT_EDITOR') {
        return (
          <AgentEditor
            initialSelectedId={editorTargetId}
            onBack={() => setEditorState('DASHBOARD')}
          />
        );
      }
      if (editorState === 'ITEM_EDITOR') {
        return (
          <ItemEditor
            initialSelectedId={editorTargetId}
            onBack={() => setEditorState('DASHBOARD')}
          />
        );
      }
      if (editorState === 'SPELL_EDITOR') {
        return (
          <SpellEditor
            initialSelectedId={editorTargetId}
            onBack={() => setEditorState('DASHBOARD')}
          />
        );
      }
      if (editorState === 'ABILITY_EDITOR') {
        return (
          <AbilityEditor
            initialSelectedId={editorTargetId}
            onBack={() => setEditorState('DASHBOARD')}
          />
        );
      }
      if (editorState === 'WORLD_EDITOR') {
        return (
          <WorldEditor
            initialSelectedId={editorTargetId}
            onBack={() => setEditorState('DASHBOARD')}
          />
        );
      }
      if (editorState === 'SPAWN_EDITOR') {
        return <SpawnEditor onBack={() => setEditorState('DASHBOARD')} />;
      }
      if (editorState === 'ACTION_EDITOR') {
        return (
          <ActionEditor
            initialSelectedId={editorTargetId}
            onBack={() => setEditorState('DASHBOARD')}
          />
        );
      }
      if (editorState === 'EVENT_EDITOR') {
        return (
          <EventEditor
            initialSelectedId={editorTargetId}
            onBack={() => setEditorState('DASHBOARD')}
          />
        );
      }

      return (
        <EditorDashboard
          onSelectCategory={(cat) => openCategoryEditor(cat, null)}
          onExit={() => {
            actions.reloadMods();
            setView('MENU');
          }}
        />
      );
    }

    if (view === 'MENU') {
      return (
        <MainMenu
          onNewGame={() => {
            actions.handleReset();
            setView('GAME');
          }}
          onContinue={() => {
            const success = actions.handleLoadGame();
            if (success) setView('GAME');
            else {
              actions.handleReset();
              setView('GAME');
            }
          }}
          onMods={() => {
            setEditorState('DASHBOARD');
            setView('EDITOR');
          }}
          onTools={() => {
            setEditorState('DASHBOARD');
            setView('EDITOR');
          }}
          onSimulation={() => setView('SIMULATION')}
        />
      );
    }

    const visibleAgentIds = [...currentLocation.presentAgentIds];
    if (currentLocation.associatedAgentId)
      visibleAgentIds.unshift(currentLocation.associatedAgentId);

    const uniqueIds = Array.from(new Set(visibleAgentIds));
    const visibleAgents = uniqueIds.map((id) => agents[id]).filter(Boolean);

    const activeTheaterQuest = questState.activeTheaterQuestId
      ? quests.find((q) => q.id === questState.activeTheaterQuestId) || null
      : null;
    const activeTheaterProgress = questState.activeTheaterQuestId
      ? questState.activeQuests[questState.activeTheaterQuestId] || null
      : null;

    const activeQuestCount = (
      Object.values(questState.activeQuests || {}) as ActiveQuestProgress[]
    ).filter((p) => !p.isCompleted).length;

    return (
      <div className="h-full flex flex-col relative overflow-hidden bg-[#0d1c16]">
        <VFXLayer
          effect={currentVfx}
          hpPercentage={playerAgent ? (playerAgent.stats.hp / playerAgent.stats.maxHp) * 100 : 100}
          onEffectComplete={actions.clearCombatVfx}
        />

        <main className="flex-1 flex flex-col relative overflow-hidden">
          <div className="flex-1 relative overflow-hidden">
            <LocationExplorer
              location={currentLocation}
              agents={visibleAgents}
              agentsMap={agents}
              playerAgent={playerAgent}
              quests={quests}
              questState={questState}
              activeQuestCount={activeQuestCount}
              onAcceptQuest={actions.acceptQuest}
              onRefuseQuest={actions.refuseQuest}
              onAgentClick={actions.handleAgentClick}
              onEventAction={actions.handleEventAction}
              onPassTurn={() => actions.handlePassTurn(false)}
              onOpenMap={() => actions.setUiState((prev) => ({ ...prev, isMapOpen: true }))}
              onOpenHero={() => actions.setUiState((prev) => ({ ...prev, isHeroOpen: true }))}
              onOpenInventory={() =>
                actions.setUiState((prev) => ({ ...prev, isInventoryOpen: true }))
              }
              onOpenQuests={() =>
                actions.setUiState((prev) => ({ ...prev, isQuestJournalOpen: true }))
              }
              onOpenSpells={() =>
                actions.setUiState((prev) => ({ ...prev, isSpellBookOpen: true }))
              }
              onOpenSettings={() =>
                actions.setUiState((prev) => ({ ...prev, isSettingsOpen: true }))
              }
              onReset={() => setView('MENU')}
              controlMode={gameSettings.controlMode}
            />
          </div>

          {/* =================================================================
              BOTTOM-RIGHT: STONE & PARCHMENT "log" BOX (VISIBLE ON MOBILE & DESKTOP)
          ================================================================= */}
          <div
            onClick={() => setShowLog(!showLog)}
            title="Click to expand full Chronicle Log"
            className="flex fixed bottom-2 right-2 sm:bottom-3.5 sm:right-3.5 z-40 w-[112px] sm:w-56 h-24 sm:h-28 rounded-[4px] border-[2px] sm:border-[3px] border-[#5e584e] bg-gradient-to-b from-[#bfb094] via-[#ab9c81] to-[#8c7e66] shadow-[0_10px_28px_rgba(0,0,0,0.95),inset_0_0_0_2px_#26221c] cursor-pointer overflow-hidden select-none"
          >
            <div className="flex-1 p-1.5 sm:p-2 overflow-hidden flex flex-col">
              <div className="font-serif font-bold text-[10px] sm:text-xs text-[#1c1712] border-b border-[#4a4033]/50 pb-0.5 mb-1 leading-none">
                log
              </div>
              <div className="flex-1 overflow-y-auto space-y-1 pr-0.5 sm:pr-1">
                {logs.slice(0, 4).map((entry, idx) => (
                  <p
                    key={entry.id || idx}
                    className="font-serif text-[8.5px] sm:text-[10px] leading-tight text-[#1c1712]"
                  >
                    <span className="font-bold text-[#3b2f22]">[{entry.turn}]</span>{' '}
                    {entry.message}
                  </p>
                ))}
              </div>
            </div>
            {/* Carved Stone Faux Scrollbar Track on Right Edge */}
            <div className="w-2.5 sm:w-3.5 h-full bg-[#6e6454] border-l sm:border-l-2 border-[#3b342b] flex flex-col items-center justify-between py-1 shrink-0">
              <div className="w-1.5 sm:w-2 h-1.5 sm:h-2 border border-[#2b251e] bg-[#8f8370]" />
              <div className="w-1.5 sm:w-2 h-5 sm:h-6 border border-[#2b251e] bg-[#9e917c]" />
              <div className="w-1.5 sm:w-2 h-1.5 sm:h-2 border border-[#2b251e] bg-[#8f8370]" />
            </div>
          </div>

          {showLog && (
            <div className="fixed bottom-32 right-3.5 w-80 sm:w-96 h-60 bg-stone-950/95 backdrop-blur-md border-2 border-[#6e685e] rounded-xl shadow-2xl z-50 flex flex-col overflow-hidden">
              <div className="flex items-center justify-between px-3 py-2 border-b border-stone-800 bg-stone-900/60">
                <span className="text-[11px] font-bold uppercase tracking-wider text-rpg-gold">
                  Chronicle Log
                </span>
                <button
                  type="button"
                  onClick={() => setShowLog(false)}
                  className="text-stone-400 hover:text-white"
                >
                  <X size={14} />
                </button>
              </div>
              <div className="flex-1 overflow-hidden relative">
                <GameLogViewer logs={logs} />
              </div>
            </div>
          )}
        </main>

        <QuestTheaterModal
          quest={activeTheaterQuest}
          progress={activeTheaterProgress}
          isCombatOpen={isCombatOpen}
          onSelectOption={actions.handleQuestStepOption}
          onPauseTheater={actions.closeQuestTheater}
        />

        <QuestJournalModal
          isOpen={isQuestJournalOpen}
          onClose={() => actions.setUiState((prev) => ({ ...prev, isQuestJournalOpen: false }))}
          quests={quests}
          questState={questState}
          playerAgent={playerAgent}
          currentLocation={currentLocation}
          agentsMap={agents}
          onResumeQuest={actions.openQuestTheater}
          onAcceptQuest={(questId) => {
            actions.setUiState((prev) => ({ ...prev, isQuestJournalOpen: false }));
            actions.acceptQuest(questId);
          }}
        />

        <MapModal
          isOpen={isMapOpen}
          onClose={() => actions.setUiState((prev) => ({ ...prev, isMapOpen: false }))}
          nodes={worldNodes}
          playerAgent={playerAgent}
          onTravel={(nodeId) => {
            actions.handleTravel(nodeId);
            actions.setUiState((prev) => ({ ...prev, isMapOpen: false }));
          }}
        />
        {playerAgent && (
          <InventoryModal
            isOpen={isInventoryOpen}
            onClose={() => actions.setUiState((prev) => ({ ...prev, isInventoryOpen: false }))}
            agent={playerAgent}
            onEquip={actions.handleEquipItem}
            onUnequip={actions.handleUnequipItem}
            onUse={actions.handleUseItem}
          />
        )}
        {playerAgent && (
          <HeroModal
            isOpen={isHeroOpen}
            onClose={() => actions.setUiState((prev) => ({ ...prev, isHeroOpen: false }))}
            agent={playerAgent}
            onUnequip={actions.handleUnequipItem}
          />
        )}
        {playerAgent && (
          <SpellBookModal
            isOpen={isSpellBookOpen}
            onClose={() => actions.setUiState((prev) => ({ ...prev, isSpellBookOpen: false }))}
            agent={playerAgent}
            onCast={actions.handleCastSpell}
          />
        )}
        <SettingsModal
          isOpen={isSettingsOpen}
          onClose={() => actions.setUiState((prev) => ({ ...prev, isSettingsOpen: false }))}
          settings={gameSettings}
          onUpdateSettings={(newSettings) =>
            actions.setGameSettings((prev) => ({ ...prev, ...newSettings }))
          }
          onResetGame={() => {
            actions.handleReset();
            setView('MENU');
          }}
        />

        <EventModal
          event={activeEvent}
          agents={agents}
          nodes={worldNodes}
          onAction={actions.handleEventAction}
          mode={gameSettings.controlMode}
        />

        {diceRollRequest && (
          <D20Roller
            attribute={diceRollRequest.attribute}
            modifier={diceRollRequest.modifier}
            dc={diceRollRequest.dc}
            onComplete={diceRollRequest.onComplete}
          />
        )}

        {playerAgent && (
          <AlchemyModal
            isOpen={isAlchemyOpen}
            onClose={() => actions.setUiState((prev) => ({ ...prev, isAlchemyOpen: false }))}
            player={playerAgent}
            onBrew={actions.handleAlchemyBrew}
          />
        )}

        {playerAgent && activeTradePartnerId && agents[activeTradePartnerId] && (
          <TradeModal
            isOpen={isTradeOpen}
            onClose={() => {
              actions.setUiState((prev) => ({ ...prev, isTradeOpen: false }));
              actions.setActiveTradePartnerId(null);
            }}
            player={playerAgent}
            merchant={agents[activeTradePartnerId]}
            location={currentLocation}
            agents={agents}
            nodes={worldNodes}
            onTradeComplete={actions.updateAgentsAfterTrade}
          />
        )}

        {playerAgent &&
          combatState.isActive &&
          combatState.opponentIds.length > 0 &&
          agents[combatState.opponentIds[0]] && (
            <CombatModal
              isOpen={isCombatOpen}
              player={playerAgent}
              enemy={agents[combatState.opponentIds[0]]}
              combatState={combatState}
              onCombatAction={actions.handleCombatAction}
              onFlee={actions.handleCombatFlee}
              onClose={actions.handleCombatClose}
            />
          )}

        {playerAgent && playerAgent.stats.hp <= 0 && (
          <GameOverModal
            player={playerAgent}
            onRevive={actions.handleRevive}
            onNewGame={() => {
              actions.handleReset();
              setView('MENU');
            }}
          />
        )}
      </div>
    );
  };

  return (
    <div className="w-screen h-screen bg-black flex items-center justify-center overflow-hidden select-none">
      <div className="w-full h-full max-w-[1920px] bg-stone-950 shadow-2xl overflow-hidden flex flex-col relative">
        {renderContent()}
      </div>
    </div>
  );
};

export default App;
