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
import { getVfxProfile, resolveActionVfx } from '../services/vfxService';
import { splitPortraitIndicators } from '../services/statusEffectService';
import { StatusEffectGlyph } from './StatusIndicatorIcon';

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
  const isEnemyActing = !!combatState.thinkingAgentId;
  const canAct = isPlayerTurn && !isCombatOver && !isEnemyActing && player.stats.concentration > 0;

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

      const vfxProfile = getVfxProfile(vfx);
      setTimeout(() => {
        setUnitAnims({});
        setUnitImpacts({});
      }, Math.max(520, vfxProfile.durationMs - 80));
    },
    [stageDragX, uniqueOpponentIds]
  );

  // Animate enemy attacks when vfxTimestamp updates during non-player turns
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
      const resolvedVfx = resolveActionVfx(payload);

      triggerChoreography(
        player.id,
        resolvedTargets,
        resolvedVfx,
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
      className={`fixed inset-0 z-[150] flex flex-col font-sans text-stone-100 bg-[#0b0d0e] overflow-hidden ${
        combatState.screenShake ? 'animate-shake' : ''
      }`}
    >
      {/* STAGE BACKDROP (ENVIRONMENT THEME OR CUSTOM OVERRIDE) */}
      <PopupBiomeStage
        biome={currentBiome}
        environmentTheme={state.currentLocation?.environmentTheme}
        backgroundImage={state.currentLocation?.backgroundImage}
        locationName={state.currentLocation?.name}
        environmentThemes={state.environmentThemes}
        customBackgrounds={state.customBackgrounds}
        dragX={stageDragX}
        dragY={stageDragY}
      />
      <div className="absolute inset-0 bg-black/30 pointer-events-none z-10" />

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

      {/* TOP TACTICAL BAR */}
      <header className="relative z-[80] shrink-0 bg-[#111316]/92 border-b border-white/10 px-3 sm:px-5 py-2.5">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          {/* Turn Queue + Phase Readout */}
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
              {combatState.turnQueue.map((id) => {
                const unit = state.agents[id];
                if (!unit) return null;
                const isActive = id === currentAgentId;
                const isDead = unit.stats.hp <= 0;
                const isUnitEnemy = uniqueOpponentIds.includes(id);
                const { debuffs: unitDebuffs, buffs: unitBuffs, all: unitEffects } =
                  splitPortraitIndicators(unit);
                const leadDebuff = unitDebuffs[0];
                const leadBuff = unitBuffs[0];
                const effectTitle =
                  unitEffects.length > 0
                    ? ` · ${unitEffects.map((e) => `${e.label} (${e.remainingTurns}t)`).join(', ')}`
                    : '';

                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      if (isUnitEnemy && !isDead) setLockedTargetId(id);
                    }}
                    title={`${unit.name} (${unit.stats.hp}/${unit.stats.maxHp} HP)${effectTitle}`}
                    className={`relative w-8 h-8 sm:w-9 sm:h-9 rounded-lg border transition-all shrink-0 overflow-hidden ${
                      isActive
                        ? 'border-[#d9b664] scale-105 ring-1 ring-[#d9b664]/50 z-10'
                        : isUnitEnemy
                          ? 'border-rose-500/40 opacity-80 hover:opacity-100'
                          : 'border-sky-500/40 opacity-80 hover:opacity-100'
                    } ${isDead ? 'grayscale opacity-25' : ''}`}
                  >
                    <img
                      src={assetService.getAvatarUrl(unit.icon)}
                      alt={unit.name}
                      className="w-full h-full object-cover"
                    />
                    {(leadDebuff || leadBuff) && !isDead && (
                      <div className="absolute bottom-0 right-0 flex items-center gap-0.5 p-0.5 z-10">
                        {leadDebuff && (
                          <span
                            className={`w-3.5 h-3.5 rounded-sm border flex items-center justify-center ${leadDebuff.badgeBg} ${leadDebuff.badgeBorder} ${leadDebuff.badgeText}`}
                          >
                            <StatusEffectGlyph iconKey={leadDebuff.iconKey} size={8} />
                          </span>
                        )}
                        {leadBuff && (
                          <span
                            className={`w-3.5 h-3.5 rounded-sm border flex items-center justify-center ${leadBuff.badgeBg} ${leadBuff.badgeBorder} ${leadBuff.badgeText}`}
                          >
                            <StatusEffectGlyph iconKey={leadBuff.iconKey} size={8} />
                          </span>
                        )}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="pl-3 border-l border-white/10">
              <div className="text-[11px] font-mono text-stone-400 tabular-nums">
                Round {combatState.turnCount} · {state.currentLocation?.name || 'Battlefield'}
              </div>
              <div
                className={`text-xs sm:text-sm font-semibold ${
                  isPlayerTurn ? 'text-[#d9b664]' : 'text-rose-400'
                }`}
              >
                {isPlayerTurn
                  ? player.stats.concentration > 0
                    ? 'Your Turn · 1 Action'
                    : 'Your Turn · Action Spent'
                  : `Enemy Turn · ${state.agents[currentAgentId]?.name || 'Acting...'}`}
              </div>
            </div>
          </div>

          {/* Right: Log Ticker & Flee */}
          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={() => setShowFullLog((v) => !v)}
              className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#16191e] hover:bg-[#1c2026] border border-white/10 text-xs text-stone-300 max-w-md truncate transition-colors cursor-pointer"
              title="Click to toggle combat log history"
            >
              <ScrollText size={13} className="text-stone-400 shrink-0" />
              <span className="truncate">{latestCombatLog}</span>
            </button>

            <button
              type="button"
              data-testid="combat-flee-button"
              onClick={onFlee}
              disabled={!canAct}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 border transition-colors ${
                !canAct
                  ? 'bg-[#16191e] text-stone-600 border-white/5 cursor-not-allowed opacity-50'
                  : 'bg-[#1a1416] hover:bg-rose-950/70 text-rose-200 border-rose-500/30 cursor-pointer active:scale-95'
              }`}
            >
              <LogOut size={13} />
              <span>Flee</span>
            </button>
          </div>
        </div>

        {/* Mobile Compact Ticker */}
        <div className="md:hidden mt-1.5 pt-1.5 border-t border-white/[0.06] flex items-center justify-between gap-2 text-[11px] text-stone-300">
          <span className="truncate">{latestCombatLog}</span>
          <button
            type="button"
            onClick={() => setShowFullLog((v) => !v)}
            className="text-[11px] font-medium text-[#d9b664] shrink-0"
          >
            {showFullLog ? 'Hide Log' : 'Log'}
          </button>
        </div>

        {/* Expandable Combat Log */}
        <AnimatePresence>
          {showFullLog && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="max-w-7xl mx-auto mt-2 p-3 rounded-xl bg-[#0b0d0e] border border-white/10 max-h-32 overflow-y-auto space-y-1 text-xs text-stone-300"
            >
              {combatState.combatLog
                .slice()
                .reverse()
                .map((entry, i) => (
                  <div key={i} className="border-b border-white/[0.05] pb-1 last:border-0">
                    {entry}
                  </div>
                ))}
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* MAIN BATTLEFIELD STAGE */}
      <div className="flex-1 relative z-[60] flex flex-col md:flex-row items-center justify-around px-3 sm:px-8 py-3 overflow-y-auto">
        {/* Manual Target Selection Banner */}
        <AnimatePresence>
          {selectionMode !== 'NONE' && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="absolute top-3 left-1/2 -translate-x-1/2 z-[100] flex items-center gap-3 px-4 py-2 rounded-xl bg-[#111316]/95 border border-[#d9b664]/60 shadow-xl"
            >
              <Crosshair size={15} className="text-[#d9b664]" />
              <span className="text-xs sm:text-sm font-medium text-stone-100">
                {selectionMode === 'TARGET_AOE'
                  ? 'Select target group on stage'
                  : 'Select combatant to target'}
              </span>
              <button
                type="button"
                onClick={handleCancelSelection}
                className="px-2.5 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 text-xs font-medium flex items-center gap-1 cursor-pointer"
              >
                <X size={13} /> Cancel
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* HERO & ALLIES FORMATION */}
        <div className="order-2 md:order-1 flex flex-wrap items-center justify-center gap-3 sm:gap-5 my-auto">
          {[player, ...allies].map((ally) => renderUnit(ally, false))}
        </div>

        {/* MINIMAL VS DIVIDER */}
        <div className="hidden lg:flex md:order-2 items-center justify-center pointer-events-none select-none">
          <span className="text-[11px] font-mono font-semibold uppercase tracking-widest text-stone-500 px-2.5 py-1 rounded-lg bg-[#111316]/80 border border-white/10">
            vs
          </span>
        </div>

        {/* ENEMIES FORMATION */}
        <div className="order-1 md:order-3 flex flex-wrap items-center justify-center gap-3 sm:gap-5 my-auto">
          {opponents.map((opp) => renderUnit(opp, true))}
        </div>
      </div>

      {/* BOTTOM TACTICAL COMMAND DECK */}
      <section
        aria-label="Tactical Combat Command Deck"
        className="relative z-[80] shrink-0 bg-[#111316]/95 border-t border-white/10"
      >
        <div className="max-w-7xl mx-auto px-3 sm:px-6 pt-2.5 pb-3 flex flex-col gap-2.5">
          {/* Category Tabs + Target + End Turn */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/[0.07]">
            <div className="grid grid-cols-4 sm:flex items-center gap-1 p-1 rounded-xl bg-[#0b0d0e] border border-white/[0.07] w-full sm:w-auto">
              {[
                { id: 'ATTACKS', label: 'Attacks', shortLabel: 'Attacks', count: attackCount, icon: Sword },
                { id: 'SKILLS', label: 'Skills', shortLabel: 'Skills', count: skillCount, icon: Footprints },
                { id: 'SPELLS', label: 'Spells', shortLabel: 'Spells', count: spellCount, icon: BookOpen },
                { id: 'ITEMS', label: 'Belt & Gear', shortLabel: 'Belt', count: itemCount, icon: FlaskConical },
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
                    className={`flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                      isActiveTab
                        ? 'bg-[#1d2128] text-stone-100 border border-white/15 shadow-sm'
                        : 'text-stone-400 hover:text-stone-200 border border-transparent'
                    }`}
                  >
                    <Icon size={13} className={isActiveTab ? 'text-[#d9b664]' : 'shrink-0'} />
                    <span className="sm:hidden">{tab.shortLabel}</span>
                    <span className="hidden sm:inline">{tab.label}</span>
                    <span className="text-[10px] font-mono text-stone-400 tabular-nums">
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-3 ml-auto">
              {lockedTarget && (
                <div className="hidden sm:flex items-center gap-1.5 text-xs text-stone-300">
                  <Crosshair size={13} className="text-rose-400" />
                  <span className="text-stone-400">Target:</span>
                  <span className="font-semibold text-stone-100">{lockedTarget.name}</span>
                  <span className="font-mono text-[11px] text-stone-400 tabular-nums">
                    AC {lockedTarget.stats.ac}
                  </span>
                </div>
              )}

              <button
                type="button"
                data-testid="combat-end-turn"
                onClick={handleEndTurn}
                disabled={!isPlayerTurn || isCombatOver || isEnemyActing}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors active:scale-95 whitespace-nowrap ${
                  !isPlayerTurn || isCombatOver || isEnemyActing
                    ? 'bg-[#16191e] text-stone-600 border-white/5 cursor-not-allowed opacity-50'
                    : canAct
                      ? 'bg-[#191d22] hover:bg-[#232830] text-stone-200 border-white/15 cursor-pointer'
                      : 'bg-[#d9b664] hover:bg-[#e5c67a] text-[#0b0d0e] border-[#d9b664] cursor-pointer'
                }`}
              >
                <SkipForward size={13} />
                <span>End Turn [Space]</span>
              </button>
            </div>
          </div>

          {/* 1-Click Action Cards Grid */}
          <div className="min-h-[84px] max-h-[176px] overflow-y-auto pr-1">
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
