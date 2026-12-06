import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { NarrativeScene } from '../types';
import { audioService } from '../services/audioService';
import { CutsceneStage } from './CutsceneStage';
import { evaluateBeatTimeline } from '../services/cutsceneService';
import {
  ChevronLeft,
  ChevronRight,
  Film,
  Pause,
  Play,
  RotateCcw,
  X,
} from 'lucide-react';

interface NarrativeModalProps {
  scene: NarrativeScene | null;
  allNarratives?: NarrativeScene[];
  onClose: () => void;
}

export const NarrativeModal: React.FC<NarrativeModalProps> = ({
  scene,
  onClose,
}) => {
  const [beatIndex, setBeatIndex] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const autoAdvancedBeatRef = useRef<number>(-1);

  const beats = scene?.beats || [];
  const totalBeats = beats.length;
  const safeIndex = Math.min(beatIndex, Math.max(0, totalBeats - 1));
  const currentBeat = beats[safeIndex] || null;
  const isLastBeat = safeIndex >= totalBeats - 1;

  // Reset playback state when scene changes
  useEffect(() => {
    setBeatIndex(0);
    setElapsedSec(0);
    setIsPaused(false);
    autoAdvancedBeatRef.current = -1;
  }, [scene?.id]);

  // Reset beat clock on beat transition
  useEffect(() => {
    setElapsedSec(0);
    autoAdvancedBeatRef.current = -1;
  }, [safeIndex]);

  const handleNext = useCallback(() => {
    audioService.playUiSound('click');
    if (isLastBeat) {
      onClose();
    } else {
      setBeatIndex((prev) => Math.min(totalBeats - 1, prev + 1));
    }
  }, [isLastBeat, onClose, totalBeats]);

  const handlePrev = useCallback(() => {
    if (safeIndex <= 0) return;
    audioService.playUiSound('click');
    setBeatIndex((prev) => Math.max(0, prev - 1));
  }, [safeIndex]);

  const handleReplayBeat = useCallback(() => {
    audioService.playUiSound('click');
    setElapsedSec(0);
    setIsPaused(false);
    autoAdvancedBeatRef.current = -1;
  }, []);

  // Real-time beat animation clock
  useEffect(() => {
    if (!scene || !currentBeat || isPaused) return;
    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - lastTs) / 1000);
      lastTs = now;
      setElapsedSec((prev) => prev + dt);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [scene, currentBeat, isPaused]);

  // Auto-advance when beat.durationSec > 0
  const timeline = useMemo(
    () => (currentBeat ? evaluateBeatTimeline(currentBeat, elapsedSec) : null),
    [currentBeat, elapsedSec]
  );

  useEffect(() => {
    if (!timeline || !currentBeat || isPaused) return;
    if (timeline.shouldAutoAdvance && autoAdvancedBeatRef.current !== safeIndex) {
      autoAdvancedBeatRef.current = safeIndex;
      handleNext();
    }
  }, [timeline, currentBeat, isPaused, safeIndex, handleNext]);

  // Keyboard navigation
  useEffect(() => {
    if (!scene) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowRight' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        handleNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handlePrev();
      } else if (e.key.toLowerCase() === 'r') {
        e.preventDefault();
        handleReplayBeat();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [scene, onClose, handleNext, handlePrev, handleReplayBeat]);

  if (!scene || !currentBeat) return null;

  const hasAutoAdvance = Boolean(currentBeat.durationSec && currentBeat.durationSec > 0);
  const autoPct = timeline ? Math.round(timeline.autoAdvanceProgress * 100) : 0;

  return (
    <div
      data-testid="cutscene-player-modal"
      className="fixed inset-0 z-[120] bg-[#06060a]/94 backdrop-blur-md flex items-center justify-center p-2 sm:p-5 md:p-8"
      role="dialog"
      aria-modal="true"
      aria-label={scene.title}
    >
      <div className="w-full max-w-5xl flex flex-col gap-3">
        {/* Top Cinema Header */}
        <div className="flex items-center justify-between gap-3 px-1">
          <div className="min-w-0 flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-500/15 text-amber-300 flex items-center justify-center shrink-0">
              <Film size={16} />
            </div>
            <div className="min-w-0">
              <h2 className="font-serif font-bold text-base sm:text-lg text-amber-100 truncate leading-tight">
                {scene.title}
              </h2>
              {scene.subtitle && (
                <p className="text-[11px] uppercase tracking-[0.16em] text-stone-400 truncate">
                  {scene.subtitle}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="text-[11px] font-mono text-stone-400 tabular-nums hidden sm:inline">
              {safeIndex + 1} / {totalBeats}
            </span>
            <button
              type="button"
              data-testid="cutscene-skip-btn"
              onClick={onClose}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.07] hover:bg-white/[0.14] text-stone-200 text-xs font-semibold cursor-pointer transition-colors"
            >
              <X size={14} /> Skip
            </button>
          </div>
        </div>

        {/* Main 16:9 Theatrical Cutscene Stage */}
        <div className="rpg-card-frame rounded-2xl overflow-hidden shadow-[0_24px_70px_rgba(0,0,0,0.85)] relative">
          <CutsceneStage
            scene={scene}
            beat={currentBeat}
            elapsedSec={elapsedSec}
            isPlaying={!isPaused}
          />

          {/* Auto-Advance Progress Hairline */}
          {hasAutoAdvance && (
            <div className="absolute bottom-0 inset-x-0 h-1 bg-black/50 z-40">
              <div
                className="h-full bg-amber-400 transition-[width] duration-75"
                style={{ width: `${autoPct}%` }}
              />
            </div>
          )}
        </div>

        {/* Bottom Cinema Controls */}
        <div className="flex items-center justify-between gap-3 px-1">
          {/* Left: Replay + Play/Pause */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleReplayBeat}
              className="px-2.5 py-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-stone-300 hover:text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors"
              title="Replay Beat (R)"
            >
              <RotateCcw size={13} />
              <span className="hidden sm:inline">Replay</span>
            </button>

            <button
              type="button"
              onClick={() => setIsPaused((p) => !p)}
              className="px-2.5 py-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-stone-300 hover:text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors"
              title={isPaused ? 'Resume' : 'Pause'}
            >
              {isPaused ? <Play size={13} /> : <Pause size={13} />}
              <span className="hidden sm:inline">{isPaused ? 'Resume' : 'Pause'}</span>
            </button>
          </div>

          {/* Center: Beat Progress Indicators */}
          <div className="flex items-center gap-1.5">
            {beats.map((b, idx) => (
              <button
                key={b.id}
                type="button"
                aria-label={`Go to beat ${idx + 1}`}
                onClick={() => setBeatIndex(idx)}
                className={`h-2 rounded-full transition-all cursor-pointer ${
                  idx === safeIndex
                    ? 'w-7 bg-amber-400'
                    : idx < safeIndex
                      ? 'w-2 bg-amber-400/50 hover:bg-amber-300'
                      : 'w-2 bg-white/20 hover:bg-white/40'
                }`}
              />
            ))}
          </div>

          {/* Right: Previous / Next */}
          <div className="flex items-center gap-2">
            {safeIndex > 0 && (
              <button
                type="button"
                data-testid="cutscene-prev-btn"
                onClick={handlePrev}
                className="px-3.5 py-2 rounded-lg bg-white/[0.07] hover:bg-white/[0.14] text-stone-200 text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors"
              >
                <ChevronLeft size={14} /> Prev
              </button>
            )}

            <button
              type="button"
              data-testid="cutscene-next-btn"
              onClick={handleNext}
              className="px-5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer transition-colors shadow-lg"
            >
              <span>{isLastBeat ? 'Continue' : 'Next'}</span>
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
