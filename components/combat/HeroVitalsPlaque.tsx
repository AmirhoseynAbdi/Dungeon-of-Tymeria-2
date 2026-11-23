import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Shield, Sword } from 'lucide-react';
import { Agent, FloatingText } from '../../types';
import { statService } from '../../services/statService';
import { splitPortraitIndicators } from '../../services/statusEffectService';
import { getPlayerVitalState } from '../../services/combatHudModel';
import { PortraitStatusChip } from '../StatusIndicatorIcon';
import { useGame } from '../../context/GameContext';
import { UnitAnimState } from './CombatUnit';

interface HeroVitalsPlaqueProps {
  player: Agent;
  allies: Agent[];
  isPlayerTurn: boolean;
  unitAnimState: UnitAnimState;
  onSelectAlly?: (allyId: string) => void;
  isSelectingAllyTarget?: boolean;
}

export const HeroVitalsPlaque: React.FC<HeroVitalsPlaqueProps> = ({
  player,
  allies,
  isPlayerTurn,
  unitAnimState,
  onSelectAlly,
  isSelectingAllyTarget = false,
}) => {
  const { state } = useGame();
  const vitals = useMemo(() => getPlayerVitalState(player), [player]);
  const baseStats = useMemo(() => statService.getBaseStats(player), [player]);
  const { debuffs, buffs } = useMemo(() => splitPortraitIndicators(player), [player]);

  const enemyIntention = state.combatState.enemyIntention;
  const isIncomingThreat =
    enemyIntention?.type === 'harm' && enemyIntention.targetIds.includes(player.id);

  // Delayed trauma ghost HP bar
  const [ghostHpPercent, setGhostHpPercent] = useState(vitals.hpPercent);
  useEffect(() => {
    const timer = setTimeout(() => {
      setGhostHpPercent(vitals.hpPercent);
    }, 260);
    return () => clearTimeout(timer);
  }, [vitals.hpPercent]);

  // Floating combat texts targeting the player (damage taken, heals, guard/riposte)
  const [visibleTexts, setVisibleTexts] = useState<FloatingText[]>([]);
  useEffect(() => {
    const texts = state.combatState.floatingTexts[player.id];
    if (texts && texts.length > 0) {
      setVisibleTexts((prev) => {
        const newItems = texts.filter((t) => !prev.find((p) => p.id === t.id));
        return [...prev, ...newItems].slice(-4);
      });
    }
  }, [state.combatState.floatingTexts, player.id]);

  const removeText = (id: string) => {
    setVisibleTexts((prev) => prev.filter((t) => t.id !== id));
  };

  const acDeltaClass =
    player.stats.ac > baseStats.ac
      ? 'text-emerald-300'
      : player.stats.ac < baseStats.ac
        ? 'text-rose-300'
        : 'text-[#e8dec8]';

  const plaqueAnim =
    unitAnimState === 'hit'
      ? { x: [0, -10, 8, -5, 3, 0], transition: { duration: 0.36 } }
      : unitAnimState === 'cast'
        ? { y: [0, -4, 0], transition: { duration: 0.3 } }
        : { x: 0, y: 0 };

  return (
    <div
      data-testid="combat-hero-vitals"
      className="relative flex flex-col gap-2 w-full md:w-[324px] lg:w-[356px] select-none"
    >
      {/* FLOATING COMBAT TEXT FOR HERO */}
      <AnimatePresence>
        {visibleTexts.map((ft, idx) => (
          <motion.div
            key={ft.id}
            initial={{ opacity: 0, y: 8, scale: 0.78 }}
            animate={{
              opacity: [0, 1, 1, 0],
              y: -44 - idx * 20,
              scale: ft.isCrit ? [0.85, 1.24, 1.05] : [0.88, 1.08, 1],
            }}
            transition={{ duration: 1.0, ease: 'easeOut' }}
            onAnimationComplete={() => removeText(ft.id)}
            className={`absolute -top-6 left-1/2 -translate-x-1/2 z-[120] pointer-events-none whitespace-nowrap px-3 py-0.5 rounded-lg bg-[#1b1612]/94 border border-[#dfb563]/45 font-serif font-bold text-base sm:text-lg shadow-xl ${ft.color}`}
          >
            {ft.text}
          </motion.div>
        ))}
      </AnimatePresence>

      {/* COMPACT ALLY STRIPS (ONLY IF COMPANIONS ARE PRESENT) */}
      {allies.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {allies.map((ally) => {
            const allyHpPct = Math.max(
              0,
              Math.min(100, (ally.stats.hp / Math.max(1, ally.stats.maxHp)) * 100)
            );
            return (
              <button
                key={ally.id}
                type="button"
                data-testid={`combat-ally-badge-${ally.id}`}
                onClick={() => onSelectAlly?.(ally.id)}
                className={`flex items-center gap-2 px-2.5 py-1 rounded-lg bg-[#1b1612]/92 border text-left transition-colors ${
                  isSelectingAllyTarget
                    ? 'border-[#59a976] cursor-pointer hover:bg-[#19281f]'
                    : 'border-[#e8ce9e]/16 cursor-default'
                }`}
              >
                <span className="text-[11px] font-serif text-[#f4ead5] truncate max-w-[96px]">
                  {ally.name}
                </span>
                <div className="w-12 h-1.5 rounded-full bg-[#241d17] overflow-hidden">
                  <div
                    style={{ width: `${allyHpPct}%` }}
                    className="h-full bg-[#59a976]"
                  />
                </div>
                <span className="text-[10px] font-mono text-[#e6dac3] tabular-nums">
                  {Math.max(0, Math.round(ally.stats.hp))}/{Math.round(ally.stats.maxHp)}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* ACTIVE BUFF / DEBUFF CHIPS */}
      {(debuffs.length > 0 || buffs.length > 0) && (
        <div className="flex flex-wrap items-center gap-1.5">
          {debuffs.slice(0, 4).map((ind) => (
            <PortraitStatusChip key={ind.id} indicator={ind} compact />
          ))}
          {buffs.slice(0, 4).map((ind) => (
            <PortraitStatusChip key={ind.id} indicator={ind} compact />
          ))}
        </div>
      )}

      {/* MAIN HERO VITALS PLAQUE */}
      <motion.div
        animate={plaqueAnim}
        onClick={() => {
          if (isSelectingAllyTarget) onSelectAlly?.(player.id);
        }}
        className={`relative rounded-xl bg-[#1b1612]/94 backdrop-blur-md border px-4 py-3.5 transition-colors duration-200 ${
          isSelectingAllyTarget
            ? 'border-[#59a976] cursor-pointer'
            : isIncomingThreat
              ? 'border-[#cf564e]/85 shadow-[0_0_28px_rgba(207,86,78,0.22)]'
              : vitals.isGuarding
                ? 'border-[#6c9be8]/75 shadow-[0_0_24px_rgba(108,155,232,0.16)]'
                : isPlayerTurn
                  ? 'border-[#dfb563]/60 shadow-[0_14px_40px_rgba(0,0,0,0.65)]'
                  : 'border-[#e8ce9e]/18 shadow-[0_14px_40px_rgba(0,0,0,0.6)]'
        }`}
      >
        {/* Subtle corner brackets */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-1.5 left-1.5 w-2 h-2 border-t border-l border-[#dfb563]/70"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-1.5 right-1.5 w-2 h-2 border-b border-r border-[#dfb563]/70"
        />

        {/* Hit / Ward Flash */}
        {unitAnimState === 'hit' && (
          <motion.div
            initial={{ opacity: 0.55 }}
            animate={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="absolute inset-0 rounded-xl bg-[#cf564e]/35 pointer-events-none z-20"
          />
        )}
        {unitAnimState === 'cast' && (
          <motion.div
            initial={{ opacity: 0.4 }}
            animate={{ opacity: 0 }}
            transition={{ duration: 0.35 }}
            className="absolute inset-0 rounded-xl bg-[#dfb563]/20 pointer-events-none z-20"
          />
        )}

        {/* HEADER ROW: HERO IDENTITY + SIGNATURE AP DIAMOND */}
        <div className="flex items-start justify-between gap-3 mb-2.5">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-serif font-semibold text-base sm:text-lg tracking-wide text-[#f4ead5] truncate">
                {player.name}
              </span>
              {vitals.isGuarding && (
                <span
                  data-testid={`unit-guarding-${player.id}`}
                  className="inline-flex items-center gap-1 text-[10px] font-mono uppercase tracking-wider text-[#6c9be8]"
                >
                  <Shield size={10} />
                  Riposte
                </span>
              )}
              {isIncomingThreat && !vitals.isGuarding && (
                <span className="inline-flex items-center gap-1 text-[10px] font-mono uppercase tracking-wider text-[#e88780]">
                  <Sword size={10} />
                  Incoming
                </span>
              )}
            </div>
            <div className="text-[11px] font-mono text-[#b6a68d] tabular-nums">
              Lv.{player.level} · {player.stats.class || 'Adventurer'} ·{' '}
              <span className={`font-semibold ${acDeltaClass}`}>AC {player.stats.ac}</span>
            </div>
          </div>

          {/* SIGNATURE ROTATED DIAMOND AP SIGIL */}
          <div
            data-testid="combat-hero-ap"
            title={vitals.canSpendAp ? '1 Action Point Ready' : 'Action Point Spent'}
            className="flex items-center gap-2 shrink-0 pt-0.5"
          >
            <div className="text-right">
              <div className="text-[9px] font-mono uppercase tracking-[0.18em] text-[#b6a68d]">
                Action
              </div>
              <div
                className={`text-xs font-mono font-bold tabular-nums ${
                  vitals.canSpendAp ? 'text-[#ecc981]' : 'text-[#b6a68d]/55'
                }`}
              >
                {vitals.apCurrent}/{vitals.apMax} AP
              </div>
            </div>
            <div
              className={`w-6 h-6 rotate-45 border flex items-center justify-center transition-all duration-200 ${
                vitals.canSpendAp
                  ? 'bg-[#dfb563]/20 border-[#ecc981] shadow-[0_0_14px_rgba(223,181,99,0.45)]'
                  : 'bg-[#241d17] border-[#e8ce9e]/18'
              }`}
            >
              <span
                className={`-rotate-45 text-[10px] font-mono font-bold tabular-nums ${
                  vitals.canSpendAp ? 'text-[#f4ead5]' : 'text-[#b6a68d]/55'
                }`}
              >
                {vitals.apCurrent}
              </span>
            </div>
          </div>
        </div>

        {/* HERO HP BAR WITH TRAUMA GHOST */}
        <div className="space-y-1 mb-2.5">
          <div className="flex items-baseline justify-between text-[11px] font-mono tabular-nums">
            <span className="uppercase tracking-[0.16em] text-[10px] text-[#b6a68d]">
              Health{vitals.isLowHp ? ' · Low HP' : ''}
            </span>
            <span
              className={`font-bold text-sm ${
                vitals.isLowHp ? 'text-[#e88780]' : 'text-[#f4ead5]'
              }`}
            >
              {vitals.hp}
              <span className="text-[#b6a68d] font-normal text-xs"> / {vitals.maxHp}</span>
            </span>
          </div>
          <div className="relative h-3 w-full rounded bg-[#241d17] border border-[#e8ce9e]/14 overflow-hidden">
            <div
              style={{
                width: `${ghostHpPercent}%`,
                transition: 'width 550ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
              className="absolute inset-y-0 left-0 bg-[#ecc981]/75"
            />
            <div
              style={{
                width: `${vitals.hpPercent}%`,
                transition: 'width 160ms ease-out',
              }}
              className={`absolute inset-y-0 left-0 ${
                vitals.isLowHp
                  ? 'bg-gradient-to-r from-[#a6342e] to-[#cf564e]'
                  : 'bg-gradient-to-r from-[#3b7f55] via-[#59a976] to-[#6ec08b]'
              }`}
            />
          </div>
        </div>

        {/* TWIN RESOURCE GAUGES: MANA & STAMINA */}
        <div className="grid grid-cols-2 gap-3 mb-2">
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[10px] font-mono tabular-nums">
              <span className="text-[#6c9be8] uppercase tracking-wider">Mana</span>
              <span className="text-[#f4ead5] font-semibold">
                {vitals.mana}/{vitals.maxMana}
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-[#241d17] overflow-hidden">
              <div
                style={{
                  width: `${vitals.mpPercent}%`,
                  transition: 'width 200ms ease-out',
                }}
                className="h-full bg-gradient-to-r from-[#4b79c6] to-[#6c9be8]"
              />
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-[10px] font-mono tabular-nums">
              <span className="text-[#dfb563] uppercase tracking-wider">Stamina</span>
              <span className="text-[#f4ead5] font-semibold">
                {vitals.stamina}/{vitals.maxStamina}
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-[#241d17] overflow-hidden">
              <div
                style={{
                  width: `${vitals.staPercent}%`,
                  transition: 'width 200ms ease-out',
                }}
                className="h-full bg-gradient-to-r from-[#b88635] to-[#dfb563]"
              />
            </div>
          </div>
        </div>

        {/* CORE COMBAT ATTRIBUTES LINE */}
        <div className="pt-2 border-t border-[#e8ce9e]/12 flex items-center justify-between text-[10px] font-mono text-[#b6a68d] tabular-nums">
          <span>STR {player.stats.str}</span>
          <span aria-hidden="true" className="text-[#b6a68d]/45">·</span>
          <span>DEX {player.stats.dex}</span>
          <span aria-hidden="true" className="text-[#b6a68d]/45">·</span>
          <span>INT {player.stats.int}</span>
          <span aria-hidden="true" className="text-[#b6a68d]/45">·</span>
          <span>CON {player.stats.con}</span>
        </div>
      </motion.div>
    </div>
  );
};
