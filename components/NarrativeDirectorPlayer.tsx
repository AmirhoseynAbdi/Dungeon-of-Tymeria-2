import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { DirectorShakeIntensity, NarrativeScene } from '../types';
import { CompiledDirectorCue, compileDirectorTimeline } from '../services/directorService';
import { assetService } from '../services/assetService';
import { audioService } from '../services/audioService';
import { hapticService } from '../services/hapticService';
import { CinematicMediaFrame } from './CinematicMediaFrame';
import {
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  Pause,
  Play,
  Sparkles,
  X,
} from 'lucide-react';

interface NarrativeDirectorPlayerProps {
  scene: NarrativeScene;
  allNarratives: NarrativeScene[];
  onClose: () => void;
}

const MotionDiv = motion.div as any;

const SHAKE_KEYFRAMES: Record<
  DirectorShakeIntensity,
  { x: number[]; y: number[]; rotate: number[] }
> = {
  SUBTLE: {
    x: [0, -3, 3, -2, 2, -1, 0],
    y: [0, 2, -2, 1, -1, 1, 0],
    rotate: [0, -0.25, 0.25, -0.15, 0.15, 0, 0],
  },
  HEAVY: {
    x: [0, -10, 10, -8, 8, -5, 4, -2, 0],
    y: [0, 6, -6, 5, -4, 3, -2, 1, 0],
    rotate: [0, -0.8, 0.8, -0.6, 0.5, -0.3, 0.2, 0, 0],
  },
  QUAKE: {
    x: [0, -16, 15, -14, 13, -10, 9, -6, 4, -2, 0],
    y: [0, 10, -11, 9, -8, 7, -5, 4, -2, 1, 0],
    rotate: [0, -1.4, 1.4, -1.1, 1.0, -0.7, 0.6, -0.3, 0.2, 0, 0],
  },
};

export const NarrativeDirectorPlayer: React.FC<NarrativeDirectorPlayerProps> = ({
  scene,
  allNarratives,
  onClose,
}) => {
  const cues = useMemo(
    () => compileDirectorTimeline(scene, allNarratives),
    [scene, allNarratives]
  );

  const [cueIndex, setCueIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(scene.autoPlay !== false);
  const [cueProgress, setCueProgress] = useState(0);
  const [curtainColor, setCurtainColor] = useState<'black' | 'amber' | 'flash'>('black');
  const [curtainOpacity, setCurtainOpacity] = useState(0);
  const [curtainTransitionMs, setCurtainTransitionMs] = useState(400);

  const reducedMotionRef = useRef(false);
  useEffect(() => {
    if (typeof window !== 'undefined' && window.matchMedia) {
      reducedMotionRef.current = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }
  }, []);

  // Reset playback state when switching to a different Director sequence
  useEffect(() => {
    setCueIndex(0);
    setIsPlaying(scene.autoPlay !== false);
    setCueProgress(0);
    setCurtainOpacity(0);
  }, [scene.id, scene.autoPlay]);

  const totalCues = cues.length;
  const safeIndex = Math.min(cueIndex, Math.max(0, totalCues - 1));
  const currentCue: CompiledDirectorCue | undefined = cues[safeIndex];
  const isLastCue = safeIndex >= totalCues - 1;

  const advanceCue = useCallback(() => {
    setCueIndex((prev) => {
      if (prev >= totalCues - 1) {
        onClose();
        return prev;
      }
      return prev + 1;
    });
  }, [totalCues, onClose]);

  const handleNextManual = useCallback(() => {
    audioService.playUiSound('click');
    if (isLastCue) {
      onClose();
    } else {
      setCueIndex((prev) => Math.min(totalCues - 1, prev + 1));
    }
  }, [isLastCue, onClose, totalCues]);

  const handlePrevManual = useCallback(() => {
    if (safeIndex <= 0) return;
    audioService.playUiSound('click');
    setCueIndex((prev) => Math.max(0, prev - 1));
  }, [safeIndex]);

  // Apply stage cue side-effects (Screen Fades & Haptic Camera Shakes)
  useEffect(() => {
    if (!currentCue) return;
    setCueProgress(0);

    if (currentCue.type === 'FADE') {
      const style = currentCue.fadeStyle || 'TO_BLACK';
      const dur = Math.max(200, currentCue.durationMs || 800);

      if (style === 'FROM_BLACK') {
        setCurtainColor('black');
        setCurtainTransitionMs(0);
        setCurtainOpacity(1);
        const raf = window.requestAnimationFrame(() => {
          setCurtainTransitionMs(dur);
          setCurtainOpacity(0);
        });
        return () => window.cancelAnimationFrame(raf);
      }

      if (style === 'TO_BLACK') {
        setCurtainColor('black');
        setCurtainTransitionMs(dur);
        setCurtainOpacity(1);
        return;
      }

      if (style === 'TO_AMBER') {
        setCurtainColor('amber');
        setCurtainTransitionMs(Math.round(dur * 0.55));
        setCurtainOpacity(0.75);
        const settleTimer = window.setTimeout(() => {
          setCurtainTransitionMs(Math.round(dur * 0.45));
          setCurtainOpacity(0);
        }, Math.round(dur * 0.55));
        return () => window.clearTimeout(settleTimer);
      }

      if (style === 'FLASH') {
        setCurtainColor('flash');
        setCurtainTransitionMs(60);
        setCurtainOpacity(0.85);
        const fadeTimer = window.setTimeout(() => {
          setCurtainTransitionMs(Math.max(180, dur - 80));
          setCurtainOpacity(0);
        }, 80);
        return () => window.clearTimeout(fadeTimer);
      }
      return;
    }

    if (currentCue.type === 'SHAKE') {
      if (currentCue.shakeIntensity === 'SUBTLE') {
        hapticService.impactLight();
      } else {
        hapticService.impactMedium();
      }
      setCurtainTransitionMs(180);
      setCurtainOpacity(0);
      return;
    }

    if (currentCue.type === 'SEGMENT') {
      // Ensure any blackout curtain lifts cleanly so the narrative segment is always readable
      setCurtainTransitionMs(320);
      setCurtainOpacity(0);
    }
  }, [currentCue?.id]);

  // Automatic timing engine (drives timed delays, fades, shakes, and auto-advancing segments)
  useEffect(() => {
    if (!currentCue) return;
    const shouldAutoRun =
      isPlaying && currentCue.autoAdvance && currentCue.durationMs > 0;
    if (!shouldAutoRun) return;

    const durationMs = currentCue.durationMs;
    const startedAt = performance.now();

    const intervalId = window.setInterval(() => {
      const elapsed = performance.now() - startedAt;
      const pct = Math.min(1, elapsed / durationMs);
      setCueProgress(pct);
    }, 50);

    const timerId = window.setTimeout(() => {
      setCueProgress(1);
      advanceCue();
    }, durationMs);

    return () => {
      window.clearInterval(intervalId);
      window.clearTimeout(timerId);
    };
  }, [currentCue?.id, isPlaying, advanceCue]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowRight' || e.key === 'Enter') {
        e.preventDefault();
        handleNextManual();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handlePrevManual();
      } else if (e.key === ' ') {
        e.preventDefault();
        if (currentCue && (!currentCue.autoAdvance || currentCue.durationMs <= 0)) {
          handleNextManual();
        } else {
          setIsPlaying((prev) => !prev);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, handleNextManual, handlePrevManual, currentCue]);

  if (!currentCue) return null;

  const backdropStyle = assetService.getBackgroundStyle(
    currentCue.backgroundImage || scene.backgroundImage || 'bg_forest.jpg',
    scene.title
  );

  const isShaking = currentCue.type === 'SHAKE' && !reducedMotionRef.current;
  const shakePattern =
    SHAKE_KEYFRAMES[currentCue.shakeIntensity || 'HEAVY'] || SHAKE_KEYFRAMES.HEAVY;

  const curtainBgClass =
    curtainColor === 'flash'
      ? 'bg-[#fff7df]'
      : curtainColor === 'amber'
        ? 'bg-[#b37a2b]'
        : 'bg-[#070504]';

  const cueKindLabel =
    currentCue.type === 'FADE'
      ? 'Transition'
      : currentCue.type === 'SHAKE'
        ? 'Impact'
        : currentCue.type === 'DELAY'
          ? 'Hold'
          : currentCue.sourceSceneTitle || 'Scene';

  const activeMedia = currentCue.type === 'SEGMENT' ? currentCue.media : undefined;
  const isBackdropMedia = Boolean(activeMedia && activeMedia.layout === 'BACKDROP');
  const isFramedMedia = Boolean(activeMedia && activeMedia.layout !== 'BACKDROP');

  return (
    <div
      data-testid="narrative-modal"
      data-narrative-kind="DIRECTOR"
      data-director-cue-type={currentCue.type}
      data-director-cue-index={safeIndex}
      className="fixed inset-0 z-[140] bg-[#080604] flex flex-col justify-between overflow-hidden select-none"
    >
      {/* Shakeable Stage Wrapper (Backdrop OR Full-Screen Photo/Video) */}
      <MotionDiv
        key={isShaking ? `shake_${currentCue.id}` : 'stage_steady'}
        animate={
          isShaking
            ? {
                x: shakePattern.x,
                y: shakePattern.y,
                rotate: shakePattern.rotate,
              }
            : { x: 0, y: 0, rotate: 0 }
        }
        transition={
          isShaking
            ? {
                duration: Math.max(0.25, currentCue.durationMs / 1000),
                ease: 'easeInOut',
              }
            : { duration: 0.15 }
        }
        className="absolute inset-0 will-change-transform"
      >
        {isBackdropMedia && activeMedia ? (
          <CinematicMediaFrame
            media={activeMedia}
            alt={currentCue.heading || scene.title}
            paused={!isPlaying}
            variant="backdrop"
          />
        ) : (
          <>
            <div
              className="absolute inset-0 bg-cover bg-center opacity-55 transition-all duration-700 scale-[1.04]"
              style={backdropStyle}
            />
            <div className="absolute inset-0 bg-gradient-to-b from-[#080604] via-[#120f0c]/40 to-[#080604] pointer-events-none" />
            <div className="absolute inset-0 bg-radial from-transparent via-[#0d0a08]/35 to-[#080604]/95 pointer-events-none" />
          </>
        )}
      </MotionDiv>

      {/* Screen Fade / Flash Curtain */}
      <div
        data-testid="director-fade-curtain"
        aria-hidden="true"
        className={`absolute inset-0 z-10 pointer-events-none ${curtainBgClass}`}
        style={{
          opacity: curtainOpacity,
          transitionProperty: 'opacity',
          transitionDuration: `${curtainTransitionMs}ms`,
          transitionTimingFunction: 'ease-in-out',
        }}
      />

      {/* Top Cinema Letterbox Bar */}
      <header className="relative z-30 bg-[#0b0907]/95 border-b border-[#e8ce9e]/14 px-4 sm:px-8 py-3.5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5 min-w-0">
          <Clapperboard size={16} className="text-[#dfb563] shrink-0" />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] text-[#b6a68d] truncate font-mono tabular-nums">
              <span className="text-[#dfb563] font-sans font-medium">Director</span>
              <span aria-hidden="true">·</span>
              <span className="font-sans truncate">{cueKindLabel}</span>
              <span aria-hidden="true">·</span>
              <span>
                Cue {safeIndex + 1}/{totalCues}
              </span>
            </div>
            <h2 className="font-serif font-semibold text-sm sm:text-base text-[#f4ead5] truncate">
              {scene.title}
            </h2>
          </div>
        </div>

        <button
          type="button"
          data-testid="narrative-close-btn"
          onClick={() => {
            audioService.playUiSound('click');
            onClose();
          }}
          className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#1b1612] hover:bg-[#241d17] border border-[#e8ce9e]/18 text-xs font-medium text-[#cbbca3] hover:text-[#f4ead5] flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <span>Skip</span>
          <X size={14} />
        </button>
      </header>

      {/* Center Stage Content */}
      <div
        className={`relative z-20 flex-1 flex justify-center px-4 sm:px-8 py-5 sm:py-6 overflow-y-auto ${
          isBackdropMedia ? 'items-end pb-6 sm:pb-8' : 'items-center'
        }`}
      >
        <AnimatePresence mode="wait">
          {currentCue.type === 'SEGMENT' ? (
            <MotionDiv
              key={currentCue.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
              className={`w-full ${
                isFramedMedia ? 'max-w-4xl' : 'max-w-2xl'
              } ${
                isBackdropMedia ? 'bg-[#14100c]/86' : 'bg-[#17120e]/92'
              } backdrop-blur-md border border-[#e8ce9e]/18 rounded-2xl p-5 sm:p-7 shadow-[0_24px_70px_rgba(0,0,0,0.85)]`}
            >
              <div
                className={
                  isFramedMedia
                    ? 'grid grid-cols-1 lg:grid-cols-[1.15fr_1fr] gap-5 sm:gap-6 items-center'
                    : ''
                }
              >
                {isFramedMedia && activeMedia && (
                  <CinematicMediaFrame
                    media={activeMedia}
                    alt={currentCue.heading || scene.title}
                    paused={!isPlaying}
                    variant="framed"
                  />
                )}

                <div className="flex flex-col sm:flex-row items-start gap-4 sm:gap-5 min-w-0">
                  {currentCue.portrait && (
                    <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl overflow-hidden border border-[#dfb563]/45 bg-[#120f0c] shrink-0 shadow-lg">
                      <img
                        src={assetService.getAvatarUrl(currentCue.portrait)}
                        alt={currentCue.speaker || scene.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover object-top"
                      />
                    </div>
                  )}

                  <div className="min-w-0 flex-1 space-y-3">
                    {(currentCue.speaker || currentCue.caption) && (
                      <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                        {currentCue.speaker && (
                          <span className="text-[#dfb563] font-semibold">
                            {currentCue.speaker}
                          </span>
                        )}
                        {currentCue.speaker && currentCue.caption && (
                          <span className="text-[#70624f]" aria-hidden="true">
                            ·
                          </span>
                        )}
                        {currentCue.caption && (
                          <span className="text-[#b6a68d]">{currentCue.caption}</span>
                        )}
                      </div>
                    )}

                    {currentCue.heading && (
                      <h3
                        className="font-serif font-semibold text-xl sm:text-2xl text-[#f4ead5] leading-snug"
                        style={{ textWrap: 'balance' }}
                      >
                        {currentCue.heading}
                      </h3>
                    )}

                    <p className="font-serif text-base sm:text-lg text-[#ebe0ca] leading-relaxed">
                      {currentCue.body}
                    </p>
                  </div>
                </div>
              </div>

              {/* Subtle auto-advance bar when playing a timed segment */}
              {currentCue.autoAdvance && currentCue.durationMs > 0 && (
                <div className="mt-5 h-1 w-full rounded-full bg-[#e8ce9e]/12 overflow-hidden">
                  <div
                    className="h-full bg-[#dfb563] transition-[width] duration-75 ease-linear"
                    style={{ width: `${Math.round(cueProgress * 100)}%` }}
                  />
                </div>
              )}
            </MotionDiv>
          ) : currentCue.type === 'DELAY' && currentCue.holdCaption ? (
            <MotionDiv
              key={currentCue.id}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
              className="text-center max-w-xl px-6 py-4 rounded-2xl bg-[#120f0c]/72 backdrop-blur-sm border border-[#e8ce9e]/14"
            >
              <p className="font-serif italic text-base sm:text-lg text-[#e6dac3]">
                {currentCue.holdCaption}
              </p>
            </MotionDiv>
          ) : (
            <MotionDiv
              key={currentCue.id}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="w-1 h-1"
              aria-hidden="true"
            />
          )}
        </AnimatePresence>
      </div>

      {/* Bottom Cinema Controls */}
      <footer className="relative z-30 bg-[#0b0907]/95 border-t border-[#e8ce9e]/14 px-4 sm:px-8 py-4">
        <div className={`${isFramedMedia ? 'max-w-4xl' : 'max-w-2xl'} mx-auto flex items-center justify-between gap-3`}>
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="narrative-prev-btn"
              disabled={safeIndex === 0}
              onClick={handlePrevManual}
              className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs font-medium flex items-center gap-1 transition-colors whitespace-nowrap ${
                safeIndex === 0
                  ? 'bg-[#14100d] border-[#e8ce9e]/8 text-[#635645] cursor-not-allowed'
                  : 'bg-[#1b1612] hover:bg-[#241d17] border-[#e8ce9e]/18 text-[#f4ead5] cursor-pointer'
              }`}
            >
              <ChevronLeft size={15} />
              <span className="hidden sm:inline">Previous</span>
            </button>

            <button
              type="button"
              data-testid="director-play-pause-btn"
              onClick={() => {
                audioService.playUiSound('click');
                setIsPlaying((prev) => !prev);
              }}
              className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#1b1612] hover:bg-[#241d17] border border-[#e8ce9e]/18 text-xs font-medium text-[#f4ead5] flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              {isPlaying ? (
                <>
                  <Pause size={13} className="text-[#dfb563]" />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play size={13} className="text-[#dfb563]" />
                  <span>Play</span>
                </>
              )}
            </button>
          </div>

          <div className="hidden sm:flex items-center gap-1.5 max-w-[220px] overflow-hidden">
            {cues.map((c, idx) => (
              <button
                key={c.id}
                type="button"
                aria-label={`Jump to cue ${idx + 1} of ${totalCues}`}
                onClick={() => {
                  audioService.playUiSound('click');
                  setCueIndex(idx);
                }}
                className={`h-2 rounded-full transition-all cursor-pointer shrink-0 ${
                  idx === safeIndex
                    ? 'w-6 bg-[#dfb563]'
                    : idx < safeIndex
                      ? 'w-2 bg-[#dfb563]/45 hover:bg-[#dfb563]/75'
                      : 'w-2 bg-[#e8ce9e]/20 hover:bg-[#e8ce9e]/40'
                }`}
              />
            ))}
          </div>

          <button
            type="button"
            data-testid="narrative-next-btn"
            onClick={handleNextManual}
            className="min-h-[42px] px-5 py-2 rounded-xl bg-[#dfb563] hover:bg-[#ecc981] text-[#120f0c] font-semibold text-xs flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>{isLastCue ? 'Continue' : 'Next'}</span>
            {isLastCue ? <Sparkles size={14} /> : <ChevronRight size={15} />}
          </button>
        </div>
      </footer>
    </div>
  );
};
