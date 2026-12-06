import React, { useEffect, useState, useRef, useCallback } from 'react';
import { motion } from 'framer-motion';
import { audioService } from '../services/audioService';
import {
  computeDiceDropFrame,
  DiceDropFrame,
  getD20FaceValueForRange,
  projectD20Mesh,
  rollInRange,
} from '../services/diceService';

interface D20RollerProps {
  title?: string;
  subtitle?: string;
  attribute?: string;
  minRoll?: number;
  maxRoll?: number;
  rangeLabel?: string;
  modifier?: number;
  modifierLabel?: string;
  dc?: number;
  targetLabel?: string;
  predeterminedRoll?: number;
  subResultText?: string;
  scaledResult?: {
    label: string;
    finalValueText: string;
  };
  rollSpeed?: 'normal' | 'quick';
  onComplete?: (roll: number, total: number) => void;
}

const MotionDiv = motion.div as any;

const REST_FRAME: DiceDropFrame = {
  offsetX: 0,
  offsetY: 0,
  rx: 0,
  ry: 0,
  rz: 0,
  scale: 1,
  shadowScale: 1,
  shadowOpacity: 0.58,
  impactPulse: 0,
  bounceStage: 3,
};

export const D20Roller: React.FC<D20RollerProps> = ({
  title,
  subtitle,
  attribute = 'CHECK',
  minRoll = 1,
  maxRoll = 20,
  rangeLabel,
  modifier = 0,
  modifierLabel,
  dc,
  targetLabel = 'DC',
  predeterminedRoll,
  subResultText,
  scaledResult,
  rollSpeed = 'normal',
  onComplete,
}) => {
  const safeMin = Math.max(1, Math.floor(minRoll));
  const safeMax = Math.max(safeMin, Math.floor(maxRoll));
  const effectiveRangeLabel = rangeLabel || `${safeMin}-${safeMax}`;
  const hasThreshold = typeof dc === 'number' && !Number.isNaN(dc);

  const [rolling, setRolling] = useState(true);
  const [fadingOut, setFadingOut] = useState(false);
  const [finalRoll, setFinalRoll] = useState<number>(() =>
    typeof predeterminedRoll === 'number'
      ? Math.min(safeMax, Math.max(safeMin, Math.floor(predeterminedRoll)))
      : safeMax
  );
  const [displayRoll, setDisplayRoll] = useState<number>(finalRoll);
  const [resultState, setResultState] = useState<'none' | 'success' | 'fail'>('none');
  const [dropFrame, setDropFrame] = useState<DiceDropFrame>(() =>
    computeDiceDropFrame(0, { isQuick: rollSpeed === 'quick' })
  );

  const completedRef = useRef(false);
  const finalRollRef = useRef(finalRoll);
  const rafRef = useRef<number | null>(null);
  const autoDismissTimerRef = useRef<number | null>(null);
  const fadeTimerRef = useRef<number | null>(null);
  const lastBounceStageRef = useRef<number>(0);

  const clearTimers = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (autoDismissTimerRef.current !== null) {
      window.clearTimeout(autoDismissTimerRef.current);
      autoDismissTimerRef.current = null;
    }
    if (fadeTimerRef.current !== null) {
      window.clearTimeout(fadeTimerRef.current);
      fadeTimerRef.current = null;
    }
  }, []);

  const finishNow = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    clearTimers();
    const r = finalRollRef.current;
    if (onComplete) {
      onComplete(r, r + modifier);
    }
  }, [clearTimers, modifier, onComplete]);

  const scheduleAutoDismiss = useCallback(
    (holdMs: number) => {
      if (autoDismissTimerRef.current !== null) {
        window.clearTimeout(autoDismissTimerRef.current);
      }
      autoDismissTimerRef.current = window.setTimeout(() => {
        setFadingOut(true);
        fadeTimerRef.current = window.setTimeout(() => {
          finishNow();
        }, 200);
      }, holdMs);
    },
    [finishNow]
  );

  useEffect(() => {
    completedRef.current = false;
    lastBounceStageRef.current = 0;
    setRolling(true);
    setFadingOut(false);
    setResultState('none');

    const r =
      typeof predeterminedRoll === 'number'
        ? Math.min(safeMax, Math.max(safeMin, Math.floor(predeterminedRoll)))
        : rollInRange(safeMin, safeMax);

    finalRollRef.current = r;
    setFinalRoll(r);

    const total = r + modifier;
    const isStandardD20Check = safeMin === 1 && safeMax === 20 && hasThreshold;
    const isSuccess = hasThreshold
      ? isStandardD20Check
        ? r === 20 || (r !== 1 && total >= (dc as number))
        : total >= (dc as number)
      : true;

    const isQuick = rollSpeed === 'quick';
    // Slight deterministic horizontal entry angle per roll so each drop feels organic
    const driftXPx = (r % 2 === 0 ? -1 : 1) * (48 + (r % 5) * 9);
    const durationMs = isQuick ? 540 : 1020;
    const holdAfterSettleMs = isQuick ? 780 : 1450;
    const startTime = performance.now();

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) {
      setDropFrame(REST_FRAME);
      setDisplayRoll(r);
      setRolling(false);
      setResultState(isSuccess ? 'success' : 'fail');
      audioService.playUiSound(isSuccess ? 'success' : 'error');
      scheduleAutoDismiss(holdAfterSettleMs);
      return clearTimers;
    }

    const animateFrame = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, Math.max(0, elapsed / durationMs));
      const frame = computeDiceDropFrame(t, {
        isQuick,
        dropHeightPx: 330,
        driftXPx,
      });

      // Trigger crisp impact clacks on first & second surface contacts
      if (frame.bounceStage > lastBounceStageRef.current) {
        if (frame.bounceStage === 1 || frame.bounceStage === 2) {
          audioService.playUiSound('click');
        }
        lastBounceStageRef.current = frame.bounceStage;
      }

      setDropFrame(frame);

      if (t < 0.76) {
        const stepIdx = Math.floor(elapsed / 68);
        const cyclingVal = safeMin + ((stepIdx * 7 + r) % (safeMax - safeMin + 1));
        setDisplayRoll(cyclingVal);
      } else {
        setDisplayRoll(r);
      }

      if (t < 1) {
        rafRef.current = requestAnimationFrame(animateFrame);
      } else {
        setDropFrame(REST_FRAME);
        setDisplayRoll(r);
        setRolling(false);
        setResultState(isSuccess ? 'success' : 'fail');
        audioService.playUiSound(isSuccess ? 'success' : 'error');
        scheduleAutoDismiss(holdAfterSettleMs);
      }
    };

    rafRef.current = requestAnimationFrame(animateFrame);

    return clearTimers;
  }, [
    safeMin,
    safeMax,
    predeterminedRoll,
    modifier,
    dc,
    hasThreshold,
    rollSpeed,
    clearTimers,
    scheduleAutoDismiss,
  ]);

  const handleActionClick = useCallback(() => {
    if (rolling) {
      clearTimers();
      const r = finalRollRef.current;
      const total = r + modifier;
      const isStandardD20Check = safeMin === 1 && safeMax === 20 && hasThreshold;
      const isSuccess = hasThreshold
        ? isStandardD20Check
          ? r === 20 || (r !== 1 && total >= (dc as number))
          : total >= (dc as number)
        : true;
      setDropFrame(REST_FRAME);
      setDisplayRoll(r);
      setRolling(false);
      setResultState(isSuccess ? 'success' : 'fail');
      audioService.playUiSound(isSuccess ? 'success' : 'error');
      scheduleAutoDismiss(rollSpeed === 'quick' ? 750 : 1200);
      return;
    }
    finishNow();
  }, [
    rolling,
    clearTimers,
    modifier,
    safeMin,
    safeMax,
    hasThreshold,
    dc,
    scheduleAutoDismiss,
    rollSpeed,
    finishNow,
  ]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') {
        e.preventDefault();
        handleActionClick();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleActionClick]);

  const projectedFaces = projectD20Mesh({
    rx: dropFrame.rx,
    ry: dropFrame.ry,
    rz: dropFrame.rz,
    radius: 76,
    centerX: 100,
    centerY: 100,
  });

  const getFacetFill = (lighting: number, isPrimary: boolean) => {
    if (resultState === 'success') {
      const l = Math.round(24 + lighting * (isPrimary ? 26 : 18));
      return `hsl(42, 78%, ${l}%)`;
    }
    if (resultState === 'fail') {
      const l = Math.round(19 + lighting * (isPrimary ? 22 : 15));
      return `hsl(0, 72%, ${l}%)`;
    }
    const l = Math.round(14 + lighting * 18);
    return `hsl(222, 18%, ${l}%)`;
  };

  const strokeColor =
    resultState === 'success'
      ? '#facc15'
      : resultState === 'fail'
      ? '#f87171'
      : '#d9b664';

  const totalValue = finalRoll + modifier;
  const headerTitle = title || `${attribute.toUpperCase()} Check`;
  const modSign = modifier >= 0 ? `+${modifier}` : `${modifier}`;
  const outcomeLabel = hasThreshold
    ? safeMin === 1 && safeMax === 20 && finalRoll === 20
      ? 'Natural 20 · Success'
      : safeMin === 1 && safeMax === 20 && finalRoll === 1
      ? 'Natural 1 · Failed'
      : resultState === 'success'
      ? 'Success'
      : 'Failed'
    : null;

  return (
    <div
      data-testid="d20-roller-modal"
      data-roll-mode="screen-drop"
      data-roll-range={effectiveRangeLabel}
      onClick={handleActionClick}
      className={`fixed inset-0 z-[250] flex flex-col items-center justify-center cursor-pointer select-none overflow-hidden transition-opacity duration-200 ${
        fadingOut ? 'opacity-0' : 'opacity-100'
      }`}
    >
      {/* Frameless on-screen drop zone — zero modal box, zero backdrop blur wall */}
      <div className="relative flex flex-col items-center justify-center pointer-events-none">
        {/* Ground Contact Shadow + Bounce Impact Ripple directly on the live game screen */}
        <div className="relative w-52 h-52 flex items-center justify-center">
          {/* Dynamic tabletop shadow anchored at landing spot */}
          <div
            aria-hidden="true"
            className="absolute left-1/2 bottom-3 -translate-x-1/2 rounded-full"
            style={{
              width: '148px',
              height: '36px',
              background:
                'radial-gradient(ellipse at center, rgba(0,0,0,0.85) 0%, rgba(0,0,0,0.45) 45%, rgba(0,0,0,0) 75%)',
              opacity: dropFrame.shadowOpacity,
              transform: `translateX(${(dropFrame.offsetX * 0.85).toFixed(1)}px) scale(${dropFrame.shadowScale.toFixed(3)})`,
            }}
          />

          {/* Tactile Impact Ring when the die strikes the screen surface */}
          {dropFrame.impactPulse > 0.02 && (
            <div
              aria-hidden="true"
              className="absolute left-1/2 bottom-5 -translate-x-1/2 rounded-full border-2 border-[#dfb563]"
              style={{
                width: `${Math.round(86 + (1 - dropFrame.impactPulse) * 90)}px`,
                height: `${Math.round(20 + (1 - dropFrame.impactPulse) * 24)}px`,
                opacity: Number((dropFrame.impactPulse * 0.65).toFixed(3)),
                transform: `translateX(${(dropFrame.offsetX * 0.85).toFixed(1)}px)`,
              }}
            />
          )}

          {/* Soft aura glow behind settled die for crisp legibility over any artwork */}
          {!rolling && (
            <div
              aria-hidden="true"
              className="absolute inset-0 rounded-full transition-opacity duration-300"
              style={{
                background:
                  resultState === 'fail'
                    ? 'radial-gradient(circle, rgba(239,68,68,0.34) 0%, rgba(239,68,68,0.12) 45%, rgba(0,0,0,0) 72%)'
                    : 'radial-gradient(circle, rgba(250,204,21,0.34) 0%, rgba(250,204,21,0.12) 45%, rgba(0,0,0,0) 72%)',
              }}
            />
          )}

          {/* Physically Dropping & Bouncing 3D D20 SVG */}
          <svg
            viewBox="0 0 200 200"
            shapeRendering="crispEdges"
            className="w-44 h-44 sm:w-48 sm:h-48 overflow-visible drop-shadow-[0_12px_18px_rgba(0,0,0,0.75)]"
            style={{
              transform: `translate3d(${dropFrame.offsetX.toFixed(1)}px, ${dropFrame.offsetY.toFixed(1)}px, 0) scale(${dropFrame.scale.toFixed(3)})`,
              willChange: 'transform',
            }}
          >
            {projectedFaces.map((face) => {
              const isSettledCenter = !rolling && face.isPrimaryFace;
              const numVal = getD20FaceValueForRange(
                face.faceIndex,
                safeMin,
                safeMax,
                displayRoll
              );
              const numberOpacity = isSettledCenter
                ? 1
                : Math.max(0.24, Math.min(0.84, (face.normalZ - 0.1) * 0.95));

              return (
                <g key={face.faceIndex}>
                  <polygon
                    points={face.pointsAttr}
                    fill={getFacetFill(face.lighting, isSettledCenter)}
                    stroke={strokeColor}
                    strokeWidth={isSettledCenter ? 3 : 1.5}
                    strokeLinejoin="miter"
                  />
                  {face.normalZ > 0.18 && (
                    <text
                      x={face.centroidX}
                      y={face.centroidY + (isSettledCenter ? 1.5 : 1)}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fill={isSettledCenter ? '#ffffff' : '#f4ead5'}
                      opacity={numberOpacity}
                      fontWeight={isSettledCenter ? '700' : '600'}
                      fontSize={isSettledCenter ? (numVal >= 100 ? '17' : '22') : '10'}
                      fontFamily='"Silkscreen", "Pixelify Sans", monospace'
                      style={{
                        userSelect: 'none',
                        pointerEvents: 'none',
                      }}
                    >
                      {numVal}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>

        {/* Compact borderless floating caption directly below the landed die (no modal window) */}
        <div className="mt-2 flex flex-col items-center text-center px-5 py-2.5 max-w-sm rounded-xl bg-[#0b0a09]/92 shadow-[0_14px_34px_rgba(0,0,0,0.92)]">
          <div className="text-[11px] sm:text-xs font-serif font-bold tracking-wide text-[#f6ebd6]">
            {headerTitle}
            {hasThreshold && (
              <span className="ml-2 font-mono text-[#dfb563] tabular-nums">
                · {targetLabel} {dc}
              </span>
            )}
          </div>

          {rolling ? (
            <div className="mt-1 text-[11px] font-mono text-stone-300 tabular-nums">
              {subtitle ? `${subtitle} · ` : ''}
              Range {effectiveRangeLabel}
              {modifier !== 0 ? ` · ${modifierLabel || attribute.toUpperCase()} ${modSign}` : ''}
            </div>
          ) : (
            <MotionDiv
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2 }}
              className="mt-1 flex flex-col items-center"
            >
              <div className="flex items-baseline justify-center gap-1.5 font-mono tabular-nums text-[#f4ead5]">
                <span className="text-2xl sm:text-3xl font-bold text-[#facc15]">
                  {finalRoll}
                </span>
                {modifier !== 0 && (
                  <>
                    <span className="text-sm text-stone-200">{modSign}</span>
                    <span className="text-sm text-stone-400">=</span>
                    <span
                      className={`text-3xl sm:text-4xl font-bold ${
                        resultState === 'fail' ? 'text-red-400' : 'text-amber-300'
                      }`}
                    >
                      {totalValue}
                    </span>
                  </>
                )}
              </div>

              {outcomeLabel ? (
                <div
                  className={`text-xs sm:text-sm font-serif font-bold uppercase tracking-[0.18em] mt-0.5 ${
                    resultState === 'fail' ? 'text-red-400' : 'text-amber-300'
                  }`}
                >
                  {outcomeLabel}
                </div>
              ) : scaledResult ? (
                <div className="mt-0.5 text-xs font-mono tabular-nums text-emerald-300 font-bold">
                  {scaledResult.label} · {scaledResult.finalValueText}
                </div>
              ) : (
                <div className="mt-0.5 text-xs font-mono uppercase tracking-wider text-emerald-300 font-bold">
                  Result {totalValue}
                </div>
              )}

              {subResultText && (
                <div className="mt-1 text-xs font-mono text-stone-200">
                  {subResultText}
                </div>
              )}
            </MotionDiv>
          )}

          {/* Subtle frameless tap-to-skip button for instant keyboard/pointer advancement */}
          <button
            type="button"
            data-testid="d20-continue-btn"
            onClick={(e) => {
              e.stopPropagation();
              handleActionClick();
            }}
            className="pointer-events-auto mt-1.5 text-[11px] font-mono text-stone-400 hover:text-amber-200 transition-colors cursor-pointer"
          >
            {rolling ? 'Click to settle' : 'Click to continue'}
          </button>
        </div>
      </div>
    </div>
  );
};
