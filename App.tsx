import React, { Suspense, lazy, useEffect, useState } from 'react';
import {
  CharacterHubTab,
  JournalHubTab,
  isCharacterHubOpen,
  isJournalHubOpen,
  resolveCharacterHubTab,
  resolveJournalHubTab,
} from './services/hubNavigationService';
import { MainMenu } from './components/MainMenu';
import { StoryPackLibrary } from './components/StoryPackLibrary';
import { AuthScreen } from './components/AuthScreen';
import { useGame } from './context/GameContext';
import { useAuth } from './context/AuthContext';
import { SAVE_PROFILE_LABELS, SaveProfileId } from './services/storageService';
import { applyFontPresetToDocument } from './services/fontService';
import { ambientAudioManager } from './services/AmbientAudioManager';
import { audioService } from './services/audioService';
import { retroMenuMusicEngine } from './services/retroMenuMusicEngine';
import { ActiveQuestProgress } from './types';
import { X } from 'lucide-react';

const MapModal = lazy(() => import('./components/MapModal').then((m) => ({ default: m.MapModal })));
const CharacterHubModal = lazy(() => import('./components/CharacterHubModal').then((m) => ({ default: m.CharacterHubModal })));
const TradeModal = lazy(() => import('./components/TradeModal').then((m) => ({ default: m.TradeModal })));
const LevelUpModal = lazy(() => import('./components/LevelUpModal').then((m) => ({ default: m.LevelUpModal })));
const EventModal = lazy(() => import('./components/EventModal').then((m) => ({ default: m.EventModal })));
const SettingsModal = lazy(() => import('./components/SettingsModal').then((m) => ({ default: m.SettingsModal })));
const CombatModal = lazy(() => import('./components/CombatModal').then((m) => ({ default: m.CombatModal })));
const AlchemyModal = lazy(() => import('./components/AlchemyModal').then((m) => ({ default: m.AlchemyModal })));
const GameOverModal = lazy(() => import('./components/GameOverModal').then((m) => ({ default: m.GameOverModal })));
const QuestTheaterModal = lazy(() => import('./components/QuestTheaterModal').then((m) => ({ default: m.QuestTheaterModal })));
const QuestJournalModal = lazy(() => import('./components/QuestJournalModal').then((m) => ({ default: m.QuestJournalModal })));
const NarrativeModal = lazy(() => import('./components/NarrativeModal').then((m) => ({ default: m.NarrativeModal })));
const StoryPackModal = lazy(() => import('./components/StoryPackModal').then((m) => ({ default: m.StoryPackModal })));
const IntroSequenceModal = lazy(() => import('./components/IntroSequenceModal').then((m) => ({ default: m.IntroSequenceModal })));
const TutorialsModal = lazy(() => import('./components/TutorialsModal').then((m) => ({ default: m.TutorialsModal })));
const VFXLayer = lazy(() => import('./components/VFXLayer').then((m) => ({ default: m.VFXLayer })));
const GameLogViewer = lazy(() => import('./components/GameLogViewer').then((m) => ({ default: m.GameLogViewer })));
const D20Roller = lazy(() => import('./components/D20Roller').then((m) => ({ default: m.D20Roller })));
const CharacterCreator = lazy(() => import('./components/CharacterCreator').then((m) => ({ default: m.CharacterCreator })));
const LocationExplorer = lazy(() => import('./components/LocationExplorer').then((m) => ({ default: m.LocationExplorer })));
const EditorDashboard = lazy(() => import('./components/editor/EditorDashboard').then((m) => ({ default: m.EditorDashboard })));
const EntityManager = lazy(() => import('./components/editor/EntityManager').then((m) => ({ default: m.EntityManager })));
const StoryTreeEditor = lazy(() => import('./components/editor/StoryTreeEditor').then((m) => ({ default: m.StoryTreeEditor })));
const FactionEditor = lazy(() => import('./components/editor/FactionEditor').then((m) => ({ default: m.FactionEditor })));
const AgentEditor = lazy(() => import('./components/editor/AgentEditor').then((m) => ({ default: m.AgentEditor })));
const ItemEditor = lazy(() => import('./components/editor/ItemEditor').then((m) => ({ default: m.ItemEditor })));
const SpellEditor = lazy(() => import('./components/editor/SpellEditor').then((m) => ({ default: m.SpellEditor })));
const AbilityEditor = lazy(() => import('./components/editor/AbilityEditor').then((m) => ({ default: m.AbilityEditor })));
const WorldEditor = lazy(() => import('./components/editor/WorldEditor').then((m) => ({ default: m.WorldEditor })));
const SpawnEditor = lazy(() => import('./components/editor/SpawnEditor').then((m) => ({ default: m.SpawnEditor })));
const ActionEditor = lazy(() => import('./components/editor/ActionEditor').then((m) => ({ default: m.ActionEditor })));
const EventEditor = lazy(() => import('./components/editor/EventEditor').then((m) => ({ default: m.EventEditor })));
const QuestEditor = lazy(() => import('./components/editor/QuestEditor').then((m) => ({ default: m.QuestEditor })));
const BestiaryEditor = lazy(() => import('./components/editor/BestiaryEditor').then((m) => ({ default: m.BestiaryEditor })));
const NarrativeEditor = lazy(() => import('./components/editor/NarrativeEditor').then((m) => ({ default: m.NarrativeEditor })));
const HeroCreatorEditor = lazy(() => import('./components/editor/HeroCreatorEditor').then((m) => ({ default: m.HeroCreatorEditor })));
const IntroSequenceEditor = lazy(() => import('./components/editor/IntroSequenceEditor').then((m) => ({ default: m.IntroSequenceEditor })));

type ViewState = 'LIBRARY' | 'MENU' | 'CHARACTER_CREATOR' | 'GAME' | 'EDITOR';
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
  | 'QUEST_EDITOR'
  | 'NARRATIVE_EDITOR'
  | 'CLASS_EDITOR'
  | 'INTRO_EDITOR';

const App: React.FC = () => {
  const { state, actions } = useGame();
  const { account, isGuest, isAuthReady } = useAuth();
  const [view, setView] = useState<ViewState>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') return 'GAME';
    }
    return 'LIBRARY';
  });
  const [pendingNewProfileId, setPendingNewProfileId] = useState<SaveProfileId>('slot_1');
  const [showAuthOverlay, setShowAuthOverlay] = useState(false);
  const [editorState, setEditorState] = useState<EditorState>('DASHBOARD');
  const [editorTargetId, setEditorTargetId] = useState<string | null>(null);
  const [showLog, setShowLog] = useState(false);
  const [characterHubTab, setCharacterHubTab] = useState<CharacterHubTab>('stats');
  const [journalHubTab, setJournalHubTab] = useState<JournalHubTab>('objectives');
  const [isStoryPackOpen, setIsStoryPackOpen] = useState(false);
  const [storyPackInitialTab, setStoryPackInitialTab] = useState<'export' | 'import'>('export');
  const [storyPackVersionTick, setStoryPackVersionTick] = useState(0);

  const openStoryPacks = (initialTab: 'export' | 'import' = 'export') => {
    setStoryPackInitialTab(initialTab);
    setIsStoryPackOpen(true);
  };

  const activeStoryPack = state.activeStoryPack;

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
    narratives,
    seenNarrativeIds,
    activeNarrative,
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
    if (view === 'LIBRARY') {
      document.body.dataset.state = 'library';
      document.title = 'Side Story — Your RPG Making Framework';
    } else if (view === 'MENU') {
      document.body.dataset.state = 'title';
      document.title = `${activeStoryPack?.name || 'Chronicles of Tymeria'} — Side Story`;
    } else if (view === 'EDITOR') {
      document.body.dataset.state = 'editor';
      document.title = `Side Story Studio — ${activeStoryPack?.name || 'Chronicles of Tymeria'}`;
    } else if (playerAgent && playerAgent.stats.hp <= 0) {
      document.body.dataset.state = 'gameover';
      document.title = `${activeStoryPack?.name || 'Chronicles of Tymeria'} — Side Story`;
    } else if (view === 'GAME') {
      document.body.dataset.state = 'playing';
      document.title = `${activeStoryPack?.name || 'Chronicles of Tymeria'} — Side Story`;
    } else {
      document.body.dataset.state = view.toLowerCase();
    }
  }, [view, playerAgent, activeStoryPack?.name]);

  useEffect(() => {
    const root = document.documentElement;
    let baseSize = 14;
    if (gameSettings.fontSize === 'large') baseSize = 15;
    else if (gameSettings.fontSize === 'huge') baseSize = 16;
    root.style.fontSize = `${baseSize}px`;
  }, [gameSettings.fontSize]);

  useEffect(() => {
    applyFontPresetToDocument(gameSettings.fontFamily);
  }, [gameSettings.fontFamily]);

  const isMenuAudioActive = view !== 'GAME' || showAuthOverlay || (!account && !isGuest);

  useEffect(() => {
    retroMenuMusicEngine.syncSettings({
      isMuted: gameSettings.isMuted,
      isAmbientMuted: gameSettings.isAmbientMuted,
      ambientEnvironmentsEnabled: gameSettings.ambientEnvironmentsEnabled ?? true,
      masterVolume: gameSettings.masterVolume ?? 85,
      ambientVolume: gameSettings.ambientVolume ?? 70,
    });
  }, [
    gameSettings.isMuted,
    gameSettings.isAmbientMuted,
    gameSettings.ambientEnvironmentsEnabled,
    gameSettings.masterVolume,
    gameSettings.ambientVolume,
  ]);

  useEffect(() => {
    if (isMenuAudioActive) {
      ambientAudioManager.setSuppressed(true);
      audioService.setAmbientSuppressed(true);
      retroMenuMusicEngine.enterMenu();
    } else {
      retroMenuMusicEngine.leaveMenu();
      ambientAudioManager.setSuppressed(false);
      audioService.setAmbientSuppressed(false);
      void audioService.unlockAudio();
    }
  }, [isMenuAudioActive]);

  useEffect(() => {
    void audioService.preloadManifest();
    return () => {
      retroMenuMusicEngine.stop();
      ambientAudioManager.setSuppressed(false);
      audioService.setAmbientSuppressed(false);
    };
  }, []);

  // Defensive self-healing: never allow an invisible orphaned modal flag to lock keyboard/card input
  useEffect(() => {
    if (isTradeOpen && (!activeTradePartnerId || !agents[activeTradePartnerId])) {
      actions.setUiState((prev) => ({ ...prev, isTradeOpen: false }));
      actions.setActiveTradePartnerId(null);
    }
  }, [isTradeOpen, activeTradePartnerId, agents, actions]);

  useEffect(() => {
    const hasValidCombat =
      combatState.isActive &&
      combatState.opponentIds.length > 0 &&
      Boolean(agents[combatState.opponentIds[0]]);
    if (isCombatOpen && !hasValidCombat) {
      actions.setUiState((prev) => ({ ...prev, isCombatOpen: false }));
    }
  }, [isCombatOpen, combatState.isActive, combatState.opponentIds, agents, actions]);

  useEffect(() => {
    if (questState.activeTheaterQuestId) {
      const hasQuest = quests.some((q) => q.id === questState.activeTheaterQuestId);
      const hasProgress = Boolean(questState.activeQuests[questState.activeTheaterQuestId]);
      if (!hasQuest || !hasProgress) {
        actions.closeQuestTheater();
      }
    }
  }, [questState.activeTheaterQuestId, questState.activeQuests, quests, actions]);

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
    else if (cat === 'narratives') setEditorState('NARRATIVE_EDITOR');
    else if (cat === 'classes') setEditorState('CLASS_EDITOR');
    else if (cat === 'intro') setEditorState('INTRO_EDITOR');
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

    const isMenuMusicMuted =
      Boolean(gameSettings.isMuted) ||
      Boolean(gameSettings.isAmbientMuted) ||
      !(gameSettings.ambientEnvironmentsEnabled ?? true);

    const handleToggleMenuMusic = () => {
      if (isMenuMusicMuted) {
        actions.setGameSettings((prev) => ({
          ...prev,
          isMuted: false,
          isAmbientMuted: false,
          ambientEnvironmentsEnabled: true,
        }));
        retroMenuMusicEngine.syncSettings({
          isMuted: false,
          isAmbientMuted: false,
          ambientEnvironmentsEnabled: true,
          masterVolume: gameSettings.masterVolume ?? 85,
          ambientVolume: gameSettings.ambientVolume ?? 70,
        });
        retroMenuMusicEngine.unlockFromUserGesture();
      } else {
        actions.setGameSettings((prev) => ({
          ...prev,
          isAmbientMuted: true,
        }));
        retroMenuMusicEngine.syncSettings({
          isAmbientMuted: true,
        });
      }
    };

    if (view === 'LIBRARY') {
      return (
        <StoryPackLibrary
          activePackId={activeStoryPack.id}
          packVersion={state.packVersion + storyPackVersionTick}
          isMusicMuted={isMenuMusicMuted}
          onToggleMenuMusic={handleToggleMenuMusic}
          onOpenAuth={() => setShowAuthOverlay(true)}
          onOpenPackMenu={async (packId) => {
            await actions.switchStoryPack(packId);
            setStoryPackVersionTick((t) => t + 1);
            setView('MENU');
          }}
          onEditPackStudio={async (packId) => {
            await actions.switchStoryPack(packId);
            setStoryPackVersionTick((t) => t + 1);
            setEditorState('DASHBOARD');
            setView('EDITOR');
          }}
          onLibraryMutated={() => {
            actions.syncActiveStoryPackState();
            setStoryPackVersionTick((t) => t + 1);
          }}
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
            onEditAction={(actionId) => {
              setEditorTargetId(actionId);
              setEditorState('ACTION_EDITOR');
            }}
            onBack={() => setEditorState('DASHBOARD')}
          />
        );
      }

      if (editorState === 'NARRATIVE_EDITOR') {
        return (
          <NarrativeEditor
            initialSelectedId={editorTargetId}
            onBack={() => setEditorState('DASHBOARD')}
          />
        );
      }

      if (editorState === 'CLASS_EDITOR') {
        return (
          <HeroCreatorEditor
            initialSelectedId={editorTargetId}
            onBack={() => setEditorState('DASHBOARD')}
          />
        );
      }

      if (editorState === 'INTRO_EDITOR') {
        return (
          <IntroSequenceEditor
            onBack={() => setEditorState('DASHBOARD')}
            onSaved={() => {
              actions.reloadMods();
              setStoryPackVersionTick((t) => t + 1);
            }}
          />
        );
      }

      return (
        <EditorDashboard
          packRefreshKey={storyPackVersionTick + state.packVersion}
          onSelectCategory={(cat) => openCategoryEditor(cat, null)}
          onOpenStoryPacks={(tab) => openStoryPacks(tab || 'export')}
          onBackToLibrary={() => {
            actions.reloadMods();
            setStoryPackVersionTick((t) => t + 1);
            setView('LIBRARY');
          }}
          onExit={() => {
            actions.reloadMods();
            setStoryPackVersionTick((t) => t + 1);
            setView('MENU');
          }}
        />
      );
    }

    if (view === 'MENU') {
      return (
        <MainMenu
          activeProfileId={state.activeProfileId}
          activeStoryPack={activeStoryPack}
          packVersion={state.packVersion + storyPackVersionTick}
          isModalOpen={isSettingsOpen || isTutorialsOpen || isStoryPackOpen}
          isMusicMuted={isMenuMusicMuted}
          onToggleMenuMusic={handleToggleMenuMusic}
          onBackToLibrary={() => setView('LIBRARY')}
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
          onStoryPacks={() => openStoryPacks('export')}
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
                Boolean(activeNarrative) ||
                Boolean(questState.activeTheaterQuestId)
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
              onReplayIntro={actions.openIntroReplay}
              onOpenSettings={() =>
                actions.setUiState((prev) => ({ ...prev, isSettingsOpen: true }))
              }
              onToggleLog={() => setShowLog((prev) => !prev)}
              onReset={() => setView('MENU')}
              controlMode={gameSettings.controlMode}
              screenBackdrop={gameSettings.screenBackdrop}
              customScreenBackdropUrl={gameSettings.customScreenBackdropUrl}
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
            className="hidden sm:flex text-left fixed bottom-4 right-4 z-40 w-56 h-24 rounded-xl bg-[#16120e]/85 hover:bg-[#1e1813]/95 p-2.5 shadow-lg cursor-pointer overflow-hidden flex-col transition-colors backdrop-blur-md"
          >
            <div className="flex items-center justify-between text-[10px] font-medium text-[#b6a68d] pb-1 mb-1">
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
            <div className="fixed top-[72px] sm:top-auto sm:bottom-32 left-3 right-3 sm:left-auto sm:right-4 sm:w-96 h-60 bg-[#16120e]/98 rounded-xl shadow-2xl z-50 flex flex-col overflow-hidden backdrop-blur-md">
              <div className="flex items-center justify-between px-3.5 py-2.5 bg-[#1f1913]">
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

        {activeTheaterQuest && activeTheaterProgress && (
          <QuestTheaterModal
            quest={activeTheaterQuest}
            progress={activeTheaterProgress}
            isCombatOpen={isCombatOpen}
            isOverlayBlocked={Boolean(diceRollRequest) || Boolean(activeNarrative) || isCombatOpen}
            onSelectOption={actions.handleQuestStepOption}
            onPauseTheater={actions.closeQuestTheater}
          />
        )}

        {journalHubIsOpen && (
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
            narratives={narratives}
            seenNarrativeIds={seenNarrativeIds}
            turnCount={state.turnCount}
            onResumeQuest={actions.openQuestTheater}
            onAcceptQuest={(questId) => {
              closeJournalHub();
              actions.acceptQuest(questId);
            }}
            onChooseStoryNode={actions.chooseStoryNode}
            onOpenLocationOnMap={actions.openMapAtLocation}
            onOpenNarrative={(scene) => {
              closeJournalHub();
              actions.openNarrative(scene);
            }}
          />
        )}

        {activeNarrative && (
          <NarrativeModal
            scene={activeNarrative}
            allNarratives={narratives}
            onClose={actions.closeNarrative}
          />
        )}

        {isMapOpen && (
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
        )}

        {playerAgent && characterHubIsOpen && (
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

        {playerAgent && isLevelUpOpen && (
          <LevelUpModal
            isOpen={isLevelUpOpen}
            agent={playerAgent}
            onUpgradeStat={actions.handleUpgradeStat}
            onClose={() => actions.setUiState((prev) => ({ ...prev, isLevelUpOpen: false }))}
          />
        )}

        {activeEvent && (
          <EventModal
            event={activeEvent}
            agents={agents}
            nodes={worldNodes}
            playerAgent={playerAgent}
            onAction={actions.handleEventAction}
            onInvalidClose={actions.dismissActiveEvent}
            isOverlayBlocked={Boolean(diceRollRequest) || isSettingsOpen || isCombatOpen || isTradeOpen}
            mode={gameSettings.controlMode}
          />
        )}

        {diceRollRequest && (
          <D20Roller
            key={
              diceRollRequest.id ||
              `${diceRollRequest.title}_${diceRollRequest.dc ?? 'nodc'}_${diceRollRequest.predeterminedRoll ?? 'rand'}`
            }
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

        {playerAgent && isAlchemyOpen && (
          <AlchemyModal
            isOpen={isAlchemyOpen}
            onClose={() => actions.setUiState((prev) => ({ ...prev, isAlchemyOpen: false }))}
            player={playerAgent}
            onBrew={actions.handleAlchemyBrew}
            diceSpeed={gameSettings.diceSpeed || 'normal'}
          />
        )}

        {playerAgent && isTradeOpen && activeTradePartnerId && agents[activeTradePartnerId] && (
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
          isCombatOpen &&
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

        {isIntroOpen && (
          <IntroSequenceModal
            isOpen={isIntroOpen}
            config={state.introConfig}
            mode={state.introMode}
            playerAgent={playerAgent}
            onClaimGear={actions.claimIntroGear}
            onComplete={actions.completeIntro}
            onSkip={actions.completeIntro}
          />
        )}
      </div>
    );
  };

  const handleReplayIntroFromTutorials = () => {
    actions.setUiState((prev) => ({ ...prev, isTutorialsOpen: false }));
    if (view === 'MENU') {
      actions.selectProfileAndLoad(state.activeProfileId);
      setView('GAME');
    }
    actions.openIntroReplay();
  };

  const lazyFallback = (
    <div className="h-full w-full bg-[#120f0c] flex items-center justify-center flex-col gap-3">
      <div className="w-7 h-7 border-2 border-[#dfb563] border-t-transparent rounded-full animate-spin" />
      <p className="text-[#b6a68d] text-xs font-medium tracking-wide">Loading...</p>
    </div>
  );

  return (
    <div className="w-screen h-screen bg-[#0c0a08] flex items-center justify-center overflow-hidden select-none">
      <div className="w-full h-full max-w-[1920px] bg-[#120f0c] shadow-2xl overflow-hidden flex flex-col relative">
        <Suspense fallback={lazyFallback}>
          {renderContent()}
        </Suspense>
        <Suspense fallback={null}>
          {isSettingsOpen && (
            <SettingsModal
              isOpen={isSettingsOpen}
              onClose={() => actions.setUiState((prev) => ({ ...prev, isSettingsOpen: false }))}
              settings={gameSettings}
              activeProfileLabel={SAVE_PROFILE_LABELS[state.activeProfileId]}
              activeAmbientLabel={state.activeAmbientLabel}
              activeAmbientTheme={state.activeAmbientTheme}
              activeAmbientState={state.activeAmbientState}
              activeAmbientLoopLabel={state.activeAmbientLoopLabel}
              isMenuMusicActive={isMenuAudioActive}
              onUpdateSettings={(newSettings) =>
                actions.setGameSettings((prev) => ({ ...prev, ...newSettings }))
              }
              onExitToMenu={() => {
                setView('MENU');
              }}
            />
          )}
          {isTutorialsOpen && (
            <TutorialsModal
              isOpen={isTutorialsOpen}
              onClose={() => actions.setUiState((prev) => ({ ...prev, isTutorialsOpen: false }))}
              onReplayIntro={handleReplayIntroFromTutorials}
            />
          )}
          {isStoryPackOpen && (
            <StoryPackModal
              isOpen={isStoryPackOpen}
              initialTab={storyPackInitialTab}
              onClose={() => setIsStoryPackOpen(false)}
              onPackChanged={() => {
                actions.syncActiveStoryPackState();
                setStoryPackVersionTick((t) => t + 1);
              }}
            />
          )}
        </Suspense>
      </div>
    </div>
  );
};

export default App;
