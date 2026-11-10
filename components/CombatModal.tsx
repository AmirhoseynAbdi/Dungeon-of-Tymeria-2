import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { motion, AnimatePresence, useMotionValue } from 'framer-motion';
import {
  LogOut,
  Crosshair,
  X,
  Sword,
  Footprints,
  BookOpen,
  FlaskConical,
  SkipForward,
  ScrollText,
} from 'lucide-react';
import { Agent, AgentAction, CombatState, Spell, Ability, VFXType } from '../types';
import { combatService } from '../services/combatService';
import { audioService } from '../services/audioService';
import { assetService } from '../services/assetService';
import { useGame } from '../context/GameContext';
import { VFXLayer } from './VFXLayer';
import { PopupBiomeStage } from './PopupBiomeStage';
import { ABILITIES } from '../static/abilityData';

import { CombatUnit, UnitAnimState } from './combat/CombatUnit';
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

export const CombatModal: React.FC<CombatModalProps> = ({
  isOpen,
  player,
  combatState,
  onCombatAction,
  onFlee,
  onClose,
}) => {
  const { state, actions } = useGame();
  const [activePanel, setActivePanel] = useState<'ATTACKS' | 'SPELLS' | 'ITEMS' | 'SKILLS'>('ATTACKS');
  const [selectionMode, setSelectionMode] = useState<'NONE' | 'TARGET_SINGLE' | 'TARGET_AOE'>('NONE');
  const [pendingAction, setPendingAction] = useState<{
    type: 'SPELL' | 'ABILITY' | 'ATTACK';
    data: Spell | Ability | AgentAction;
  } | null>(null);
  const [showFullLog, setShowFullLog] = useState(false);

  // Per-unit choreographed animation states & direct impact VFX
  const [unitAnims, setUnitAnims] = useState<Record<string, UnitAnimState>>({});
  const [unitImpacts, setUnitImpacts] = useState<Record<string, VFXType>>({});

  // Subtle stage parallax motion values driven by combat lunges
  const stageDragX = useMotionValue(0);
  const stageDragY = useMotionValue(0);

  // Multi-Agent Lists
  const uniqueOpponentIds = useMemo(
    () => Array.from(new Set(combatState.opponentIds)),
    [combatState.opponentIds]
  );
  const uniqueAllyIds = useMemo(
    () => Array.from(new Set(combatState.allyIds)).filter((id) => id !== player.id),
    [combatState.allyIds, player.id]
  );

  const opponents = useMemo(
    () => uniqueOpponentIds.map((id) => state.agents[id]).filter(Boolean),
    [uniqueOpponentIds, state.agents]
  );
  const allies = useMemo(
    () => uniqueAllyIds.map((id) => state.agents[id]).filter(Boolean),
    [uniqueAllyIds, state.agents]
  );
  const livingOpponents = useMemo(
    () => opponents.filter((o) => o.stats.hp > 0),
    [opponents]
  );

  // Locked Target Management (auto-selects first living opponent)
  const [lockedTargetId, setLockedTargetId] = useState<string | undefined>(() => livingOpponents[0]?.id);

  useEffect(() => {
    if (!lockedTargetId || !livingOpponents.some((o) => o.id === lockedTargetId)) {
      setLockedTargetId(livingOpponents[0]?.id);
    }
  }, [livingOpponents, lockedTargetId]);

  const lockedTarget = useMemo(
    () => livingOpponents.find((o) => o.id === lockedTargetId) || livingOpponents[0],
    [livingOpponents, lockedTargetId]
  );

  // Turn Management
  const currentAgentId = combatState.turnQueue[combatState.currentTurnIndex];
  const isPlayerTurn = currentAgentId === player.id;
  const isCombatOver = player.stats.hp <= 0 || livingOpponents.length === 0;
  const isAiThinking = !!combatState.thinkingAgentId;
  const canAct = isPlayerTurn && !isCombatOver && !isAiThinking && player.stats.concentration > 0;

  // Resolve current biome stage
  const currentBiome = useMemo(
    () =>
      assetService.resolveBiome(
        `${state.currentLocation?.backgroundImage || ''} ${state.currentLocation?.name || ''} ${
          state.currentLocation?.type || ''
        }`
      ),
    [state.currentLocation]
  );

  // Helper to trigger synchronized attacker lunge + defender hit/dodge choreography
  const triggerChoreography = useCallback(
    (attackerId: string, targetIds: string[], vfx: VFXType = 'slash', isSpellOrBuff = false) => {
      const isAttackerEnemy = uniqueOpponentIds.includes(attackerId);
      stageDragX.set(isAttackerEnemy ? -85 : 85);
      setTimeout(() => stageDragX.set(0), 320);

      setUnitAnims((prev) => {
        const next: Record<string, UnitAnimState> = {
          ...prev,
          [attackerId]: isSpellOrBuff ? 'cast' : 'lunge',
        };
        targetIds.forEach((tid) => {
          if (tid !== attackerId) {
            next[tid] = vfx === 'miss' ? 'dodge' : isSpellOrBuff ? 'cast' : 'hit';
          }
        });
        return next;
      });

      setUnitImpacts((prev) => {
        const next = { ...prev };
        targetIds.forEach((tid) => {
          next[tid] = vfx;
        });
        return next;
      });

      setTimeout(() => {
        setUnitAnims({});
        setUnitImpacts({});
      }, 460);
    },
    [stageDragX, uniqueOpponentIds]
  );

  // Animate AI attacks when vfxTimestamp updates during non-player turns
  useEffect(() => {
    if (!isOpen || isPlayerTurn || !combatState.vfxTimestamp) return;
    const activeVfx = combatState.vfxQueue[0] || 'slash';
    const attackerId = currentAgentId;
    const hitTargets = Object.keys(combatState.floatingTexts);
    if (attackerId) {
      triggerChoreography(
        attackerId,
        hitTargets.length > 0 ? hitTargets : [player.id],
        activeVfx,
        activeVfx === 'heal' || activeVfx === 'buff'
      );
    }
  }, [
    combatState.vfxTimestamp,
    combatState.vfxQueue,
    combatState.floatingTexts,
    currentAgentId,
    isOpen,
    isPlayerTurn,
    player.id,
    triggerChoreography,
  ]);

  const executeCombatActionWithAnim = useCallback(
    (action: AgentAction) => {
      if (!canAct) return;
      const resolvedTargets =
        action.targetIds && action.targetIds.length > 0
          ? action.targetIds
          : lockedTarget
            ? [lockedTarget.id]
            : opponents[0]
              ? [opponents[0].id]
              : [];

      const payload: AgentAction = { ...action, targetIds: resolvedTargets };
      const intent = combatService.determineActionIntent(payload);
      const isBuffOrHeal = intent === 'help';

      triggerChoreography(
        player.id,
        resolvedTargets,
        isBuffOrHeal ? 'heal' : payload.type === 'spell' ? 'fire' : 'slash',
        isBuffOrHeal
      );
      audioService.playUiSound('click');
      onCombatAction(payload);
    },
    [canAct, lockedTarget, onCombatAction, opponents, player.id, triggerChoreography]
  );

  // 1-Click Immediate Execution for Attacks, Skills, and Spells
  const handleExecuteImmediate = useCallback(
    (type: 'SPELL' | 'ABILITY' | 'ATTACK', item: Spell | Ability | AgentAction) => {
      if (!canAct) return;

      if (type === 'ATTACK') {
        const atk = item as AgentAction;
        if (!combatService.canAfford(player, atk.costs)) {
          audioService.playUiSound('error');
          return;
        }
        const tid = lockedTarget?.id || livingOpponents[0]?.id;
        if (!tid) return;
        executeCombatActionWithAnim({ ...atk, targetIds: [tid] });
        return;
      }

      const def = item as Spell | Ability;
      const fullCosts = { ...def.costs, concentration: 1 };
      if (!combatService.canAfford(player, fullCosts)) {
        audioService.playUiSound('error');
        return;
      }

      const intent = combatService.determineActionIntent(def);
      let targetIds: string[] = [];

      if (def.targetType === 'aoe') {
        targetIds =
          intent === 'harm'
            ? livingOpponents.map((o) => o.id)
            : [player.id, ...allies.filter((a) => a.stats.hp > 0).map((a) => a.id)];
      } else {
        if (intent === 'harm') {
          const tid = lockedTarget?.id || livingOpponents[0]?.id;
          if (tid) targetIds = [tid];
        } else {
          targetIds = [player.id];
        }
      }

      if (targetIds.length === 0) return;
      const actionPayload = combatService.createActionFromSelection(type, def, targetIds);
      executeCombatActionWithAnim(actionPayload);
    },
    [allies, canAct, executeCombatActionWithAnim, livingOpponents, lockedTarget, player]
  );

  const handleEndTurn = useCallback(() => {
    if (isCombatOver || !isPlayerTurn) return;
    audioService.playUiSound('click');
    onCombatAction({
      id: 'end_turn',
      name: 'End Turn',
      type: 'wait',
      damage: '0',
      damageType: 'force',
    });
  }, [isCombatOver, isPlayerTurn, onCombatAction]);

  // Keyboard Shortcuts (1-6 Actions, Q/W/E/R Tabs, Tab Cycle Target, Space End Turn)
  useEffect(() => {
    if (!isOpen || combatState.victoryData) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      if (e.key === 'Tab') {
        e.preventDefault();
        if (livingOpponents.length > 1) {
          const idx = livingOpponents.findIndex((o) => o.id === lockedTarget?.id);
          const next = livingOpponents[(idx + 1) % livingOpponents.length];
          if (next) setLockedTargetId(next.id);
        }
        return;
      }

      if (e.key.toLowerCase() === 'q') {
        setActivePanel('ATTACKS');
        return;
      }
      if (e.key.toLowerCase() === 'w') {
        setActivePanel('SKILLS');
        return;
      }
      if (e.key.toLowerCase() === 'e') {
        setActivePanel('SPELLS');
        return;
      }
      if (e.key.toLowerCase() === 'r') {
        setActivePanel('ITEMS');
        return;
      }

      if (e.key === ' ' && canAct) {
        e.preventDefault();
        handleEndTurn();
        return;
      }

      const num = parseInt(e.key, 10);
      if (num >= 1 && num <= 6 && canAct) {
        const actionsList = combatService.getAvailableCombatActions(player);
        if (activePanel === 'ATTACKS') {
          const atk = actionsList.filter((a) => a.type === 'attack')[num - 1];
          if (atk) handleExecuteImmediate('ATTACK', atk);
        } else if (activePanel === 'SKILLS') {
          const sk = actionsList.filter((a) => a.type === 'ability')[num - 1];
          if (sk && ABILITIES[sk.id]) handleExecuteImmediate('ABILITY', ABILITIES[sk.id]);
        } else if (activePanel === 'SPELLS') {
          const sp = (player.knownSpells || [])[num - 1];
          if (sp) handleExecuteImmediate('SPELL', sp);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activePanel,
    canAct,
    combatState.victoryData,
    handleEndTurn,
    handleExecuteImmediate,
    isOpen,
    livingOpponents,
    lockedTarget,
    player,
  ]);

  if (!isOpen) return null;
  if (combatState.victoryData) {
    return <LootScreen lootData={combatState.victoryData} onClose={onClose} />;
  }

  const initiateSelection = (type: 'SPELL' | 'ABILITY', item: Spell | Ability) => {
    if (!combatService.canAfford(player, { ...item.costs, concentration: 1 })) {
      audioService.playUiSound('error');
      return;
    }
    setPendingAction({ type, data: item });
    setSelectionMode(item.targetType === 'aoe' ? 'TARGET_AOE' : 'TARGET_SINGLE');
    audioService.playUiSound('click');
  };

  const initiateAttackSelection = (action: AgentAction) => {
    if (!combatService.canAfford(player, action.costs)) {
      audioService.playUiSound('error');
      return;
    }
    setPendingAction({ type: 'ATTACK', data: action });
    setSelectionMode('TARGET_SINGLE');
    audioService.playUiSound('click');
  };

  const actionIntent = pendingAction
    ? combatService.determineActionIntent(pendingAction.data)
    : null;

  const handleTargetSelection = (targetId: string | 'ALLY_SIDE' | 'ENEMY_SIDE') => {
    if (!pendingAction) return;
    const targetIds: string[] = [];
    if (targetId === 'ALLY_SIDE') {
      targetIds.push(player.id);
      allies.forEach((a) => targetIds.push(a.id));
    } else if (targetId === 'ENEMY_SIDE') {
      livingOpponents.forEach((o) => targetIds.push(o.id));
    } else {
      targetIds.push(targetId);
    }

    const actionPayload = combatService.createActionFromSelection(
      pendingAction.type,
      pendingAction.data,
      targetIds
    );
    executeCombatActionWithAnim(actionPayload);
    setSelectionMode('NONE');
    setPendingAction(null);
  };

  const handleCancelSelection = () => {
    setSelectionMode('NONE');
    setPendingAction(null);
    audioService.playUiSound('reset');
  };

  const handlePanelActionClick = (action: AgentAction) => {
    if (action.type === 'item') {
      triggerChoreography(player.id, [player.id], 'heal', true);
      actions.handleUseItem(action.sourceItemId || '');
    } else if (action.type === 'equip') {
      if (player.stats.concentration < 1) {
        audioService.playUiSound('error');
        return;
      }
      actions.handleCombatEquip(action.sourceItemId || '');
      audioService.playUiSound('equip');
    }
  };

  const activeVfx = combatState.vfxQueue.length > 0 ? combatState.vfxQueue[0] : null;
  const latestCombatLog =
    combatState.combatLog[combatState.combatLog.length - 1] || 'Battle joined — choose your strike!';

  const renderUnit = (agent: Agent, isEnemy: boolean) => {
    const isTargeted =
      selectionMode === 'TARGET_SINGLE' ||
      (selectionMode === 'TARGET_AOE' &&
        ((actionIntent === 'harm' && isEnemy) || (actionIntent === 'help' && !isEnemy)));

    const handleUnitClick = () => {
      if (selectionMode === 'TARGET_SINGLE') {
        handleTargetSelection(agent.id);
      } else if (selectionMode === 'TARGET_AOE') {
        handleTargetSelection(isEnemy ? 'ENEMY_SIDE' : 'ALLY_SIDE');
      } else if (isEnemy && agent.stats.hp > 0) {
        setLockedTargetId(agent.id);
        audioService.playUiSound('click');
      }
    };

    const handleUnitDoubleClick = () => {
      if (isEnemy && agent.stats.hp > 0 && canAct) {
        setLockedTargetId(agent.id);
        const defaultAttack = combatService
          .getAvailableCombatActions(player)
          .find((a) => a.type === 'attack');
        if (defaultAttack) {
          executeCombatActionWithAnim({ ...defaultAttack, targetIds: [agent.id] });
        }
      }
    };

    const unitIntent = actionIntent || (isEnemy ? 'harm' : 'help');
    const isMyTurn = currentAgentId === agent.id;

    return (
      <CombatUnit
        key={agent.id}
        agent={agent}
        isEnemy={isEnemy}
        isActive={isMyTurn}
        unitAnimState={unitAnims[agent.id] || 'idle'}
        impactVfx={unitImpacts[agent.id]}
        targetIntent={unitIntent}
        isLockedTarget={isEnemy && lockedTarget?.id === agent.id}
        isTargeted={isTargeted}
        onSelect={handleUnitClick}
        onDoubleClick={handleUnitDoubleClick}
        isThinking={combatState.thinkingAgentId === agent.id}
      />
    );
  };

  const availableActions = combatService.getAvailableCombatActions(player);
  const attackCount = availableActions.filter((a) => a.type === 'attack').length;
  const skillCount = availableActions.filter((a) => a.type === 'ability').length;
  const spellCount = (player.knownSpells || []).length;
  const { consumables, gear } = combatService.getCombatInventory(player);
  const itemCount = consumables.length + gear.length;

  return (
    <div
      data-testid="combat-arena-modal"
      className={`fixed inset-0 z-[150] flex flex-col font-sans text-[#e5d5b5] bg-[#080706] overflow-hidden ${
        combatState.screenShake ? 'animate-shake' : ''
      }`}
    >
      {/* 2.5D POP-UP BOOK BIOME STAGE BACKDROP */}
      <PopupBiomeStage biome={currentBiome} dragX={stageDragX} dragY={stageDragY} />

      {/* FULL-SCREEN SPELL / WEAPON VFX LAYER */}
      {activeVfx && (
        <div
          key={`${combatState.vfxTimestamp}-${activeVfx}`}
          className="absolute inset-0 pointer-events-none z-[160]"
        >
          <VFXLayer
            effect={activeVfx}
            hpPercentage={(player.stats.hp / Math.max(1, player.stats.maxHp)) * 100}
            onEffectComplete={actions.clearCombatVfx}
          />
        </div>
      )}

      {/* --- TOP TACTICAL HEADER (Initiative Order + Turn Phase + Live Roll Ticker + Flee) --- */}
      <header className="relative z-[80] shrink-0 bg-[#14110e]/95 border-b-2 border-[#3a3128] px-3 sm:px-5 py-2 shadow-xl">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
          {/* Left: Turn Order Portraits & Phase Badge */}
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
              {combatState.turnQueue.map((id) => {
                const unit = state.agents[id];
                if (!unit) return null;
                const isActive = id === currentAgentId;
                const isDead = unit.stats.hp <= 0;
                const isUnitEnemy = uniqueOpponentIds.includes(id);

                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      if (isUnitEnemy && !isDead) setLockedTargetId(id);
                    }}
                    title={`${unit.name} (${unit.stats.hp}/${unit.stats.maxHp} HP)`}
                    className={`relative w-8 h-8 sm:w-9 sm:h-9 rounded border-2 transition-all shrink-0 overflow-hidden ${
                      isActive
                        ? 'border-[#d4af37] scale-110 shadow-[0_0_10px_rgba(212,175,55,0.6)] z-10'
                        : isUnitEnemy
                          ? 'border-rose-900/80 opacity-80'
                          : 'border-sky-900/80 opacity-80'
                    } ${isDead ? 'grayscale opacity-25' : ''}`}
                  >
                    <img
                      src={assetService.getAvatarUrl(unit.icon)}
                      alt={unit.name}
                      className="w-full h-full object-cover"
                    />
                  </button>
                );
              })}
            </div>

            {/* Phase Readout */}
            <div className="pl-2 border-l border-[#3a3128]">
              <div className="text-[10px] font-mono uppercase tracking-widest text-[#9c8c74] tabular-nums">
                Round {combatState.turnCount} · {state.currentLocation?.name || 'Battlefield'}
              </div>
              <div
                className={`text-xs sm:text-sm font-serif font-bold uppercase tracking-wider ${
                  isPlayerTurn ? 'text-[#f5d77f]' : 'text-rose-400'
                }`}
              >
                {isPlayerTurn
                  ? `Your Turn · ${player.stats.concentration} AP Ready`
                  : `Enemy Turn · ${state.agents[currentAgentId]?.name || 'Acting...'}`}
              </div>
            </div>
          </div>

          {/* Center/Right: Live Combat Log Ticker & Flee */}
          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={() => setShowFullLog((v) => !v)}
              className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded bg-[#1d1814] hover:bg-[#27211b] border border-[#3a3128] text-xs font-serif text-[#d8c7a8] max-w-md truncate transition-colors"
              title="Click to toggle combat log history"
            >
              <ScrollText size={14} className="text-[#c8b696] shrink-0" />
              <span className="truncate">{latestCombatLog}</span>
            </button>

            <button
              type="button"
              data-testid="combat-flee-button"
              onClick={onFlee}
              disabled={!canAct}
              className={`px-3 py-1.5 rounded text-xs font-serif font-bold uppercase tracking-wider flex items-center gap-1.5 border transition-all active:scale-95 ${
                !canAct
                  ? 'bg-[#161310] text-[#5e5243] border-[#29231d] cursor-not-allowed opacity-50'
                  : 'bg-[#261b18] hover:bg-rose-950/80 text-rose-200 border-rose-800/70 cursor-pointer'
              }`}
            >
              <LogOut size={14} />
              <span>Flee</span>
            </button>
          </div>
        </div>

        {/* Mobile Compact Live Ticker */}
        <div className="md:hidden mt-1.5 pt-1.5 border-t border-[#29231d] flex items-center justify-between gap-2 text-[11px] font-serif text-[#d8c7a8]">
          <span className="truncate">{latestCombatLog}</span>
          <button
            type="button"
            onClick={() => setShowFullLog((v) => !v)}
            className="text-[10px] font-mono uppercase text-[#f5d77f] shrink-0 underline"
          >
            {showFullLog ? 'Hide Log' : 'Log'}
          </button>
        </div>

        {/* Expandable Combat Chronicle Drawer */}
        <AnimatePresence>
          {showFullLog && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="max-w-7xl mx-auto mt-2 p-2.5 rounded bg-[#0d0b09]/95 border border-[#3a3128] max-h-32 overflow-y-auto space-y-1 text-xs font-serif text-[#c8b696]"
            >
              {combatState.combatLog
                .slice()
                .reverse()
                .map((entry, i) => (
                  <div key={i} className="border-b border-[#221d17] pb-0.5 last:border-0">
                    • {entry}
                  </div>
                ))}
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* --- MAIN 2.5D BATTLEFIELD STAGE --- */}
      <div className="flex-1 relative z-[60] flex flex-col md:flex-row items-center justify-around px-3 sm:px-8 py-2 overflow-y-auto">
        {/* Manual Target Selection Banner (if player clicked the manual reticle button) */}
        <AnimatePresence>
          {selectionMode !== 'NONE' && (
            <motion.div
              initial={{ opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              className="absolute top-3 left-1/2 -translate-x-1/2 z-[100] flex items-center gap-3 px-4 py-2 rounded-lg bg-[#1b1815]/95 border-2 border-[#d4af37] shadow-2xl"
            >
              <Crosshair size={16} className="text-[#f5d77f] animate-spin" />
              <span className="text-xs sm:text-sm font-serif font-bold uppercase tracking-wider text-white">
                {selectionMode === 'TARGET_AOE'
                  ? 'Select Target Group on Stage'
                  : 'Click Any Combatant to Target'}
              </span>
              <button
                type="button"
                onClick={handleCancelSelection}
                className="px-2.5 py-1 rounded bg-rose-900/80 hover:bg-rose-700 text-white text-xs font-bold uppercase flex items-center gap-1"
              >
                <X size={13} /> Cancel
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* HERO & ALLIES FORMATION (Bottom on Mobile, Left on Desktop) */}
        <div className="order-2 md:order-1 flex flex-wrap items-center justify-center gap-3 sm:gap-5 my-auto">
          {[player, ...allies].map((ally) => renderUnit(ally, false))}
        </div>

        {/* CENTER VS / CLASH EMBLEM (Desktop Only) */}
        <div className="hidden lg:flex md:order-2 flex-col items-center justify-center pointer-events-none select-none opacity-75">
          <div className="w-11 h-11 rounded-full bg-[#17130f]/90 border-2 border-[#4d4032] flex items-center justify-center text-[#c8b696] font-serif font-bold text-xs tracking-widest shadow-xl">
            VS
          </div>
        </div>

        {/* ENEMIES FORMATION (Top on Mobile, Right on Desktop) */}
        <div className="order-1 md:order-3 flex flex-wrap items-center justify-center gap-3 sm:gap-5 my-auto">
          {opponents.map((opp) => renderUnit(opp, true))}
        </div>
      </div>

      {/* --- BOTTOM TACTICAL COMMAND DECK (Carved Stone & Parchment HUD) --- */}
      <section
        aria-label="Tactical Combat Command Deck"
        className="relative z-[80] shrink-0 bg-[#161310]/98 border-t-[3px] border-[#463b2e] shadow-[0_-16px_40px_rgba(0,0,0,0.9)]"
      >
        <div className="max-w-7xl mx-auto px-3 sm:px-6 pt-2.5 pb-3 flex flex-col gap-2.5">
          {/* Command Deck Header: Category Tabs + Target Lock Status + End Turn CTA */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2e271f] pb-2">
            {/* Category Tabs */}
            <div className="grid grid-cols-4 sm:flex items-center gap-1.5 w-full sm:w-auto">
              {[
                { id: 'ATTACKS', label: 'Attacks', shortLabel: 'Attacks', count: attackCount, key: 'Q', icon: Sword },
                { id: 'SKILLS', label: 'Skills', shortLabel: 'Skills', count: skillCount, key: 'W', icon: Footprints },
                { id: 'SPELLS', label: 'Spells', shortLabel: 'Spells', count: spellCount, key: 'E', icon: BookOpen },
                { id: 'ITEMS', label: 'Belt & Gear', shortLabel: 'Belt', count: itemCount, key: 'R', icon: FlaskConical },
              ].map((tab) => {
                const Icon = tab.icon;
                const isActiveTab = activePanel === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    data-testid={`combat-tab-${tab.id.toLowerCase()}`}
                    onClick={() => {
                      setActivePanel(tab.id as any);
                      audioService.playUiSound('click');
                    }}
                    className={`flex items-center justify-center sm:justify-start gap-1 sm:gap-1.5 px-2 sm:px-3 py-1.5 rounded text-[11px] sm:text-xs font-serif font-bold uppercase tracking-wider border whitespace-nowrap transition-all cursor-pointer ${
                      isActiveTab
                        ? 'bg-[#c8b696] text-[#1a1510] border-[#e5d5b5] shadow'
                        : 'bg-[#1f1b17] text-[#a89880] border-[#383026] hover:text-[#e5d5b5] hover:border-[#574b3d]'
                    }`}
                  >
                    <Icon size={13} className="shrink-0" />
                    <span className="sm:hidden">{tab.shortLabel}</span>
                    <span className="hidden sm:inline">{tab.label}</span>
                    <span
                      className={`text-[10px] font-mono px-1 rounded ${
                        isActiveTab ? 'bg-[#1a1510]/15 text-[#1a1510]' : 'bg-black/40 text-[#8c7b65]'
                      }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Right: Locked Target Pill + End Turn Button */}
            <div className="flex items-center gap-2 ml-auto">
              {lockedTarget && (
                <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#1f1816] border border-rose-900/60 text-xs font-serif text-rose-200">
                  <Crosshair size={13} className="text-rose-400" />
                  <span>Target:</span>
                  <strong className="font-bold">{lockedTarget.name}</strong>
                  <span className="text-[10px] font-mono text-rose-300/80">
                    (AC {lockedTarget.stats.ac})
                  </span>
                </div>
              )}

              <button
                type="button"
                data-testid="combat-end-turn"
                onClick={handleEndTurn}
                disabled={!isPlayerTurn || isCombatOver || isAiThinking}
                className={`flex items-center gap-1.5 px-4 py-1.5 rounded text-xs font-serif font-bold uppercase tracking-widest border-2 transition-all active:scale-95 ${
                  !isPlayerTurn || isCombatOver || isAiThinking
                    ? 'bg-[#1a1714] text-[#5e5243] border-[#29231d] cursor-not-allowed opacity-50'
                    : canAct
                      ? 'bg-[#2a2118] hover:bg-[#3b2e22] text-[#f5d77f] border-[#8a6d3b] cursor-pointer'
                      : 'bg-[#d4af37] hover:bg-[#e5c349] text-[#14110e] border-[#f5d77f] shadow-[0_0_16px_rgba(212,175,55,0.45)] animate-pulse cursor-pointer'
                }`}
              >
                <SkipForward size={14} />
                <span>End Turn [Space]</span>
              </button>
            </div>
          </div>

          {/* 1-Click Action Cards Grid */}
          <div className="min-h-[88px] max-h-[180px] overflow-y-auto pr-1">
            <ActionPanel
              player={player}
              lockedTarget={lockedTarget}
              activePanel={activePanel}
              canAct={canAct}
              onExecuteImmediate={handleExecuteImmediate}
              onActionClick={handlePanelActionClick}
              onInitiateSelection={(t, i) =>
                t === 'ATTACK' ? initiateAttackSelection(i) : initiateSelection(t, i)
              }
            />
          </div>
        </div>
      </section>
    </div>
  );
};
