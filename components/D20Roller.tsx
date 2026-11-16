import React, { useEffect, useState, useRef, useCallback } from 'react';
import { motion } from 'framer-motion';
import { audioService } from '../services/audioService';
import {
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
  const [finalRoll, setFinalRoll] = useState<number>(() =>
    typeof predeterminedRoll === 'number'
      ? Math.min(safeMax, Math.max(safeMin, Math.floor(predeterminedRoll)))
      : safeMax
  );
  const [displayRoll, setDisplayRoll] = useState<number>(finalRoll);
  const [resultState, setResultState] = useState<'none' | 'success' | 'fail'>('none');
  const [rotation, setRotation] = useState<{ rx: number; ry: number; rz: number }>({
    rx: 12.5,
    ry: -9.4,
    rz: 6.2,
  });
  const [dieScale, setDieScale] = useState<number>(0.88);

  const completedRef = useRef(false);
  const finalRollRef = useRef(finalRoll);
  const rafRef = useRef<number | null>(null);

  const finishNow = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    const r = finalRollRef.current;
    if (onComplete) {
      onComplete(r, r + modifier);
    }
  }, [modifier, onComplete]);

  useEffect(() => {
    completedRef.current = false;
    setRolling(true);
    setResultState('none');

    audioService.playUiSound('click');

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

    // True 3D tumbling animation decelerating smoothly to (0, 0, 0) where Face 0 faces camera
    const isQuick = rollSpeed === 'quick';
    const startRx = isQuick ? Math.PI * 4 : Math.PI * 6; // 2 or 3 full X rotations
    const startRy = isQuick ? -Math.PI * 2 : -Math.PI * 4;
    const startRz = isQuick ? Math.PI * 2 : Math.PI * 2;
    const durationMs = isQuick ? 460 : 1050;
    const startTime = performance.now();

    const animateFrame = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, Math.max(0, elapsed / durationMs));
      // Quartic ease-out so the die spins briskly and settles onto Face 0
      const easeOut = 1 - Math.pow(1 - t, 4);
      const remaining = 1 - easeOut;

      setRotation({
        rx: startRx * remaining,
        ry: startRy * remaining,
        rz: startRz * remaining,
      });

      // Physical bounce scale curve
      const bounceScale =
        t < 0.35
          ? 0.88 + (t / 0.35) * 0.2
          : t < 0.85
          ? 1.08 - ((t - 0.35) / 0.5) * 0.1
          : 0.98 + ((t - 0.85) / 0.15) * 0.08;
      setDieScale(bounceScale);

      if (t < 0.78) {
        const stepIdx = Math.floor(elapsed / 70);
        const cyclingVal = safeMin + ((stepIdx * 7 + r) % (safeMax - safeMin + 1));
        setDisplayRoll(cyclingVal);
      } else {
        setDisplayRoll(r);
      }

      if (t < 1) {
        rafRef.current = requestAnimationFrame(animateFrame);
      } else {
        setRotation({ rx: 0, ry: 0, rz: 0 });
        setDieScale(1.06);
        setDisplayRoll(r);
        setRolling(false);
        setResultState(isSuccess ? 'success' : 'fail');

        if (isSuccess) {
          audioService.playUiSound('success');
        } else {
          audioService.playUiSound('error');
        }
      }
    };

    rafRef.current = requestAnimationFrame(animateFrame);

    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [safeMin, safeMax, predeterminedRoll, modifier, dc, hasThreshold, rollSpeed]);

  const handleActionClick = useCallback(() => {
    if (rolling) {
      // If clicked while spinning, snap immediately to settled result so player can see the roll
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      const r = finalRollRef.current;
      const total = r + modifier;
      const isStandardD20Check = safeMin === 1 && safeMax === 20 && hasThreshold;
      const isSuccess = hasThreshold
        ? isStandardD20Check
          ? r === 20 || (r !== 1 && total >= (dc as number))
          : total >= (dc as number)
        : true;
      setRotation({ rx: 0, ry: 0, rz: 0 });
      setDieScale(1.06);
      setDisplayRoll(r);
      setRolling(false);
      setResultState(isSuccess ? 'success' : 'fail');
      return;
    }
    finishNow();
  }, [rolling, modifier, safeMin, safeMax, hasThreshold, dc, finishNow]);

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
    rx: rotation.rx,
    ry: rotation.ry,
    rz: rotation.rz,
    radius: 78,
    centerX: 100,
    centerY: 102,
  });

  const getFacetFill = (lighting: number, isPrimary: boolean) => {
    if (resultState === 'success') {
      const l = Math.round(22 + lighting * (isPrimary ? 26 : 18));
      return `hsl(42, 78%, ${l}%)`;
    }
    if (resultState === 'fail') {
      const l = Math.round(18 + lighting * (isPrimary ? 22 : 15));
      return `hsl(0, 72%, ${l}%)`;
    }
    const l = Math.round(12 + lighting * 18);
    return `hsl(220, 16%, ${l}%)`;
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

  return (
    <div
      data-testid="d20-roller-modal"
      data-roll-range={effectiveRangeLabel}
      onClick={handleActionClick}
      className="fixed inset-0 z-[250] flex items-center justify-center bg-black/80 backdrop-blur-md cursor-pointer select-none p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex flex-col items-center justify-center relative px-6 py-5 rounded-2xl bg-[#111316]/95 border border-white/15 shadow-2xl max-w-sm w-full"
      >
        {/* Header & Roll Range Info */}
        <div className="text-center mb-3 z-10 w-full">
          <div className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#d9b664] mb-1">
            D20 Dice Roll · Range {effectiveRangeLabel}
          </div>
          <h2 className="text-lg sm:text-xl font-display font-bold text-[#f3efe7] uppercase tracking-wider leading-tight">
            {headerTitle}
          </h2>
          {subtitle && (
            <p className="text-xs text-stone-400 mt-0.5 font-sans">{subtitle}</p>
          )}
          <div className="flex flex-wrap items-center justify-center gap-2.5 mt-2.5 text-xs font-mono tabular-nums text-stone-300 border-t border-b border-white/10 py-1.5">
            <span>
              Roll Numbers: <strong className="text-[#d9b664]">{effectiveRangeLabel}</strong>
            </span>
            {modifier !== 0 && (
              <>
                <span className="text-stone-600">·</span>
                <span>
                  {modifierLabel || `${attribute.toUpperCase()} Mod`}:{' '}
                  <strong className="text-stone-100">{modSign}</strong>
                </span>
              </>
            )}
            {hasThreshold && (
              <>
                <span className="text-stone-600">·</span>
                <span>
                  {targetLabel}: <strong className="text-amber-300">{dc}</strong>
                </span>
              </>
            )}
          </div>
        </div>

        {/* True 3D-Projected Watertight Icosahedron (D20) SVG Stage */}
        <div className="w-48 h-48 flex items-center justify-center relative my-1">
          {!rolling && (
            <div
              className="absolute inset-6 rounded-full transition-opacity duration-500 blur-2xl opacity-45 pointer-events-none"
              style={{
                background:
                  resultState === 'success'
                    ? '#facc15'
                    : resultState === 'fail'
                    ? '#ef4444'
                    : '#d9b664',
              }}
            />
          )}

          <svg
            viewBox="0 0 200 200"
            className="w-48 h-48 overflow-visible drop-shadow-[0_14px_24px_rgba(0,0,0,0.85)]"
            style={{
              transform: `scale(${dieScale.toFixed(3)})`,
              transition: rolling ? 'none' : 'transform 0.25s ease-out',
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
                : Math.max(0.18, Math.min(0.82, (face.normalZ - 0.1) * 0.95));

              return (
                <g key={face.faceIndex}>
                  <polygon
                    points={face.pointsAttr}
                    fill={getFacetFill(face.lighting, isSettledCenter)}
                    stroke={strokeColor}
                    strokeWidth={isSettledCenter ? 2.4 : 1.35}
                    strokeLinejoin="round"
                  />
                  {face.normalZ > 0.18 && (
                    <text
                      x={face.centroidX}
                      y={face.centroidY + (isSettledCenter ? 1.5 : 1)}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fill={isSettledCenter ? '#ffffff' : '#e7e5e4'}
                      opacity={numberOpacity}
                      fontWeight={isSettledCenter ? '800' : '600'}
                      fontSize={isSettledCenter ? (numVal >= 100 ? '18' : '22') : '10'}
                      fontFamily="ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"
                      style={{
                        userSelect: 'none',
                        pointerEvents: 'none',
                        textShadow: isSettledCenter
                          ? '0 2px 6px rgba(0,0,0,0.95)'
                          : '0 1px 2px rgba(0,0,0,0.85)',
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

        {/* Result Breakdown */}
        <div className="min-h-[86px] flex flex-col items-center justify-center z-10 mt-1 w-full">
          {rolling ? (
            <div className="text-xs font-mono text-stone-300 uppercase tracking-widest">
              Rolling D20 ({effectiveRangeLabel})...
            </div>
          ) : (
            <MotionDiv
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25 }}
              className="text-center w-full"
            >
              <div className="flex items-baseline justify-center gap-2 text-[#f3efe7] font-mono tabular-nums">
                <span className="text-xs text-stone-400 uppercase">Rolled</span>
                <span className="text-2xl font-bold text-[#d9b664]">{finalRoll}</span>
                <span className="text-xs text-stone-400">({effectiveRangeLabel})</span>
                {modifier !== 0 && (
                  <>
                    <span className="text-sm text-stone-300">{modSign}</span>
                    <span className="text-sm text-stone-500">=</span>
                    <span
                      className={`text-3xl font-bold ${
                        resultState === 'success' ? 'text-amber-300' : 'text-red-400'
                      }`}
                    >
                      {totalValue}
                    </span>
                  </>
                )}
              </div>

              {hasThreshold ? (
                <div
                  className={`text-sm font-display font-bold uppercase tracking-[0.2em] mt-1 ${
                    resultState === 'success' ? 'text-amber-300' : 'text-red-400'
                  }`}
                >
                  {safeMin === 1 && safeMax === 20 && finalRoll === 20
                    ? 'Natural 20 · Success'
                    : safeMin === 1 && safeMax === 20 && finalRoll === 1
                    ? 'Natural 1 · Failed'
                    : resultState === 'success'
                    ? 'Success'
                    : 'Failed'}
                </div>
              ) : scaledResult ? (
                <div className="mt-1.5 flex flex-wrap items-center justify-center gap-1.5 text-xs font-mono tabular-nums">
                  <span className="text-amber-300 font-semibold">{scaledResult.label}</span>
                  <span className="text-stone-500">·</span>
                  <span className="text-emerald-300 font-bold">{scaledResult.finalValueText}</span>
                </div>
              ) : (
                <div className="text-xs font-mono uppercase tracking-wider text-emerald-300 mt-1">
                  Total Result: {totalValue}
                </div>
              )}

              {subResultText && (
                <div className="mt-1.5 text-xs font-mono text-stone-300 bg-[#16191e] border border-white/10 rounded-lg px-2.5 py-1">
                  {subResultText}
                </div>
              )}
            </MotionDiv>
          )}
        </div>

        <button
          type="button"
          data-testid="d20-continue-btn"
          onClick={handleActionClick}
          className="mt-3 w-full py-2.5 px-4 rounded-xl bg-[#d9b664] hover:bg-[#e5c77e] text-[#0b0d0e] font-semibold text-xs uppercase tracking-wider transition-colors cursor-pointer"
        >
          {rolling ? 'Reveal Roll Now' : 'Continue →'}
        </button>
      </div>
    </div>
  );
};
