import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { motion, useMotionValue } from 'framer-motion';
import {
  ArrowRight,
  Coins,
  Heart,
  Sparkles,
  TrendingUp,
  CheckCircle2,
  AlertCircle,
  Package,
  Dices,
  Activity,
  HeartHandshake,
  SlidersHorizontal,
  ScrollText,
} from 'lucide-react';
import { WorldNode } from '../types';
import {
  EncounterOutcomeReport,
  EncounterGainEntry,
  MarqueeMetrics,
  computeMarqueeMetrics,
} from '../services/encounterOutcomeService';
import { assetService } from '../services/assetService';
import { PopupBiomeStage } from './PopupBiomeStage';

interface EncounterOutcomeCardProps {
  report: EncounterOutcomeReport;
  location: WorldNode;
  onContinue: () => void;
  hasMoreEncounters: boolean;
  isOverlayBlocked?: boolean;
}

const MotionDiv = motion.div as any;

interface MarqueeTextProps {
  text: string;
  className?: string;
  testId?: string;
}

const MarqueeText: React.FC<MarqueeTextProps> = ({ text, className = '', testId }) => {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const textRef = useRef<HTMLSpanElement | null>(null);
  const [metrics, setMetrics] = useState<MarqueeMetrics>({
    isOverflowing: false,
    overflowPx: 0,
    shiftPx: 0,
    durationSec: 0,
  });

  useLayoutEffect(() => {
    const measure = () => {
      const viewportEl = viewportRef.current;
      const textEl = textRef.current;
      if (!viewportEl || !textEl) return;
      const next = computeMarqueeMetrics(textEl.scrollWidth, viewportEl.clientWidth);
      setMetrics((prev) =>
        prev.isOverflowing === next.isOverflowing &&
        prev.shiftPx === next.shiftPx &&
        prev.durationSec === next.durationSec
          ? prev
          : next
      );
    };

    measure();
    const rafId = window.requestAnimationFrame(measure);
    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && viewportRef.current) {
      observer = new ResizeObserver(measure);
      observer.observe(viewportRef.current);
      if (textRef.current) observer.observe(textRef.current);
    }

    let cancelled = false;
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if (!cancelled) measure();
      });
    }

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      observer?.disconnect();
    };
  }, [text]);

  return (
    <div
      ref={viewportRef}
      data-testid={testId}
      data-overflowing={metrics.isOverflowing ? 'true' : 'false'}
      title={text}
      className={`relative overflow-hidden whitespace-nowrap ${
        metrics.isOverflowing ? 'outcome-marquee-viewport' : ''
      } ${className}`}
    >
      <span
        ref={textRef}
        className={
          metrics.isOverflowing
            ? 'outcome-marquee-track'
            : 'inline-block whitespace-nowrap'
        }
        style={
          metrics.isOverflowing
            ? ({
                '--marquee-shift': `${metrics.shiftPx}px`,
                '--marquee-duration': `${metrics.durationSec}s`,
              } as React.CSSProperties)
            : undefined
        }
      >
        {text}
      </span>
    </div>
  );
};

export const EncounterOutcomeCard: React.FC<EncounterOutcomeCardProps> = ({
  report,
  location,
  onContinue,
  hasMoreEncounters,
  isOverlayBlocked = false,
}) => {
  const zeroX = useMotionValue(0);
  const zeroY = useMotionValue(0);

  const biome = assetService.resolveBiome(
    `${location.backgroundImage || ''} ${location.name || ''} ${location.type || ''}`
  );
  const avatarUrl = assetService.getAvatarUrl(report.agentIcon);

  useEffect(() => {
    if (isOverlayBlocked) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onContinue();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onContinue, isOverlayBlocked]);

  const renderGainIcon = (gain: EncounterGainEntry) => {
    if ((gain.kind === 'item_gain' || gain.kind === 'item_loss') && gain.icon) {
      return (
        <img
          src={assetService.getItemUrl(gain.icon)}
          alt={gain.label}
          className="w-6 h-6 object-contain shrink-0"
        />
      );
    }
    if (gain.kind === 'gold') {
      return <Coins size={16} className="text-[#dfb563] shrink-0" />;
    }
    if (gain.kind === 'hp') {
      return (
        <Heart
          size={16}
          className={gain.isPositive ? 'text-[#59a976] shrink-0' : 'text-[#cf564e] shrink-0'}
        />
      );
    }
    if (gain.kind === 'stamina') {
      return <Activity size={16} className="text-[#dfb563] shrink-0" />;
    }
    if (gain.kind === 'xp' || gain.kind === 'level') {
      return <Sparkles size={16} className="text-[#ecc981] shrink-0" />;
    }
    if (gain.kind === 'stat' || gain.kind === 'mana') {
      return <TrendingUp size={16} className="text-[#6c9be8] shrink-0" />;
    }
    if (gain.kind === 'relation') {
      return (
        <HeartHandshake
          size={16}
          className={gain.isPositive ? 'text-[#59a976] shrink-0' : 'text-[#cf564e] shrink-0'}
        />
      );
    }
    if (gain.kind === 'variable') {
      return <SlidersHorizontal size={16} className="text-[#dfb563] shrink-0" />;
    }
    return <Package size={16} className="text-[#b6a68d] shrink-0" />;
  };

  const isCustomOutcomeMode =
    report.outcomeDisplayMode === 'CUSTOM' &&
    Array.isArray(report.customOutcomeLines) &&
    report.customOutcomeLines.length > 0;

  return (
    <div
      data-testid="encounter-outcome-card"
      className="relative w-full h-full overflow-hidden select-none flex items-center justify-center bg-[#120f0c] px-4 py-16"
    >
      {/* Ambient Stage Backdrop */}
      <PopupBiomeStage
        biome={biome}
        environmentTheme={location.environmentTheme}
        backgroundImage={location.backgroundImage}
        locationName={location.name}
        dragX={zeroX}
        dragY={zeroY}
      />
      <div className="absolute inset-0 bg-[#0c0a08]/60 backdrop-blur-[2px] pointer-events-none z-10" />

      {/* Center Outcome & Gains Panel */}
      <MotionDiv
        initial={{ opacity: 0, y: 20, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -16, scale: 0.97 }}
        transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
        className={`relative z-30 w-full max-w-md max-h-full overflow-y-auto rounded-2xl border bg-[#1b1612]/96 p-5 sm:p-6 shadow-2xl flex flex-col gap-4 ${
          report.outcomeTier === 'CRITICAL_SUCCESS'
            ? 'border-[#dfb563]/60'
            : report.outcomeTier === 'CRITICAL_FAILURE'
              ? 'border-[#cf564e]/65'
              : !report.success
                ? 'border-[#cf564e]/45'
                : 'border-[#e8ce9e]/20'
        }`}
      >
        {/* Top Row: Subject Portrait + Action Taken */}
        <div className="flex items-center gap-3.5 pb-3.5 border-b border-[#e8ce9e]/14">
          <div className="w-14 h-14 rounded-xl overflow-hidden border border-[#e8ce9e]/20 bg-[#241d17] shrink-0">
            <img
              src={avatarUrl}
              alt={report.agentName}
              className="w-full h-full object-cover object-[50%_15%]"
            />
          </div>
          <div className="min-w-0 flex-1 group">
            <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-[#dfb563]">
              {report.success ? (
                <CheckCircle2 size={13} className="text-[#59a976] shrink-0" />
              ) : (
                <AlertCircle size={13} className="text-[#cf564e] shrink-0" />
              )}
              <MarqueeText text={report.actionLabel} className="min-w-0 flex-1" />
            </div>
            <h3 className="font-serif font-semibold text-base sm:text-lg text-[#f4ead5] truncate mt-0.5">
              {report.agentName}
            </h3>
          </div>
        </div>

        {/* Optional Dice Roll Breakdown */}
        {report.rollSummary && (
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[#241d17] border border-[#dfb563]/35 text-xs font-mono tabular-nums text-[#f4ead5]">
            <Dices size={15} className="text-[#dfb563] shrink-0" />
            <span>{report.rollSummary}</span>
          </div>
        )}

        {/* Outcome Tier & Named Outcome Banner (for Dual-Outcome Skill Checks) */}
        {(report.outcomeTier || report.outcomeTitle) && (
          <div
            data-testid="outcome-tier-badge"
            className={`group flex items-center justify-between gap-2 px-3 py-2 rounded-xl border font-mono text-[11px] uppercase tracking-wider ${
              report.outcomeTier === 'CRITICAL_SUCCESS'
                ? 'bg-[#2a2112] border-[#dfb563]/65 text-[#f6d98c]'
                : report.outcomeTier === 'ALT_SUCCESS'
                  ? 'bg-[#172820] border-[#59a976]/60 text-[#9ce2b6]'
                  : report.outcomeTier === 'CRITICAL_FAILURE'
                    ? 'bg-[#2d1212] border-[#cf564e]/75 text-[#f7a8a2]'
                    : report.outcomeTier === 'ALT_FAILURE' || !report.success
                      ? 'bg-[#261614] border-[#cf564e]/50 text-[#f2b8b3]'
                      : 'bg-[#17231b] border-[#59a976]/40 text-[#a5dcba]'
            }`}
          >
            <span className="font-bold shrink-0">
              {report.outcomeTier === 'CRITICAL_SUCCESS'
                ? 'Great Success'
                : report.outcomeTier === 'ALT_SUCCESS'
                  ? 'Success · Rare Twist'
                  : report.outcomeTier === 'CRITICAL_FAILURE'
                    ? 'Critical Failure'
                    : report.outcomeTier === 'ALT_FAILURE'
                      ? 'Failed · Harsh Twist'
                      : report.success
                        ? 'Success'
                        : 'Check Failed'}
            </span>
            {report.outcomeTitle && (
              <MarqueeText
                text={report.outcomeTitle}
                className="font-serif normal-case tracking-normal text-xs font-semibold text-[#f4ead5] min-w-0 max-w-[60%]"
              />
            )}
          </div>
        )}

        {/* Outcome Narrative */}
        {report.narrativeMessages.length > 0 && (
          <div className="space-y-1.5">
            <div className="text-[10px] font-mono uppercase tracking-widest text-[#9d8e77]">
              Outcome
            </div>
            <div className="rounded-xl bg-[#241d17]/90 border border-[#e8ce9e]/12 p-3.5 space-y-1.5">
              {report.narrativeMessages.map((msg, idx) => (
                <p
                  key={idx}
                  className="font-serif text-xs sm:text-sm text-[#f4ead5] leading-relaxed"
                >
                  {msg}
                </p>
              ))}
            </div>
          </div>
        )}

        {/* Gains & Effects (Systemic Auto Modules OR Designer Custom Outcome Text) */}
        <div className="space-y-2">
          <div className="text-[10px] font-mono uppercase tracking-widest text-[#9d8e77]">
            {isCustomOutcomeMode ? 'Outcome Summary' : 'Gains & Effects'}
          </div>
          {isCustomOutcomeMode ? (
            <div
              data-testid="custom-outcome-display"
              className="space-y-2"
            >
              {report.customOutcomeLines!.map((line, idx) => (
                <MotionDiv
                  key={`custom_outcome_${idx}`}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.24, delay: idx * 0.05 }}
                  className={`flex items-start gap-2.5 px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm leading-relaxed font-serif ${
                    report.success
                      ? 'bg-[#17231b]/95 border-[#59a976]/40 text-[#e7f4eb]'
                      : 'bg-[#261515]/95 border-[#cf564e]/45 text-[#f7dcd9]'
                  }`}
                >
                  <ScrollText
                    size={15}
                    className={`shrink-0 mt-0.5 ${
                      report.success ? 'text-[#dfb563]' : 'text-[#cf564e]'
                    }`}
                  />
                  <span className="min-w-0 flex-1 break-words">{line}</span>
                </MotionDiv>
              ))}
            </div>
          ) : report.gains.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {report.gains.map((gain) => (
                <MotionDiv
                  key={gain.id}
                  data-testid="outcome-gain-module"
                  tabIndex={0}
                  initial={{ opacity: 0, scale: 0.94 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.24, delay: 0.05 }}
                  className={`group flex items-center gap-2.5 px-3 py-2 rounded-xl border font-mono text-xs tabular-nums overflow-hidden ${
                    gain.isPositive
                      ? 'bg-[#17231b] border-[#59a976]/35 text-[#a5dcba]'
                      : 'bg-[#261515] border-[#cf564e]/40 text-[#f4c0bc]'
                  }`}
                >
                  {renderGainIcon(gain)}
                  <div className="min-w-0 flex-1 overflow-hidden">
                    <MarqueeText
                      text={gain.amountText}
                      className="font-bold"
                      testId="outcome-gain-amount"
                    />
                    <MarqueeText
                      text={gain.label}
                      className="text-[10px] text-[#b6a68d] font-sans"
                      testId="outcome-gain-label"
                    />
                  </div>
                </MotionDiv>
              ))}
            </div>
          ) : (
            <div className="px-3.5 py-2.5 rounded-xl bg-[#241d17]/60 border border-[#e8ce9e]/10 text-xs text-[#b6a68d]">
              No items, gold, or stats changed from this action.
            </div>
          )}
        </div>

        {/* Player-Paced Continue Button */}
        <div className="pt-1 flex items-center justify-between gap-3">
          <span className="text-[11px] font-mono text-[#9d8e77] hidden sm:inline">
            Space or Enter to continue
          </span>
          <button
            type="button"
            data-testid="next-encounter-btn"
            onClick={onContinue}
            className="w-full sm:w-auto sm:ml-auto flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#dfb563] hover:bg-[#ecc981] text-[#120f0c] font-semibold text-xs sm:text-sm transition-colors cursor-pointer active:scale-95 whitespace-nowrap"
          >
            <span>{hasMoreEncounters ? 'Next Encounter' : 'Finish Location'}</span>
            <ArrowRight size={15} />
          </button>
        </div>
      </MotionDiv>
    </div>
  );
};
