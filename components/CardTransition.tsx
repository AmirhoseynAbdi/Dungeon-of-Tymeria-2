import React, { useState, useEffect, useCallback } from 'react';
import { motion, useMotionValue, useTransform } from 'framer-motion';
import { Agent, EventOption, GameEvent, WorldNode } from '../types';
import { assetService, BiomeType } from '../services/assetService';
import { isResourceNpc, normalizeResourceConfig } from '../services/resourceService';
import { hapticService } from '../services/hapticService';
import { audioService } from '../services/audioService';
import {
  Heart,
  Shield,
  Coins,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  Dices,
} from 'lucide-react';
import { PopupBiomeStage } from './PopupBiomeStage';

interface CardTransitionProps {
  event: GameEvent;
  agent: Agent;
  location: WorldNode;
  mode: 'swipe' | 'button' | 'hunter';
  onAction: (option: EventOption) => void;
  deckPositionLabel?: string;
  remainingCards?: number;
}

const MotionDiv = motion.div as any;

const BIOME_HOSTILE_QUOTES: Record<BiomeType, string> = {
  forest: 'Who dares enter our hunting grounds?',
  swamp: 'Sink and rot in the black mire.',
  mountain: 'You have climbed straight into your grave.',
  desert: 'No water for you here, intruder.',
  tundra: 'The cold will take you if I do not.',
  dungeon: 'Your bones will feed the deep dark!',
  city: 'Empty your coin pouch in the dark alley!',
  town: 'Hand over your gold before the watch arrives!',
};

function getDialogueQuote(event: GameEvent, agent: Agent, biome: BiomeType): string {
  const dblMatch = event.description.match(/"([^"]{8,95})"/);
  if (dblMatch) return dblMatch[1];

  const sglMatch = event.description.match(/'([^']{8,95})'/);
  if (sglMatch) return sglMatch[1];

  if (agent.type === 'MONSTER' || agent.role === 'BOSS' || agent.role === 'BLIGHT') {
    return BIOME_HOSTILE_QUOTES[biome] || 'Who dares enter our hunting grounds?';
  }
  if (agent.role === 'MERCHANT') {
    return 'Finest wares in the realm—care to trade?';
  }
  if (agent.role === 'ALCHEMIST') {
    return 'Potions, elixirs, and rare reagents—what do you seek?';
  }
  if (agent.role === 'GUARD') {
    return 'Halt, traveler! State your business.';
  }
  if (agent.role === 'LEADER') {
    return 'Step forward and speak your purpose.';
  }
  if (isResourceNpc(agent)) {
    const cfg = normalizeResourceConfig(agent.resourceConfig);
    return `Gather ${cfg.minAmount}–${cfg.maxAmount} materials (${(cfg.scalingStat || 'str').toUpperCase()} boosts yield).`;
  }
  if (['TEMPLE', 'MINE', 'FARM', 'TOWER'].includes(agent.role)) {
    return `You stand before ${agent.name}.`;
  }
  return 'Safe travels on the road, stranger.';
}

export const CardTransition: React.FC<CardTransitionProps> = ({
  event,
  agent,
  location,
  mode,
  onAction,
  deckPositionLabel,
}) => {
  const x = useMotionValue(0);
  const y = useMotionValue(0);

  const charRotateZ = useTransform(x, [-280, 280], [-6, 6]);
  const charRotateY = useTransform(x, [-280, 280], [12, -12]);
  const charRotateX = useTransform(y, [-220, 220], [-8, 8]);
  const charScale = useTransform(x, [-280, 0, 280], [1.03, 1, 1.03]);
  const shadowX = useTransform(x, [-280, 280], [-140, 140]);

  const leftArrowOpacity = useTransform(x, [-180, -25, 0, 120], [1, 0.95, 0.85, 0.45]);
  const leftArrowScale = useTransform(x, [-180, 0, 180], [1.06, 1, 0.96]);
  const rightArrowOpacity = useTransform(x, [-120, 0, 25, 180], [0.45, 0.85, 0.95, 1]);
  const rightArrowScale = useTransform(x, [-180, 0, 180], [0.96, 1, 1.06]);
  const upArrowOpacity = useTransform(y, [-160, -25, 0, 100], [1, 0.95, 0.85, 0.45]);
  const upArrowScale = useTransform(y, [-160, 0, 160], [1.06, 1, 0.96]);
  const downArrowOpacity = useTransform(y, [-100, 0, 25, 160], [0.45, 0.85, 0.95, 1]);
  const downArrowScale = useTransform(y, [-160, 0, 160], [0.96, 1, 1.06]);

  const [isExiting, setIsExiting] = useState(false);
  const [selectedLabel, setSelectedLabel] = useState<string | null>(null);
  const [exitTarget, setExitTarget] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  const optLeft = event.options[0];
  const optRight = event.options[1] || event.options[0];
  const optUp = event.options[2];
  const optDown = event.options[3];

  useEffect(() => {
    x.set(0);
    y.set(0);
    setIsExiting(false);
    setSelectedLabel(null);
    setExitTarget({ x: 0, y: 0 });
  }, [event.id, agent.id, x, y]);

  const cleanArrowLabel = (opt?: EventOption) => {
    if (!opt) return '';
    return opt.label.replace(/\s*\([A-Z]{3}\)\s*/g, '').trim();
  };

  const getOptionRollRangeHint = (opt?: EventOption): string | null => {
    if (!opt?.action) return null;
    if (opt.action.type === 'GATHER_RESOURCE_NPC') {
      const cfg = normalizeResourceConfig(agent.resourceConfig);
      return `${cfg.minAmount}-${cfg.maxAmount}`;
    }
    if (opt.action.isCheck) {
      return '1-20';
    }
    return null;
  };

  const triggerChoice = useCallback(
    (option: EventOption | undefined, dir: 'LEFT' | 'RIGHT' | 'UP' | 'DOWN') => {
      if (!option || isExiting) return;
      setIsExiting(true);
      setSelectedLabel(cleanArrowLabel(option));
      hapticService.impactMedium();
      audioService.playUiSound('click');

      const targetX = dir === 'LEFT' ? -320 : dir === 'RIGHT' ? 320 : 0;
      const targetY = dir === 'UP' ? -260 : dir === 'DOWN' ? 260 : 0;
      setExitTarget({ x: targetX, y: targetY });
      x.set(targetX);
      y.set(targetY);

      setTimeout(() => {
        onAction(option);
        setIsExiting(false);
        setSelectedLabel(null);
        x.set(0);
        y.set(0);
      }, 320);
    },
    [isExiting, onAction, x, y]
  );

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isExiting) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      if ((e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') && optLeft) {
        e.preventDefault();
        triggerChoice(optLeft, 'LEFT');
      } else if ((e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') && optRight) {
        e.preventDefault();
        triggerChoice(optRight, 'RIGHT');
      } else if ((e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') && optUp) {
        e.preventDefault();
        triggerChoice(optUp, 'UP');
      } else if ((e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') && optDown) {
        e.preventDefault();
        triggerChoice(optDown, 'DOWN');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isExiting, optLeft, optRight, optUp, optDown, triggerChoice]);

  const handleDragEnd = (_: any, info: { offset: { x: number; y: number } }) => {
    if (isExiting) return;
    const dx = info.offset.x;
    const dy = info.offset.y;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);
    const threshold = 55;

    if (Math.max(absX, absY) < threshold) {
      x.set(0);
      y.set(0);
      return;
    }

    if (absX >= absY) {
      if (dx < 0 && optLeft) {
        triggerChoice(optLeft, 'LEFT');
        return;
      }
      if (dx > 0 && optRight) {
        triggerChoice(optRight, 'RIGHT');
        return;
      }
    } else {
      if (dy < 0 && optUp) {
        triggerChoice(optUp, 'UP');
        return;
      }
      if (dy > 0 && optDown) {
        triggerChoice(optDown, 'DOWN');
        return;
      }
      if (dx < 0 && optLeft) {
        triggerChoice(optLeft, 'LEFT');
        return;
      }
      if (dx >= 0 && optRight) {
        triggerChoice(optRight, 'RIGHT');
        return;
      }
    }

    x.set(0);
    y.set(0);
  };

  const isQuestStarter = agent.id.startsWith('quest_starter__');
  const isResourceStation = isResourceNpc(agent);
  const isFacility = isResourceStation || ['TEMPLE', 'MINE', 'FARM', 'TOWER'].includes(agent.role);
  const avatarUrl = assetService.getAvatarUrl(agent.icon);
  const biome = assetService.resolveBiome(
    `${location.backgroundImage || ''} ${location.name || ''} ${location.type || ''}`
  );
  const dialogueLine = getDialogueQuote(event, agent, biome);

  return (
    <div
      className="relative w-full h-full overflow-hidden select-none flex flex-col justify-between bg-[#0b0d0e]"
      style={{ perspective: '1200px' }}
    >
      {/* ENGINE STAGE BACKDROP (ENVIRONMENT THEME OR CUSTOM OVERRIDE) */}
      <PopupBiomeStage
        biome={biome}
        environmentTheme={location.environmentTheme}
        backgroundImage={location.backgroundImage}
        locationName={location.name}
        dragX={x}
        dragY={y}
      />

      {/* Subtle Edge Contrast Vignette */}
      <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-transparent to-black/50 pointer-events-none z-10" />

      {/* Action Taken Transition Banner */}
      {selectedLabel && (
        <MotionDiv
          initial={{ opacity: 0, y: -12, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          className="absolute top-20 left-1/2 -translate-x-1/2 z-40 px-4 py-2 rounded-xl bg-[#111316]/95 border border-[#d9b664]/60 text-xs font-mono text-[#d9b664] shadow-2xl pointer-events-none"
        >
          Action: <strong className="text-[#f3efe7]">{selectedLabel}</strong>
        </MotionDiv>
      )}

      {/* CENTER ENCOUNTER SUBJECT */}
      <MotionDiv
        drag={mode !== 'button' && !isExiting}
        dragConstraints={{ left: 0, right: 0, top: 0, bottom: 0 }}
        dragElastic={0.85}
        onDragEnd={handleDragEnd}
        initial={{ opacity: 0 }}
        animate={
          isExiting
            ? { x: exitTarget.x, y: exitTarget.y, opacity: 0 }
            : { opacity: 1 }
        }
        transition={{
          duration: isExiting ? 0.32 : 0.4,
          ease: 'easeOut',
        }}
        style={{
          x,
          y,
          rotateZ: charRotateZ,
          rotateY: charRotateY,
          rotateX: charRotateX,
          scale: charScale,
          zIndex: 25,
        }}
        className="relative flex-1 min-h-0 flex flex-col items-center justify-center cursor-grab active:cursor-grabbing px-3 pt-16 sm:pt-4 pb-44 sm:pb-24"
      >
        <MotionDiv
          style={{ x: shadowX }}
          className="absolute bottom-[25%] w-48 sm:w-72 h-10 rounded-full bg-black/70 blur-xl pointer-events-none"
        />

        {/* Character Standee + Minimalist Dialogue Caption */}
        <div
          data-spotlight-id="card-stage"
          className="relative flex flex-col items-center p-2 rounded-2xl"
        >
          {/* Mobile Speech Caption */}
          <div className="sm:hidden mb-2 max-w-[260px] z-30 pointer-events-none">
            <div className="px-3 py-1.5 rounded-xl bg-[#111316]/90 border border-white/12 shadow-lg text-center">
              <p className="font-serif text-[11px] text-stone-100 leading-snug line-clamp-2">
                &ldquo;{dialogueLine}&rdquo;
              </p>
            </div>
          </div>

          {/* Desktop Minimalist Dialogue Floating Card */}
          <div className="hidden sm:block absolute -top-4 left-[76%] w-60 md:w-68 z-30 pointer-events-none">
            <div className="px-4 py-2.5 rounded-xl bg-[#111316]/90 border border-white/12 shadow-xl">
              <p className="font-serif text-sm text-stone-100 leading-snug">
                &ldquo;{dialogueLine}&rdquo;
              </p>
            </div>
          </div>

          {/* Feathered Standee */}
          <div
            className="relative w-40 h-40 sm:w-60 sm:h-60 md:w-68 md:h-68 flex items-center justify-center"
            style={{
              WebkitMaskImage:
                'radial-gradient(ellipse 48% 48% at 50% 47%, rgba(0,0,0,1) 64%, rgba(0,0,0,0.78) 82%, rgba(0,0,0,0) 100%)',
              maskImage:
                'radial-gradient(ellipse 48% 48% at 50% 47%, rgba(0,0,0,1) 64%, rgba(0,0,0,0.78) 82%, rgba(0,0,0,0) 100%)',
            }}
          >
            <img
              src={avatarUrl}
              alt={agent.name}
              draggable={false}
              className="w-full h-full object-cover object-[50%_15%] pointer-events-none select-none scale-105"
            />
          </div>

          {/* Minimal Vitals Strip */}
          {!isFacility && (
            <div className="-mt-2 relative z-10 flex items-center gap-2.5 bg-[#111316]/88 px-3 py-1 rounded-lg border border-white/10 text-[11px] font-mono tabular-nums shadow-md">
              <span className="flex items-center gap-1 text-rose-400" title="Hit Points">
                <Heart size={10} />
                {agent.stats.hp}
              </span>
              <span className="text-stone-600">·</span>
              <span className="flex items-center gap-1 text-sky-300" title="Armor Class">
                <Shield size={10} />
                {agent.stats.ac}
              </span>
              {agent.gold > 0 && (
                <>
                  <span className="text-stone-600">·</span>
                  <span className="flex items-center gap-1 text-[#d9b664]" title="Gold">
                    <Coins size={10} />
                    {agent.gold}
                  </span>
                </>
              )}
            </div>
          )}
        </div>
      </MotionDiv>

      {/* SLEEK UP / DOWN / LEFT / RIGHT DIRECTIONAL CONTROLS */}
      {optUp && (
        <MotionDiv
          style={{ opacity: upArrowOpacity }}
          className="hidden sm:block absolute top-16 left-1/2 -translate-x-1/2 z-30 pointer-events-auto"
        >
          <button
            type="button"
            onClick={() => triggerChoice(optUp, 'UP')}
            title={`Swipe Up: ${optUp.label}`}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#111316]/90 hover:bg-[#191d22] border border-white/15 hover:border-[#d9b664]/60 text-xs font-medium text-stone-100 shadow-lg transition-colors cursor-pointer"
          >
            <ChevronUp size={14} className="text-[#d9b664]" />
            <span>{cleanArrowLabel(optUp)}</span>
            {getOptionRollRangeHint(optUp) && (
              <span className="font-mono text-[10px] text-[#d9b664] ml-0.5">
                [{getOptionRollRangeHint(optUp)}]
              </span>
            )}
          </button>
        </MotionDiv>
      )}

      {optDown && (
        <MotionDiv
          style={{ opacity: downArrowOpacity }}
          className="hidden sm:block absolute bottom-36 left-1/2 -translate-x-1/2 z-30 pointer-events-auto"
        >
          <button
            type="button"
            onClick={() => triggerChoice(optDown, 'DOWN')}
            title={`Swipe Down: ${optDown.label}`}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#111316]/90 hover:bg-[#191d22] border border-white/15 hover:border-[#d9b664]/60 text-xs font-medium text-stone-100 shadow-lg transition-colors cursor-pointer"
          >
            <ChevronDown size={14} className="text-[#d9b664]" />
            <span>{cleanArrowLabel(optDown)}</span>
            {getOptionRollRangeHint(optDown) && (
              <span className="font-mono text-[10px] text-[#d9b664] ml-0.5">
                [{getOptionRollRangeHint(optDown)}]
              </span>
            )}
          </button>
        </MotionDiv>
      )}

      {optLeft && (
        <MotionDiv
          style={{ opacity: leftArrowOpacity }}
          className="hidden sm:block absolute left-10 md:left-16 top-[43%] -translate-y-1/2 z-30 pointer-events-auto"
        >
          <button
            type="button"
            onClick={() => triggerChoice(optLeft, 'LEFT')}
            title={`Swipe Left: ${optLeft.label}`}
            className="group flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#111316]/88 hover:bg-[#191d22] border border-white/12 hover:border-[#d9b664]/60 text-xs font-medium text-stone-100 shadow-lg transition-colors cursor-pointer max-w-[220px]"
          >
            <ChevronLeft size={15} className="text-[#d9b664] shrink-0" />
            <span className="truncate">{cleanArrowLabel(optLeft)}</span>
            {getOptionRollRangeHint(optLeft) && (
              <span className="font-mono text-[10px] text-[#d9b664] shrink-0">
                [{getOptionRollRangeHint(optLeft)}]
              </span>
            )}
          </button>
        </MotionDiv>
      )}

      {optRight && (
        <MotionDiv
          style={{ opacity: rightArrowOpacity }}
          className="hidden sm:block absolute right-56 md:right-64 top-[43%] -translate-y-1/2 z-30 pointer-events-auto"
        >
          <button
            type="button"
            onClick={() => triggerChoice(optRight, 'RIGHT')}
            title={`Swipe Right: ${optRight.label}`}
            className="group flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#111316]/88 hover:bg-[#191d22] border border-white/12 hover:border-[#d9b664]/60 text-xs font-medium text-stone-100 shadow-lg transition-colors cursor-pointer max-w-[220px]"
          >
            <span className="truncate">{cleanArrowLabel(optRight)}</span>
            {getOptionRollRangeHint(optRight) && (
              <span className="font-mono text-[10px] text-[#d9b664] shrink-0">
                [{getOptionRollRangeHint(optRight)}]
              </span>
            )}
            <ChevronRight size={15} className="text-[#d9b664] shrink-0" />
          </button>
        </MotionDiv>
      )}

      {/* BOTTOM-LEFT: MINIMALIST ENCOUNTER / EXPLANATION CARD */}
      <MotionDiv
        initial={{ opacity: 0, y: 18 }}
        animate={isExiting ? { opacity: 0, y: 12 } : { opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        className="absolute bottom-3 left-3 right-3 sm:right-auto sm:left-4 sm:bottom-4 z-30 sm:w-[400px] md:w-[450px] pointer-events-auto"
      >
        <div className="rounded-xl border border-white/12 bg-[#111316]/92 p-3 sm:p-4 shadow-xl">
          {/* Header Row */}
          <div className="flex items-baseline justify-between gap-2 pb-1.5 mb-2 border-b border-white/[0.08]">
            <span className="font-serif font-semibold text-xs sm:text-base text-stone-100 truncate">
              {isQuestStarter ? `Quest: ${agent.name}` : agent.name}
            </span>
            <span className="font-mono text-[10px] sm:text-[11px] text-stone-400 shrink-0 tabular-nums">
              {isResourceStation ? 'Resource Station' : !isFacility ? `Lv.${agent.level}` : 'Landmark'}
              {deckPositionLabel ? ` · ${deckPositionLabel}` : ''}
            </span>
          </div>

          {/* Encounter Prose */}
          <p className="text-[11px] sm:text-sm text-stone-300 leading-relaxed line-clamp-3 sm:line-clamp-none">
            {event.description}
          </p>

          {/* Compact Option Buttons */}
          <div className="mt-2.5 pt-2 border-t border-white/[0.08] flex flex-wrap items-center gap-1.5">
            {event.options.slice(0, 4).map((opt, idx) => {
              const dir: 'LEFT' | 'RIGHT' | 'UP' | 'DOWN' =
                idx === 0 ? 'LEFT' : idx === 1 ? 'RIGHT' : idx === 2 ? 'UP' : 'DOWN';
              const arrow =
                dir === 'LEFT' ? '←' : dir === 'RIGHT' ? '→' : dir === 'UP' ? '↑' : '↓';
              const rollHint = getOptionRollRangeHint(opt);
              return (
                <button
                  key={opt.id || idx}
                  type="button"
                  onClick={() => triggerChoice(opt, dir)}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#191d22] hover:bg-[#22272e] text-stone-200 hover:text-[#d9b664] border border-white/10 text-[11px] sm:text-xs font-medium transition-colors cursor-pointer active:scale-95 whitespace-nowrap"
                >
                  <span>
                    {arrow} {cleanArrowLabel(opt)}
                  </span>
                  {rollHint && (
                    <span className="inline-flex items-center gap-0.5 font-mono text-[10px] text-[#d9b664] ml-0.5">
                      <Dices size={10} />
                      {rollHint}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </MotionDiv>
    </div>
  );
};
