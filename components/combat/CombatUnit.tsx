import React, { useMemo, useEffect, useState } from 'react';
import { motion, Variants, AnimatePresence } from 'framer-motion';
import {
  Shield,
  Zap,
  Skull,
  Flame,
  Crosshair,
  Sword,
  Footprints,
  Eye,
  Sparkles,
} from 'lucide-react';
import { Agent, StatusEffectType, FloatingText, VFXType } from '../../types';
import { assetService } from '../../services/assetService';
import { statService } from '../../services/statService';
import { useGame } from '../../context/GameContext';

export type UnitAnimState = 'idle' | 'lunge' | 'hit' | 'cast' | 'dodge';

interface CombatUnitProps {
  agent: Agent;
  isEnemy: boolean;
  isActive: boolean;
  unitAnimState: UnitAnimState;
  impactVfx?: VFXType;
  onSelect?: () => void;
  onDoubleClick?: () => void;
  isLockedTarget?: boolean;
  isTargeted?: boolean;
  targetIntent?: 'harm' | 'help' | null;
  isThinking?: boolean;
}

const StatusBadge: React.FC<{ status: StatusEffectType }> = ({ status }) => {
  switch (status) {
    case 'stun':
      return (
        <span
          title="Stunned"
          className="inline-flex items-center gap-0.5 bg-amber-500/90 text-black px-1.5 py-0.5 rounded text-[9px] font-black uppercase shadow"
        >
          <Zap size={10} /> Stun
        </span>
      );
    case 'poison':
      return (
        <span
          title="Poisoned"
          className="inline-flex items-center gap-0.5 bg-emerald-500/90 text-black px-1.5 py-0.5 rounded text-[9px] font-black uppercase shadow"
        >
          <Skull size={10} /> Psn
        </span>
      );
    case 'burn':
      return (
        <span
          title="Burning"
          className="inline-flex items-center gap-0.5 bg-orange-500/90 text-black px-1.5 py-0.5 rounded text-[9px] font-black uppercase shadow"
        >
          <Flame size={10} /> Burn
        </span>
      );
    case 'blind':
      return (
        <span
          title="Blinded"
          className="inline-flex items-center gap-0.5 bg-stone-400 text-black px-1.5 py-0.5 rounded text-[9px] font-black uppercase shadow"
        >
          <Eye size={10} /> Blind
        </span>
      );
    case 'root':
      return (
        <span
          title="Rooted"
          className="inline-flex items-center gap-0.5 bg-amber-800 text-amber-100 px-1.5 py-0.5 rounded text-[9px] font-black uppercase shadow"
        >
          <Footprints size={10} /> Root
        </span>
      );
    default:
      return null;
  }
};

/**
 * Direct on-unit SVG impact slash / burst so every hit visibly connects on the target standee
 */
const UnitImpactOverlay: React.FC<{ vfx: VFXType; animState: UnitAnimState }> = ({
  vfx,
  animState,
}) => {
  if (animState !== 'hit' && animState !== 'cast' && !vfx) return null;

  const isHealOrBuff =
    vfx === 'heal' || vfx === 'buff' || vfx === 'shield' || vfx === 'mage_armor' || animState === 'cast';
  const isFire = vfx === 'fire' || vfx === 'meteor' || vfx === 'scorch' || vfx === 'divine_fire';
  const isIce = vfx === 'ice' || vfx === 'cold' || vfx === 'blizzard' || vfx === 'frost_ray';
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

  if (isHealOrBuff) {
    return (
      <motion.svg
        initial={{ opacity: 0, scale: 0.75 }}
        animate={{ opacity: [0, 1, 0], scale: [0.75, 1.12, 1.25] }}
        transition={{ duration: 0.55 }}
        viewBox="0 0 120 120"
        className="absolute inset-0 w-full h-full z-40 pointer-events-none"
      >
        <circle
          cx="60"
          cy="60"
          r="46"
          fill="none"
          stroke="#4ade80"
          strokeWidth="4"
          strokeDasharray="10 6"
        />
        <path
          d="M60 22 L60 98 M22 60 L98 60"
          stroke="#bbf7d0"
          strokeWidth="4"
          strokeLinecap="round"
        />
      </motion.svg>
    );
  }

  const strokePrimary = isFire ? '#fb923c' : isIce ? '#38bdf8' : '#fef08a';
  const strokeSecondary = isFire ? '#dc2626' : isIce ? '#bae6fd' : '#ef4444';

  return (
    <motion.svg
      initial={{ opacity: 0, scale: 0.65, rotate: -8 }}
      animate={{ opacity: [0, 1, 1, 0], scale: [0.65, 1.15, 1.05, 1.22], rotate: [0, 4, 0] }}
      transition={{ duration: 0.42, ease: 'easeOut' }}
      viewBox="0 0 140 140"
      className="absolute inset-0 w-full h-full z-40 pointer-events-none"
    >
      {/* Outer Impact Burst */}
      <path
        d="M18 118 L122 18 M28 24 L114 114"
        stroke={strokeSecondary}
        strokeWidth="9"
        strokeLinecap="round"
      />
      {/* Core White-Gold Slash Arc */}
      <path
        d="M14 122 Q 70 62 126 14"
        fill="none"
        stroke={strokePrimary}
        strokeWidth="5"
        strokeLinecap="round"
      />
      {/* Impact Sparks */}
      <circle cx="70" cy="70" r="14" fill={strokePrimary} fillOpacity="0.45" />
      <circle cx="42" cy="48" r="4" fill="#ffffff" />
      <circle cx="96" cy="88" r="4" fill="#ffffff" />
      <circle cx="88" cy="40" r="3.5" fill={strokePrimary} />
      <circle cx="46" cy="94" r="3.5" fill={strokePrimary} />
    </motion.svg>
  );
};

export const CombatUnit: React.FC<CombatUnitProps> = ({
  agent,
  isEnemy,
  isActive,
  unitAnimState,
  impactVfx,
  onSelect,
  onDoubleClick,
  isLockedTarget,
  isTargeted,
  targetIntent,
  isThinking,
}) => {
  const { state } = useGame();

  // Check AI Targeting Status
  const aiIntention = state.combatState.aiIntention;
  const isTargetedByAi = aiIntention?.targetIds.includes(agent.id);
  const aiIntentType = aiIntention?.type;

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

  // Frame styling based on turn, target lock, and AI intent
  let frameBorder = isEnemy
    ? 'border-[#5a2323] bg-[#171210]'
    : 'border-[#2d4a5e] bg-[#12161a]';

  if (isTargetedByAi) {
    frameBorder =
      aiIntentType === 'harm'
        ? 'border-red-500 ring-2 ring-red-500/80 shadow-[0_0_24px_rgba(239,68,68,0.55)]'
        : 'border-emerald-400 ring-2 ring-emerald-400/80 shadow-[0_0_24px_rgba(52,211,153,0.5)]';
  } else if (isTargeted) {
    frameBorder =
      targetIntent === 'help'
        ? 'border-emerald-400 ring-2 ring-emerald-400/80 shadow-[0_0_20px_rgba(52,211,153,0.45)]'
        : 'border-amber-400 ring-2 ring-amber-400/80 shadow-[0_0_20px_rgba(251,191,36,0.45)]';
  } else if (isLockedTarget && isEnemy && !isDead) {
    frameBorder =
      'border-[#e11d48] ring-2 ring-[#e11d48]/70 shadow-[0_0_22px_rgba(225,29,72,0.45)]';
  } else if (isActive) {
    frameBorder =
      'border-[#d4af37] ring-2 ring-[#d4af37]/70 shadow-[0_0_22px_rgba(212,175,55,0.4)]';
  }

  const acColor =
    agent.stats.ac > baseStats.ac
      ? 'text-emerald-300'
      : agent.stats.ac < baseStats.ac
        ? 'text-red-300'
        : 'text-[#e5d5b5]';

  const allStatuses: StatusEffectType[] = [];
  agent.activeBuffs?.forEach((b) => {
    b.status?.forEach((s) => {
      if (!allStatuses.includes(s)) allStatuses.push(s);
    });
  });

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
      className={`pointer-events-auto relative flex flex-col items-center select-none cursor-pointer group focus:outline-none ${
        isDead ? 'opacity-40 grayscale pointer-events-none' : ''
      }`}
    >
      {/* TOP TARGET LOCK / AI TELEGRAPH BANNER */}
      <div className="h-6 flex items-center justify-center mb-1 z-30">
        <AnimatePresence mode="wait">
          {isTargetedByAi ? (
            <motion.div
              key="ai-target"
              initial={{ opacity: 0, y: 6, scale: 0.85 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.85 }}
              className={`flex items-center gap-1 px-2 py-0.5 rounded border text-[9px] font-black uppercase tracking-wider shadow-md ${
                aiIntentType === 'harm'
                  ? 'bg-red-950/95 border-red-500 text-red-200'
                  : 'bg-emerald-950/95 border-emerald-400 text-emerald-200'
              }`}
            >
              {aiIntentType === 'harm' ? <Sword size={10} /> : <Sparkles size={10} />}
              <span>{aiIntentType === 'harm' ? 'Incoming Strike' : 'AI Buff'}</span>
            </motion.div>
          ) : isLockedTarget && isEnemy && !isDead ? (
            <motion.div
              key="locked-target"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="flex items-center gap-1 px-2 py-0.5 rounded bg-rose-950/95 border border-rose-500/80 text-rose-200 text-[9px] font-bold uppercase tracking-widest shadow"
            >
              <Crosshair size={10} className="text-rose-400" />
              <span>Target Locked</span>
            </motion.div>
          ) : isActive ? (
            <motion.div
              key="active-turn"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="flex items-center gap-1 px-2 py-0.5 rounded bg-amber-950/95 border border-[#d4af37] text-[#f5d77f] text-[9px] font-bold uppercase tracking-widest shadow"
            >
              <span>Active Turn</span>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>

      {/* FLOATING COMBAT TEXT (FCT) POP-UPS */}
      <AnimatePresence>
        {visibleTexts.map((ft, idx) => (
          <motion.div
            key={ft.id}
            initial={{ opacity: 0, y: 8, scale: 0.55 }}
            animate={{
              opacity: [0, 1, 1, 0],
              y: -48 - idx * 18,
              scale: ft.isCrit ? [0.6, 1.35, 1.15] : [0.7, 1.12, 1],
            }}
            transition={{ duration: 1.05, ease: 'easeOut' }}
            onAnimationComplete={() => removeText(ft.id)}
            className={`absolute top-1/3 left-1/2 -translate-x-1/2 z-[120] pointer-events-none whitespace-nowrap px-2.5 py-0.5 rounded bg-black/85 border border-stone-700 font-serif font-black text-sm sm:text-base tracking-wider shadow-xl ${ft.color}`}
          >
            {ft.text}
          </motion.div>
        ))}
      </AnimatePresence>

      {/* MAIN 2.5D POP-UP STANDEE CARD */}
      <motion.div
        variants={standeeVariants}
        animate={unitAnimState}
        className={`relative w-[132px] sm:w-[168px] md:w-[192px] rounded-xl border-2 overflow-hidden transition-colors duration-200 ${frameBorder}`}
      >
        {/* Hit Flash Overlay */}
        {unitAnimState === 'hit' && (
          <motion.div
            initial={{ opacity: 0.75 }}
            animate={{ opacity: 0 }}
            transition={{ duration: 0.35 }}
            className="absolute inset-0 z-30 bg-red-500/55 pointer-events-none"
          />
        )}

        {/* Direct On-Unit Slash / Burst Impact SVG */}
        <UnitImpactOverlay vfx={impactVfx || null} animState={unitAnimState} />

        {/* TOP CROWN BAR: Level + Concentration AP Pips + AC Shield */}
        <div className="relative z-20 flex items-center justify-between px-2 py-1 bg-[#0e0c0a]/90 border-b border-[#3a3228]">
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] font-mono font-bold text-[#c8b696]">
              Lv.{agent.level}
            </span>
            {/* Action Points (Concentration) Diamonds */}
            <div className="flex items-center gap-1" title="Action Points (Concentration)">
              {Array.from({ length: Math.max(1, agent.stats.maxConcentration) }).map((_, i) => (
                <span
                  key={i}
                  className={`inline-block w-2 h-2 rotate-45 border border-black ${
                    i < agent.stats.concentration
                      ? 'bg-[#f59e0b] shadow-[0_0_6px_#f59e0b]'
                      : 'bg-stone-700 opacity-50'
                  }`}
                />
              ))}
            </div>
          </div>

          {/* AC Shield Crest */}
          <div
            title={`Armor Class ${agent.stats.ac}`}
            className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#1c1814] border border-[#4a4033]"
          >
            <Shield size={11} className="text-[#c8b696]" />
            <span className={`text-[10px] font-mono font-black tabular-nums ${acColor}`}>
              {agent.stats.ac}
            </span>
          </div>
        </div>

        {/* CHARACTER PORTRAIT STAGE */}
        <div className="relative h-[112px] sm:h-[144px] md:h-[164px] w-full bg-[#0b0908] overflow-hidden">
          <img
            src={assetService.getAvatarUrl(agent.icon)}
            alt={agent.name}
            className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-300"
            draggable={false}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0e0c0a] via-transparent to-black/25 pointer-events-none" />

          {/* Status Effect Badges (Top-Left of Portrait) */}
          {allStatuses.length > 0 && (
            <div className="absolute top-1.5 left-1.5 flex flex-wrap gap-1 z-20">
              {allStatuses.map((s) => (
                <StatusBadge key={s} status={s} />
              ))}
            </div>
          )}

          {/* AI Thinking Indicator */}
          {isThinking && (
            <div className="absolute inset-0 bg-black/55 flex flex-col items-center justify-center gap-1 z-30">
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#1b1815] border border-[#d4af37] text-[#f5d77f] text-[10px] font-serif font-bold uppercase tracking-wider">
                <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping" />
                <span>Plotting...</span>
              </div>
            </div>
          )}
        </div>

        {/* BOTTOM VITAL PLATE: Name, Trauma Ghost HP Bar, MP/STA & Core Stats */}
        <div className="relative z-20 p-2 bg-[#14110e] border-t border-[#3a3228] space-y-1.5">
          {/* Name & Faction Role */}
          <div className="flex items-center justify-between gap-1">
            <span
              className={`text-xs sm:text-sm font-serif font-bold truncate ${
                isEnemy ? 'text-rose-200' : 'text-amber-100'
              }`}
            >
              {agent.name}
            </span>
          </div>

          {/* Primary Health Bar with Delayed Trauma Ghost Bar */}
          <div className="relative h-4 w-full rounded bg-[#2a0f12] border border-[#4c1d24] overflow-hidden">
            {/* Delayed Trauma Ghost Bar (Amber/White) */}
            <div
              style={{
                width: `${ghostHpPercent}%`,
                transition: 'width 550ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
              className="absolute inset-y-0 left-0 bg-amber-200/80"
            />
            {/* Live Immediate HP Fill */}
            <div
              style={{
                width: `${hpPercent}%`,
                transition: 'width 160ms ease-out',
              }}
              className={`absolute inset-y-0 left-0 ${
                isEnemy
                  ? 'bg-gradient-to-r from-red-800 to-rose-600'
                  : 'bg-gradient-to-r from-emerald-800 to-emerald-600'
              }`}
            />
            {/* Tabular HP Readout */}
            <div className="absolute inset-0 flex items-center justify-between px-1.5 text-[10px] font-mono font-bold text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] tabular-nums">
              <span>HP</span>
              <span>
                {Math.max(0, Math.round(agent.stats.hp))}/{Math.round(agent.stats.maxHp)}
              </span>
            </div>
          </div>

          {/* Secondary Mana & Stamina Bars */}
          <div className="grid grid-cols-2 gap-1.5">
            {/* Mana */}
            <div className="relative h-2.5 rounded bg-[#0f1d33] border border-[#1e3a5f] overflow-hidden">
              <div
                style={{
                  width: `${Math.max(
                    0,
                    Math.min(100, (agent.stats.mana / Math.max(1, agent.stats.maxMana)) * 100)
                  )}%`,
                  transition: 'width 220ms ease-out',
                }}
                className="h-full bg-sky-500"
              />
              <span className="absolute inset-0 flex items-center justify-center text-[8px] font-mono font-bold text-sky-100 tabular-nums">
                MP {Math.round(agent.stats.mana)}
              </span>
            </div>

            {/* Stamina */}
            <div className="relative h-2.5 rounded bg-[#2b210b] border border-[#5c4516] overflow-hidden">
              <div
                style={{
                  width: `${Math.max(
                    0,
                    Math.min(100, (agent.stats.stamina / Math.max(1, agent.stats.maxStamina)) * 100)
                  )}%`,
                  transition: 'width 220ms ease-out',
                }}
                className="h-full bg-amber-500"
              />
              <span className="absolute inset-0 flex items-center justify-center text-[8px] font-mono font-bold text-amber-100 tabular-nums">
                STA {Math.round(agent.stats.stamina)}
              </span>
            </div>
          </div>

          {/* Clean Unboxed Combat Attribute Line */}
          <div className="flex items-center justify-between pt-0.5 text-[9px] font-mono text-[#9c8c74] tabular-nums">
            <span>STR {agent.stats.str}</span>
            <span>·</span>
            <span>DEX {agent.stats.dex}</span>
            <span>·</span>
            <span>INT {agent.stats.int}</span>
          </div>
        </div>
      </motion.div>

      {/* POP-UP STANDEE WOOD/STONE PEDESTAL BASE */}
      <div className="w-[88%] h-2.5 -mt-1 rounded-b-full bg-gradient-to-b from-[#2a221b] to-[#0f0c09] border-x border-b border-[#4a3e31] shadow-[0_6px_14px_rgba(0,0,0,0.85)]" />
    </div>
  );
};
