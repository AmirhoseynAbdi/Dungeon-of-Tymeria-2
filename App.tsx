import React, { useEffect, useState } from 'react';
import { MapModal } from './components/MapModal';
import { CharacterHubModal } from './components/CharacterHubModal';
import { TradeModal } from './components/TradeModal';
import { LevelUpModal } from './components/LevelUpModal';
import { EventModal } from './components/EventModal';
import { SettingsModal } from './components/SettingsModal';
import { CombatModal } from './components/CombatModal';
import { AlchemyModal } from './components/AlchemyModal';
import { GameOverModal } from './components/GameOverModal';
import { QuestTheaterModal } from './components/QuestTheaterModal';
import { QuestJournalModal } from './components/QuestJournalModal';
import { IntroSequenceModal } from './components/IntroSequenceModal';
import { TutorialsModal } from './components/TutorialsModal';
import { VFXLayer } from './components/VFXLayer';
import { GameLogViewer } from './components/GameLogViewer';
import {
  CharacterHubTab,
  JournalHubTab,
  isCharacterHubOpen,
  isJournalHubOpen,
  resolveCharacterHubTab,
  resolveJournalHubTab,
} from './services/hubNavigationService';
import { D20Roller } from './components/D20Roller';
import { MainMenu } from './components/MainMenu';
import { AuthScreen } from './components/AuthScreen';
import { CharacterCreator } from './components/CharacterCreator';
import { LocationExplorer } from './components/LocationExplorer';
import { EditorDashboard } from './components/editor/EditorDashboard';
import { EntityManager } from './components/editor/EntityManager';
import { StoryTreeEditor } from './components/editor/StoryTreeEditor';
import { FactionEditor } from './components/editor/FactionEditor';
import { AgentEditor } from './components/editor/AgentEditor';
import { ItemEditor } from './components/editor/ItemEditor';
import { SpellEditor } from './components/editor/SpellEditor';
import { AbilityEditor } from './components/editor/AbilityEditor';
import { WorldEditor } from './components/editor/WorldEditor';
import { SpawnEditor } from './components/editor/SpawnEditor';
import { ActionEditor } from './components/editor/ActionEditor';
import { EventEditor } from './components/editor/EventEditor';
import { QuestEditor } from './components/editor/QuestEditor';
import { BestiaryEditor } from './components/editor/BestiaryEditor';
import { useGame } from './context/GameContext';
import { useAuth } from './context/AuthContext';
import { SAVE_PROFILE_LABELS, SaveProfileId } from './services/storageService';
import { ActiveQuestProgress } from './types';
import { X } from 'lucide-react';

type ViewState = 'MENU' | 'CHARACTER_CREATOR' | 'GAME' | 'EDITOR';
type EditorState =
  | 'DASHBOARD'
  | 'ENTITY_MANAGER'
  | 'STORY_TREE_EDITOR'
  | 'FACTION_EDITOR'
  | 'BESTIARY_EDITOR'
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
  const { account, isGuest, isAuthReady } = useAuth();
  const [view, setView] = useState<ViewState>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') return 'GAME';
    }
    return 'MENU';
  });
  const [pendingNewProfileId, setPendingNewProfileId] = useState<SaveProfileId>('slot_1');
  const [showAuthOverlay, setShowAuthOverlay] = useState(false);
  const [editorState, setEditorState] = useState<EditorState>('DASHBOARD');
  const [editorTargetId, setEditorTargetId] = useState<string | null>(null);
  const [showLog, setShowLog] = useState(false);
  const [characterHubTab, setCharacterHubTab] = useState<CharacterHubTab>('stats');
  const [journalHubTab, setJournalHubTab] = useState<JournalHubTab>('objectives');

  const {
    agents,
    worldNodes,
    quests,
    questState,
    storyNodes,
    storyTreeState,
    factions,
    factionStandings,
    realmChronicle,
    focusedMapLocationId,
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
    isChronicleOpen,
    isLevelUpOpen,
    isTutorialsOpen,
    isIntroOpen,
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
    else if (cat === 'storyTree') setEditorState('STORY_TREE_EDITOR');
    else if (cat === 'factions') setEditorState('FACTION_EDITOR');
    else if (cat === 'bestiary') setEditorState('BESTIARY_EDITOR');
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
    if (isLoading || !isAuthReady) {
      return (
        <div className="h-full bg-[#120f0c] flex items-center justify-center flex-col gap-3">
          <div className="w-7 h-7 border-2 border-[#dfb563] border-t-transparent rounded-full animate-spin" />
          <p className="text-[#b6a68d] text-xs font-medium tracking-wide">
            Preparing realm...
          </p>
        </div>
      );
    }

    if (showAuthOverlay || (!account && !isGuest)) {
      return (
        <AuthScreen
          onComplete={() => setShowAuthOverlay(false)}
          onCancel={showAuthOverlay ? () => setShowAuthOverlay(false) : undefined}
        />
      );
    }

    if (view === 'CHARACTER_CREATOR') {
      return (
        <CharacterCreator
          profileId={pendingNewProfileId}
          onBack={() => setView('MENU')}
          onConfirm={(draft) => {
            actions.selectProfileAndStartNew(pendingNewProfileId, draft);
            setView('GAME');
          }}
        />
      );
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
      if (editorState === 'STORY_TREE_EDITOR') {
        return (
          <StoryTreeEditor
            initialSelectedId={editorTargetId}
            onBack={() => setEditorState('DASHBOARD')}
          />
        );
      }
      if (editorState === 'FACTION_EDITOR') {
        return (
          <FactionEditor
            initialSelectedId={editorTargetId}
            onBack={() => setEditorState('DASHBOARD')}
          />
        );
      }
      if (editorState === 'BESTIARY_EDITOR') {
        return (
          <BestiaryEditor
            initialSelectedId={editorTargetId}
            onBack={() => setEditorState('DASHBOARD')}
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
          activeProfileId={state.activeProfileId}
          isModalOpen={isSettingsOpen || isTutorialsOpen}
          onStartNewProfile={(profileId) => {
            setPendingNewProfileId(profileId);
            setView('CHARACTER_CREATOR');
          }}
          onContinueProfile={(profileId) => {
            actions.selectProfileAndLoad(profileId);
            setView('GAME');
          }}
          onDeleteProfile={(profileId) => {
            actions.deleteProfileSave(profileId);
          }}
          onOpenAuth={() => setShowAuthOverlay(true)}
          onMods={() => {
            setEditorState('DASHBOARD');
            setView('EDITOR');
          }}
          onTools={() => {
            setEditorState('DASHBOARD');
            setView('EDITOR');
          }}
          onTutorials={() => {
            actions.setUiState((prev) => ({ ...prev, isTutorialsOpen: true }));
          }}
          onSettings={() => {
            actions.setUiState((prev) => ({ ...prev, isSettingsOpen: true }));
          }}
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

    const activeQuestCount =
      (Object.values(questState.activeQuests || {}) as ActiveQuestProgress[]).filter(
        (p) => !p.isCompleted
      ).length + (storyTreeState.activeNodeId ? 1 : 0);

    const characterHubIsOpen = isCharacterHubOpen(uiState);
    const resolvedCharacterTab = resolveCharacterHubTab(uiState, characterHubTab);
    const journalHubIsOpen = isJournalHubOpen(uiState);
    const resolvedJournalTab = resolveJournalHubTab(uiState, journalHubTab);

    const openCharacterHub = (tab: CharacterHubTab) => {
      setCharacterHubTab(tab);
      actions.setUiState((prev) => ({
        ...prev,
        isHeroOpen: tab === 'stats',
        isInventoryOpen: tab === 'inventory',
        isSpellBookOpen: tab === 'magic',
      }));
    };

    const closeCharacterHub = () => {
      actions.setUiState((prev) => ({
        ...prev,
        isHeroOpen: false,
        isInventoryOpen: false,
        isSpellBookOpen: false,
      }));
    };

    const openJournalHub = (tab: JournalHubTab) => {
      setJournalHubTab(tab);
      actions.setUiState((prev) => ({
        ...prev,
        isQuestJournalOpen: tab !== 'chronicle',
        isChronicleOpen: tab === 'chronicle',
      }));
    };

    const closeJournalHub = () => {
      actions.setUiState((prev) => ({
        ...prev,
        isQuestJournalOpen: false,
        isChronicleOpen: false,
      }));
    };

    return (
      <div
        className="h-full flex flex-col relative overflow-hidden bg-[#120f0c]"
        data-ambient-theme={state.activeAmbientTheme}
        data-ambient-cue={state.activeAmbientCue}
        data-ambient-label={state.activeAmbientLabel}
      >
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
              storyTreeState={storyTreeState}
              factionStandings={state.factionStandings}
              worldVariables={state.worldVariables}
              activeQuestCount={activeQuestCount}
              chronicleCount={realmChronicle.length}
              activeEncounterOutcome={state.activeEncounterOutcome}
              onDismissEncounterOutcome={actions.clearEncounterOutcome}
              isDiceRolling={Boolean(diceRollRequest)}
              isOverlayBlocked={
                isMapOpen ||
                characterHubIsOpen ||
                journalHubIsOpen ||
                isSettingsOpen ||
                isTradeOpen ||
                isCombatOpen ||
                isAlchemyOpen ||
                isLevelUpOpen ||
                isTutorialsOpen ||
                isIntroOpen ||
                Boolean(diceRollRequest) ||
                Boolean(activeEvent) ||
                Boolean(questState.activeTheaterQuestId) ||
                Boolean(state.activeEncounterOutcome)
              }
              onAcceptQuest={actions.acceptQuest}
              onRefuseQuest={actions.refuseQuest}
              onAgentClick={actions.handleAgentClick}
              onEventAction={actions.handleEventAction}
              onPassTurn={() => actions.handlePassTurn(false)}
              onCampRest={actions.handleCampRest}
              onOpenMap={() => actions.setUiState((prev) => ({ ...prev, isMapOpen: true }))}
              onOpenHero={() => openCharacterHub('stats')}
              onOpenLevelUp={() => actions.setUiState((prev) => ({ ...prev, isLevelUpOpen: true }))}
              onOpenInventory={() => openCharacterHub('inventory')}
              onOpenQuests={() => openJournalHub('objectives')}
              onOpenChronicle={() => openJournalHub('chronicle')}
              onOpenSpells={() => openCharacterHub('magic')}
              onOpenTutorials={() =>
                actions.setUiState((prev) => ({ ...prev, isTutorialsOpen: true }))
              }
              onOpenSettings={() =>
                actions.setUiState((prev) => ({ ...prev, isSettingsOpen: true }))
              }
              onToggleLog={() => setShowLog((prev) => !prev)}
              onReset={() => setView('MENU')}
              controlMode={gameSettings.controlMode}
              currentTurn={state.turnCount}
              resourceNpcLastGatheredTurn={state.resourceNpcLastGatheredTurn}
            />
          </div>

          {/* Desktop Bottom-Right Minimalist Chronicle Log Dock */}
          <button
            type="button"
            data-spotlight-id="chronicle-log"
            onClick={() => setShowLog(!showLog)}
            title="Toggle Activity Log"
            aria-label="Toggle Activity Log"
            className="hidden sm:flex text-left fixed bottom-4 right-4 z-40 w-56 h-24 rounded-xl border border-[#e8ce9e]/16 bg-[#1b1612]/90 hover:border-[#dfb563]/40 p-2.5 shadow-lg cursor-pointer overflow-hidden flex-col transition-colors backdrop-blur-md"
          >
            <div className="flex items-center justify-between text-[10px] font-medium text-[#b6a68d] border-b border-[#e8ce9e]/12 pb-1 mb-1">
              <span>Activity Log</span>
              <span className="font-mono text-[9px] text-[#9d8e77] tabular-nums">
                {logs.length}
              </span>
            </div>
            <div className="flex-1 overflow-hidden space-y-1">
              {logs.slice(0, 3).map((entry, idx) => (
                <p
                  key={entry.id || idx}
                  className="text-[11px] leading-tight text-[#ddd0b8] truncate"
                >
                  <span className="font-mono text-[#9d8e77] mr-1">{entry.turn}·</span>
                  {entry.message}
                </p>
              ))}
            </div>
          </button>

          {showLog && (
            <div className="fixed top-[72px] sm:top-auto sm:bottom-32 left-3 right-3 sm:left-auto sm:right-4 sm:w-96 h-60 bg-[#1b1612] border border-[#e8ce9e]/20 rounded-xl shadow-2xl z-50 flex flex-col overflow-hidden">
              <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-[#e8ce9e]/14 bg-[#241d17]">
                <span className="text-xs font-semibold text-[#f4ead5]">
                  Activity Log
                </span>
                <button
                  type="button"
                  onClick={() => setShowLog(false)}
                  aria-label="Close Activity Log"
                  className="text-[#b6a68d] hover:text-[#f4ead5] p-1 rounded-md hover:bg-white/5 transition-colors cursor-pointer"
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
          isOpen={journalHubIsOpen}
          activeTab={resolvedJournalTab}
          onTabChange={(tab) => openJournalHub(tab)}
          onClose={closeJournalHub}
          quests={quests}
          questState={questState}
          storyNodes={storyNodes}
          storyTreeState={storyTreeState}
          worldNodes={worldNodes}
          playerAgent={playerAgent}
          currentLocation={currentLocation}
          agentsMap={agents}
          factions={factions}
          factionStandings={factionStandings}
          realmChronicle={realmChronicle}
          turnCount={state.turnCount}
          onResumeQuest={actions.openQuestTheater}
          onAcceptQuest={(questId) => {
            closeJournalHub();
            actions.acceptQuest(questId);
          }}
          onChooseStoryNode={actions.chooseStoryNode}
          onOpenLocationOnMap={actions.openMapAtLocation}
        />

        <MapModal
          isOpen={isMapOpen}
          onClose={() => {
            actions.clearFocusedMapLocation();
            actions.setUiState((prev) => ({ ...prev, isMapOpen: false }));
          }}
          nodes={worldNodes}
          playerAgent={playerAgent}
          storyNodes={storyNodes}
          storyTreeState={storyTreeState}
          initialFocusedLocationId={focusedMapLocationId}
          onTravel={(nodeId) => {
            actions.handleTravel(nodeId);
            actions.clearFocusedMapLocation();
            actions.setUiState((prev) => ({ ...prev, isMapOpen: false }));
          }}
          onChooseStoryNode={actions.chooseStoryNode}
        />

        {playerAgent && (
          <CharacterHubModal
            isOpen={characterHubIsOpen}
            activeTab={resolvedCharacterTab}
            onTabChange={(tab) => openCharacterHub(tab)}
            onClose={closeCharacterHub}
            agent={playerAgent}
            onEquip={actions.handleEquipItem}
            onUnequip={actions.handleUnequipItem}
            onUse={actions.handleUseItem}
            onUpgradeStat={actions.handleUpgradeStat}
            onQuickEquipBest={actions.handleQuickEquipBest}
            onCastSpell={actions.handleCastSpell}
          />
        )}

        {playerAgent && (
          <LevelUpModal
            isOpen={isLevelUpOpen}
            agent={playerAgent}
            onUpgradeStat={actions.handleUpgradeStat}
            onClose={() => actions.setUiState((prev) => ({ ...prev, isLevelUpOpen: false }))}
          />
        )}

        <EventModal
          event={activeEvent}
          agents={agents}
          nodes={worldNodes}
          playerAgent={playerAgent}
          onAction={actions.handleEventAction}
          mode={gameSettings.controlMode}
        />

        {diceRollRequest && (
          <D20Roller
            title={diceRollRequest.title}
            subtitle={diceRollRequest.subtitle}
            attribute={diceRollRequest.attribute}
            minRoll={diceRollRequest.minRoll}
            maxRoll={diceRollRequest.maxRoll}
            rangeLabel={diceRollRequest.rangeLabel}
            modifier={diceRollRequest.modifier}
            modifierLabel={diceRollRequest.modifierLabel}
            dc={diceRollRequest.dc}
            targetLabel={diceRollRequest.targetLabel}
            predeterminedRoll={diceRollRequest.predeterminedRoll}
            subResultText={diceRollRequest.subResultText}
            scaledResult={diceRollRequest.scaledResult}
            rollSpeed={gameSettings.diceSpeed || 'normal'}
            onComplete={diceRollRequest.onComplete}
          />
        )}

        {playerAgent && (
          <AlchemyModal
            isOpen={isAlchemyOpen}
            onClose={() => actions.setUiState((prev) => ({ ...prev, isAlchemyOpen: false }))}
            player={playerAgent}
            onBrew={actions.handleAlchemyBrew}
            diceSpeed={gameSettings.diceSpeed || 'normal'}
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
            diceSpeed={gameSettings.diceSpeed || 'normal'}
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

        <IntroSequenceModal
          isOpen={isIntroOpen}
          onComplete={actions.completeIntro}
          onSkip={actions.completeIntro}
        />
      </div>
    );
  };

  const handleReplayIntroFromTutorials = () => {
    actions.setUiState((prev) => ({ ...prev, isTutorialsOpen: false }));
    if (view === 'MENU') {
      actions.selectProfileAndLoad(state.activeProfileId);
      setView('GAME');
    }
    actions.setUiState((prev) => ({ ...prev, isTutorialsOpen: false, isIntroOpen: true }));
  };

  return (
    <div className="w-screen h-screen bg-[#0c0a08] flex items-center justify-center overflow-hidden select-none">
      <div className="w-full h-full max-w-[1920px] bg-[#120f0c] shadow-2xl overflow-hidden flex flex-col relative">
        {renderContent()}
        <SettingsModal
          isOpen={isSettingsOpen}
          onClose={() => actions.setUiState((prev) => ({ ...prev, isSettingsOpen: false }))}
          settings={gameSettings}
          activeProfileLabel={SAVE_PROFILE_LABELS[state.activeProfileId]}
          activeAmbientLabel={state.activeAmbientLabel}
          activeAmbientTheme={state.activeAmbientTheme}
          onUpdateSettings={(newSettings) =>
            actions.setGameSettings((prev) => ({ ...prev, ...newSettings }))
          }
          onExitToMenu={() => {
            setView('MENU');
          }}
        />
        <TutorialsModal
          isOpen={isTutorialsOpen}
          onClose={() => actions.setUiState((prev) => ({ ...prev, isTutorialsOpen: false }))}
          onReplayIntro={handleReplayIntroFromTutorials}
        />
      </div>
    </div>
  );
};

export default App;
