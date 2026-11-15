import React, { useCallback, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Compass,
  Layers,
  Map as MapIcon,
  ScrollText,
  Sparkles,
  Swords,
  X,
} from 'lucide-react';
import {
  INTRO_SLIDES,
  IntroSlide,
  PracticeCardOption,
  STAT_GUIDE_ENTRIES,
} from '../services/tutorialService';
import { Attribute } from '../types';
import { audioService } from '../services/audioService';

interface IntroSequenceModalProps {
  isOpen: boolean;
  onComplete: () => void;
  onSkip: () => void;
}

interface SpotlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

const SLIDE_ICONS: Record<IntroSlide['visualKey'], React.ReactNode> = {
  realm: <Sparkles size={20} />,
  deck: <Layers size={20} />,
  combat: <Swords size={20} />,
  world: <MapIcon size={20} />,
  quest: <ScrollText size={20} />,
};

export const IntroSequenceModal: React.FC<IntroSequenceModalProps> = ({
  isOpen,
  onComplete,
  onSkip,
}) => {
  const [stepIndex, setStepIndex] = useState(0);
  const [selectedPracticeOption, setSelectedPracticeOption] =
    useState<PracticeCardOption | null>(null);
  const [selectedPreviewStat, setSelectedPreviewStat] = useState<Attribute>('str');
  const [spotlightRect, setSpotlightRect] = useState<SpotlightRect | null>(null);

  const totalSteps = INTRO_SLIDES.length;
  const slide = INTRO_SLIDES[stepIndex] || INTRO_SLIDES[0];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === totalSteps - 1;
  const progressPct = Math.round(((stepIndex + 1) / totalSteps) * 100);

  useEffect(() => {
    if (isOpen) {
      setStepIndex(0);
      setSelectedPracticeOption(null);
      setSelectedPreviewStat('str');
    }
  }, [isOpen]);

  const measureSpotlightTarget = useCallback(() => {
    if (!isOpen || typeof document === 'undefined') {
      setSpotlightRect(null);
      return;
    }
    if (slide.spotlightTarget === 'stage') {
      setSpotlightRect(null);
      return;
    }

    const candidates = Array.from(
      document.querySelectorAll(`[data-spotlight-id="${slide.spotlightTarget}"]`)
    );
    let matchedRect: DOMRect | null = null;
    for (const el of candidates) {
      const r = el.getBoundingClientRect();
      if (r.width > 8 && r.height > 8) {
        matchedRect = r;
        break;
      }
    }

    if (!matchedRect) {
      setSpotlightRect(null);
      return;
    }

    const pad = 8;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const top = Math.max(4, Math.round(matchedRect.top - pad));
    const left = Math.max(4, Math.round(matchedRect.left - pad));
    const width = Math.min(vw - left - 4, Math.round(matchedRect.width + pad * 2));
    const height = Math.min(vh - top - 4, Math.round(matchedRect.height + pad * 2));

    setSpotlightRect({ top, left, width, height });
  }, [isOpen, slide.spotlightTarget]);

  useEffect(() => {
    if (!isOpen) return;
    measureSpotlightTarget();
    const timer = window.setTimeout(measureSpotlightTarget, 80);
    window.addEventListener('resize', measureSpotlightTarget);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('resize', measureSpotlightTarget);
    };
  }, [isOpen, stepIndex, measureSpotlightTarget]);

  const handleNext = useCallback(() => {
    audioService.playUiSound('click');
    if (isLast) {
      audioService.playUiSound('success');
      onComplete();
    } else {
      setStepIndex((prev) => Math.min(totalSteps - 1, prev + 1));
    }
  }, [isLast, onComplete, totalSteps]);

  const handleBack = useCallback(() => {
    if (isFirst) return;
    audioService.playUiSound('click');
    setStepIndex((prev) => Math.max(0, prev - 1));
  }, [isFirst]);

  const handleSkip = useCallback(() => {
    audioService.playUiSound('click');
    onSkip();
  }, [onSkip]);

  const handlePracticeClick = useCallback((opt: PracticeCardOption) => {
    audioService.playUiSound('click');
    setSelectedPracticeOption(opt);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleSkip();
        return;
      }
      if (slide.practiceOptions && slide.practiceOptions.length > 0) {
        const key = e.key.toLowerCase();
        if (key === 'a' || key === 'd' || key === 'w' || key === 's') {
          e.preventDefault();
          const dirMap: Record<string, PracticeCardOption['direction']> = {
            a: 'LEFT',
            d: 'RIGHT',
            w: 'UP',
            s: 'DOWN',
          };
          const found = slide.practiceOptions.find((o) => o.direction === dirMap[key]);
          if (found) handlePracticeClick(found);
          return;
        }
      }
      if (e.key === 'ArrowRight' || e.key === 'Enter') {
        const tag = (e.target as HTMLElement)?.tagName;
        if (e.key === 'Enter' && tag === 'BUTTON') return;
        e.preventDefault();
        handleNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleBack();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, slide.practiceOptions, handleSkip, handleNext, handleBack, handlePracticeClick]);

  if (!isOpen) return null;

  const activeStatEntry =
    STAT_GUIDE_ENTRIES.find((s) => s.key === selectedPreviewStat) || STAT_GUIDE_ENTRIES[0];

  const getPlacementClasses = (placement: IntroSlide['cardPlacement']): string => {
    switch (placement) {
      case 'bottom-right':
        return 'items-end justify-center sm:justify-end sm:p-6 p-3';
      case 'bottom-left':
        return 'items-end justify-center sm:justify-start sm:p-6 p-3';
      case 'top-center':
        return 'items-end sm:items-start justify-center sm:pt-16 p-3';
      case 'center':
      default:
        return 'items-center justify-center p-3 sm:p-6';
    }
  };

  return (
    <div
      data-testid="intro-sequence-modal"
      data-spotlight-target={slide.spotlightTarget}
      role="dialog"
      aria-modal="true"
      aria-label="Interactive Prologue and HUD Spotlight Tutorial"
      className={`fixed inset-0 z-[120] flex ${getPlacementClasses(slide.cardPlacement)}`}
    >
      {/* Backdrop & Dynamic Spotlight Cutout */}
      {spotlightRect ? (
        <>
          {/* 4 lightweight viewport-bounded scrim panels around spotlightRect */}
          <div
            className="fixed left-0 right-0 top-0 bg-[#07080a]/78 pointer-events-auto"
            style={{ height: `${spotlightRect.top}px` }}
          />
          <div
            className="fixed left-0 right-0 bottom-0 bg-[#07080a]/78 pointer-events-auto"
            style={{ top: `${spotlightRect.top + spotlightRect.height}px` }}
          />
          <div
            className="fixed left-0 bg-[#07080a]/78 pointer-events-auto"
            style={{
              top: `${spotlightRect.top}px`,
              width: `${spotlightRect.left}px`,
              height: `${spotlightRect.height}px`,
            }}
          />
          <div
            className="fixed right-0 bg-[#07080a]/78 pointer-events-auto"
            style={{
              top: `${spotlightRect.top}px`,
              left: `${spotlightRect.left + spotlightRect.width}px`,
              height: `${spotlightRect.height}px`,
            }}
          />
          {/* Click-shield over the cutout itself so accidental HUD clicks don't interrupt tutorial */}
          <div
            data-testid="intro-spotlight-frame"
            style={{
              top: `${spotlightRect.top}px`,
              left: `${spotlightRect.left}px`,
              width: `${spotlightRect.width}px`,
              height: `${spotlightRect.height}px`,
            }}
            className="fixed z-[121] rounded-2xl border-2 border-[#d9b664] pointer-events-auto transition-all duration-150"
          >
            <div
              className={`absolute whitespace-nowrap px-2.5 py-0.5 rounded-md bg-[#111316] border border-[#d9b664]/50 text-[10px] font-semibold text-[#d9b664] shadow-lg ${
                spotlightRect.top < 36 ? '-bottom-7' : '-top-7'
              } ${spotlightRect.left > 480 ? 'right-0' : 'left-0'}`}
            >
              {slide.spotlightLabel}
            </div>
          </div>
        </>
      ) : (
        <div className="fixed inset-0 bg-[#07080a]/76 pointer-events-auto transition-opacity duration-200" />
      )}

      {/* Spotlight Coachmark & Interactive Tutorial Card */}
      <div className="relative z-[125] w-full max-w-lg bg-[#111316]/98 border border-white/15 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[86vh] pointer-events-auto">
        {/* Progress Bar */}
        <div className="h-1 w-full bg-[#1b1f26]">
          <div
            className="h-full bg-[#d9b664] transition-all duration-200"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Header Strip */}
        <div className="px-4 sm:px-5 py-3 border-b border-white/10 bg-[#16191e] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Compass size={14} className="text-[#d9b664] shrink-0" />
            <span className="text-xs font-medium text-[#d9b664] truncate">
              {slide.eyebrow}
            </span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <span
              data-testid="intro-step-counter"
              className="font-mono text-[11px] text-stone-400 tabular-nums whitespace-nowrap"
            >
              {stepIndex + 1} / {totalSteps}
            </span>
            <button
              type="button"
              data-testid="intro-skip-btn"
              onClick={handleSkip}
              className="px-2.5 py-1 rounded-lg bg-[#0b0d0e] hover:bg-[#1c2026] text-stone-300 hover:text-white border border-white/10 text-[11px] font-medium flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>Skip Intro</span>
              <X size={12} />
            </button>
          </div>
        </div>

        {/* Slide Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 bg-[#0b0d0e]">
          <AnimatePresence mode="wait">
            <motion.div
              key={slide.id}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              className="space-y-4"
            >
              <div className="flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-[#16191e] border border-[#d9b664]/35 flex items-center justify-center text-[#d9b664] shrink-0 mt-0.5">
                  {SLIDE_ICONS[slide.visualKey]}
                </div>
                <div className="min-w-0">
                  <h2
                    data-testid="intro-slide-title"
                    className="text-lg sm:text-xl font-serif font-semibold text-[#f3efe7] tracking-tight leading-snug"
                    style={{ textWrap: 'balance' }}
                  >
                    {slide.title}
                  </h2>
                  <p className="mt-1.5 text-xs text-stone-300 leading-relaxed">
                    {slide.narrative}
                  </p>
                </div>
              </div>

              {/* Hands-On Practice Card Action Selector (Step 2) */}
              {slide.practiceOptions && slide.practiceOptions.length > 0 && (
                <div
                  data-testid="intro-practice-deck"
                  className="bg-[#16191e] border border-[#d9b664]/30 rounded-xl p-3.5 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-semibold text-[#d9b664]">
                      Hands-On Practice · Click or Press A / D / W / S
                    </span>
                    {selectedPracticeOption ? (
                      <span className="flex items-center gap-1 text-emerald-300 font-medium">
                        <CheckCircle2 size={12} />
                        <span>Action Tested</span>
                      </span>
                    ) : (
                      <span className="text-stone-400">Try any choice below</span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {slide.practiceOptions.map((opt) => {
                      const isChosen = selectedPracticeOption?.id === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          data-testid={`intro-practice-option-${opt.direction.toLowerCase()}`}
                          onClick={() => handlePracticeClick(opt)}
                          className={`text-left px-3 py-2 rounded-xl border transition-colors cursor-pointer ${
                            isChosen
                              ? 'bg-[#d9b664]/15 border-[#d9b664] text-[#f3efe7]'
                              : 'bg-[#111316] hover:bg-[#1b2028] border-white/10 text-stone-200'
                          }`}
                        >
                          <div className="text-[10px] font-mono text-[#d9b664] tabular-nums">
                            {opt.keyHint}
                          </div>
                          <div className="text-xs font-semibold mt-0.5 truncate">
                            {opt.label}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {selectedPracticeOption && (
                    <div
                      data-testid="intro-practice-feedback"
                      className="bg-[#0b0d0e] border border-emerald-500/30 rounded-lg px-3 py-2 text-xs"
                    >
                      <span className="font-semibold text-emerald-300">
                        {selectedPracticeOption.outcomeTitle}:
                      </span>{' '}
                      <span className="text-stone-300">
                        {selectedPracticeOption.outcomeDetail}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {/* Interactive 6-Attribute Inspector (Step 3) */}
              {slide.interactiveStatsPreview && (
                <div
                  data-testid="intro-stats-inspector"
                  className="bg-[#16191e] border border-white/10 rounded-xl p-3.5 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-stone-300">
                      Inspect Attribute Roles
                    </span>
                    <span className="text-[10px] font-mono text-[#d9b664]">
                      Click any stat to preview
                    </span>
                  </div>

                  <div className="grid grid-cols-6 gap-1.5">
                    {STAT_GUIDE_ENTRIES.map((stat) => {
                      const isSelected = stat.key === selectedPreviewStat;
                      return (
                        <button
                          key={stat.key}
                          type="button"
                          data-testid={`intro-stat-preview-${stat.key}`}
                          onClick={() => {
                            audioService.playUiSound('click');
                            setSelectedPreviewStat(stat.key);
                          }}
                          className={`py-1.5 px-2 rounded-lg font-mono text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap ${
                            isSelected
                              ? 'bg-[#d9b664] text-[#0b0d0e] border-[#d9b664]'
                              : 'bg-[#111316] text-stone-300 border-white/10 hover:border-white/25'
                          }`}
                        >
                          {stat.shortLabel}
                        </button>
                      );
                    })}
                  </div>

                  <div
                    data-testid="intro-stat-preview-detail"
                    className="bg-[#0b0d0e] border border-white/8 rounded-lg p-3 space-y-1"
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-xs font-semibold text-[#f3efe7]">
                        {activeStatEntry.name} ({activeStatEntry.shortLabel})
                      </span>
                      <span className="text-[11px] text-[#d9b664] font-medium">
                        {activeStatEntry.primaryRole}
                      </span>
                    </div>
                    <p className="text-xs text-stone-300 leading-relaxed">
                      {activeStatEntry.effectsSummary}
                    </p>
                    <p className="text-[11px] font-mono text-stone-400 tabular-nums pt-0.5">
                      {activeStatEntry.formulaNote}
                    </p>
                  </div>
                </div>
              )}

              {/* Key Takeaways */}
              <div className="space-y-1.5">
                {slide.highlights.map((item) => (
                  <div
                    key={item.label}
                    className="bg-[#16191e] border border-white/8 rounded-xl px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1 sm:gap-3"
                  >
                    <span className="text-xs font-semibold text-[#d9b664] shrink-0">
                      {item.label}
                    </span>
                    <span className="text-xs text-stone-300 leading-relaxed sm:text-right">
                      {item.detail}
                    </span>
                  </div>
                ))}
              </div>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Footer Navigation */}
        <div className="px-4 sm:px-5 py-3.5 border-t border-white/10 bg-[#16191e] flex items-center justify-between gap-3">
          <button
            type="button"
            data-testid="intro-prev-btn"
            onClick={handleBack}
            disabled={isFirst}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-xl border text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
              isFirst
                ? 'bg-[#111316] border-white/5 text-stone-600 cursor-not-allowed'
                : 'bg-[#111316] hover:bg-[#1c2026] border-white/10 text-stone-200 cursor-pointer'
            }`}
          >
            <ArrowLeft size={14} />
            <span>Back</span>
          </button>

          {/* Step Indicators */}
          <div className="flex items-center gap-1.5" aria-label="Intro steps">
            {INTRO_SLIDES.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                aria-label={`Go to step ${idx + 1}: ${s.title}`}
                onClick={() => {
                  audioService.playUiSound('click');
                  setStepIndex(idx);
                }}
                className={`h-2 rounded-sm transition-all cursor-pointer ${
                  idx === stepIndex
                    ? 'w-6 bg-[#d9b664]'
                    : idx < stepIndex
                      ? 'w-2.5 bg-[#d9b664]/45 hover:bg-[#d9b664]/75'
                      : 'w-2.5 bg-white/15 hover:bg-white/30'
                }`}
              />
            ))}
          </div>

          <button
            type="button"
            data-testid="intro-next-btn"
            onClick={handleNext}
            className="min-h-[38px] px-4 py-1.5 rounded-xl bg-[#d9b664] hover:bg-[#e5c67a] text-[#0b0d0e] font-semibold text-xs flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <span>{isLast ? 'Begin Adventure' : 'Next'}</span>
            <ArrowRight size={14} />
          </button>
        </div>
      </div>
    </div>
  );
};
