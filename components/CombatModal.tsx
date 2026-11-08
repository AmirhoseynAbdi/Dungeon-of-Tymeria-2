
import React, { useState, useEffect, useRef, useLayoutEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { LogOut, Users, Crosshair, X, Heart, Sword, AlertTriangle, HelpCircle, Footprints, BookOpen } from 'lucide-react';
import { Agent, AgentAction, CombatState, Spell, Ability } from '../types';
import { combatService } from '../services/combatService';
import { audioService } from '../services/audioService';
import { assetService } from '../services/assetService';
import { useGame } from '../context/GameContext';
import { VFXLayer } from './VFXLayer';

// Modular Components
import { CombatUnit } from './combat/CombatUnit';
import { ActionPanel } from './combat/ActionPanel';
import { LootScreen } from './combat/LootScreen';

interface CombatModalProps {
  isOpen: boolean;
  player: Agent;
  enemy: Agent;
  combatState: CombatState;
  onCombatAction: (action: AgentAction) => void;
  onFlee: () => void;
  onClose: () => void;
}

const MotionDiv = motion.div as any;

export const CombatModal: React.FC<CombatModalProps> = ({ 
  isOpen, player, enemy, combatState, onCombatAction, onFlee, onClose
}) => {
  const { state, actions } = useGame();
  const [activePanel, setActivePanel] = useState<'ATTACKS' | 'SPELLS' | 'ITEMS' | 'SKILLS' | null>('ATTACKS'); 
  const [animState, setAnimState] = useState<'idle' | 'player_attack' | 'enemy_hit' | 'player_hit'>('idle');
  const [showTurnBanner, setShowTurnBanner] = useState<string | null>(null);
  const [selectionMode, setSelectionMode] = useState<'NONE' | 'TARGET_SINGLE' | 'TARGET_AOE'>('NONE');
  const [pendingAction, setPendingAction] = useState<{ type: 'SPELL' | 'ABILITY' | 'ATTACK', data: Spell | Ability | AgentAction } | null>(null);
  
  // Smart Grid State
  const battlefieldRef = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState({
      orientation: 'LANDSCAPE' as 'LANDSCAPE' | 'PORTRAIT',
      unitWidth: 100,
      unitHeight: 150,
      rows: 2,
      cols: 3,
      gapX: 5,
      gapY: 5
  });

  // Multi-Agent Lists
  const uniqueOpponentIds = Array.from(new Set(combatState.opponentIds));
  const uniqueAllyIds = Array.from(new Set(combatState.allyIds)).filter(id => id !== player.id);

  const opponents = uniqueOpponentIds.map(id => state.agents[id]).filter(Boolean);
  const allies = uniqueAllyIds.map(id => state.agents[id]).filter(Boolean);
  
  // Turn Management
  const currentAgentId = combatState.turnQueue[combatState.currentTurnIndex];
  const isPlayerTurn = currentAgentId === player.id;
  const isCombatOver = player.stats.hp <= 0 || opponents.every(o => o.stats.hp <= 0);
  const isAiThinking = !!combatState.thinkingAgentId;
  const canAct = isPlayerTurn && !isCombatOver && !isAiThinking && player.stats.concentration > 0;

  // --- SMART GRID SOLVER ---
  const calculateSmartGrid = () => {
      if (!battlefieldRef.current) return;
      const { clientWidth, clientHeight } = battlefieldRef.current;
      
      if (clientWidth === 0 || clientHeight === 0) return;

      const isLandscape = clientWidth > clientHeight;
      const zoneW = isLandscape ? clientWidth / 2 : clientWidth;
      const zoneH = isLandscape ? clientHeight : clientHeight / 2;

      // 3:4 Aspect Ratio target
      const TARGET_RATIO = 0.75; 
      
      const configurations = [
          { r: 2, c: 3 }, // 3 Columns, 2 Rows
          { r: 3, c: 2 }, // 2 Columns, 3 Rows
      ];

      let bestConfig = configurations[0];
      let maxUnitHeight = 0;

      configurations.forEach(config => {
          const rawCellW = (zoneW * 0.95) / config.c; 
          const rawCellH = (zoneH * 0.95) / config.r;

          let fitH = rawCellH;
          let fitW = fitH * TARGET_RATIO;
          
          if (fitW > rawCellW) {
              fitW = rawCellW;
              fitH = fitW / TARGET_RATIO;
          }

          if (fitH > maxUnitHeight) {
              maxUnitHeight = fitH;
              bestConfig = config;
          }
      });

      const unitHeight = Math.max(60, maxUnitHeight);
      const unitWidth = unitHeight * TARGET_RATIO;
      
      const gapX = Math.max(4, (zoneW - (unitWidth * bestConfig.c)) / (bestConfig.c + 1));
      const gapY = Math.max(4, (zoneH - (unitHeight * bestConfig.r)) / (bestConfig.r + 1));

      setLayout({
          orientation: isLandscape ? 'LANDSCAPE' : 'PORTRAIT',
          unitWidth,
          unitHeight,
          rows: bestConfig.r,
          cols: bestConfig.c,
          gapX,
          gapY
      });
  };

  useLayoutEffect(() => {
      calculateSmartGrid();
      window.addEventListener('resize', calculateSmartGrid);
      return () => window.removeEventListener('resize', calculateSmartGrid);
  }, [isOpen, opponents.length, allies.length]);

  const getUnitStyle = (idx: number, agentId: string) => {
      const row = Math.floor(idx / layout.cols);
      const zIndex = row * 10 + 10; 
      
      const isThinker = combatState.thinkingAgentId === agentId;
      const isActiveTurn = currentAgentId === agentId;
      const someoneIsThinking = !!combatState.thinkingAgentId;
      
      const scale = isThinker || isActiveTurn ? 1.05 : (someoneIsThinking ? 0.95 : 1);
      const opacity = isThinker || isActiveTurn ? 1 : (someoneIsThinking ? 0.6 : 1);
      const zIndexMod = isThinker || isActiveTurn ? 100 : 0;

      return {
          width: layout.unitWidth,
          height: layout.unitHeight,
          marginLeft: layout.gapX / 2,
          marginRight: layout.gapX / 2,
          marginTop: layout.gapY / 2,
          marginBottom: -layout.unitHeight * 0.05, 
          zIndex: zIndex + zIndexMod,
          transform: `scale(${scale})`,
          opacity,
          transition: 'all 0.3s ease-out'
      };
  };

  // --- LOGIC ---
  const togglePanel = (panel: 'ATTACKS' | 'SPELLS' | 'ITEMS' | 'SKILLS') => {
      setActivePanel(prev => prev === panel ? null : panel);
      audioService.playUiSound('click');
  };

  // Turn Banner Effect
  useEffect(() => {
      if (isPlayerTurn) {
          setShowTurnBanner("YOUR TURN");
          setTimeout(() => setShowTurnBanner(null), 1200);
          audioService.playUiSound('success');
      }
  }, [isPlayerTurn]);

  useEffect(() => { if (isOpen) { setShowTurnBanner("BATTLE START"); setTimeout(() => setShowTurnBanner(null), 1500); } }, [isOpen]);

  if (!isOpen) return null;
  if (combatState.victoryData) return <LootScreen lootData={combatState.victoryData} onClose={onClose} />;

  const handleActionClick = (action: AgentAction) => {
    if (!canAct) return;
    if (!action.targetIds) action.targetIds = [opponents[0]?.id];
    setAnimState('player_attack');
    audioService.playUiSound('click');
    setTimeout(() => { onCombatAction(action); setAnimState('idle'); }, 200);
  };

  const initiateSelection = (type: 'SPELL' | 'ABILITY', item: Spell | Ability) => {
      if (!combatService.canAfford(player, { ...item.costs, concentration: 1 })) { 
          audioService.playUiSound('error'); return; 
      }
      setPendingAction({ type, data: item });
      setSelectionMode(item.targetType === 'aoe' ? 'TARGET_AOE' : 'TARGET_SINGLE');
      audioService.playUiSound('click');
  };

  const initiateAttackSelection = (action: AgentAction) => {
      if (!combatService.canAfford(player, action.costs)) { 
          audioService.playUiSound('error'); return; 
      }
      setPendingAction({ type: 'ATTACK', data: action });
      setSelectionMode('TARGET_SINGLE');
      audioService.playUiSound('click');
  };

  const actionIntent = pendingAction ? combatService.determineActionIntent(pendingAction.data) : null;

  const handleTargetSelection = (targetId: string | 'ALLY_SIDE' | 'ENEMY_SIDE') => {
      if (!pendingAction) return;
      const targetIds: string[] = [];
      if (targetId === 'ALLY_SIDE') { targetIds.push(player.id); allies.forEach(a => targetIds.push(a.id)); } 
      else if (targetId === 'ENEMY_SIDE') { opponents.forEach(o => targetIds.push(o.id)); } 
      else { targetIds.push(targetId); }
      
      const actionPayload = combatService.createActionFromSelection(pendingAction.type, pendingAction.data, targetIds);
      handleActionClick(actionPayload);
      setSelectionMode('NONE');
      setPendingAction(null);
  };

  const handleCancelSelection = () => { setSelectionMode('NONE'); setPendingAction(null); audioService.playUiSound('reset'); };
  const handleEndTurn = () => { if (isCombatOver) return; audioService.playUiSound('click'); onCombatAction({ id: 'end_turn', name: 'End Turn', type: 'wait', damage: '0', damageType: 'force' }); };
  
  const handlePanelActionClick = (action: AgentAction) => {
      if (action.type === 'item') actions.handleUseItem(action.sourceItemId || '');
      else if (action.type === 'equip') {
          if (player.stats.concentration < 1) { audioService.playUiSound('error'); return; }
          actions.handleCombatEquip(action.sourceItemId || '');
          audioService.playUiSound('equip');
      }
  };

  const activeVfx = combatState.vfxQueue.length > 0 ? combatState.vfxQueue[0] : null;

  // --- RENDER UNIT ---
  const renderUnit = (agent: Agent, idx: number, isEnemy: boolean) => {
      // Logic for targeting indicators
      const isTargeted = selectionMode === 'TARGET_SINGLE' || 
                         (selectionMode === 'TARGET_AOE' && ((actionIntent === 'harm' && isEnemy) || (actionIntent === 'help' && !isEnemy)));

      const handleUnitClick = () => {
          if (selectionMode === 'TARGET_SINGLE') {
              handleTargetSelection(agent.id);
          } else if (selectionMode === 'TARGET_AOE') {
              handleTargetSelection(isEnemy ? 'ENEMY_SIDE' : 'ALLY_SIDE');
          } else {
              audioService.playUiSound('click');
          }
      };

      const unitIntent = actionIntent || (isEnemy ? 'harm' : 'help'); 
      const isMyTurn = currentAgentId === agent.id;

      return (
          <div key={agent.id} className="relative flex-shrink-0">
              <CombatUnit 
                agent={agent} 
                isEnemy={isEnemy} 
                isActive={isMyTurn} 
                animState={animState} 
                targetIntent={unitIntent}
                isTargeted={isTargeted} 
                onSelect={handleUnitClick} 
                isThinking={combatState.thinkingAgentId === agent.id}
                style={getUnitStyle(idx, agent.id)}
                dimensions={{ width: layout.unitWidth, height: layout.unitHeight }}
              />
          </div>
      );
  };

  return (
    <div className={`fixed inset-0 z-[150] flex flex-col font-sans text-stone-200 bg-black overflow-hidden ${combatState.screenShake ? 'animate-shake' : ''}`}>
      
      {/* TURN BANNER */}
      <AnimatePresence>{showTurnBanner && <MotionDiv initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 1.2 }} className="absolute inset-0 z-[300] flex items-center justify-center pointer-events-none bg-black/40 backdrop-blur-sm"><div className="bg-stone-900/90 border-y-4 border-rpg-gold w-full py-8 text-center shadow-2xl"><h1 className="text-4xl md:text-7xl font-serif font-bold text-white tracking-[0.2em] drop-shadow-md animate-pulse">{showTurnBanner}</h1></div></MotionDiv>}</AnimatePresence>
      
      {/* VFX */}
      {activeVfx && <div key={`${combatState.vfxTimestamp}-${activeVfx}`} className="absolute inset-0 pointer-events-none z-[160]"><VFXLayer effect={activeVfx} hpPercentage={(player.stats.hp / player.stats.maxHp) * 100} onEffectComplete={actions.clearCombatVfx} /></div>}

      {/* --- HEADER --- */}
      <div className="h-14 bg-stone-950 border-b border-stone-800 flex justify-between items-center px-2 relative z-[60] shrink-0 shadow-md">
          
          {/* Initiative Bar */}
          <div className="flex-1 flex gap-1 overflow-x-auto no-scrollbar items-center">
              {combatState.turnQueue.map((id, idx) => {
                  const unit = state.agents[id];
                  if (!unit) return null;
                  const isActive = id === currentAgentId;
                  const isDead = unit.stats.hp <= 0;
                  
                  return (
                      <div key={id} className={`
                          relative w-8 h-8 md:w-10 md:h-10 rounded border transition-all shrink-0 overflow-hidden
                          ${isActive ? 'border-rpg-gold scale-110 shadow-lg z-10' : 'border-stone-700 opacity-70 scale-90'}
                          ${isDead ? 'grayscale opacity-30' : ''}
                      `}>
                          <img src={assetService.getAvatarUrl(unit.icon)} className="w-full h-full object-cover" />
                          {isActive && <div className="absolute inset-0 border-2 border-rpg-gold animate-pulse"></div>}
                      </div>
                  );
              })}
          </div>

          <div className="flex items-center gap-3 pl-4 border-l border-stone-800">
              <div className="flex flex-col text-right">
                  <span className="text-[9px] font-bold text-stone-500 uppercase tracking-widest">Turn {combatState.turnCount}</span>
                  <span className={`text-xs md:text-sm font-serif font-bold ${isPlayerTurn ? 'text-green-400' : 'text-stone-400'}`}>
                      {isPlayerTurn ? "YOUR TURN" : "WAITING..."}
                  </span>
              </div>
              <button 
                onClick={onFlee} 
                disabled={!canAct}
                className={`px-3 py-1.5 rounded text-xs font-bold uppercase flex items-center gap-2 transition-all active:scale-95 border ${!canAct ? 'bg-stone-900 text-stone-600 border-stone-800 cursor-not-allowed opacity-50' : 'bg-stone-800 hover:bg-stone-700 text-stone-400 border-stone-700'}`}
              >
                <LogOut size={16} /> Flee
              </button>
          </div>
      </div>

      {/* --- BATTLEFIELD (DUAL ZONE MATRIX) --- */}
      <div className="flex-1 relative overflow-hidden bg-stone-900 border-b border-stone-800" ref={battlefieldRef}>
          {/* Background */}
          <div className="absolute inset-0 z-0 pointer-events-none">
              <img 
                src={assetService.getBackgroundUrl(state.currentLocation.backgroundImage)} 
                className="w-full h-full object-cover opacity-30" 
              />
              <div className="absolute inset-0 bg-black/30"></div>
              {/* Atmospheric Overlay based on VFX Context */}
              {activeVfx && (
                  <div className={`absolute inset-0 z-0 opacity-20 mix-blend-overlay transition-colors duration-500 ${
                      activeVfx.includes('fire') ? 'bg-orange-500' : 
                      activeVfx.includes('ice') ? 'bg-cyan-500' :
                      activeVfx.includes('heal') ? 'bg-green-500' :
                      activeVfx.includes('necrotic') ? 'bg-purple-900' : 'bg-transparent'
                  }`}></div>
              )}
              {/* Divider Line */}
              <div className={`absolute border-dashed border-white/10 z-0 ${layout.orientation === 'PORTRAIT' ? 'left-0 right-0 top-[50%] h-[1px] border-t' : 'top-0 bottom-0 left-1/2 w-[1px] border-r'}`} />
          </div>

          {/* --- SELECTION OVERLAYS --- */}
          {selectionMode === 'TARGET_AOE' && (
              <div className={`absolute inset-0 z-50 flex ${layout.orientation === 'LANDSCAPE' ? 'flex-row' : 'flex-col'}`}>
                  {/* ZONE 1 BUTTON */}
                  <button 
                    onClick={() => handleTargetSelection(layout.orientation === 'PORTRAIT' ? 'ENEMY_SIDE' : 'ALLY_SIDE')}
                    className={`flex-1 flex items-center justify-center m-2 rounded-2xl border-4 transition-all duration-300 group cursor-pointer
                        ${layout.orientation === 'PORTRAIT' 
                            ? 'bg-red-900/20 border-red-500 hover:bg-red-900/40' 
                            : 'bg-blue-900/20 border-blue-500 hover:bg-blue-900/40'
                        }
                    `}
                  >
                      <div className="bg-black/80 px-6 py-3 rounded-full flex items-center gap-3 backdrop-blur-md shadow-2xl transform group-hover:scale-110 transition-transform">
                          <Users size={24} className="text-white" />
                          <span className="text-xl font-black uppercase tracking-widest text-white">
                              {layout.orientation === 'PORTRAIT' ? 'Select Enemies' : 'Select Allies'}
                          </span>
                      </div>
                  </button>

                  {/* ZONE 2 BUTTON */}
                  <button 
                    onClick={() => handleTargetSelection(layout.orientation === 'PORTRAIT' ? 'ALLY_SIDE' : 'ENEMY_SIDE')}
                    className={`flex-1 flex items-center justify-center m-2 rounded-2xl border-4 transition-all duration-300 group cursor-pointer
                        ${layout.orientation === 'PORTRAIT' 
                            ? 'bg-blue-900/20 border-blue-500 hover:bg-blue-900/40' 
                            : 'bg-red-900/20 border-red-500 hover:bg-red-900/40'
                        }
                    `}
                  >
                      <div className="bg-black/80 px-6 py-3 rounded-full flex items-center gap-3 backdrop-blur-md shadow-2xl transform group-hover:scale-110 transition-transform">
                          <Users size={24} className="text-white" />
                          <span className="text-xl font-black uppercase tracking-widest text-white">
                              {layout.orientation === 'PORTRAIT' ? 'Select Allies' : 'Select Enemies'}
                          </span>
                      </div>
                  </button>
              </div>
          )}

          {/* DUAL ZONE CONTAINER */}
          <div className={`absolute inset-0 z-10 flex ${layout.orientation === 'LANDSCAPE' ? 'flex-row' : 'flex-col'}`}>
              
              {/* ZONE 1 (Ally Desktop / Enemy Mobile) */}
              <div className="flex-1 relative flex items-center justify-center p-2">
                  <div className="flex flex-wrap justify-center content-center z-10" style={{ width: '100%', maxWidth: '1000px' }}>
                      {layout.orientation === 'PORTRAIT' 
                        ? opponents.map((opp, i) => renderUnit(opp, i, true))
                        : [player, ...allies].map((ally, i) => renderUnit(ally, i, false))
                      }
                  </div>
              </div>

              {/* ZONE 2 (Enemy Desktop / Ally Mobile) */}
              <div className="flex-1 relative flex items-center justify-center p-2">
                  <div className="flex flex-wrap justify-center content-center z-10" style={{ width: '100%', maxWidth: '1000px' }}>
                      {layout.orientation === 'PORTRAIT' 
                        ? [player, ...allies].map((ally, i) => renderUnit(ally, i, false))
                        : opponents.map((opp, i) => renderUnit(opp, i, true))
                      }
                  </div>
              </div>

          </div>
      </div>

      {/* --- ACTION PANEL (Reduced Height) --- */}
      <div className="h-[25%] max-h-52 w-full bg-stone-950 flex flex-col z-[70] shadow-[0_-10px_30px_rgba(0,0,0,0.8)] border-t border-stone-800">
          <div className="flex-1 overflow-y-auto w-full bg-stone-900 border-b border-stone-800 relative">
              {selectionMode !== 'NONE' ? (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/80 backdrop-blur-md z-50">
                      <div className="flex items-center gap-2">
                          <Crosshair size={24} className="text-stone-300 animate-spin-slow" />
                          <span className="text-lg font-bold text-white uppercase animate-pulse tracking-widest">
                              {selectionMode === 'TARGET_AOE' ? 'Choose Area' : 'Choose Target'}
                          </span>
                      </div>
                      <p className="text-xs text-stone-400 font-mono">
                          {actionIntent === 'harm' ? 'Select anyone (Friendly Fire Possible)' : 'Select anyone to aid'}
                      </p>
                      <button onClick={handleCancelSelection} className="mt-4 bg-red-600 hover:bg-red-500 text-white px-8 py-3 rounded-full font-bold uppercase text-sm tracking-wider flex items-center gap-2 shadow-lg transition-transform active:scale-95">
                          <X size={18} /> Cancel
                      </button>
                  </div>
              ) : (
                  <div className="p-2 h-full">
                      <ActionPanel 
                          player={player} 
                          activePanel={activePanel} 
                          isDesktop={layout.orientation === 'LANDSCAPE'} 
                          onActionClick={handlePanelActionClick}
                          onInitiateSelection={(t, i) => t === 'ATTACK' ? initiateAttackSelection(i) : initiateSelection(t, i)}
                      />
                  </div>
              )}
          </div>

          <div className="h-12 flex items-stretch bg-stone-950 shrink-0 border-t border-stone-800">
              {['ATTACKS', 'SKILLS', 'SPELLS', 'ITEMS'].map(t => (
                  <button 
                    key={t} 
                    onClick={() => togglePanel(t as any)} 
                    disabled={selectionMode !== 'NONE' || !isPlayerTurn}
                    className={`flex-1 flex flex-col items-center justify-center gap-0.5 transition-all active:scale-95 ${activePanel === t ? 'bg-stone-900 text-rpg-gold border-t-2 border-rpg-gold' : 'text-stone-500 hover:text-stone-300'} ${selectionMode !== 'NONE' || !isPlayerTurn ? 'opacity-30' : ''}`}
                  >
                      {t === 'ATTACKS' && <Sword size={16} />}
                      {t === 'SKILLS' && <Footprints size={16} />}
                      {t === 'SPELLS' && <BookOpen size={16} />}
                      {t === 'ITEMS' && <AlertTriangle size={16} />} 
                      <span className="text-[8px] font-bold uppercase tracking-wider">{t}</span>
                  </button>
              ))}
              <button 
                onClick={handleEndTurn} 
                disabled={selectionMode !== 'NONE' || !isPlayerTurn}
                className={`flex-1 bg-red-900/10 text-stone-400 hover:text-white hover:bg-red-900/30 flex flex-col items-center justify-center border-l border-stone-800 active:scale-95 ${selectionMode !== 'NONE' || !isPlayerTurn ? 'opacity-30' : ''}`}
              >
                  <LogOut size={16} /><span className="text-[8px] font-bold uppercase tracking-wider">End</span>
              </button>
          </div>
      </div>

    </div>
  );
};
