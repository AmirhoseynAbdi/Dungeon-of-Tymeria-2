import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { motion, AnimatePresence, useMotionValue } from 'framer-motion';
import {
  LogOut,
  Crosshair,
  X,
  ScrollText,
} from 'lucide-react';
import { Agent, AgentAction, CombatState, Spell, Ability, VFXType } from '../types';
import { combatService } from '../services/combatService';
import { isAbilityOnCooldown } from '../services/abilityCooldownService';
import { buildCombatCommandSummary } from '../services/combatHudModel';
import { audioService } from '../services/audioService';
import { assetService } from '../services/assetService';
import { useGame } from '../context/GameContext';
import { VFXLayer } from './VFXLayer';
import { PopupBiomeStage } from './PopupBiomeStage';
import { getVfxProfile, resolveActionVfx } from '../services/vfxService';
import { splitPortraitIndicators } from '../services/statusEffectService';
import { StatusEffectGlyph } from './StatusIndicatorIcon';

import { UnitAnimState } from './combat/CombatUnit';
import { EnemyStageCard } from './combat/EnemyStageCard';
import { HeroVitalsPlaque } from './combat/HeroVitalsPlaque';
import { CommandDrawerTab, ExpeditionCommandHub } from './combat/ExpeditionCommandHub';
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
  const [activeDrawer, setActiveDrawer] = useState<CommandDrawerTab>('ROOT');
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

  // Close open drawers automatically when it becomes enemy's turn
  useEffect(() => {
    if (!isPlayerTurn) {
      setActiveDrawer('ROOT');
      setSelectionMode('NONE');
      setPendingAction(null);
    }
  }, [isPlayerTurn]);

  // Precomputed tactical command summary
  const commandSummary = useMemo(
    () => buildCombatCommandSummary(player, lockedTarget),
    [player, lockedTarget]
  );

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

  // Synchronized attacker lunge + defender hit/dodge choreography
  const triggerChoreography = useCallback(
    (attackerId: string, targetIds: string[], vfx: VFXType = 'slash', isSpellOrBuff = false) => {
      const isAttackerEnemy = uniqueOpponentIds.includes(attackerId);
      stageDragY.set(isAttackerEnemy ? 26 : -18);
      stageDragX.set(isAttackerEnemy ? -40 : 40);
      setTimeout(() => {
        stageDragX.set(0);
        stageDragY.set(0);
      }, 300);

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
    [stageDragX, stageDragY, uniqueOpponentIds]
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

      triggerChoreography(player.id, resolvedTargets, resolvedVfx, isBuffOrHeal);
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
      if (type === 'ABILITY' && isAbilityOnCooldown(player, def.id)) {
        audioService.playUiSound('error');
        return;
      }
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

  const handleGuardStance = useCallback(() => {
    if (!canAct) return;
    const guardAction = combatService.createGuardAction(player);
    setActiveDrawer('ROOT');
    triggerChoreography(player.id, [player.id], 'shield', true);
    audioService.playUiSound('click');
    onCombatAction(guardAction);
  }, [canAct, onCombatAction, player, triggerChoreography]);

  const handleEndTurn = useCallback(() => {
    if (isCombatOver || !isPlayerTurn || isEnemyActing) return;
    setActiveDrawer('ROOT');
    audioService.playUiSound('click');
    onCombatAction({
      id: 'end_turn',
      name: 'End Turn',
      type: 'wait',
      damage: '0',
      damageType: 'force',
    });
  }, [isCombatOver, isEnemyActing, isPlayerTurn, onCombatAction]);

  // Keyboard Shortcuts (Q Primary Strike, W/E/R Submenus, 1-6 Actions, G Guard, Tab Cycle Target, Space End Turn, Esc Close)
  useEffect(() => {
    if (!isOpen || combatState.victoryData) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      if (e.key === 'Escape') {
        if (selectionMode !== 'NONE') {
          setSelectionMode('NONE');
          setPendingAction(null);
          audioService.playUiSound('reset');
        } else if (activeDrawer !== 'ROOT') {
          setActiveDrawer('ROOT');
        }
        return;
      }

      if (e.key === 'Tab') {
        e.preventDefault();
        if (livingOpponents.length > 1) {
          const idx = livingOpponents.findIndex((o) => o.id === lockedTarget?.id);
          const next = livingOpponents[(idx + 1) % livingOpponents.length];
          if (next) setLockedTargetId(next.id);
        }
        return;
      }

      const lower = e.key.toLowerCase();
      if (lower === 'q') {
        if (commandSummary.attacks.length > 1) {
          setActiveDrawer((prev) => (prev === 'ATTACKS' ? 'ROOT' : 'ATTACKS'));
        } else if (canAct && commandSummary.primaryAttack?.rawAction) {
          handleExecuteImmediate('ATTACK', commandSummary.primaryAttack.rawAction);
        }
        return;
      }
      if (lower === 'w') {
        setActiveDrawer((prev) => (prev === 'SKILLS' ? 'ROOT' : 'SKILLS'));
        return;
      }
      if (lower === 'e') {
        setActiveDrawer((prev) => (prev === 'SPELLS' ? 'ROOT' : 'SPELLS'));
        return;
      }
      if (lower === 'r') {
        setActiveDrawer((prev) => (prev === 'ITEMS' ? 'ROOT' : 'ITEMS'));
        return;
      }

      if (lower === 'g' && canAct) {
        e.preventDefault();
        handleGuardStance();
        return;
      }

      if (e.key === ' ' && isPlayerTurn && !isCombatOver && !isEnemyActing) {
        e.preventDefault();
        handleEndTurn();
        return;
      }

      const num = parseInt(e.key, 10);
      if (num >= 1 && num <= 6 && canAct) {
        if (activeDrawer === 'ROOT' && num === 1 && commandSummary.primaryAttack?.rawAction) {
          handleExecuteImmediate('ATTACK', commandSummary.primaryAttack.rawAction);
        } else if (activeDrawer === 'ATTACKS') {
          const entry = commandSummary.attacks[num - 1];
          if (entry?.rawAction && !entry.disabled) {
            handleExecuteImmediate('ATTACK', entry.rawAction);
            setActiveDrawer('ROOT');
          }
        } else if (activeDrawer === 'SKILLS') {
          const entry = commandSummary.skills[num - 1];
          if (entry?.rawAbility && !entry.disabled) {
            handleExecuteImmediate('ABILITY', entry.rawAbility);
            setActiveDrawer('ROOT');
          }
        } else if (activeDrawer === 'SPELLS') {
          const entry = commandSummary.spells[num - 1];
          if (entry?.rawSpell && !entry.disabled) {
            handleExecuteImmediate('SPELL', entry.rawSpell);
            setActiveDrawer('ROOT');
          }
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeDrawer,
    canAct,
    combatState.victoryData,
    commandSummary,
    handleEndTurn,
    handleExecuteImmediate,
    handleGuardStance,
    isCombatOver,
    isEnemyActing,
    isOpen,
    isPlayerTurn,
    livingOpponents,
    lockedTarget,
    selectionMode,
  ]);

  if (!isOpen) return null;
  if (combatState.victoryData) {
    return <LootScreen lootData={combatState.victoryData} onClose={onClose} />;
  }

  const initiateSelection = (type: 'SPELL' | 'ABILITY', item: Spell | Ability) => {
    if (type === 'ABILITY' && isAbilityOnCooldown(player, item.id)) {
      audioService.playUiSound('error');
      return;
    }
    if (!combatService.canAfford(player, { ...item.costs, concentration: 1 })) {
      audioService.playUiSound('error');
      return;
    }
    setActiveDrawer('ROOT');
    setPendingAction({ type, data: item });
    setSelectionMode(item.targetType === 'aoe' ? 'TARGET_AOE' : 'TARGET_SINGLE');
    audioService.playUiSound('click');
  };

  const initiateAttackSelection = (action: AgentAction) => {
    if (!combatService.canAfford(player, action.costs)) {
      audioService.playUiSound('error');
      return;
    }
    setActiveDrawer('ROOT');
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
    combatState.combatLog[combatState.combatLog.length - 1] || 'Battle joined — choose your strike.';

  const isSelectingAllyTarget =
    selectionMode !== 'NONE' && actionIntent === 'help';

  return (
    <div
      data-testid="combat-arena-modal"
      className={`fixed inset-0 z-[150] flex flex-col font-sans text-[#f4ead5] bg-[#120f0c] overflow-hidden ${
        combatState.screenShake ? 'animate-shake' : ''
      }`}
    >
      {/* ATMOSPHERIC BIOME BACKDROP + WARM CANDLELIGHT VIGNETTE */}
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
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none z-10"
        style={{
          background:
            'radial-gradient(ellipse 68% 58% at 50% 42%, rgba(24,18,13,0.18) 0%, rgba(18,15,12,0.70) 68%, rgba(12,10,8,0.92) 100%)',
        }}
      />
      <div
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-[#120f0c]/95 via-[#120f0c]/55 to-transparent pointer-events-none z-10"
      />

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

      {/* TOP CINEMATIC TURN-ORDER RIBBON */}
      <header className="relative z-[80] shrink-0 bg-gradient-to-b from-[#16120e]/95 via-[#16120e]/82 to-transparent px-3.5 sm:px-6 pt-3 pb-2.5 border-b border-[#e8ce9e]/14">
        <div className="max-w-[1400px] mx-auto flex flex-wrap items-center justify-between gap-3">
          {/* Left: Turn Queue Portraits + Round / Phase Readout */}
          <div className="flex items-center gap-3.5 min-w-0">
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
                    className={`relative w-8 h-8 sm:w-9 sm:h-9 rounded-md border transition-all shrink-0 overflow-hidden ${
                      isActive
                        ? 'border-[#ecc981] scale-105 ring-1 ring-[#ecc981]/50 z-10'
                        : isUnitEnemy
                          ? 'border-[#cf564e]/45 opacity-80 hover:opacity-100 cursor-pointer'
                          : 'border-[#dfb563]/40 opacity-85 hover:opacity-100'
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
                            className={`w-3 h-3 border flex items-center justify-center ${leadDebuff.badgeBg} ${leadDebuff.badgeBorder} ${leadDebuff.badgeText}`}
                          >
                            <StatusEffectGlyph iconKey={leadDebuff.iconKey} size={7} />
                          </span>
                        )}
                        {leadBuff && (
                          <span
                            className={`w-3 h-3 border flex items-center justify-center ${leadBuff.badgeBg} ${leadBuff.badgeBorder} ${leadBuff.badgeText}`}
                          >
                            <StatusEffectGlyph iconKey={leadBuff.iconKey} size={7} />
                          </span>
                        )}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="pl-3 border-l border-[#dfb563]/28 min-w-0">
              <div className="text-[10px] sm:text-[11px] font-mono uppercase tracking-[0.16em] text-[#b6a68d] tabular-nums truncate">
                Round {combatState.turnCount} · {state.currentLocation?.name || 'Battlefield'}
              </div>
              <div
                className={`text-xs sm:text-sm font-serif font-semibold tracking-wide truncate ${
                  isPlayerTurn ? 'text-[#ecc981]' : 'text-[#e88780]'
                }`}
              >
                {isPlayerTurn
                  ? player.stats.concentration > 0
                    ? 'Your Turn — Choose Your Action'
                    : 'Your Turn — End Turn When Ready'
                  : `Enemy Turn — ${state.agents[currentAgentId]?.name || 'Acting...'}`}
              </div>
            </div>
          </div>

          {/* Right: Live Battle Chronicle + Flee */}
          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={() => setShowFullLog((v) => !v)}
              className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#1b1612]/90 hover:bg-[#241d17] border border-[#e8ce9e]/16 text-xs text-[#e6dac3] max-w-md truncate transition-colors cursor-pointer"
              title="Click to inspect full combat chronicle"
            >
              <ScrollText size={13} className="text-[#dfb563] shrink-0" />
              <span className="truncate">{latestCombatLog}</span>
            </button>

            <button
              type="button"
              data-testid="combat-flee-button"
              onClick={onFlee}
              disabled={!canAct}
              className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 border transition-colors whitespace-nowrap ${
                !canAct
                  ? 'bg-[#1b1612] text-[#b6a68d]/45 border-[#e8ce9e]/10 cursor-not-allowed opacity-55'
                  : 'bg-[#2a1715]/90 hover:bg-[#3a1f1c] text-[#f3b6b0] border-[#cf564e]/45 cursor-pointer'
              }`}
            >
              <LogOut size={13} />
              <span>Flee</span>
            </button>
          </div>
        </div>

        {/* Mobile Compact Battle Ticker */}
        <div className="md:hidden mt-1.5 pt-1.5 border-t border-[#e8ce9e]/10 flex items-center justify-between gap-2 text-[11px] text-[#e6dac3]">
          <span className="truncate">{latestCombatLog}</span>
          <button
            type="button"
            onClick={() => setShowFullLog((v) => !v)}
            className="text-[11px] font-mono text-[#ecc981] shrink-0 cursor-pointer whitespace-nowrap"
          >
            {showFullLog ? 'Hide Log' : 'Chronicle'}
          </button>
        </div>

        {/* Expandable Combat Chronicle */}
        <AnimatePresence>
          {showFullLog && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="max-w-[1400px] mx-auto mt-2 p-3 rounded-xl bg-[#1b1612]/96 border border-[#dfb563]/30 max-h-36 overflow-y-auto space-y-1 text-xs text-[#e6dac3]"
            >
              {combatState.combatLog
                .slice()
                .reverse()
                .map((entry, i) => (
                  <div key={i} className="border-b border-[#e8ce9e]/10 pb-1 last:border-0">
                    {entry}
                  </div>
                ))}
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* MAIN EXPEDITION 33 COMBAT THEATER */}
      <main className="relative z-[60] flex-1 min-h-0 flex flex-col justify-between overflow-y-auto overflow-x-hidden px-3.5 sm:px-6 lg:px-10 pt-2 pb-3.5 sm:pb-5">
        {/* Manual Target Aim Banner */}
        <AnimatePresence>
          {selectionMode !== 'NONE' && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="fixed top-16 left-1/2 -translate-x-1/2 z-[110] flex items-center gap-3 px-4 py-2 rounded-xl bg-[#1b1612]/96 border border-[#ecc981]/70 shadow-2xl"
            >
              <Crosshair size={15} className="text-[#ecc981]" />
              <span className="text-xs sm:text-sm font-medium text-[#f4ead5]">
                {selectionMode === 'TARGET_AOE'
                  ? 'Select target formation on stage'
                  : 'Select target combatant'}
              </span>
              <button
                type="button"
                onClick={handleCancelSelection}
                className="px-2.5 py-1 rounded-lg bg-[#2a1715] hover:bg-[#3a1f1c] border border-[#cf564e]/45 text-[#f3b6b0] text-xs font-medium flex items-center gap-1 cursor-pointer"
              >
                <X size={13} /> Cancel
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* FRONT-AND-CENTER ENEMY FOCUS STAGE (NO PLAYER CARD!) */}
        <section
          aria-label="Enemy Battlefield Stage"
          className="flex-1 flex items-center justify-center py-2 sm:py-3"
        >
          <div className="flex flex-wrap items-end justify-center gap-4 sm:gap-7 max-w-5xl mx-auto">
            {opponents.map((opp) => {
              const isTargeted =
                selectionMode === 'TARGET_SINGLE' ||
                (selectionMode === 'TARGET_AOE' && actionIntent === 'harm');
              const isMyTurn = currentAgentId === opp.id;

              return (
                <EnemyStageCard
                  key={opp.id}
                  agent={opp}
                  isActive={isMyTurn}
                  isSolo={opponents.length === 1}
                  unitAnimState={unitAnims[opp.id] || 'idle'}
                  impactVfx={unitImpacts[opp.id]}
                  plannedIntent={combatState.plannedIntents?.[opp.id]}
                  isLockedTarget={lockedTarget?.id === opp.id}
                  isTargeted={isTargeted}
                  targetIntent={actionIntent || 'harm'}
                  onSelect={() => {
                    if (selectionMode === 'TARGET_SINGLE') {
                      handleTargetSelection(opp.id);
                    } else if (selectionMode === 'TARGET_AOE') {
                      handleTargetSelection('ENEMY_SIDE');
                    } else if (opp.stats.hp > 0) {
                      setLockedTargetId(opp.id);
                      audioService.playUiSound('click');
                    }
                  }}
                  onDoubleClick={() => {
                    if (opp.stats.hp > 0 && canAct && commandSummary.primaryAttack?.rawAction) {
                      setLockedTargetId(opp.id);
                      executeCombatActionWithAnim({
                        ...commandSummary.primaryAttack.rawAction,
                        targetIds: [opp.id],
                      });
                    }
                  }}
                />
              );
            })}
          </div>
        </section>

        {/* ASYMMETRIC EXPEDITION 33 LOWER HUD: LEFT HERO VITALS + RIGHT KINETIC COMMAND HUB */}
        <section
          aria-label="Hero Vitals and Combat Commands"
          className="relative z-[80] w-full max-w-[1400px] mx-auto pt-2 flex flex-col-reverse md:flex-row md:items-end justify-between gap-3 sm:gap-4"
        >
          {/* LOWER-LEFT: HERO VITALS & STANCE PLAQUE */}
          <HeroVitalsPlaque
            player={player}
            allies={allies}
            isPlayerTurn={isPlayerTurn}
            unitAnimState={unitAnims[player.id] || 'idle'}
            isSelectingAllyTarget={isSelectingAllyTarget}
            onSelectAlly={(allyId) => {
              if (selectionMode === 'TARGET_SINGLE') {
                handleTargetSelection(allyId);
              } else if (selectionMode === 'TARGET_AOE') {
                handleTargetSelection('ALLY_SIDE');
              }
            }}
          />

          {/* LOWER-RIGHT: EXPEDITION 33 KINETIC COMMAND HUB */}
          <ExpeditionCommandHub
            player={player}
            summary={commandSummary}
            activeDrawer={activeDrawer}
            onSelectDrawer={(tab) => {
              setActiveDrawer(tab);
              audioService.playUiSound('click');
            }}
            canAct={canAct}
            isPlayerTurn={isPlayerTurn}
            isCombatOver={isCombatOver}
            isEnemyActing={isEnemyActing}
            hasMultipleEnemies={livingOpponents.length > 1}
            onExecuteImmediate={handleExecuteImmediate}
            onActionClick={handlePanelActionClick}
            onInitiateSelection={(t, i) =>
              t === 'ATTACK' ? initiateAttackSelection(i) : initiateSelection(t, i)
            }
            onGuard={handleGuardStance}
            onEndTurn={handleEndTurn}
          />
        </section>
      </main>
    </div>
  );
};
