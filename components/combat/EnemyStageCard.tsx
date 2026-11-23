import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, Variants } from 'framer-motion';
import {
  Crosshair,
  Flame,
  Heart,
  Shield,
  Skull,
  Sparkles,
  Sword,
} from 'lucide-react';
import { Agent, EnemyPlannedIntent, FloatingText, VFXType } from '../../types';
import { assetService } from '../../services/assetService';
import { statService } from '../../services/statService';
import { isAgentGuarding } from '../../services/combatService';
import { getVfxProfile } from '../../services/vfxService';
import { splitPortraitIndicators } from '../../services/statusEffectService';
import { getEnemyThreatMeta } from '../../services/combatHudModel';
import { PortraitStatusChip } from '../StatusIndicatorIcon';
import { useGame } from '../../context/GameContext';
import { UnitAnimState } from './CombatUnit';

interface EnemyStageCardProps {
  agent: Agent;
  isActive: boolean;
  isSolo: boolean;
  unitAnimState: UnitAnimState;
  impactVfx?: VFXType;
  plannedIntent?: EnemyPlannedIntent;
  isLockedTarget: boolean;
  isTargeted: boolean;
  targetIntent?: 'harm' | 'help' | null;
  onSelect: () => void;
  onDoubleClick: () => void;
}

const StageImpactOverlay: React.FC<{ vfx: VFXType; animState: UnitAnimState }> = ({
  vfx,
  animState,
}) => {
  if (animState !== 'hit' && animState !== 'cast' && !vfx) return null;

  const isMiss = vfx === 'miss' || animState === 'dodge';
  if (isMiss) {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.75 }}
        animate={{ opacity: [0, 1, 0], scale: [0.85, 1.12, 1.2] }}
        transition={{ duration: 0.42 }}
        className="absolute inset-0 z-40 pointer-events-none flex items-center justify-center"
      >
        <div className="px-4 py-1.5 bg-[#0c0e13]/92 border border-[#d9b664]/50 text-[#f3ead8] font-serif font-semibold text-xs tracking-[0.2em] uppercase">
          Evaded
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
        animate={{ opacity: [0, 1, 0.9, 0], scale: [0.65, 1.12, 1.22, 1.3], rotate: [-15, 12, 30] }}
        transition={{ duration: 0.6, ease: 'easeOut' }}
        viewBox="0 0 140 140"
        className="absolute inset-0 w-full h-full z-40 pointer-events-none"
      >
        <circle
          cx="70"
          cy="70"
          r="54"
          fill="none"
          stroke={profile.primaryColor}
          strokeWidth="3"
          strokeDasharray="10 6"
        />
        <polygon
          points="70,18 115,44 115,96 70,122 25,96 25,44"
          fill={profile.glowColor}
          stroke={profile.accentColor}
          strokeWidth="2.5"
        />
        <path
          d="M70 30 L70 110 M30 70 L110 70"
          stroke={profile.accentColor}
          strokeWidth="4"
          strokeLinecap="round"
        />
      </motion.svg>
    );
  }

  if (profile.school === 'ELECTROMANCY') {
    return (
      <motion.svg
        initial={{ opacity: 0, scale: 0.7 }}
        animate={{ opacity: [0, 1, 0.3, 1, 0], scale: [0.7, 1.16, 1.05, 1.24, 1.32] }}
        transition={{ duration: 0.54, ease: 'easeOut' }}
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
        animate={{ opacity: [0, 1, 0.9, 0], scale: [0.6, 1.16, 1.26], rotate: [-20, 0, 14] }}
        transition={{ duration: 0.56, ease: 'easeOut' }}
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
        animate={{ opacity: [0, 1, 0.95, 0], scale: [0.5, 1.18, 1.32] }}
        transition={{ duration: 0.56, ease: 'easeOut' }}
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
        animate={{ opacity: [0, 1, 0.9, 0], scale: [0.55, 1.16, 1.28], rotate: [-25, 15, 45] }}
        transition={{ duration: 0.56, ease: 'easeOut' }}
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
      animate={{ opacity: [0, 1, 1, 0], scale: [0.65, 1.15, 1.05, 1.2], rotate: [0, 4, 0] }}
      transition={{ duration: 0.44, ease: 'easeOut' }}
      viewBox="0 0 140 140"
      className="absolute inset-0 w-full h-full z-40 pointer-events-none"
    >
      <path
        d="M18 118 L122 18 M28 24 L114 114"
        stroke={profile.secondaryColor}
        strokeWidth="9"
        strokeLinecap="round"
      />
      <path
        d="M14 122 Q 70 62 126 14"
        fill="none"
        stroke={profile.primaryColor}
        strokeWidth="5"
        strokeLinecap="round"
      />
      <circle cx="70" cy="70" r="14" fill={profile.primaryColor} fillOpacity="0.45" />
      <circle cx="42" cy="48" r="4" fill="#ffffff" />
      <circle cx="96" cy="88" r="4" fill="#ffffff" />
    </motion.svg>
  );
};

export const EnemyStageCard: React.FC<EnemyStageCardProps> = ({
  agent,
  isActive,
  isSolo,
  unitAnimState,
  impactVfx,
  plannedIntent,
  isLockedTarget,
  isTargeted,
  targetIntent,
  onSelect,
  onDoubleClick,
}) => {
  const { state } = useGame();
  const isGuarding = isAgentGuarding(agent);
  const isDead = agent.stats.hp <= 0;
  const baseStats = useMemo(() => statService.getBaseStats(agent), [agent]);
  const threatMeta = useMemo(
    () => getEnemyThreatMeta(agent, plannedIntent),
    [agent, plannedIntent]
  );

  const hpPercent = threatMeta.hpTier.percent;
  const [ghostHpPercent, setGhostHpPercent] = useState(hpPercent);

  useEffect(() => {
    const timer = setTimeout(() => {
      setGhostHpPercent(hpPercent);
    }, 260);
    return () => clearTimeout(timer);
  }, [hpPercent]);

  const [visibleTexts, setVisibleTexts] = useState<FloatingText[]>([]);

  useEffect(() => {
    const texts = state.combatState.floatingTexts[agent.id];
    if (texts && texts.length > 0) {
      setVisibleTexts((prev) => {
        const newItems = texts.filter((t) => !prev.find((p) => p.id === t.id));
        return [...prev, ...newItems].slice(-5);
      });
    }
  }, [state.combatState.floatingTexts, agent.id]);

  const removeText = (id: string) => {
    setVisibleTexts((prev) => prev.filter((t) => t.id !== id));
  };

  const { debuffs, buffs } = useMemo(() => splitPortraitIndicators(agent), [agent]);
  const primaryGlow = debuffs[0]?.glowColor || buffs[0]?.glowColor || null;

  const cardVariants: Variants = {
    idle: {
      x: 0,
      y: [0, -4, 0],
      scale: isLockedTarget && !isSolo ? 1.03 : 1,
      rotate: 0,
      transition: {
        y: { duration: 3.8, repeat: Infinity, ease: 'easeInOut' },
        scale: { duration: 0.22 },
      },
    },
    lunge: {
      x: 0,
      y: [0, 34, -8, 0],
      scale: [1, 1.12, 1],
      rotate: [0, -2, 0],
      zIndex: 90,
      transition: { duration: 0.42, ease: [0.22, 1, 0.36, 1] },
    },
    hit: {
      x: [0, 18, -14, 9, -4, 0],
      y: [0, -8, 0],
      scale: [1, 0.94, 1.03, 1],
      rotate: [0, 4, -3, 0],
      transition: { duration: 0.42, ease: 'easeOut' },
    },
    cast: {
      y: [0, -16, 0],
      scale: [1, 1.07, 1],
      transition: { duration: 0.45, ease: 'easeInOut' },
    },
    dodge: {
      x: [0, 28, 0],
      opacity: [1, 0.6, 1],
      transition: { duration: 0.34, ease: 'easeOut' },
    },
  };

  const acColor =
    agent.stats.ac > baseStats.ac
      ? 'text-emerald-300'
      : agent.stats.ac < baseStats.ac
        ? 'text-rose-300'
        : 'text-[#e8dec8]';

  const intentBannerClass =
    threatMeta.tone === 'crimson'
      ? 'border-[#cf564e]/60 bg-[#251513]/94 text-[#f6cbc6]'
      : threatMeta.tone === 'indigo'
        ? 'border-[#6c9be8]/60 bg-[#171923]/94 text-[#d6e4fb]'
        : threatMeta.tone === 'amber'
          ? 'border-[#dfb563]/60 bg-[#241c13]/94 text-[#f4ead5]'
          : threatMeta.tone === 'emerald'
            ? 'border-[#59a976]/60 bg-[#142119]/94 text-[#ccebd6]'
            : 'border-[#6c9be8]/55 bg-[#151c24]/94 text-[#d6e4fb]';

  const IntentIcon =
    plannedIntent?.category === 'DEFEND'
      ? Shield
      : plannedIntent?.category === 'HEAL'
        ? Heart
        : plannedIntent?.category === 'SPELL'
          ? Flame
          : plannedIntent?.category === 'DEBUFF'
            ? Skull
            : Sword;

  const frameStyle = isTargeted
    ? targetIntent === 'help'
      ? 'border-[#59a976] shadow-[0_24px_64px_rgba(89,169,118,0.22)]'
      : 'border-[#ecc981] shadow-[0_24px_64px_rgba(223,181,99,0.28)]'
    : isActive
      ? 'border-[#cf564e]/90 shadow-[0_24px_64px_rgba(207,86,78,0.24)]'
      : isLockedTarget && !isDead
        ? 'border-[#dfb563]/75 shadow-[0_24px_70px_rgba(0,0,0,0.75)]'
        : 'border-[#e8ce9e]/22 shadow-[0_18px_50px_rgba(0,0,0,0.65)]';

  const cardWidthClass = isSolo
    ? 'w-[244px] sm:w-[290px] md:w-[316px]'
    : 'w-[186px] sm:w-[228px] md:w-[246px]';

  const portraitHeightClass = isSolo
    ? 'h-[168px] sm:h-[214px] md:h-[238px]'
    : 'h-[132px] sm:h-[164px] md:h-[184px]';

  return (
    <div
      data-testid={`combat-unit-${agent.id}`}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
      onDoubleClick={(e) => {
        e.stopPropagation();
        onDoubleClick();
      }}
      role="button"
      tabIndex={0}
      aria-label={`${agent.name} (Enemy) HP ${agent.stats.hp}/${agent.stats.maxHp} AC ${agent.stats.ac}`}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect();
        }
      }}
      className={`pointer-events-auto relative flex flex-col items-center select-none cursor-pointer group focus-visible:outline-none ${
        isDead ? 'opacity-30 grayscale pointer-events-none' : ''
      }`}
    >
      {/* TELEGRAPHED ENEMY INTENT BANNER */}
      <div className="min-h-[42px] flex flex-col items-center justify-end mb-2 z-30">
        {!isDead && plannedIntent && (
          <div
            data-testid={`enemy-intent-${agent.id}`}
            title={`Planned Next Turn: ${plannedIntent.label} (${plannedIntent.detail})`}
            className={`relative flex flex-col items-center px-3.5 py-1.5 rounded-lg border backdrop-blur-md shadow-lg ${intentBannerClass}`}
          >
            {/* Subtle warm diamond pointer */}
            <span
              aria-hidden="true"
              className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-2.5 h-2.5 rotate-45 bg-[#1b1612] border-r border-b border-[#dfb563]/60"
            />
            <div className="flex items-center gap-2 text-[11px] sm:text-xs font-medium tracking-wide whitespace-nowrap">
              <IntentIcon size={12} className="shrink-0 opacity-90" />
              <span className="font-serif tracking-wide text-[#f4ead5]">{plannedIntent.label}</span>
              <span aria-hidden="true" className="opacity-45">·</span>
              <span className="font-mono tabular-nums text-[11px] font-semibold">
                {plannedIntent.detail}
              </span>
            </div>
            {threatMeta.tacticalHint && (
              <div className="mt-0.5 text-[10px] font-mono tracking-wider uppercase text-[#ecc981]">
                {threatMeta.tacticalHint}
              </div>
            )}
          </div>
        )}
      </div>

      {/* FLOATING COMBAT TEXT */}
      <AnimatePresence>
        {visibleTexts.map((ft, idx) => (
          <motion.div
            key={ft.id}
            initial={{ opacity: 0, y: 12, scale: 0.72 }}
            animate={{
              opacity: [0, 1, 1, 0],
              y: -58 - idx * 22,
              scale: ft.isCrit ? [0.8, 1.32, 1.08] : [0.85, 1.12, 1],
            }}
            transition={{ duration: 1.05, ease: 'easeOut' }}
            onAnimationComplete={() => removeText(ft.id)}
            className={`absolute top-1/3 left-1/2 -translate-x-1/2 z-[120] pointer-events-none whitespace-nowrap px-3 py-1 rounded-lg bg-[#1b1612]/94 border border-[#dfb563]/45 font-serif font-bold text-lg sm:text-xl tracking-wide shadow-2xl ${ft.color}`}
          >
            {ft.text}
          </motion.div>
        ))}
      </AnimatePresence>

      {/* MAIN ENEMY FOCUS CARD */}
      <motion.div
        variants={cardVariants}
        animate={unitAnimState}
        className={`relative ${cardWidthClass} rounded-xl bg-[#1b1612] border transition-colors duration-200 overflow-hidden ${frameStyle}`}
      >
        {/* Inner architectural gold hairline */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-[5px] rounded-lg border border-[#dfb563]/20 z-20"
        />

        {/* Corner gilded accents */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-1.5 left-1.5 w-2 h-2 border-t border-l border-[#dfb563]/80 z-30"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-1.5 right-1.5 w-2 h-2 border-t border-r border-[#dfb563]/80 z-30"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-1.5 left-1.5 w-2 h-2 border-b border-l border-[#dfb563]/80 z-30"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-1.5 right-1.5 w-2 h-2 border-b border-r border-[#dfb563]/80 z-30"
        />

        {/* Hit Flash Overlay */}
        {unitAnimState === 'hit' && (
          <motion.div
            initial={{ opacity: 0.7 }}
            animate={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="absolute inset-0 z-30 bg-[#cf564e]/45 pointer-events-none"
          />
        )}

        {/* Direct On-Card Slash / Spell Impact SVG */}
        <StageImpactOverlay vfx={impactVfx || null} animState={unitAnimState} />

        {/* PORTRAIT WINDOW */}
        <div className={`relative ${portraitHeightClass} w-full bg-[#120f0c] overflow-hidden`}>
          <img
            src={assetService.getAvatarUrl(agent.icon)}
            alt={agent.name}
            className="w-full h-full object-cover object-top group-hover:scale-[1.03] transition-transform duration-300"
            draggable={false}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#1b1612] via-[#1b1612]/20 to-black/25 pointer-events-none" />

          {primaryGlow && (
            <div
              className="absolute inset-0 pointer-events-none z-10"
              style={{ boxShadow: `inset 0 0 24px ${primaryGlow}` }}
            />
          )}

          {/* Top-right target / stance readout */}
          <div className="absolute top-2.5 right-2.5 z-20 flex items-center gap-2">
            {isGuarding && !isDead && (
              <span
                data-testid={`unit-guarding-${agent.id}`}
                className="flex items-center gap-1 px-2 py-0.5 rounded bg-[#151d28]/90 border border-[#6c9be8]/50 text-[#c9defa] text-[10px] font-mono uppercase tracking-wider"
              >
                <Shield size={10} />
                Guarding
              </span>
            )}
            {isActive && !isDead && (
              <span className="flex items-center gap-1 px-2 py-0.5 rounded bg-[#2a1514]/90 border border-[#cf564e]/60 text-[#f6cbc6] text-[10px] font-mono uppercase tracking-wider">
                <Sparkles size={10} />
                Acting
              </span>
            )}
            {isLockedTarget && !isActive && !isDead && !isSolo && (
              <span className="flex items-center gap-1 px-2 py-0.5 rounded bg-[#1b1612]/90 border border-[#dfb563]/60 text-[#ecc981] text-[10px] font-mono uppercase tracking-wider">
                <Crosshair size={10} />
                Target
              </span>
            )}
          </div>

          {/* Active Debuffs (Top-Left) */}
          {debuffs.length > 0 && (
            <div
              data-testid="unit-portrait-debuffs"
              className="absolute top-2.5 left-2.5 right-1/2 flex flex-wrap gap-1 z-20"
            >
              {debuffs.slice(0, 4).map((ind) => (
                <PortraitStatusChip key={ind.id} indicator={ind} compact />
              ))}
            </div>
          )}

          {/* Active Buffs (Bottom-Right of Portrait) */}
          {buffs.length > 0 && (
            <div
              data-testid="unit-portrait-buffs"
              className="absolute bottom-2 right-2.5 flex flex-wrap justify-end gap-1 z-20"
            >
              {buffs.slice(0, 3).map((ind) => (
                <PortraitStatusChip key={ind.id} indicator={ind} compact />
              ))}
            </div>
          )}

          {/* Nameplate anchored over lower portrait fade */}
          <div className="absolute bottom-2 left-3.5 right-3.5 z-20">
            <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.18em] text-[#dfb563]/95 tabular-nums">
              <span>Lv.{agent.level}</span>
              <span aria-hidden="true" className="opacity-45">·</span>
              <span className={acColor}>AC {agent.stats.ac}</span>
              <span aria-hidden="true" className="opacity-45">·</span>
              <span
                className={
                  threatMeta.hpTier.tier === 'CRITICAL'
                    ? 'text-[#f39e98] font-semibold'
                    : threatMeta.hpTier.tier === 'BLOODIED'
                      ? 'text-[#ecc981]'
                      : 'text-[#e6dac3]'
                }
              >
                {threatMeta.hpTier.label}
              </span>
            </div>
            <h2
              className={`font-serif font-semibold tracking-wide text-[#f4ead5] truncate drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)] ${
                isSolo ? 'text-lg sm:text-xl' : 'text-base sm:text-lg'
              }`}
            >
              {agent.name}
            </h2>
          </div>
        </div>

        {/* VITALS & TACTICAL READOUT FOOTER */}
        <div className="relative z-20 px-3.5 pt-2.5 pb-3.5 bg-[#1b1612] space-y-2.5">
          {/* Wide Crimson HP Bar with Delayed Gold Trauma Ghost Bar */}
          <div className="relative h-5 w-full rounded bg-[#241d17] border border-[#e8ce9e]/14 overflow-hidden">
            <div
              style={{
                width: `${ghostHpPercent}%`,
                transition: 'width 550ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
              className="absolute inset-y-0 left-0 bg-[#ecc981]/75"
            />
            <div
              style={{
                width: `${hpPercent}%`,
                transition: 'width 160ms ease-out',
              }}
              className="absolute inset-y-0 left-0 bg-gradient-to-r from-[#9e2b27] via-[#cf564e] to-[#df6d65]"
            />
            <div className="absolute inset-0 flex items-center justify-between px-2.5 text-[11px] font-mono font-semibold text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] tabular-nums">
              <span className="tracking-wider text-[10px] text-[#f9e7e4]">VITALS</span>
              <span>
                {Math.max(0, Math.round(agent.stats.hp))} / {Math.round(agent.stats.maxHp)}
              </span>
            </div>
          </div>

          {/* Unboxed Tactical Weaknesses / Resistances + Core Stats */}
          <div className="flex flex-col gap-1 pt-0.5 text-[10px] font-mono tabular-nums">
            {(threatMeta.weaknesses.length > 0 || threatMeta.resistances.length > 0) && (
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px]">
                {threatMeta.weaknesses.length > 0 && (
                  <span className="text-[#ecc981]">
                    Weak: {threatMeta.weaknesses.slice(0, 2).join(', ')}
                  </span>
                )}
                {threatMeta.weaknesses.length > 0 && threatMeta.resistances.length > 0 && (
                  <span aria-hidden="true" className="text-[#b6a68d]/50">·</span>
                )}
                {threatMeta.resistances.length > 0 && (
                  <span className="text-[#6c9be8]">
                    Resists: {threatMeta.resistances.slice(0, 2).join(', ')}
                  </span>
                )}
              </div>
            )}

            <div className="flex items-center justify-between text-[#b6a68d]">
              <span>
                STR {agent.stats.str} · DEX {agent.stats.dex} · INT {agent.stats.int}
              </span>
              {!isDead && (
                <span className="text-[#dfb563]/85 hidden sm:inline">
                  2× click strike
                </span>
              )}
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
};
