import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, useMotionValue, useTransform, animate, type AnimationPlaybackControls } from 'framer-motion';
import {
  ActiveQuestProgress,
  QuestDefinition,
  QuestStepOption,
} from '../types';
import { assetService, BiomeType } from '../services/assetService';
import {
  getVisibleStepOptions,
  resolveCurrentQuestStep,
} from '../services/questService';
import {
  evaluateCardSwipe,
  SwipeDirection,
  TAP_MAX_DISTANCE_PX,
} from '../services/cardSwipeRules';
import { buildVisibleQuestActionItems } from '../services/hubNavigationService';
import { audioService } from '../services/audioService';
import { hapticService } from '../services/hapticService';
import { PopupBiomeStage } from './PopupBiomeStage';
import {
  Compass,
  User,
  MapPin,
  ScrollText,
  Sparkles,
  CheckCircle2,
  PauseCircle,
  Trophy,
  Coins,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  Dices,
  RotateCw,
  Route,
  Swords,
} from 'lucide-react';

interface QuestTheaterModalProps {
  quest: QuestDefinition | null;
  progress: ActiveQuestProgress | null;
  isCombatOpen: boolean;
  isOverlayBlocked?: boolean;
  onSelectOption: (questId: string, option: QuestStepOption) => void;
  onPauseTheater: () => void;
}

const MotionDiv = motion.div as any;

export const QuestTheaterModal: React.FC<QuestTheaterModalProps> = ({
  quest,
  progress,
  isCombatOpen,
  isOverlayBlocked = false,
  onSelectOption,
  onPauseTheater,
}) => {
  const [selectedLabel, setSelectedLabel] = useState<string | null>(null);
  const [isFlipped, setIsFlipped] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isExiting, setIsExiting] = useState(false);
  const [activeDragDir, setActiveDragDir] = useState<SwipeDirection | null>(null);
  const [isCommitReady, setIsCommitReady] = useState(false);
  const [revealOpacity, setRevealOpacity] = useState(0);

  const isCompleted = Boolean(progress?.isCompleted);
  const { step: currentStep, stepIndex: safeIndex } = useMemo(() => {
    if (!quest) return { step: null, stepIndex: 0 };
    return resolveCurrentQuestStep(quest, progress || undefined);
  }, [quest, progress]);

  const visibleOptions = useMemo(() => {
    if (!currentStep) return [];
    return getVisibleStepOptions(currentStep, progress || undefined);
  }, [currentStep, progress]);

  const actionItems = useMemo(
    () => buildVisibleQuestActionItems(visibleOptions),
    [visibleOptions]
  );

  const optionByDir = useMemo<Record<SwipeDirection, QuestStepOption | undefined>>(() => {
    const map: Record<SwipeDirection, QuestStepOption | undefined> = {
      LEFT: undefined,
      RIGHT: undefined,
      UP: undefined,
      DOWN: undefined,
    };
    actionItems.forEach((item) => {
      map[item.direction] = item.option;
    });
    return map;
  }, [actionItems]);

  const availableDirections = useMemo(
    () => ({
      LEFT: Boolean(optionByDir.LEFT),
      RIGHT: Boolean(optionByDir.RIGHT),
      UP: Boolean(optionByDir.UP),
      DOWN: Boolean(optionByDir.DOWN),
    }),
    [optionByDir]
  );

  // Motion values mirroring CardTransition.tsx
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const rotate = useTransform(x, [-220, 220], [-14, 14]);
  const revealOpacityMV = useMotionValue(0);
  const overlayY = useTransform(revealOpacityMV, [0, 1], [-8, 0]);
  const indicatorScale = useTransform(revealOpacityMV, [0, 1], [0.92, 1]);

  const cardRef = useRef<HTMLDivElement>(null);
  const dragSessionRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    currentDx: number;
    currentDy: number;
    moved: boolean;
  } | null>(null);
  const lastPreviewDirRef = useRef<SwipeDirection | null>(null);
  const lastCommitReadyRef = useRef(false);
  const lastStepKeyRef = useRef<string>('');
  const commitTimeoutRef = useRef<number | null>(null);
  const animXRef = useRef<AnimationPlaybackControls | null>(null);
  const animYRef = useRef<AnimationPlaybackControls | null>(null);
  const animRevealRef = useRef<AnimationPlaybackControls | null>(null);

  const stepKey = `${quest?.id || ''}_${currentStep?.id || safeIndex}`;

  const stopAllAnimations = useCallback(() => {
    animXRef.current?.stop();
    animYRef.current?.stop();
    animRevealRef.current?.stop();
    animXRef.current = null;
    animYRef.current = null;
    animRevealRef.current = null;
  }, []);

  const clearCommitTimeout = useCallback(() => {
    if (commitTimeoutRef.current !== null) {
      window.clearTimeout(commitTimeoutRef.current);
      commitTimeoutRef.current = null;
    }
  }, []);

  const resetVisuals = useCallback(() => {
    clearCommitTimeout();
    stopAllAnimations();
    x.set(0);
    y.set(0);
    revealOpacityMV.set(0);
    setIsDragging(false);
    setIsExiting(false);
    setActiveDragDir(null);
    setIsCommitReady(false);
    setRevealOpacity(0);
    setSelectedLabel(null);
    dragSessionRef.current = null;
    lastPreviewDirRef.current = null;
    lastCommitReadyRef.current = false;
  }, [x, y, revealOpacityMV, clearCommitTimeout, stopAllAnimations]);

  useEffect(() => {
    if (stepKey !== lastStepKeyRef.current) {
      lastStepKeyRef.current = stepKey;
      setIsFlipped(false);
      resetVisuals();
    }
  }, [stepKey, resetVisuals]);

  useEffect(() => {
    if (isOverlayBlocked) {
      stopAllAnimations();
      x.set(0);
      y.set(0);
      revealOpacityMV.set(0);
      setIsDragging(false);
      setActiveDragDir(null);
      setIsCommitReady(false);
      setRevealOpacity(0);
      dragSessionRef.current = null;
    } else if (!isExiting) {
      stopAllAnimations();
      x.set(0);
      y.set(0);
    }
  }, [isOverlayBlocked, isExiting, x, y, revealOpacityMV, stopAllAnimations]);

  useEffect(() => {
    return () => {
      clearCommitTimeout();
      stopAllAnimations();
    };
  }, [clearCommitTimeout, stopAllAnimations]);

  const commitOption = useCallback(
    (option: QuestStepOption, direction?: SwipeDirection) => {
      if (!quest || isExiting || isOverlayBlocked) return;
      clearCommitTimeout();
      stopAllAnimations();
      audioService.playUiSound('click');
      hapticService.impactMedium();
      setSelectedLabel(option.label);
      setIsExiting(true);
      setIsDragging(false);
      revealOpacityMV.set(0);
      setActiveDragDir(null);
      setIsCommitReady(false);
      setRevealOpacity(0);

      const exitX = direction === 'LEFT' ? -420 : direction === 'RIGHT' ? 420 : 0;
      const exitY = direction === 'UP' ? -320 : direction === 'DOWN' ? 320 : 0;

      if (direction) {
        animXRef.current = animate(x, exitX, { duration: 0.16, ease: 'easeOut' });
        animYRef.current = animate(y, exitY, { duration: 0.16, ease: 'easeOut' });
      }

      commitTimeoutRef.current = window.setTimeout(() => {
        commitTimeoutRef.current = null;
        stopAllAnimations();
        x.set(0);
        y.set(0);
        setIsExiting(false);
        setSelectedLabel(null);
        dragSessionRef.current = null;
        onSelectOption(quest.id, option);
      }, direction ? 185 : 110);
    },
    [
      quest,
      isExiting,
      isOverlayBlocked,
      onSelectOption,
      revealOpacityMV,
      x,
      y,
      clearCommitTimeout,
      stopAllAnimations,
    ]
  );

  const springBack = useCallback(() => {
    stopAllAnimations();
    dragSessionRef.current = null;
    lastPreviewDirRef.current = null;
    lastCommitReadyRef.current = false;
    setIsDragging(false);
    setActiveDragDir(null);
    setIsCommitReady(false);
    setRevealOpacity(0);
    animRevealRef.current = animate(revealOpacityMV, 0, { duration: 0.14 });
    animXRef.current = animate(x, 0, { type: 'spring', stiffness: 460, damping: 32 });
    animYRef.current = animate(y, 0, { type: 'spring', stiffness: 460, damping: 32 });
  }, [x, y, revealOpacityMV, stopAllAnimations]);

  // Pointer drag handlers matching CardTransition.tsx
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isExiting || isCompleted || isOverlayBlocked) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('button')) return;

    dragSessionRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      currentDx: 0,
      currentDy: 0,
      moved: false,
    };
    setIsDragging(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic pointer capture error
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const session = dragSessionRef.current;
    if (!session || session.pointerId !== e.pointerId || isExiting) return;

    const dx = e.clientX - session.startX;
    const dy = e.clientY - session.startY;
    session.currentDx = dx;
    session.currentDy = dy;

    if (Math.hypot(dx, dy) >= TAP_MAX_DISTANCE_PX) {
      session.moved = true;
    }

    x.set(dx);
    y.set(dy);

    const evalRes = evaluateCardSwipe(dx, dy, availableDirections, true);
    revealOpacityMV.set(evalRes.revealOpacity);
    setRevealOpacity(evalRes.revealOpacity);
    setActiveDragDir(evalRes.previewDir);
    setIsCommitReady(evalRes.isCommitReady);

    if (evalRes.previewDir && evalRes.previewDir !== lastPreviewDirRef.current) {
      hapticService.impactLight();
      lastPreviewDirRef.current = evalRes.previewDir;
    }
    if (evalRes.isCommitReady && !lastCommitReadyRef.current) {
      hapticService.impactMedium();
      lastCommitReadyRef.current = true;
    } else if (!evalRes.isCommitReady) {
      lastCommitReadyRef.current = false;
    }
  };

  const finishPointerDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const session = dragSessionRef.current;
    if (!session || session.pointerId !== e.pointerId) return;

    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }

    const { currentDx, currentDy, moved } = session;
    const evalRes = evaluateCardSwipe(currentDx, currentDy, availableDirections, true);

    if (!moved && evalRes.isTap) {
      springBack();
      audioService.playUiSound('click');
      setIsFlipped((prev) => !prev);
      return;
    }

    if (evalRes.commitDir && optionByDir[evalRes.commitDir]) {
      commitOption(optionByDir[evalRes.commitDir]!, evalRes.commitDir);
      return;
    }

    springBack();
  };

  // Keyboard shortcuts matching main gameplay (Arrows/WASD/Space/Escape)
  useEffect(() => {
    if (!quest || isCombatOpen || isOverlayBlocked) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'Escape') {
        e.preventDefault();
        onPauseTheater();
        return;
      }
      if (isCompleted || isExiting) return;

      if (e.key === ' ' || e.key.toLowerCase() === 'f') {
        e.preventDefault();
        audioService.playUiSound('click');
        setIsFlipped((prev) => !prev);
        return;
      }

      const key = e.key.toLowerCase();
      if ((key === 'arrowleft' || key === 'a') && optionByDir.LEFT) {
        e.preventDefault();
        commitOption(optionByDir.LEFT, 'LEFT');
      } else if ((key === 'arrowright' || key === 'd') && optionByDir.RIGHT) {
        e.preventDefault();
        commitOption(optionByDir.RIGHT, 'RIGHT');
      } else if ((key === 'arrowup' || key === 'w') && optionByDir.UP) {
        e.preventDefault();
        commitOption(optionByDir.UP, 'UP');
      } else if ((key === 'arrowdown' || key === 's') && optionByDir.DOWN) {
        e.preventDefault();
        commitOption(optionByDir.DOWN, 'DOWN');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [quest, isCombatOpen, isOverlayBlocked, isCompleted, isExiting, optionByDir, commitOption, onPauseTheater]);

  if (!quest || !progress || isCombatOpen) return null;

  const activeSwipeOption = activeDragDir ? optionByDir[activeDragDir] : undefined;

  const stepBiome: BiomeType = (() => {
    if (currentStep?.backgroundImage) {
      return assetService.resolveBiome(currentStep.backgroundImage);
    }
    const text = `${currentStep?.title || ''} ${currentStep?.targetName || ''} ${currentStep?.description || ''}`.toLowerCase();
    if (text.includes('estate') || text.includes('manor') || text.includes('courtyard') || text.includes('citadel') || text.includes('vault')) {
      return 'city';
    }
    if (text.includes('homestead') || text.includes('wagon') || text.includes('cart') || text.includes('mill') || text.includes('market') || text.includes('wharf') || text.includes('broker')) {
      return 'town';
    }
    if (text.includes('ford') || text.includes('river') || text.includes('mire') || text.includes('reeds') || text.includes('swamp')) {
      return 'swamp';
    }
    if (text.includes('cellar') || text.includes('cages') || text.includes('warden') || text.includes('crypt') || text.includes('dungeon')) {
      return 'dungeon';
    }
    if (text.includes('desert') || text.includes('dunes') || text.includes('oasis')) {
      return 'desert';
    }
    if (text.includes('bridge') || text.includes('bluff') || text.includes('ridge') || text.includes('mountain')) {
      return 'mountain';
    }
    return 'forest';
  })();

  const toneOverlayAccent = (opt?: QuestStepOption) => {
    if (!opt) return 'border-[#dfb563]/65 text-[#f4ead5]';
    if (opt.combatEnemyId) return 'border-[#cf564e]/75 text-[#f4c0bc]';
    if (opt.branchTag || opt.pathLabel) return 'border-[#dfb563]/80 text-[#f5dfb0]';
    if (opt.isCheck) return 'border-[#c59be8]/70 text-[#e7d4f8]';
    return 'border-[#e8ce9e]/45 text-[#f4ead5]';
  };

  const renderDirectionArrow = (dir: SwipeDirection, size = 14) => {
    if (dir === 'LEFT') return <ChevronLeft size={size} className="shrink-0" />;
    if (dir === 'RIGHT') return <ChevronRight size={size} className="shrink-0" />;
    if (dir === 'UP') return <ChevronUp size={size} className="shrink-0" />;
    return <ChevronDown size={size} className="shrink-0" />;
  };

  const edgeIndicatorPositionClass = (dir: SwipeDirection) => {
    if (dir === 'LEFT') return 'left-6 top-1/2 -translate-y-1/2';
    if (dir === 'RIGHT') return 'right-6 top-1/2 -translate-y-1/2';
    if (dir === 'UP') return 'top-24 left-1/2 -translate-x-1/2';
    return 'bottom-28 left-1/2 -translate-x-1/2';
  };

  const getActionButtonStyle = (tone: string, isHighlighted: boolean) => {
    if (isHighlighted) {
      return 'bg-[#dfb563] text-[#120f0c] border-[#dfb563] shadow-[0_0_18px_rgba(223,181,99,0.35)]';
    }
    switch (tone) {
      case 'combat':
        return 'bg-[#2a1715]/95 hover:bg-[#381d1a] text-[#f4c0bc] border-[#cf564e]/45';
      case 'quest':
        return 'bg-[#281f13]/95 hover:bg-[#342817] text-[#f3d48c] border-[#dfb563]/45';
      case 'story':
        return 'bg-[#231929]/95 hover:bg-[#2f2137] text-[#e1c6f5] border-[#c59be8]/40';
      case 'leave':
        return 'bg-[#1b1612]/95 hover:bg-[#241d17] text-[#b6a68d] border-[#e8ce9e]/18';
      default:
        return 'bg-[#1f1914]/95 hover:bg-[#2a221b] text-[#f4ead5] border-[#e8ce9e]/22';
    }
  };

  return (
    <div
      data-testid="quest-theater-modal"
      className="fixed inset-0 z-[90] bg-[#120f0c] flex flex-col overflow-hidden select-none"
    >
      {/* Dynamic Biome Stage Background */}
      <PopupBiomeStage
        biome={stepBiome}
        backgroundImage={currentStep?.backgroundImage || `bg_${stepBiome}.jpg`}
        locationName={currentStep?.targetName || quest.title}
        dragX={x}
        dragY={y}
      />
      <div className="absolute inset-0 z-10 bg-gradient-to-b from-[#120f0c]/80 via-[#120f0c]/22 to-[#120f0c]/94 pointer-events-none" />

      {/* TOP COMPACT QUEST HEADER BAR (Zero step counters — pure objective focus) */}
      <div className="relative z-30 px-3 sm:px-6 pt-3 pb-2 shrink-0">
        <div className="max-w-2xl mx-auto rounded-2xl bg-[#1b1612]/92 border border-[#e8ce9e]/18 backdrop-blur-md px-3.5 sm:px-4 py-2.5 shadow-xl">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-[#241d17] border border-[#dfb563]/35 flex items-center justify-center shrink-0">
                <ScrollText size={15} className="text-[#dfb563]" />
              </div>
              <div className="min-w-0">
                <div className="text-[10px] font-semibold uppercase tracking-widest text-[#dfb563] truncate">
                  Quest Scene{progress.activePathLabel ? ` · ${progress.activePathLabel}` : ''}
                </div>
                <h2 className="text-sm sm:text-base font-serif font-semibold text-[#f4ead5] truncate leading-tight">
                  {quest.title}
                </h2>
              </div>
            </div>

            <button
              type="button"
              data-testid="quest-theater-pause-btn"
              onClick={onPauseTheater}
              className="min-h-[36px] flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#241d17] hover:bg-[#2d241c] text-[#f4ead5] border border-[#e8ce9e]/18 text-xs font-medium transition-colors shrink-0 cursor-pointer whitespace-nowrap"
            >
              <PauseCircle size={14} className="text-[#dfb563]" />
              <span>{isCompleted ? 'Close' : 'Pause'}</span>
            </button>
          </div>

          {!isCompleted && currentStep && (
            <div className="mt-1.5 pt-1.5 border-t border-[#e8ce9e]/12 flex items-center justify-between gap-3 text-[11px]">
              <div className="flex items-center gap-1.5 text-[#e6dac3] min-w-0">
                <Compass size={12} className="text-[#dfb563] shrink-0" />
                <span className="truncate">{currentStep.objective}</span>
              </div>
              <span className="hidden sm:inline-flex items-center gap-1 text-[#b6a68d] shrink-0">
                {currentStep.interactionType === 'NPC' ? <User size={11} /> : <MapPin size={11} />}
                <span>{currentStep.targetName}</span>
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Brief Transition Feedback Banner right after releasing a swipe */}
      {selectedLabel && (
        <MotionDiv
          initial={{ opacity: 0, y: -10, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          className="absolute top-24 left-1/2 -translate-x-1/2 z-40 px-4 py-1.5 rounded-xl bg-[#1b1612]/96 border border-[#dfb563]/65 text-xs font-mono text-[#dfb563] shadow-2xl pointer-events-none"
        >
          {selectedLabel}
        </MotionDiv>
      )}

      {/* PROGRESSIVE DIRECTIONAL EDGE INDICATOR (MATCHES MAIN GAMEPLAY DRAG CUE) */}
      {!isCompleted && isDragging && !isExiting && activeDragDir && activeSwipeOption && (
        <MotionDiv
          data-testid="quest-swipe-edge-indicator"
          data-direction={activeDragDir}
          data-reveal-opacity={revealOpacity.toFixed(2)}
          style={{ opacity: revealOpacityMV, scale: indicatorScale }}
          className={`hidden sm:flex fixed ${edgeIndicatorPositionClass(activeDragDir)} z-30 pointer-events-none max-w-[240px]`}
        >
          <div
            className={`px-3.5 py-2.5 rounded-xl bg-[#1b1612]/96 backdrop-blur-md border shadow-2xl ${
              isCommitReady
                ? 'border-[#dfb563] text-[#f4ead5]'
                : 'border-[#e8ce9e]/28 text-[#d5c5ab]'
            }`}
          >
            <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-[#dfb563]">
              {renderDirectionArrow(activeDragDir, 13)}
              <span>{isCommitReady ? 'Release to Choose' : `Drag ${activeDragDir}`}</span>
            </div>
            <div className="text-xs font-serif font-semibold mt-0.5 leading-snug">
              {activeSwipeOption.label}
            </div>
            {activeSwipeOption.isCheck && activeSwipeOption.checkAttribute && (
              <div className="text-[10px] font-mono text-[#c59be8] mt-1 tabular-nums">
                {activeSwipeOption.checkAttribute.toUpperCase()} DC {activeSwipeOption.difficultyClass}
              </div>
            )}
          </div>
        </MotionDiv>
      )}

      {/* CENTER STAGE: PHYSICAL DRAGGABLE QUEST CARD + COMPACT ACTION BAR (z-20 above z-10 vignette) */}
      <div className="relative z-20 flex-1 min-h-0 flex flex-col items-center justify-center px-3 sm:px-6 pb-4 pt-1 overflow-y-auto">
        {isCompleted ? (
          /* QUEST COMPLETE CELEBRATION CARD */
          <div className="w-full max-w-md rounded-2xl bg-[#1b1612]/96 border border-[#dfb563]/45 shadow-2xl overflow-hidden text-center p-6 space-y-5">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-[#261e14] border border-[#dfb563]/50 flex items-center justify-center text-[#dfb563]">
              <Trophy size={26} />
            </div>
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-widest text-[#dfb563]">
                Quest Complete
              </div>
              <h3 className="text-2xl font-serif font-semibold text-[#f4ead5] mt-1">
                {progress.endingTitle || quest.title}
              </h3>
              <p className="text-xs sm:text-sm text-[#ddd0b8] mt-2 leading-relaxed">
                {progress.endingSummary ||
                  progress.lastOutcomeLog ||
                  quest.worldImpact?.chronicleSummary ||
                  quest.summary}
              </p>
            </div>

            <div className="flex items-center justify-center gap-5 pt-3 border-t border-[#e8ce9e]/14 font-mono text-xs tabular-nums">
              <span className="inline-flex items-center gap-1.5 text-[#dfb563]">
                <Coins size={14} /> +{quest.rewards.gold} Gold
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#59a976]">
                <Sparkles size={14} /> +{quest.rewards.xp} XP
              </span>
            </div>

            <button
              type="button"
              data-testid="quest-complete-close-btn"
              onClick={onPauseTheater}
              className="w-full min-h-[44px] py-2.5 px-5 rounded-xl bg-[#dfb563] hover:bg-[#ecc981] text-[#120f0c] font-semibold text-xs uppercase tracking-wider transition-colors cursor-pointer"
            >
              Return to the Realm
            </button>
          </div>
        ) : currentStep ? (
          <div className="w-full max-w-[390px] flex flex-col items-center gap-3.5 my-auto">
            {/* Stacked Deck Depth Frame + Draggable Physical Quest Card */}
            <div
              className="relative w-[310px] sm:w-[348px] h-[410px] sm:h-[444px]"
              style={{ perspective: 1200 }}
            >
              {/* Subtle deck cards behind active scene card */}
              <div
                aria-hidden="true"
                className="absolute inset-0 rounded-2xl bg-[#191410] border border-[#e8ce9e]/12 translate-y-2.5 scale-[0.95] opacity-65 pointer-events-none"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 rounded-2xl bg-[#1d1712] border border-[#e8ce9e]/15 translate-y-1.5 scale-[0.975] opacity-80 pointer-events-none"
              />

              {/* Active Draggable Quest Card */}
              <MotionDiv
                ref={cardRef}
                data-testid="quest-card"
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={finishPointerDrag}
                onPointerCancel={springBack}
                style={{
                  x,
                  y,
                  rotate,
                  touchAction: 'none',
                }}
                className={`relative w-full h-full rounded-2xl cursor-grab active:cursor-grabbing ${
                  isCommitReady
                    ? 'ring-2 ring-[#dfb563] shadow-[0_24px_60px_rgba(0,0,0,0.72)]'
                    : 'shadow-[0_22px_54px_rgba(0,0,0,0.68)]'
                }`}
              >
                <div
                  className="relative w-full h-full transition-transform duration-500"
                  style={{
                    transformStyle: 'preserve-3d',
                    transform: isFlipped ? 'rotateY(180deg)' : 'rotateY(0deg)',
                  }}
                >
                  {/* FRONT FACE — Illustrated Main-Gameplay Card */}
                  <div
                    className="absolute inset-0 rounded-2xl overflow-hidden bg-[#1b1612] border border-[#dfb563]/38 flex flex-col"
                    style={{ backfaceVisibility: 'hidden' }}
                  >
                    {/* Illustrated Portrait / Scene Art */}
                    <div className="relative h-[56%] w-full overflow-hidden bg-[#120f0c] shrink-0">
                      <img
                        src={assetService.getAvatarUrl(currentStep.icon)}
                        alt={currentStep.targetName}
                        draggable={false}
                        className="w-full h-full object-cover object-top select-none pointer-events-none"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#1b1612] via-[#1b1612]/25 to-[#120f0c]/45 pointer-events-none" />

                      {/* Top-left subtle scene type label */}
                      <div className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-[#120f0c]/82 backdrop-blur-sm border border-[#e8ce9e]/18 text-[10px] font-medium text-[#e8ce9e] flex items-center gap-1.5">
                        {currentStep.interactionType === 'NPC' ? (
                          <User size={11} className="text-[#dfb563]" />
                        ) : (
                          <MapPin size={11} className="text-[#dfb563]" />
                        )}
                        <span className="truncate max-w-[165px]">{currentStep.targetName}</span>
                      </div>

                      {/* Flip Dossier Button */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          audioService.playUiSound('click');
                          setIsFlipped(true);
                        }}
                        aria-label="Inspect Quest Details"
                        className="absolute top-3 right-3 p-2 rounded-lg bg-[#120f0c]/80 hover:bg-[#241d17] border border-[#e8ce9e]/20 text-[#d5c5ab] hover:text-[#dfb563] transition-colors cursor-pointer"
                      >
                        <RotateCw size={13} />
                      </button>

                      {/* IN-CARD PROGRESSIVE SWIPE OPTION OVERLAY (Matches CardTransition.tsx) */}
                      {isDragging && !isExiting && activeDragDir && activeSwipeOption && (
                        <MotionDiv
                          data-testid="quest-card-swipe-overlay"
                          data-direction={activeDragDir}
                          style={{ opacity: revealOpacityMV, y: overlayY }}
                          className="absolute inset-x-3 top-12 z-20 pointer-events-none"
                        >
                          <div
                            className={`rounded-xl bg-[#120f0c] border px-3.5 py-2.5 shadow-[0_14px_34px_rgba(0,0,0,0.88)] ${toneOverlayAccent(
                              activeSwipeOption
                            )}`}
                          >
                            <div className="flex items-center justify-between gap-2 text-[10px] font-mono uppercase tracking-wider text-[#dfb563]">
                              <span className="inline-flex items-center gap-1">
                                {renderDirectionArrow(activeDragDir, 12)}
                                <span>{isCommitReady ? 'Release to Act' : `Swipe ${activeDragDir}`}</span>
                              </span>
                              {activeSwipeOption.isCheck && activeSwipeOption.checkAttribute && (
                                <span className="inline-flex items-center gap-1 text-[#e3c7fa] font-semibold tabular-nums">
                                  <Dices size={11} />
                                  {activeSwipeOption.checkAttribute.toUpperCase()} DC {activeSwipeOption.difficultyClass}
                                </span>
                              )}
                            </div>
                            <div className="font-serif font-semibold text-sm text-[#f4ead5] mt-1 leading-snug">
                              {activeSwipeOption.label}
                            </div>
                            {activeSwipeOption.branchTag && (
                              <div className="text-[10px] text-[#ecc981] mt-1 flex items-center gap-1">
                                <Route size={10} />
                                <span>Path Shift: {activeSwipeOption.branchTag}</span>
                              </div>
                            )}
                          </div>
                        </MotionDiv>
                      )}
                    </div>

                    {/* Narrative Card Body */}
                    <div className="flex-1 px-4 pt-2 pb-3.5 flex flex-col justify-between bg-[#1b1612]">
                      <div className="space-y-1.5 overflow-y-auto pr-0.5">
                        <h3 className="font-serif font-semibold text-lg text-[#f4ead5] leading-snug">
                          {currentStep.title}
                        </h3>
                        <p className="text-xs sm:text-[13px] text-[#ddd0b8] leading-relaxed">
                          {currentStep.description}
                        </p>
                      </div>

                      <div className="pt-2 mt-2 border-t border-[#e8ce9e]/12 flex items-center justify-between gap-2 text-[10px] text-[#9d8e77]">
                        <span>Drag card or pick below</span>
                        <span>Tap card for quest briefing</span>
                      </div>
                    </div>
                  </div>

                  {/* BACK FACE — Quest Briefing, Objectives, Leads & Rewards (NO Step X/Y) */}
                  <div
                    data-testid="quest-card-back"
                    className="absolute inset-0 rounded-2xl overflow-hidden bg-[#1a1511] border border-[#dfb563]/42 p-4 flex flex-col justify-between"
                    style={{
                      backfaceVisibility: 'hidden',
                      transform: 'rotateY(180deg)',
                    }}
                  >
                    <div className="space-y-3 overflow-y-auto pr-1">
                      <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-[#e8ce9e]/14">
                        <div>
                          <div className="text-[10px] font-semibold uppercase tracking-widest text-[#dfb563]">
                            Quest Briefing
                          </div>
                          <h3 className="font-serif font-semibold text-base text-[#f4ead5] mt-0.5">
                            {quest.title}
                          </h3>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            audioService.playUiSound('click');
                            setIsFlipped(false);
                          }}
                          className="p-1.5 rounded-lg bg-[#241d17] border border-[#e8ce9e]/16 text-[#cbbca3] hover:text-[#dfb563] cursor-pointer"
                          aria-label="Flip back to scene"
                        >
                          <RotateCw size={13} />
                        </button>
                      </div>

                      <div>
                        <div className="text-[10px] font-semibold uppercase tracking-widest text-[#b6a68d] mb-1">
                          Current Objective
                        </div>
                        <p className="text-xs text-[#f4ead5] font-medium leading-relaxed">
                          {currentStep.objective}
                        </p>
                      </div>

                      {progress.completedObjectives && progress.completedObjectives.length > 0 && (
                        <div>
                          <div className="text-[10px] font-semibold uppercase tracking-widest text-[#59a976] mb-1">
                            Completed Leads
                          </div>
                          <ul className="space-y-1 text-[11px] text-[#b6a68d]">
                            {progress.completedObjectives.slice(-3).map((obj, idx) => (
                              <li key={idx} className="flex items-start gap-1.5">
                                <CheckCircle2 size={12} className="text-[#59a976] shrink-0 mt-0.5" />
                                <span className="line-through leading-snug">{obj}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {progress.lastOutcomeLog && (
                        <div className="p-2.5 rounded-xl bg-[#120f0c] border border-[#e8ce9e]/12">
                          <div className="text-[10px] font-semibold uppercase tracking-widest text-[#dfb563] mb-0.5">
                            Latest Development
                          </div>
                          <p className="text-[11px] text-[#ddd0b8] leading-relaxed">
                            {progress.lastOutcomeLog}
                          </p>
                        </div>
                      )}
                    </div>

                    <div className="pt-2.5 border-t border-[#e8ce9e]/14 flex items-center justify-between text-[11px] font-mono tabular-nums">
                      <span className="text-[#dfb563]">+{quest.rewards.gold}g</span>
                      <span className="text-[#59a976]">+{quest.rewards.xp} XP</span>
                      <span className="text-[#9d8e77] font-sans text-[10px]">Tap to return</span>
                    </div>
                  </div>
                </div>
              </MotionDiv>
            </div>

            {/* COMPACT VISIBLE DIRECTIONAL ACTION BAR (Matches Main Gameplay CardTransition.tsx) */}
            <div
              data-testid="quest-card-action-bar"
              className="w-full grid grid-cols-2 gap-2"
            >
              {actionItems.map((item) => {
                const isHighlighted = activeDragDir === item.direction && isDragging;
                const dirLower = item.direction.toLowerCase();
                return (
                  <button
                    key={item.option.id}
                    type="button"
                    data-testid={`quest-card-action-${dirLower}`}
                    disabled={isExiting || isOverlayBlocked}
                    onClick={() => commitOption(item.option, item.direction)}
                    className={`min-h-[46px] px-3 py-2 rounded-xl border text-left transition-all cursor-pointer active:scale-[0.98] disabled:opacity-50 flex flex-col justify-center ${getActionButtonStyle(
                      item.tone,
                      isHighlighted
                    )}`}
                  >
                    <div className="flex items-center justify-between gap-1.5 text-[11px] font-semibold leading-tight">
                      <span className="inline-flex items-center gap-1 min-w-0">
                        <span
                          className={`font-mono shrink-0 ${
                            isHighlighted ? 'text-[#120f0c]' : 'text-[#dfb563]'
                          }`}
                        >
                          {isHighlighted ? '●' : item.arrow}
                        </span>
                        <span className="truncate">{item.option.label}</span>
                      </span>
                      {item.option.combatEnemyId && (
                        <Swords
                          size={12}
                          className={`shrink-0 ${isHighlighted ? 'text-[#120f0c]' : 'text-[#cf564e]'}`}
                        />
                      )}
                      {!item.option.combatEnemyId && item.option.isCheck && (
                        <Dices
                          size={12}
                          className={`shrink-0 ${isHighlighted ? 'text-[#120f0c]' : 'text-[#c59be8]'}`}
                        />
                      )}
                    </div>
                    {(item.option.isCheck || item.option.branchTag || item.option.combatEnemyId) && (
                      <div
                        className={`text-[10px] font-mono mt-0.5 truncate tabular-nums ${
                          isHighlighted ? 'text-[#120f0c]/85 font-semibold' : 'opacity-80'
                        }`}
                      >
                        {item.option.combatEnemyId
                          ? 'Triggers Combat'
                          : item.option.isCheck && item.option.checkAttribute
                            ? `${item.option.checkAttribute.toUpperCase()} DC ${item.option.difficultyClass}`
                            : item.option.branchTag
                              ? `Path: ${item.option.branchTag}`
                              : ''}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
};
