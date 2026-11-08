
import React, { useEffect, useState } from 'react';
import { CharacterHeader } from './components/CharacterHeader';
import { Footer } from './components/Footer';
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
import { VFXLayer } from './components/VFXLayer';
import { GameLogViewer } from './components/GameLogViewer';
import { D20Roller } from './components/D20Roller';
import { MainMenu } from './components/MainMenu';
import { LocationExplorer } from './components/LocationExplorer';
import { EditorDashboard } from './components/editor/EditorDashboard';
import { AgentEditor } from './components/editor/AgentEditor';
import { ItemEditor } from './components/editor/ItemEditor';
import { SpellEditor } from './components/editor/SpellEditor';
import { AbilityEditor } from './components/editor/AbilityEditor';
import { WorldEditor } from './components/editor/WorldEditor';
import { SpawnEditor } from './components/editor/SpawnEditor';
import { ActionEditor } from './components/editor/ActionEditor';
import { EventEditor } from './components/editor/EventEditor';
import { SimulationDashboard } from './components/simulation/SimulationDashboard';
import { assetService } from './services/assetService';
import { useGame } from './context/GameContext';
import { ChevronUp, ChevronDown } from 'lucide-react';

type ViewState = 'MENU' | 'GAME' | 'EDITOR' | 'SIMULATION';
type EditorState = 'DASHBOARD' | 'AGENT_EDITOR' | 'ITEM_EDITOR' | 'SPELL_EDITOR' | 'ABILITY_EDITOR' | 'WORLD_EDITOR' | 'SPAWN_EDITOR' | 'ACTION_EDITOR' | 'EVENT_EDITOR';

const App: React.FC = () => {
  const { state, actions } = useGame();
  const [view, setView] = useState<ViewState>('MENU');
  const [editorState, setEditorState] = useState<EditorState>('DASHBOARD');
  const [showLog, setShowLog] = useState(false);

  const { 
    agents, worldNodes, logs, isLoading,
    playerAgent, currentLocation, activeEvent, activeTradePartnerId,
    combatState, currentVfx, gameSettings, diceRollRequest,
    uiState
  } = state;

  const { isMapOpen, isInventoryOpen, isHeroOpen, isSettingsOpen, isSpellBookOpen, isTradeOpen, isCombatOpen, isAlchemyOpen } = uiState;

  // --- RESPONSIVE SCALING ENGINE ---
  useEffect(() => {
    const handleResize = () => {
      const root = document.documentElement;
      const width = window.innerWidth;
      const isDesktop = width >= 768; 
      const isLargeDesktop = width >= 1280; 
      
      let baseSize = 14; 
      
      if (gameSettings.fontSize === 'large') baseSize = 16;
      else if (gameSettings.fontSize === 'huge') baseSize = 18;

      if (isLargeDesktop) {
          root.style.fontSize = `${baseSize * 1.5}px`; 
      } else if (isDesktop) {
          root.style.fontSize = `${baseSize * 1.25}px`;
      } else {
          root.style.fontSize = `${baseSize}px`;
      }
    };

    window.addEventListener('resize', handleResize);
    handleResize(); 

    return () => window.removeEventListener('resize', handleResize);
  }, [gameSettings.fontSize]);

  const renderContent = () => {
    if (isLoading) {
      return (
        <div className="h-full bg-rpg-dark flex items-center justify-center flex-col gap-4">
          <div className="w-12 h-12 border-4 border-rpg-gold border-t-transparent rounded-full animate-spin"></div>
          <p className="text-rpg-gold font-serif tracking-widest text-sm animate-pulse uppercase">Summoning agents...</p>
        </div>
      );
    }

    if (view === 'SIMULATION') {
        return <SimulationDashboard onBack={() => setView('MENU')} />;
    }

    if (view === 'EDITOR') {
      if (editorState === 'AGENT_EDITOR') return <AgentEditor onBack={() => setEditorState('DASHBOARD')} />;
      if (editorState === 'ITEM_EDITOR') return <ItemEditor onBack={() => setEditorState('DASHBOARD')} />;
      if (editorState === 'SPELL_EDITOR') return <SpellEditor onBack={() => setEditorState('DASHBOARD')} />;
      if (editorState === 'ABILITY_EDITOR') return <AbilityEditor onBack={() => setEditorState('DASHBOARD')} />;
      if (editorState === 'WORLD_EDITOR') return <WorldEditor onBack={() => setEditorState('DASHBOARD')} />;
      if (editorState === 'SPAWN_EDITOR') return <SpawnEditor onBack={() => setEditorState('DASHBOARD')} />;
      if (editorState === 'ACTION_EDITOR') return <ActionEditor onBack={() => setEditorState('DASHBOARD')} />;
      if (editorState === 'EVENT_EDITOR') return <EventEditor onBack={() => setEditorState('DASHBOARD')} />;
      
      return (
        <EditorDashboard 
          onSelectCategory={(cat) => {
            if (cat === 'agents') setEditorState('AGENT_EDITOR');
            else if (cat === 'items') setEditorState('ITEM_EDITOR');
            else if (cat === 'spells') setEditorState('SPELL_EDITOR');
            else if (cat === 'skills') setEditorState('ABILITY_EDITOR');
            else if (cat === 'world') setEditorState('WORLD_EDITOR');
            else if (cat === 'mobs') setEditorState('SPAWN_EDITOR');
            else if (cat === 'actions') setEditorState('ACTION_EDITOR');
            else if (cat === 'events') setEditorState('EVENT_EDITOR');
            else alert("Not implemented yet.");
          }}
          onExit={() => setView('MENU')}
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
            else alert("No save found!");
          }}
          onMods={() => alert("Mod loader not implemented yet.")}
          onTools={() => {
            setEditorState('DASHBOARD');
            setView('EDITOR');
          }}
          onSimulation={() => setView('SIMULATION')}
        />
      );
    }

    const visibleAgentIds = [...currentLocation.presentAgentIds];
    if (currentLocation.associatedAgentId) visibleAgentIds.unshift(currentLocation.associatedAgentId);
    
    const uniqueIds = Array.from(new Set(visibleAgentIds));
    const visibleAgents = uniqueIds.map(id => agents[id]).filter(Boolean);

    return (
      <div className="h-full flex flex-col relative overflow-hidden bg-rpg-dark">
        
        <VFXLayer 
          effect={currentVfx} 
          hpPercentage={playerAgent ? (playerAgent.stats.hp / playerAgent.stats.maxHp) * 100 : 100} 
          onEffectComplete={actions.clearCombatVfx} 
        />

        {playerAgent && <CharacterHeader agent={playerAgent} onReset={() => setView('MENU')} />}

        <main className="flex-1 flex flex-col relative overflow-hidden bg-rpg-dark">
          
          <div className="flex-1 relative overflow-hidden">
              <LocationExplorer 
                  location={currentLocation} 
                  agents={visibleAgents} 
                  onAgentClick={actions.handleAgentClick} 
              />

              <div className="absolute top-4 left-4 right-4 md:left-8 md:right-auto md:w-80 pointer-events-none z-10">
                  <div className="bg-black/60 backdrop-blur-md border border-stone-600/50 p-4 rounded-xl shadow-2xl">
                      <h2 className="text-xl md:text-2xl font-serif font-bold text-rpg-gold tracking-wider text-center md:text-left drop-shadow-md">{currentLocation.name}</h2>
                      <p className="text-[10px] md:text-xs text-gray-300 text-center md:text-left uppercase tracking-widest mt-1">{currentLocation.type}</p>
                      <p className="text-xs md:text-sm text-gray-400 mt-2 text-center md:text-left leading-snug italic max-h-20 overflow-y-auto">{currentLocation.description}</p>
                  </div>
              </div>

              <div className="absolute top-4 right-4 md:right-8 pointer-events-auto z-10">
                 <button 
                   onClick={() => actions.handlePassTurn(false)}
                   className="bg-rpg-gold text-black text-xs md:text-sm font-bold uppercase px-4 py-3 md:px-6 md:py-4 rounded-full border-2 border-white shadow-xl active:scale-95 transition-transform hover:bg-white hover:scale-105"
                 >
                   Wait / Pass
                 </button>
              </div>
          </div>

          <div className={`bg-stone-900 border-t border-stone-700 transition-all duration-300 flex flex-col ${showLog ? 'h-48 md:h-64' : 'h-8 md:h-10'}`}>
              <button 
                  onClick={() => setShowLog(!showLog)}
                  className="w-full h-8 md:h-10 flex items-center justify-center bg-stone-950 hover:bg-stone-900 text-stone-500 hover:text-stone-300 border-b border-stone-800"
              >
                  {showLog ? <ChevronDown size={20}/> : <div className="flex items-center gap-2 text-xs md:text-sm font-bold uppercase"><ChevronUp size={18}/> Game Log</div>}
              </button>
              <div className="flex-1 overflow-hidden relative">
                  <GameLogViewer logs={logs} />
              </div>
          </div>

        </main>

        <Footer 
          onOpenMap={() => actions.setUiState(prev => ({...prev, isMapOpen: true}))} 
          onOpenInventory={() => actions.setUiState(prev => ({...prev, isInventoryOpen: true}))}
          onOpenHero={() => actions.setUiState(prev => ({...prev, isHeroOpen: true}))}
          onOpenSettings={() => actions.setUiState(prev => ({...prev, isSettingsOpen: true}))}
          onOpenSpells={() => actions.setUiState(prev => ({...prev, isSpellBookOpen: true}))}
        />

        <MapModal isOpen={isMapOpen} onClose={() => actions.setUiState(prev => ({...prev, isMapOpen: false}))} nodes={worldNodes} playerAgent={playerAgent} onTravel={actions.handleTravel} />
        {playerAgent && <InventoryModal isOpen={isInventoryOpen} onClose={() => actions.setUiState(prev => ({...prev, isInventoryOpen: false}))} agent={playerAgent} onEquip={actions.handleEquipItem} onUnequip={actions.handleUnequipItem} onUse={actions.handleUseItem} />}
        {playerAgent && <HeroModal isOpen={isHeroOpen} onClose={() => actions.setUiState(prev => ({...prev, isHeroOpen: false}))} agent={playerAgent} onUnequip={actions.handleUnequipItem} />}
        {playerAgent && <SpellBookModal isOpen={isSpellBookOpen} onClose={() => actions.setUiState(prev => ({...prev, isSpellBookOpen: false}))} agent={playerAgent} onCast={actions.handleCastSpell} />}
        <SettingsModal isOpen={isSettingsOpen} onClose={() => actions.setUiState(prev => ({...prev, isSettingsOpen: false}))} settings={gameSettings} onUpdateSettings={(newSettings) => actions.setGameSettings(prev => ({ ...prev, ...newSettings }))} onResetGame={() => { actions.handleReset(); setView('MENU'); }} />
        
        <EventModal event={activeEvent} agents={agents} nodes={worldNodes} onAction={actions.handleEventAction} mode={gameSettings.controlMode} />
        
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
            onClose={() => actions.setUiState(prev => ({...prev, isAlchemyOpen: false}))}
            player={playerAgent}
            onBrew={actions.handleAlchemyBrew}
          />
        )}

        {playerAgent && activeTradePartnerId && agents[activeTradePartnerId] && <TradeModal isOpen={isTradeOpen} onClose={() => { actions.setUiState(prev => ({...prev, isTradeOpen: false})); actions.setActiveTradePartnerId(null); }} player={playerAgent} merchant={agents[activeTradePartnerId]} location={currentLocation} agents={agents} nodes={worldNodes} onTradeComplete={actions.updateAgentsAfterTrade} />}
        
        {playerAgent && combatState.isActive && combatState.opponentIds.length > 0 && agents[combatState.opponentIds[0]] && (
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

        {/* DEATH SCREEN */}
        {playerAgent && playerAgent.stats.hp <= 0 && (
            <GameOverModal 
                player={playerAgent} 
                onRevive={actions.handleRevive} 
                onNewGame={() => { actions.handleReset(); setView('MENU'); }} 
            />
        )}
      </div>
    );
  };

  return (
    <div className="relative w-full h-[100dvh] bg-stone-950 flex items-center justify-center overflow-hidden">
       <div className="absolute inset-0 bg-[url('/assets/images/ui/world_map.jpg')] opacity-30 bg-cover bg-center pointer-events-none hidden md:block filter blur-sm scale-105"></div>
       <div className="absolute inset-0 bg-gradient-to-t from-black via-black/50 to-black hidden md:block pointer-events-none"></div>

       <div className="relative w-full h-full md:max-w-[1600px] md:h-[92vh] md:max-h-[1200px] md:rounded-2xl md:border border-stone-700/50 md:shadow-[0_0_50px_rgba(0,0,0,0.8)] overflow-hidden bg-black flex flex-col transition-all backdrop-blur-sm">
          {renderContent()}
          <div className="md:hidden absolute bottom-0 left-0 w-full h-[env(safe-area-inset-bottom)] bg-stone-900 z-[999] opacity-50 pointer-events-none"></div>
       </div>
    </div>
  );
};

export default App;
