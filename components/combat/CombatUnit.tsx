import React, { useMemo, useEffect, useState } from 'react';
import { motion, Variants, AnimatePresence } from 'framer-motion';
import {
  Shield,
  Crosshair,
  Sword,
  Sparkles,
  Flame,
  Skull,
  Heart,
} from 'lucide-react';
import { Agent, EnemyPlannedIntent, FloatingText, VFXType } from '../../types';
import { assetService } from '../../services/assetService';
import { statService } from '../../services/statService';
import { isAgentGuarding } from '../../services/combatService';
import { getVfxProfile } from '../../services/vfxService';
import { splitPortraitIndicators } from '../../services/statusEffectService';
import { PortraitStatusChip } from '../StatusIndicatorIcon';
import { useGame } from '../../context/GameContext';

export type UnitAnimState = 'idle' | 'lunge' | 'hit' | 'cast' | 'dodge';

interface CombatUnitProps {
  agent: Agent;
  isEnemy: boolean;
  isActive: boolean;
  unitAnimState: UnitAnimState;
  impactVfx?: VFXType;
  plannedIntent?: EnemyPlannedIntent;
  onSelect?: () => void;
  onDoubleClick?: () => void;
  isLockedTarget?: boolean;
  isTargeted?: boolean;
  targetIntent?: 'harm' | 'help' | null;
  isThinking?: boolean;
}

/**
 * Direct on-unit SVG impact slash / spell school burst so every spell & hit visibly connects on the target standee
 */
const UnitImpactOverlay: React.FC<{ vfx: VFXType; animState: UnitAnimState }> = ({
  vfx,
  animState,
}) => {
  if (animState !== 'hit' && animState !== 'cast' && !vfx) return null;

  const isMiss = vfx === 'miss' || animState === 'dodge';
  if (isMiss) {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.7 }}
        animate={{ opacity: [0, 1, 0], scale: [0.8, 1.15, 1.25] }}
        transition={{ duration: 0.45 }}
        className="absolute inset-0 z-40 pointer-events-none flex items-center justify-center"
      >
        <div className="px-3 py-1 rounded bg-stone-950/90 border border-stone-500 text-stone-300 font-serif font-bold text-xs tracking-widest uppercase">
          Dodged
        </div>
      </motion.div>
    );
  }

  const profile = getVfxProfile(vfx || (animState === 'cast' ? 'heal' : 'slash'));
  const isHealOrWard =
    vfx === 'heal' ||
    vfx === 'buff' ||
    vfx === 'shield' ||
    vfx === 'mage_armor' ||
    vfx === 'stone' ||
    (animState === 'cast' && !vfx);

  if (isHealOrWard) {
    return (
      <motion.svg
        initial={{ opacity: 0, scale: 0.65, rotate: -15 }}
        animate={{ opacity: [0, 1, 0.9, 0], scale: [0.65, 1.14, 1.22, 1.3], rotate: [-15, 15, 35] }}
        transition={{ duration: 0.65, ease: 'easeOut' }}
        viewBox="0 0 140 140"
        className="absolute inset-0 w-full h-full z-40 pointer-events-none"
      >
        {/* Outer Runic Ward Ring */}
        <circle
          cx="70"
          cy="70"
          r="54"
          fill="none"
          stroke={profile.primaryColor}
          strokeWidth="3.5"
          strokeDasharray="10 6"
        />
        {/* Hexagonal Aegis Geometry */}
        <polygon
          points="70,18 115,44 115,96 70,122 25,96 25,44"
          fill={profile.glowColor}
          stroke={profile.accentColor}
          strokeWidth="2.5"
        />
        {/* Inner Restoration Cross / Benediction Star */}
        <path
          d="M70 30 L70 110 M30 70 L110 70"
          stroke={profile.accentColor}
          strokeWidth="4.5"
          strokeLinecap="round"
        />
      </motion.svg>
    );
  }

  if (profile.school === 'ELECTROMANCY') {
    return (
      <motion.svg
        initial={{ opacity: 0, scale: 0.7 }}
        animate={{ opacity: [0, 1, 0.3, 1, 0], scale: [0.7, 1.18, 1.05, 1.25, 1.35] }}
        transition={{ duration: 0.58, ease: 'easeOut' }}
        viewBox="0 0 140 140"
        className="absolute inset-0 w-full h-full z-40 pointer-events-none"
      >
        <circle
          cx="70"
          cy="70"
          r="50"
          fill="none"
          stroke={profile.primaryColor}
          strokeWidth="3.5"
          strokeDasharray="8 6"
        />
        <path
          d="M 75 8 L 52 58 L 84 64 L 46 132"
          fill="none"
          stroke={profile.secondaryColor}
          strokeWidth="9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M 75 8 L 52 58 L 84 64 L 46 132"
          fill="none"
          stroke="#ffffff"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </motion.svg>
    );
  }

  if (profile.school === 'CRYOMANCY') {
    return (
      <motion.svg
        initial={{ opacity: 0, scale: 0.6, rotate: -20 }}
        animate={{ opacity: [0, 1, 0.9, 0], scale: [0.6, 1.18, 1.28], rotate: [-20, 0, 15] }}
        transition={{ duration: 0.58, ease: 'easeOut' }}
        viewBox="0 0 140 140"
        className="absolute inset-0 w-full h-full z-40 pointer-events-none"
      >
        {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
          <polygon
            key={deg}
            points="70,70 77,24 70,10 63,24"
            fill={profile.accentColor}
            stroke={profile.primaryColor}
            strokeWidth="2"
            transform={`rotate(${deg} 70 70)`}
          />
        ))}
        <circle cx="70" cy="70" r="22" fill={profile.primaryColor} fillOpacity="0.45" />
      </motion.svg>
    );
  }

  if (profile.school === 'PYROMANCY') {
    return (
      <motion.svg
        initial={{ opacity: 0, scale: 0.5 }}
        animate={{ opacity: [0, 1, 0.95, 0], scale: [0.5, 1.2, 1.35] }}
        transition={{ duration: 0.58, ease: 'easeOut' }}
        viewBox="0 0 140 140"
        className="absolute inset-0 w-full h-full z-40 pointer-events-none"
      >
        <circle
          cx="70"
          cy="70"
          r="46"
          fill={profile.primaryColor}
          fillOpacity="0.38"
          stroke={profile.accentColor}
          strokeWidth="3"
        />
        {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
          <path
            key={deg}
            d="M 70 70 Q 82 32 70 12 Q 58 32 70 70"
            fill={profile.primaryColor}
            stroke={profile.accentColor}
            strokeWidth="1.5"
            transform={`rotate(${deg} 70 70)`}
          />
        ))}
        <circle cx="70" cy="70" r="18" fill="#ffffff" />
      </motion.svg>
    );
  }

  if (
    profile.school === 'ARCANE' ||
    profile.school === 'HEMOMANCY' ||
    profile.school === 'SHADOW' ||
    profile.school === 'NATURE'
  ) {
    return (
      <motion.svg
        initial={{ opacity: 0, scale: 0.55, rotate: -25 }}
        animate={{ opacity: [0, 1, 0.9, 0], scale: [0.55, 1.18, 1.3], rotate: [-25, 15, 45] }}
        transition={{ duration: 0.58, ease: 'easeOut' }}
        viewBox="0 0 140 140"
        className="absolute inset-0 w-full h-full z-40 pointer-events-none"
      >
        <circle
          cx="70"
          cy="70"
          r="50"
          fill="none"
          stroke={profile.primaryColor}
          strokeWidth="3"
          strokeDasharray="8 5"
        />
        <polygon
          points="70,12 84,56 128,70 84,84 70,128 56,84 12,70 56,56"
          fill={profile.glowColor}
          stroke={profile.accentColor}
          strokeWidth="2.5"
        />
        <circle cx="70" cy="70" r="14" fill={profile.accentColor} />
      </motion.svg>
    );
  }

  return (
    <motion.svg
      initial={{ opacity: 0, scale: 0.65, rotate: -8 }}
      animate={{ opacity: [0, 1, 1, 0], scale: [0.65, 1.15, 1.05, 1.22], rotate: [0, 4, 0] }}
      transition={{ duration: 0.45, ease: 'easeOut' }}
      viewBox="0 0 140 140"
      className="absolute inset-0 w-full h-full z-40 pointer-events-none"
    >
      {/* Outer Impact Burst */}
      <path
        d="M18 118 L122 18 M28 24 L114 114"
        stroke={profile.secondaryColor}
        strokeWidth="9"
        strokeLinecap="round"
      />
      {/* Core White-Gold Slash Arc */}
      <path
        d="M14 122 Q 70 62 126 14"
        fill="none"
        stroke={profile.primaryColor}
        strokeWidth="5"
        strokeLinecap="round"
      />
      {/* Impact Sparks */}
      <circle cx="70" cy="70" r="14" fill={profile.primaryColor} fillOpacity="0.45" />
      <circle cx="42" cy="48" r="4" fill="#ffffff" />
      <circle cx="96" cy="88" r="4" fill="#ffffff" />
      <circle cx="88" cy="40" r="3.5" fill={profile.accentColor} />
      <circle cx="46" cy="94" r="3.5" fill={profile.accentColor} />
    </motion.svg>
  );
};

export const CombatUnit: React.FC<CombatUnitProps> = ({
  agent,
  isEnemy,
  isActive,
  unitAnimState,
  impactVfx,
  plannedIntent,
  onSelect,
  onDoubleClick,
  isLockedTarget,
  isTargeted,
  targetIntent,
  isThinking,
}) => {
  const { state } = useGame();
  const isGuarding = isAgentGuarding(agent);

  // Check Enemy Targeting Status
  const enemyIntention = state.combatState.enemyIntention;
  const isTargetedByEnemy = enemyIntention?.targetIds.includes(agent.id);
  const enemyIntentType = enemyIntention?.type;

  // Trauma / Rally Ghost HP Bar tracking
  const hpPercent = Math.max(0, Math.min(100, (agent.stats.hp / Math.max(1, agent.stats.maxHp)) * 100));
  const [ghostHpPercent, setGhostHpPercent] = useState(hpPercent);

  useEffect(() => {
    const timer = setTimeout(() => {
      setGhostHpPercent(hpPercent);
    }, 260);
    return () => clearTimeout(timer);
  }, [hpPercent]);

  // Floating Combat Text (FCT) Management
  const [visibleTexts, setVisibleTexts] = useState<FloatingText[]>([]);

  useEffect(() => {
    const texts = state.combatState.floatingTexts[agent.id];
    if (texts && texts.length > 0) {
      setVisibleTexts((prev) => {
        const newItems = texts.filter((t) => !prev.find((p) => p.id === t.id));
        return [...prev, ...newItems].slice(-4);
      });
    }
  }, [state.combatState.floatingTexts, agent.id]);

  const removeText = (id: string) => {
    setVisibleTexts((prev) => prev.filter((t) => t.id !== id));
  };

  // Choreographed Standee Variants
  const standeeVariants: Variants = {
    idle: {
      x: 0,
      y: [0, -4, 0],
      scale: isActive ? 1.04 : 1,
      rotate: 0,
      transition: {
        y: { duration: 3.2, repeat: Infinity, ease: 'easeInOut' },
        scale: { duration: 0.25 },
      },
    },
    lunge: {
      x: isEnemy ? [0, -72, 0] : [0, 72, 0],
      y: [0, -14, 0],
      scale: [1, 1.16, 1],
      rotate: isEnemy ? [0, -6, 0] : [0, 6, 0],
      zIndex: 90,
      transition: { duration: 0.38, ease: [0.22, 1, 0.36, 1] },
    },
    hit: {
      x: isEnemy ? [0, 24, -14, 10, -5, 0] : [0, -24, 14, -10, 5, 0],
      y: [0, -6, 0],
      scale: [1, 0.92, 1.04, 1],
      rotate: isEnemy ? [0, 7, -4, 0] : [0, -7, 4, 0],
      transition: { duration: 0.42, ease: 'easeOut' },
    },
    cast: {
      y: [0, -18, 0],
      scale: [1, 1.1, 1],
      transition: { duration: 0.45, ease: 'easeInOut' },
    },
    dodge: {
      x: isEnemy ? [0, 32, 0] : [0, -32, 0],
      opacity: [1, 0.55, 1],
      transition: { duration: 0.35, ease: 'easeOut' },
    },
  };

  const baseStats = useMemo(() => statService.getBaseStats(agent), [agent]);
  const isDead = agent.stats.hp <= 0;

  // Frame styling based on turn, target lock, and enemy intent
  let frameBorder = isEnemy
    ? 'border-rose-500/30 bg-[#111316]'
    : 'border-white/15 bg-[#111316]';

  if (isTargetedByEnemy) {
    frameBorder =
      enemyIntentType === 'harm'
        ? 'border-rose-500 ring-1 ring-rose-500/60 shadow-xl'
        : 'border-emerald-400 ring-1 ring-emerald-400/60 shadow-xl';
  } else if (isTargeted) {
    frameBorder =
      targetIntent === 'help'
        ? 'border-emerald-400 ring-1 ring-emerald-400/60 shadow-xl'
        : 'border-amber-400 ring-1 ring-amber-400/60 shadow-xl';
  } else if (isLockedTarget && isEnemy && !isDead) {
    frameBorder =
      'border-rose-400 ring-1 ring-rose-500/50 shadow-xl';
  } else if (isActive) {
    frameBorder =
      'border-[#d9b664] ring-1 ring-[#d9b664]/50 shadow-xl';
  }

  const acColor =
    agent.stats.ac > baseStats.ac
      ? 'text-emerald-300'
      : agent.stats.ac < baseStats.ac
        ? 'text-rose-300'
        : 'text-stone-200';

  const { debuffs, buffs } = useMemo(() => splitPortraitIndicators(agent), [agent]);
  const primaryGlow = debuffs[0]?.glowColor || buffs[0]?.glowColor || null;

  return (
    <div
      data-testid={`combat-unit-${agent.id}`}
      onClick={(e) => {
        e.stopPropagation();
        onSelect?.();
      }}
      onDoubleClick={(e) => {
        e.stopPropagation();
        onDoubleClick?.();
      }}
      role="button"
      tabIndex={0}
      aria-label={`${agent.name} (${isEnemy ? 'Enemy' : 'Ally'}) HP ${agent.stats.hp}/${agent.stats.maxHp} AC ${agent.stats.ac}`}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect?.();
        }
      }}
      className={`pointer-events-auto relative flex flex-col items-center select-none cursor-pointer group focus-visible:outline-none ${
        isDead ? 'opacity-35 grayscale pointer-events-none' : ''
      }`}
    >
      {/* TOP TARGET LOCK / TELEGRAPH LINE */}
      <div className="min-h-7 flex flex-col items-center justify-end gap-1 mb-1.5 z-30">
        {isEnemy && !isDead && plannedIntent && (
          <div
            data-testid={`enemy-intent-${agent.id}`}
            title={`Planned Next Turn: ${plannedIntent.label} (${plannedIntent.detail})`}
            className={`flex items-center gap-1.5 px-2 py-0.5 rounded-md border text-[10px] font-medium whitespace-nowrap shadow ${
              plannedIntent.category === 'HEAVY_ATTACK'
                ? 'bg-rose-950/92 border-rose-500/60 text-rose-200'
                : plannedIntent.category === 'ATTACK'
                  ? 'bg-[#1a1416]/95 border-rose-500/40 text-rose-200'
                  : plannedIntent.category === 'SPELL'
                    ? 'bg-indigo-950/92 border-indigo-400/50 text-indigo-200'
                    : plannedIntent.category === 'DEBUFF'
                      ? 'bg-amber-950/92 border-amber-500/50 text-amber-200'
                      : plannedIntent.category === 'HEAL'
                        ? 'bg-emerald-950/92 border-emerald-500/50 text-emerald-200'
                        : 'bg-sky-950/92 border-sky-400/50 text-sky-200'
            }`}
          >
            {plannedIntent.category === 'DEFEND' ? (
              <Shield size={10} className="shrink-0" />
            ) : plannedIntent.category === 'HEAL' ? (
              <Heart size={10} className="shrink-0" />
            ) : plannedIntent.category === 'SPELL' ? (
              <Flame size={10} className="shrink-0" />
            ) : plannedIntent.category === 'DEBUFF' ? (
              <Skull size={10} className="shrink-0" />
            ) : (
              <Sword size={10} className="shrink-0" />
            )}
            <span className="truncate max-w-[100px]">{plannedIntent.label}</span>
            <span aria-hidden="true" className="opacity-50">·</span>
            <span className="font-mono tabular-nums text-[9px] opacity-90">{plannedIntent.detail}</span>
          </div>
        )}

        <AnimatePresence mode="wait">
          {isTargetedByEnemy ? (
            <motion.div
              key="enemy-target"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className={`flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-medium shadow ${
                enemyIntentType === 'harm'
                  ? 'bg-rose-950/90 border-rose-500/50 text-rose-200'
                  : 'bg-emerald-950/90 border-emerald-500/50 text-emerald-200'
              }`}
            >
              {enemyIntentType === 'harm' ? <Sword size={10} /> : <Sparkles size={10} />}
              <span>{enemyIntentType === 'harm' ? 'Incoming' : 'Buffing'}</span>
            </motion.div>
          ) : isGuarding && !isDead ? (
            <motion.div
              key="guarding-stance"
              data-testid={`unit-guarding-${agent.id}`}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-sky-950/90 border border-sky-400/50 text-sky-200 text-[10px] font-medium"
            >
              <Shield size={10} />
              <span>Guarding · Riposte Ready</span>
            </motion.div>
          ) : isLockedTarget && isEnemy && !isDead ? (
            <motion.div
              key="locked-target"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#111316]/90 border border-rose-500/40 text-rose-300 text-[10px] font-medium"
            >
              <Crosshair size={10} />
              <span>Targeted</span>
            </motion.div>
          ) : isActive ? (
            <motion.div
              key="active-turn"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#111316]/90 border border-[#d9b664]/40 text-[#d9b664] text-[10px] font-medium"
            >
              <span>Active</span>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>

      {/* FLOATING COMBAT TEXT (FCT) */}
      <AnimatePresence>
        {visibleTexts.map((ft, idx) => (
          <motion.div
            key={ft.id}
            initial={{ opacity: 0, y: 8, scale: 0.7 }}
            animate={{
              opacity: [0, 1, 1, 0],
              y: -46 - idx * 18,
              scale: ft.isCrit ? [0.75, 1.25, 1.05] : [0.8, 1.08, 1],
            }}
            transition={{ duration: 1.0, ease: 'easeOut' }}
            onAnimationComplete={() => removeText(ft.id)}
            className={`absolute top-1/3 left-1/2 -translate-x-1/2 z-[120] pointer-events-none whitespace-nowrap px-2.5 py-0.5 rounded-lg bg-[#0b0d0e]/90 border border-white/15 font-mono font-bold text-sm sm:text-base shadow-lg ${ft.color}`}
          >
            {ft.text}
          </motion.div>
        ))}
      </AnimatePresence>

      {/* MAIN MINIMALIST COMBAT UNIT CARD */}
      <motion.div
        variants={standeeVariants}
        animate={unitAnimState}
        className={`relative w-[138px] sm:w-[172px] md:w-[196px] rounded-xl border overflow-hidden transition-colors duration-200 ${frameBorder}`}
      >
        {/* Hit Flash Overlay */}
        {unitAnimState === 'hit' && (
          <motion.div
            initial={{ opacity: 0.65 }}
            animate={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="absolute inset-0 z-30 bg-rose-500/45 pointer-events-none"
          />
        )}

        {/* Direct On-Unit Slash / Burst Impact SVG */}
        <UnitImpactOverlay vfx={impactVfx || null} animState={unitAnimState} />

        {/* TOP CROWN BAR: Level + AP Pips + AC */}
        <div className="relative z-20 flex items-center justify-between px-2.5 py-1.5 bg-[#0e1013] border-b border-white/[0.07]">
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] font-mono text-stone-400 tabular-nums">
              Lv.{agent.level}
            </span>
            <span
              title={agent.stats.concentration > 0 ? '1 Action Ready' : 'Action Spent'}
              className={`inline-block w-1.5 h-1.5 rounded-full ${
                agent.stats.concentration > 0 ? 'bg-[#d9b664]' : 'bg-white/15'
              }`}
            />
          </div>

          <div
            title={`Armor Class ${agent.stats.ac}`}
            className="flex items-center gap-1 text-[10px] font-mono font-semibold tabular-nums"
          >
            <Shield size={10} className="text-stone-400" />
            <span className={acColor}>{agent.stats.ac}</span>
          </div>
        </div>

        {/* CHARACTER PORTRAIT STAGE */}
        <div className="relative h-[112px] sm:h-[140px] md:h-[160px] w-full bg-[#0b0d0e] overflow-hidden">
          <img
            src={assetService.getAvatarUrl(agent.icon)}
            alt={agent.name}
            className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-300"
            draggable={false}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#111316] via-transparent to-black/15 pointer-events-none" />

          {/* Active Condition Aura Ring inside Portrait Frame */}
          {primaryGlow && (
            <div
              className="absolute inset-0 pointer-events-none z-10"
              style={{
                boxShadow: `inset 0 0 18px ${primaryGlow}`,
              }}
            />
          )}

          {/* Active Debuff Visual Icons & Status Bars (Top-Left of Portrait) */}
          {debuffs.length > 0 && (
            <div
              data-testid="unit-portrait-debuffs"
              className="absolute top-1.5 left-1.5 right-1/2 flex flex-wrap gap-1 z-20"
            >
              {debuffs.slice(0, 4).map((ind) => (
                <PortraitStatusChip key={ind.id} indicator={ind} compact />
              ))}
              {debuffs.length > 4 && (
                <span className="px-1 py-0.5 rounded bg-red-950/90 border border-red-500/70 text-[8px] font-bold text-red-200">
                  +{debuffs.length - 4}
                </span>
              )}
            </div>
          )}

          {/* Active Buff Visual Icons & Status Bars (Bottom of Portrait) */}
          {buffs.length > 0 && (
            <div
              data-testid="unit-portrait-buffs"
              className="absolute bottom-1.5 left-1.5 right-1.5 flex flex-wrap justify-end gap-1 z-20"
            >
              {buffs.slice(0, 3).map((ind) => (
                <PortraitStatusChip key={ind.id} indicator={ind} compact />
              ))}
              {buffs.length > 3 && (
                <span className="px-1 py-0.5 rounded bg-sky-950/90 border border-sky-400/70 text-[8px] font-bold text-sky-200">
                  +{buffs.length - 3}
                </span>
              )}
            </div>
          )}

        </div>

        {/* BOTTOM VITAL PLATE */}
        <div className="relative z-20 p-2.5 bg-[#111316] border-t border-white/[0.07] space-y-2">
          <div className="flex items-center justify-between gap-1">
            <span
              className={`text-xs sm:text-sm font-serif font-semibold truncate ${
                isEnemy ? 'text-rose-200' : 'text-stone-100'
              }`}
            >
              {agent.name}
            </span>
          </div>

          {/* Primary Health Bar with Delayed Trauma Ghost Bar */}
          <div className="relative h-4 w-full rounded-md bg-white/[0.07] overflow-hidden">
            <div
              style={{
                width: `${ghostHpPercent}%`,
                transition: 'width 550ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
              className="absolute inset-y-0 left-0 bg-amber-200/70"
            />
            <div
              style={{
                width: `${hpPercent}%`,
                transition: 'width 160ms ease-out',
              }}
              className={`absolute inset-y-0 left-0 ${
                isEnemy ? 'bg-[#e05252]' : 'bg-[#46b978]'
              }`}
            />
            <div className="absolute inset-0 flex items-center justify-between px-2 text-[10px] font-mono font-semibold text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] tabular-nums">
              <span>HP</span>
              <span>
                {Math.max(0, Math.round(agent.stats.hp))}/{Math.round(agent.stats.maxHp)}
              </span>
            </div>
          </div>

          {/* Secondary Mana & Stamina Bars */}
          <div className="grid grid-cols-2 gap-1.5 text-[9px] font-mono text-stone-300 tabular-nums">
            <div className="space-y-0.5">
              <div className="flex justify-between">
                <span className="text-stone-400">MP</span>
                <span>{Math.round(agent.stats.mana)}</span>
              </div>
              <div className="h-1 rounded-full bg-white/10 overflow-hidden">
                <div
                  style={{
                    width: `${Math.max(
                      0,
                      Math.min(100, (agent.stats.mana / Math.max(1, agent.stats.maxMana)) * 100)
                    )}%`,
                    transition: 'width 200ms ease-out',
                  }}
                  className="h-full bg-[#5b95f9]"
                />
              </div>
            </div>

            <div className="space-y-0.5">
              <div className="flex justify-between">
                <span className="text-stone-400">STA</span>
                <span>{Math.round(agent.stats.stamina)}</span>
              </div>
              <div className="h-1 rounded-full bg-white/10 overflow-hidden">
                <div
                  style={{
                    width: `${Math.max(
                      0,
                      Math.min(
                        100,
                        (agent.stats.stamina / Math.max(1, agent.stats.maxStamina)) * 100
                      )
                    )}%`,
                    transition: 'width 200ms ease-out',
                  }}
                  className="h-full bg-[#d99b38]"
                />
              </div>
            </div>
          </div>

          {/* Unboxed Combat Attribute Line */}
          <div className="flex items-center justify-between text-[9px] font-mono text-stone-500 tabular-nums">
            <span>STR {agent.stats.str}</span>
            <span>·</span>
            <span>DEX {agent.stats.dex}</span>
            <span>·</span>
            <span>INT {agent.stats.int}</span>
          </div>
        </div>
      </motion.div>
    </div>
  );
};
