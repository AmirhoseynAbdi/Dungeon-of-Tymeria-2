import React, { useState, useEffect, useCallback } from 'react';
import { motion, useMotionValue, useTransform } from 'framer-motion';
import { Agent, EventOption, GameEvent, WorldNode } from '../types';
import { assetService, BiomeType } from '../services/assetService';
import { hapticService } from '../services/hapticService';
import { audioService } from '../services/audioService';
import { Heart, Shield, Coins } from 'lucide-react';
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

  // 3D Perspective & Multi-Plane Parallax Transforms
  const bgX = useTransform(x, [-320, 320], [20, -20]);
  const bgY = useTransform(y, [-240, 240], [14, -14]);
  const bgRotateY = useTransform(x, [-320, 320], [-5, 5]);
  const bgRotateX = useTransform(y, [-240, 240], [4, -4]);
  const bgScale = useTransform(x, [-320, 0, 320], [1.06, 1.03, 1.06]);

  const charRotateZ = useTransform(x, [-280, 280], [-7, 7]);
  const charRotateY = useTransform(x, [-280, 280], [15, -15]);
  const charRotateX = useTransform(y, [-220, 220], [-10, 10]);
  const charScale = useTransform(x, [-280, 0, 280], [1.05, 1, 1.05]);
  const shadowX = useTransform(x, [-280, 280], [-180, 180]);

  const leftArrowOpacity = useTransform(x, [-180, -25, 0, 120], [1, 0.95, 0.85, 0.45]);
  const leftArrowScale = useTransform(x, [-180, 0, 180], [1.12, 1, 0.94]);
  const rightArrowOpacity = useTransform(x, [-120, 0, 25, 180], [0.45, 0.85, 0.95, 1]);
  const rightArrowScale = useTransform(x, [-180, 0, 180], [0.94, 1, 1.12]);
  const upArrowOpacity = useTransform(y, [-160, -25, 0, 100], [1, 0.95, 0.85, 0.45]);
  const upArrowScale = useTransform(y, [-160, 0, 160], [1.12, 1, 0.94]);
  const downArrowOpacity = useTransform(y, [-100, 0, 25, 160], [0.45, 0.85, 0.95, 1]);
  const downArrowScale = useTransform(y, [-160, 0, 160], [0.94, 1, 1.12]);

  const [isExiting, setIsExiting] = useState(false);
  const [exitTarget, setExitTarget] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  const optLeft = event.options[0];
  const optRight = event.options[1] || event.options[0];
  const optUp = event.options[2];
  const optDown = event.options[3];

  useEffect(() => {
    x.set(0);
    y.set(0);
    setIsExiting(false);
    setExitTarget({ x: 0, y: 0 });
  }, [event.id, agent.id, x, y]);

  const triggerChoice = useCallback(
    (option: EventOption | undefined, dir: 'LEFT' | 'RIGHT' | 'UP' | 'DOWN') => {
      if (!option || isExiting) return;
      setIsExiting(true);
      hapticService.impactMedium();
      audioService.playUiSound('click');

      const targetX = dir === 'LEFT' ? -420 : dir === 'RIGHT' ? 420 : 0;
      const targetY = dir === 'UP' ? -360 : dir === 'DOWN' ? 360 : 0;
      setExitTarget({ x: targetX, y: targetY });
      x.set(targetX);
      y.set(targetY);

      setTimeout(() => {
        onAction(option);
      }, 180);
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
  const isFacility = ['TEMPLE', 'MINE', 'FARM', 'TOWER'].includes(agent.role);
  const avatarUrl = assetService.getAvatarUrl(agent.icon);
  const biome = assetService.resolveBiome(
    `${location.backgroundImage || ''} ${location.name || ''} ${location.type || ''}`
  );
  const dialogueLine = getDialogueQuote(event, agent, biome);

  const cleanArrowLabel = (opt?: EventOption) => {
    if (!opt) return '';
    return opt.label.replace(/\s*\([A-Z]{3}\)\s*/g, '').trim();
  };

  return (
    <div
      className="relative w-full h-full overflow-hidden select-none flex flex-col justify-between bg-[#060908]"
      style={{ perspective: '1200px' }}
    >
      {/* =====================================================================
          LAYER 1: 2.5D POP-UP BOOK / 2D DARK CARTOON MULTI-PLANE BIOME STAGE
      ===================================================================== */}
      <PopupBiomeStage
        biome={biome}
        backgroundImage={location.backgroundImage}
        locationName={location.name}
        dragX={x}
        dragY={y}
      />

      {/* =====================================================================
          LAYER 2: CENTER CREATURE / NPC + SPEECH BUBBLE + WEATHERED UP/DOWN ARROWS
      ===================================================================== */}
      <MotionDiv
        drag={mode !== 'button' && !isExiting}
        dragConstraints={{ left: 0, right: 0, top: 0, bottom: 0 }}
        dragElastic={0.85}
        onDragEnd={handleDragEnd}
        animate={isExiting ? { x: exitTarget.x, y: exitTarget.y, opacity: 0 } : { opacity: 1 }}
        transition={{ duration: 0.18 }}
        style={{
          x,
          y,
          rotateZ: charRotateZ,
          rotateY: charRotateY,
          rotateX: charRotateX,
          scale: charScale,
          zIndex: 25,
        }}
        className="relative flex-1 min-h-0 flex flex-col items-center justify-center cursor-grab active:cursor-grabbing px-3 pt-14 sm:pt-4 pb-36 sm:pb-20"
      >
        {/* Ground Shadow Cast on the Clearing Terrace */}
        <MotionDiv
          style={{ x: shadowX }}
          className="absolute bottom-[25%] w-48 sm:w-80 h-10 sm:h-12 rounded-full bg-black/75 blur-xl pointer-events-none"
        />

        {/* WEATHERED UP ARROW (Option #3 — Above Character) */}
        {optUp && (
          <MotionDiv
            style={{ opacity: upArrowOpacity, scale: upArrowScale }}
            className="mb-1 sm:mb-2 flex flex-col items-center pointer-events-auto z-30"
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                triggerChoice(optUp, 'UP');
              }}
              className="group flex flex-col items-center active:scale-95 transition-transform"
              title={`Swipe Up: ${optUp.label}`}
            >
              <span className="mb-0.5 sm:mb-1 px-2 sm:px-2.5 py-0.5 rounded bg-[#2b261f]/90 border border-[#756a56] font-serif font-bold text-[10px] sm:text-xs text-[#f2dfc1] shadow-lg group-hover:border-[#e0bc6b] group-hover:text-white">
                ↑ {cleanArrowLabel(optUp)}
              </span>
              <svg
                viewBox="0 0 80 120"
                className="w-8 h-11 sm:w-12 sm:h-16 drop-shadow-[0_6px_12px_rgba(0,0,0,0.9)]"
              >
                <defs>
                  <linearGradient id="weatheredUp" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor="#9c9178" stopOpacity="0.92" />
                    <stop offset="65%" stopColor="#6e6552" stopOpacity="0.82" />
                    <stop offset="100%" stopColor="#3d382e" stopOpacity="0.18" />
                  </linearGradient>
                </defs>
                <polygon
                  points="40,4 74,46 53,46 53,114 27,114 27,46 6,46"
                  fill="url(#weatheredUp)"
                  stroke="#262119"
                  strokeWidth="3"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
          </MotionDiv>
        )}

        {/* Standing Character / Creature Figure + Speech Bubble ("Dialogue box") */}
        <div className="relative flex flex-col items-center">
          {/* Mobile Speech Bubble (compact, above character) */}
          <div className="sm:hidden mb-1 max-w-[220px] z-30 pointer-events-none">
            <div
              className="px-3 py-1.5 rounded-[22px] border-2 border-[#1c1712] shadow-lg text-center"
              style={{
                background:
                  'radial-gradient(circle at 45% 40%, #d8cbb3 0%, #bfb095 68%, #9e8e74 100%)',
              }}
            >
              <p className="font-serif font-bold text-[11px] text-[#14110d] leading-tight line-clamp-2">
                {dialogueLine}
              </p>
            </div>
          </div>

          {/* Desktop Hand-Drawn Parchment Speech Bubble to Upper-Right of Character */}
          <div className="hidden sm:block absolute -top-6 left-[72%] w-60 md:w-72 z-30 pointer-events-none">
            <div className="relative">
              <div
                className="px-5 py-3.5 rounded-[46%_54%_48%_52%/44%_48%_52%_56%] border-[3px] border-[#1c1712] shadow-[0_10px_24px_rgba(0,0,0,0.88)] text-center"
                style={{
                  background:
                    'radial-gradient(circle at 45% 40%, #d8cbb3 0%, #bfb095 68%, #9e8e74 100%)',
                }}
              >
                <p className="font-serif font-bold text-sm md:text-base text-[#14110d] leading-snug tracking-tight">
                  {dialogueLine}
                </p>
              </div>
              <svg
                viewBox="0 0 50 40"
                className="w-10 h-8 -mt-2 ml-3 drop-shadow-[0_4px_6px_rgba(0,0,0,0.8)]"
              >
                <path
                  d="M 18,0 Q 14,22 2,36 Q 26,28 36,4 Z"
                  fill="#a8987d"
                  stroke="#1c1712"
                  strokeWidth="3"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
          </div>

          {/* Feathered Character Figure Standing on the Clearing Terrace */}
          <div
            className="relative w-40 h-40 sm:w-64 sm:h-64 md:w-72 md:h-72 flex items-center justify-center transition-transform duration-300"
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

          {/* Compact Stone Vitals Plaque at Base of Figure */}
          {!isFacility && (
            <div className="-mt-2.5 sm:-mt-3 relative z-10 flex items-center gap-2.5 sm:gap-3 bg-[#24211d]/90 px-2.5 sm:px-3 py-0.5 rounded border border-[#6b6253] text-[10px] sm:text-xs font-mono shadow-xl">
              <span className="flex items-center gap-1 text-red-400" title="Hit Points">
                <Heart size={10} className="fill-red-500/40" />
                {agent.stats.hp}
              </span>
              <span className="flex items-center gap-1 text-sky-300" title="Armor Class">
                <Shield size={10} />
                {agent.stats.ac}
              </span>
              {agent.gold > 0 && (
                <span className="flex items-center gap-1 text-amber-300" title="Gold">
                  <Coins size={10} />
                  {agent.gold}
                </span>
              )}
            </div>
          )}
        </div>

        {/* WEATHERED DOWN ARROW (Option #4 — Below Character) */}
        {optDown && (
          <MotionDiv
            style={{ opacity: downArrowOpacity, scale: downArrowScale }}
            className="mt-1 sm:mt-2 flex flex-col items-center pointer-events-auto z-30"
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                triggerChoice(optDown, 'DOWN');
              }}
              className="group flex flex-col items-center active:scale-95 transition-transform"
              title={`Swipe Down: ${optDown.label}`}
            >
              <svg
                viewBox="0 0 80 95"
                className="w-8 h-9 sm:w-12 sm:h-14 drop-shadow-[0_6px_12px_rgba(0,0,0,0.9)]"
              >
                <defs>
                  <linearGradient id="weatheredDown" x1="0%" y1="100%" x2="0%" y2="0%">
                    <stop offset="0%" stopColor="#9c9178" stopOpacity="0.92" />
                    <stop offset="65%" stopColor="#6e6552" stopOpacity="0.82" />
                    <stop offset="100%" stopColor="#3d382e" stopOpacity="0.18" />
                  </linearGradient>
                </defs>
                <polygon
                  points="40,91 74,49 53,49 53,4 27,4 27,49 6,49"
                  fill="url(#weatheredDown)"
                  stroke="#262119"
                  strokeWidth="3"
                  strokeLinejoin="round"
                />
              </svg>
              <span className="-mt-1 px-2 sm:px-2.5 py-0.5 rounded bg-[#2b261f]/90 border border-[#756a56] font-serif font-bold text-[10px] sm:text-xs text-[#f2dfc1] shadow-lg group-hover:border-[#e0bc6b] group-hover:text-white">
                ↓ {cleanArrowLabel(optDown)}
              </span>
            </button>
          </MotionDiv>
        )}
      </MotionDiv>

      {/* =====================================================================
          LAYER 3: WEATHERED LEFT & RIGHT CARVED DIRECTIONAL ARROWS
      ===================================================================== */}
      {optLeft && (
        <MotionDiv
          style={{ opacity: leftArrowOpacity, scale: leftArrowScale }}
          className="absolute left-1.5 sm:left-16 md:left-24 top-[42%] -translate-y-1/2 z-30 pointer-events-auto"
        >
          <button
            type="button"
            onClick={() => triggerChoice(optLeft, 'LEFT')}
            className="group flex flex-col items-start active:scale-95 transition-transform"
            title={`Swipe Left: ${optLeft.label}`}
          >
            <svg
              viewBox="0 0 150 76"
              className="w-20 sm:w-36 md:w-40 h-auto drop-shadow-[0_6px_14px_rgba(0,0,0,0.9)]"
            >
              <defs>
                <linearGradient id="weatheredLeft" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#9c9178" stopOpacity="0.92" />
                  <stop offset="65%" stopColor="#6e6552" stopOpacity="0.8" />
                  <stop offset="100%" stopColor="#3d382e" stopOpacity="0.15" />
                </linearGradient>
              </defs>
              <polygon
                points="4,38 52,6 52,24 146,24 146,52 52,52 52,70"
                fill="url(#weatheredLeft)"
                stroke="#262119"
                strokeWidth="3"
                strokeLinejoin="round"
              />
            </svg>
            <span className="-mt-1 ml-0.5 sm:ml-2 px-1.5 sm:px-2.5 py-0.5 rounded bg-[#2b261f]/90 border border-[#756a56] font-serif font-bold text-[9px] sm:text-xs text-[#f2dfc1] shadow-lg group-hover:border-[#e0bc6b] group-hover:text-white max-w-[100px] sm:max-w-[180px] text-left leading-tight">
              ← {cleanArrowLabel(optLeft)}
            </span>
          </button>
        </MotionDiv>
      )}

      {optRight && (
        <MotionDiv
          style={{ opacity: rightArrowOpacity, scale: rightArrowScale }}
          className="absolute right-1.5 sm:right-48 md:right-56 top-[42%] -translate-y-1/2 z-30 pointer-events-auto"
        >
          <button
            type="button"
            onClick={() => triggerChoice(optRight, 'RIGHT')}
            className="group flex flex-col items-end active:scale-95 transition-transform"
            title={`Swipe Right: ${optRight.label}`}
          >
            <svg
              viewBox="0 0 150 76"
              className="w-20 sm:w-36 md:w-40 h-auto drop-shadow-[0_6px_14px_rgba(0,0,0,0.9)]"
            >
              <defs>
                <linearGradient id="weatheredRight" x1="100%" y1="0%" x2="0%" y2="0%">
                  <stop offset="0%" stopColor="#9c9178" stopOpacity="0.92" />
                  <stop offset="65%" stopColor="#6e6552" stopOpacity="0.8" />
                  <stop offset="100%" stopColor="#3d382e" stopOpacity="0.15" />
                </linearGradient>
              </defs>
              <polygon
                points="146,38 98,6 98,24 4,24 4,52 98,52 98,70"
                fill="url(#weatheredRight)"
                stroke="#262119"
                strokeWidth="3"
                strokeLinejoin="round"
              />
            </svg>
            <span className="-mt-1 mr-0.5 sm:mr-2 px-1.5 sm:px-2.5 py-0.5 rounded bg-[#2b261f]/90 border border-[#756a56] font-serif font-bold text-[9px] sm:text-xs text-[#f2dfc1] shadow-lg group-hover:border-[#e0bc6b] group-hover:text-white max-w-[100px] sm:max-w-[180px] text-right leading-tight">
              {cleanArrowLabel(optRight)} →
            </span>
          </button>
        </MotionDiv>
      )}

      {/* =====================================================================
          LAYER 4: BOTTOM-LEFT CHISELED STONE "EXPLANATION BOX" TABLET
          (Positioned on the bottom-left where there is open clearing space!)
      ===================================================================== */}
      <div className="absolute bottom-2 left-2 right-[122px] sm:right-auto sm:left-3.5 sm:bottom-3.5 z-30 sm:w-[400px] md:w-[460px] pointer-events-auto">
        <div
          className="rounded-[4px] border-[3px] sm:border-[4px] border-[#595349] p-2.5 sm:p-4 shadow-[0_14px_36px_rgba(0,0,0,0.95),inset_0_0_0_2px_#24211c]"
          style={{
            background:
              'linear-gradient(180deg, #b8aa92 0%, #9e9079 58%, #7a6e5b 100%)',
          }}
        >
          {/* Header Row inside Explanation Box */}
          <div className="flex items-center justify-between border-b border-[#3b352c]/70 pb-1 mb-1.5 sm:mb-2">
            <span className="font-serif font-bold text-[11px] sm:text-sm text-[#17130f] tracking-wide truncate">
              {isQuestStarter ? `★ Quest: ${agent.name}` : agent.name}
            </span>
            <span className="font-serif text-[10px] sm:text-[11px] text-[#2b241c] font-semibold shrink-0 ml-1">
              {!isFacility ? `Lv.${agent.level}` : 'Landmark'}{' '}
              {deckPositionLabel ? `· [${deckPositionLabel}]` : ''}
            </span>
          </div>

          {/* Explanation / Narrative Body */}
          <p className="font-serif text-[11px] sm:text-[15px] text-[#120f0b] leading-snug line-clamp-3 sm:line-clamp-none">
            {event.description}
          </p>

          {/* Interactive Directional Options inside Explanation Box */}
          <div className="mt-2 pt-1.5 sm:pt-2 border-t border-[#3b352c]/50 flex flex-wrap items-center gap-1 sm:gap-1.5">
            {event.options.slice(0, 4).map((opt, idx) => {
              const dir: 'LEFT' | 'RIGHT' | 'UP' | 'DOWN' =
                idx === 0 ? 'LEFT' : idx === 1 ? 'RIGHT' : idx === 2 ? 'UP' : 'DOWN';
              const arrow =
                dir === 'LEFT' ? '←' : dir === 'RIGHT' ? '→' : dir === 'UP' ? '↑' : '↓';
              return (
                <button
                  key={opt.id || idx}
                  type="button"
                  onClick={() => triggerChoice(opt, dir)}
                  className="px-1.5 sm:px-2 py-0.5 rounded bg-[#2b251e]/85 hover:bg-[#1a1612] text-[#f0dec0] hover:text-[#ffd97d] border border-[#5e5243] font-serif font-bold text-[10px] sm:text-xs transition-colors cursor-pointer active:scale-95"
                >
                  {arrow} {cleanArrowLabel(opt)}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
