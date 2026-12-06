import React, { useMemo, useRef } from 'react';
import { CutsceneActor, NarrativeBeat, NarrativeScene } from '../types';
import { assetService } from '../services/assetService';
import { evaluateBeatTimeline, resolveBeatActors } from '../services/cutsceneService';
import { Move } from 'lucide-react';

export interface CutsceneStageProps {
  scene: NarrativeScene;
  beat: NarrativeBeat;
  /** Elapsed time in seconds within the current beat */
  elapsedSec: number;
  /** True while clock is advancing; false when paused / editing */
  isPlaying?: boolean;
  /** Interactive studio mode enables drag-and-drop actor positioning and selection */
  interactive?: boolean;
  selectedActorId?: string | null;
  onSelectActor?: (actorId: string) => void;
  onMoveActor?: (actorId: string, x: number, y: number) => void;
  /** Compact mode slightly scales dialogue padding for editor preview */
  compact?: boolean;
  className?: string;
}

const TINT_OVERLAYS: Record<string, string> = {
  NONE: 'bg-transparent',
  NOIR: 'bg-slate-950/45 mix-blend-multiply',
  AMBER: 'bg-amber-900/28 mix-blend-soft-light',
  CRIMSON: 'bg-rose-950/36 mix-blend-multiply',
  MIST: 'bg-cyan-950/28 mix-blend-screen',
};

const getReducedMotion = (): boolean =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export const CutsceneStage: React.FC<CutsceneStageProps> = ({
  scene,
  beat,
  elapsedSec,
  isPlaying = true,
  interactive = false,
  selectedActorId = null,
  onSelectActor,
  onMoveActor,
  compact = false,
  className = '',
}) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef<{ actorId: string; pointerId: number } | null>(null);
  const reducedMotion = getReducedMotion();

  const timeline = useMemo(() => evaluateBeatTimeline(beat, elapsedSec), [beat, elapsedSec]);
  const allActors = useMemo(() => resolveBeatActors(beat), [beat]);

  const bgUrl = useMemo(() => {
    if (beat.media?.url && beat.media.kind === 'IMAGE' && beat.media.layout === 'BACKDROP') {
      return beat.media.url;
    }
    const ref = beat.backgroundImage || scene.backgroundImage || 'forest.jpg';
    const resolved = assetService.getBackgroundUrl(ref, `${scene.title} ${beat.heading}`);
    return resolved;
  }, [beat.backgroundImage, beat.heading, beat.media, scene.backgroundImage, scene.title]);

  const hasBackdropVideo =
    beat.media?.kind === 'VIDEO' && beat.media.layout === 'BACKDROP' && Boolean(beat.media.url);

  // Compute GPU-composited background transition transform & opacity
  const bgStyle = useMemo<React.CSSProperties>(() => {
    if (reducedMotion) {
      return { transform: 'scale(1.02)', opacity: 1 };
    }
    const trans = beat.backgroundTransition || 'FADE';
    const progress = Math.min(1, elapsedSec / 5.5);
    const fadeIn = Math.min(1, elapsedSec / 0.55);

    switch (trans) {
      case 'ZOOM_IN':
        return {
          transform: `scale(${(1.0 + progress * 0.12).toFixed(4)})`,
          opacity: fadeIn,
        };
      case 'ZOOM_OUT':
        return {
          transform: `scale(${(1.13 - progress * 0.11).toFixed(4)})`,
          opacity: fadeIn,
        };
      case 'PAN_LEFT':
        return {
          transform: `scale(1.12) translateX(${(3 - progress * 6).toFixed(3)}%)`,
          opacity: fadeIn,
        };
      case 'PAN_RIGHT':
        return {
          transform: `scale(1.12) translateX(${(-3 + progress * 6).toFixed(3)}%)`,
          opacity: fadeIn,
        };
      case 'FLASH':
        return {
          transform: 'scale(1.03)',
          opacity: 1,
          filter: elapsedSec < 0.35 ? `brightness(${(2.2 - (elapsedSec / 0.35) * 1.2).toFixed(2)})` : 'brightness(1)',
        };
      case 'CUT':
        return { transform: 'scale(1.02)', opacity: 1 };
      case 'FADE':
      default:
        return {
          transform: `scale(${(1.02 + progress * 0.04).toFixed(4)})`,
          opacity: fadeIn,
        };
    }
  }, [beat.backgroundTransition, elapsedSec, reducedMotion]);

  // Compute camera shake transform (active in opening 1.0s of the beat)
  const shakeStyle = useMemo<React.CSSProperties>(() => {
    if (reducedMotion || !isPlaying) return {};
    const shake = beat.screenShake || 'NONE';
    if (shake === 'NONE' || elapsedSec > 1.1) return {};
    const decay = Math.max(0, 1 - elapsedSec / 1.1);
    const amp = shake === 'QUAKE' ? 12 : shake === 'HEAVY' ? 7 : 3;
    const dx = Math.sin(elapsedSec * 52) * amp * decay;
    const dy = Math.cos(elapsedSec * 41) * (amp * 0.7) * decay;
    return { transform: `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0)` };
  }, [beat.screenShake, elapsedSec, isPlaying, reducedMotion]);

  const computeIdleTransform = (actor: CutsceneActor, phase: string): { ix: number; iy: number; iscale: number } => {
    if (reducedMotion || phase !== 'ACTIVE') return { ix: 0, iy: 0, iscale: 1 };
    const idle = actor.idleMotion || 'NONE';
    if (idle === 'NONE') return { ix: 0, iy: 0, iscale: 1 };
    const t = elapsedSec;
    if (idle === 'BREATHE') {
      return { ix: 0, iy: Math.sin(t * 2.1) * 2.5, iscale: 1 + Math.sin(t * 2.1) * 0.015 };
    }
    if (idle === 'FLOAT') {
      return { ix: Math.cos(t * 1.3) * 3, iy: Math.sin(t * 1.9) * 7, iscale: 1 };
    }
    if (idle === 'PULSE') {
      return { ix: 0, iy: 0, iscale: 1 + Math.sin(t * 3.4) * 0.035 };
    }
    return { ix: 0, iy: 0, iscale: 1 };
  };

  // Dragging foreground actors inside Cutscene Studio
  const updateActorCoordsFromPointer = (clientX: number, clientY: number, actorId: string) => {
    if (!stageRef.current || !onMoveActor) return;
    const rect = stageRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const rawX = ((clientX - rect.left) / rect.width) * 100;
    const rawY = ((clientY - rect.top) / rect.height) * 100;
    const x = Math.round(Math.min(100, Math.max(0, rawX)) * 10) / 10;
    const y = Math.round(Math.min(100, Math.max(0, rawY)) * 10) / 10;
    onMoveActor(actorId, x, y);
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!interactive || !draggingRef.current) return;
    updateActorCoordsFromPointer(e.clientX, e.clientY, draggingRef.current.actorId);
  };

  const handleStagePointerUp = () => {
    draggingRef.current = null;
  };

  const textPos = beat.textPosition || 'BOTTOM';
  const textAnim = beat.textAnimation || 'FADE_UP';
  const textProgress = reducedMotion ? 1 : timeline.text.progress;
  const showText = interactive && !isPlaying ? true : timeline.text.visible;

  const textAnimStyle = useMemo<React.CSSProperties>(() => {
    if (!showText) {
      return { opacity: 0, pointerEvents: 'none' };
    }
    if (reducedMotion || (interactive && !isPlaying)) {
      return { opacity: 1, transform: 'none' };
    }
    const p = textProgress;
    switch (textAnim) {
      case 'FADE_UP':
        return {
          opacity: p,
          transform: `translate3d(0, ${((1 - p) * 18).toFixed(1)}px, 0)`,
        };
      case 'SLIDE_LEFT':
        return {
          opacity: p,
          transform: `translate3d(${((1 - p) * 28).toFixed(1)}px, 0, 0)`,
        };
      case 'FADE_IN':
        return { opacity: p };
      case 'TYPEWRITER':
      case 'NONE':
      default:
        return { opacity: 1 };
    }
  }, [showText, reducedMotion, interactive, isPlaying, textProgress, textAnim]);

  const textContainerPosClass =
    textPos === 'TOP'
      ? 'top-3 sm:top-5 inset-x-3 sm:inset-x-8'
      : textPos === 'CENTER'
        ? 'top-1/2 -translate-y-1/2 inset-x-4 sm:inset-x-12'
        : 'bottom-3 sm:bottom-5 inset-x-3 sm:inset-x-8';

  const displayedBody =
    interactive && !isPlaying ? beat.body : timeline.text.revealedBody;

  const hasTextContent = Boolean(beat.heading || beat.speaker || beat.body);

  return (
    <div
      ref={stageRef}
      data-testid="cutscene-stage"
      onPointerMove={handleStagePointerMove}
      onPointerUp={handleStagePointerUp}
      onPointerLeave={handleStagePointerUp}
      className={`relative w-full aspect-video overflow-hidden bg-[#0a0a0e] select-none ${className}`}
    >
      {/* Camera Shake Wrapper */}
      <div className="absolute inset-0 will-change-transform" style={shakeStyle}>
        {/* Background Layer */}
        {hasBackdropVideo ? (
          <video
            src={beat.media!.url}
            autoPlay
            loop={beat.media!.loop !== false}
            muted={beat.media!.muted !== false}
            playsInline
            className="absolute inset-0 w-full h-full object-cover will-change-transform"
            style={bgStyle}
          />
        ) : (
          <img
            src={bgUrl}
            alt={beat.heading || scene.title}
            draggable={false}
            className="absolute inset-0 w-full h-full object-cover will-change-transform"
            style={bgStyle}
          />
        )}

        {/* Atmospheric Color Tint */}
        <div
          className={`absolute inset-0 pointer-events-none transition-colors duration-300 ${
            TINT_OVERLAYS[beat.overlayTint || 'NONE'] || ''
          }`}
        />

        {/* Cinema Letterbox & Readability Vignette */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(ellipse at center, rgba(0,0,0,0.06) 42%, rgba(0,0,0,0.62) 100%), linear-gradient(to top, rgba(6,6,10,0.82) 0%, rgba(6,6,10,0.18) 38%, rgba(6,6,10,0.34) 100%)',
          }}
        />

        {/* Subtle Editor Safe-Grid */}
        {interactive && (
          <div
            className="absolute inset-0 pointer-events-none opacity-20"
            style={{
              backgroundImage:
                'linear-gradient(to right, rgba(255,255,255,0.09) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.09) 1px, transparent 1px)',
              backgroundSize: '10% 10%',
            }}
          />
        )}

        {/* Foreground PNG Actors Layer */}
        <div className="absolute inset-0 pointer-events-none">
          {timeline.actors.map((evalActor) => {
            const { actor, phase, visible, opacity, offsetX, offsetY, scaleMultiplier } = evalActor;
            const isSelected = interactive && selectedActorId === actor.id;
            const showGhostInEditor = interactive && !isPlaying && !visible;
            const shouldRender = visible || showGhostInEditor;
            if (!shouldRender) return null;

            const idle = computeIdleTransform(actor, phase);
            const finalOpacity = showGhostInEditor
              ? Math.max(0.32, (actor.opacity ?? 1) * 0.45)
              : opacity;
            const finalScaleX = (actor.flipX ? -1 : 1) * actor.scale * scaleMultiplier * idle.iscale;
            const finalScaleY = actor.scale * scaleMultiplier * idle.iscale;
            const tx = (showGhostInEditor ? 0 : offsetX) + idle.ix;
            const ty = (showGhostInEditor ? 0 : offsetY) + idle.iy;
            const imgSrc = assetService.getAvatarUrl(actor.imageUrl, actor.label);

            return (
              <div
                key={actor.id}
                data-testid={`cutscene-actor-${actor.id}`}
                data-phase={phase}
                onPointerDown={(e) => {
                  if (!interactive) return;
                  e.stopPropagation();
                  onSelectActor?.(actor.id);
                  draggingRef.current = { actorId: actor.id, pointerId: e.pointerId };
                  try {
                    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                  } catch {
                    // pointer capture optional in headless environments
                  }
                }}
                style={{
                  left: `${actor.x}%`,
                  top: `${actor.y}%`,
                  zIndex: actor.zIndex,
                  opacity: finalOpacity,
                  transform: `translate3d(-50%, -50%, 0) translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) scale(${finalScaleX.toFixed(3)}, ${finalScaleY.toFixed(3)})`,
                }}
                className={`absolute will-change-transform ${
                  interactive ? 'pointer-events-auto cursor-grab active:cursor-grabbing' : ''
                }`}
              >
                <div
                  className={`relative flex items-center justify-center ${
                    compact ? 'w-24 h-28 sm:w-32 sm:h-36' : 'w-32 h-36 sm:w-44 sm:h-52 md:w-52 md:h-60'
                  } ${
                    isSelected
                      ? 'ring-2 ring-amber-400/90 rounded-xl bg-amber-400/5 shadow-[0_0_24px_rgba(251,191,36,0.28)]'
                      : ''
                  }`}
                >
                  <img
                    src={imgSrc}
                    alt={actor.label}
                    draggable={false}
                    className="w-full h-full object-contain rounded-xl drop-shadow-[0_14px_22px_rgba(0,0,0,0.85)]"
                  />
                  {interactive && isSelected && (
                    <div
                      style={{ transform: actor.flipX ? 'scaleX(-1)' : undefined }}
                      className="absolute -top-6 left-1/2 -translate-x-1/2 whitespace-nowrap bg-amber-500 text-stone-950 text-[10px] font-bold px-2 py-0.5 rounded flex items-center gap-1 shadow-lg"
                    >
                      <Move size={10} />
                      {actor.label} ({Math.round(actor.x)}%, {Math.round(actor.y)}%)
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Optional Framed Media Attachment (non-backdrop) */}
        {beat.media?.url && beat.media.layout !== 'BACKDROP' && (
          <div className="absolute top-4 right-4 z-20 w-44 sm:w-60 rounded-lg overflow-hidden bg-black/75 shadow-2xl">
            {beat.media.kind === 'VIDEO' ? (
              <video
                src={beat.media.url}
                autoPlay
                loop={beat.media.loop !== false}
                muted={beat.media.muted !== false}
                playsInline
                className="w-full h-28 sm:h-36 object-cover"
              />
            ) : (
              <img
                src={beat.media.url}
                alt={beat.media.caption || beat.heading}
                className="w-full h-28 sm:h-36 object-cover"
              />
            )}
          </div>
        )}

        {/* Timed Text / Dialogue Overlay */}
        {hasTextContent && (
          <div
            data-testid="cutscene-dialogue-box"
            style={textAnimStyle}
            className={`absolute z-30 ${textContainerPosClass} pointer-events-none transition-[opacity] duration-150`}
          >
            <div
              className={`mx-auto max-w-3xl rounded-xl bg-[#0d0d13]/84 backdrop-blur-md shadow-[0_14px_40px_rgba(0,0,0,0.72)] ${
                compact ? 'px-4 py-3' : 'px-5 py-4 sm:px-7 sm:py-5'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  {beat.speaker && (
                    <span
                      className={`font-bold uppercase tracking-[0.14em] text-amber-300 ${
                        compact ? 'text-[11px]' : 'text-xs sm:text-sm'
                      }`}
                    >
                      {beat.speaker}
                    </span>
                  )}
                  {beat.heading && (
                    <span
                      className={`font-serif font-bold text-stone-100 truncate ${
                        compact ? 'text-xs' : 'text-sm sm:text-base'
                      }`}
                    >
                      {beat.speaker ? `— ${beat.heading}` : beat.heading}
                    </span>
                  )}
                </div>
                {beat.caption && (
                  <span className="text-[10px] uppercase tracking-[0.18em] text-stone-400 shrink-0">
                    {beat.caption}
                  </span>
                )}
              </div>

              {beat.body && (
                <p
                  className={`font-serif text-stone-100/95 leading-relaxed ${
                    compact ? 'text-xs line-clamp-3' : 'text-sm sm:text-base md:text-[17px]'
                  }`}
                >
                  {displayedBody}
                </p>
              )}
            </div>
          </div>
        )}

        {/* Empty-actors helper hint in Studio */}
        {interactive && allActors.length === 0 && (
          <div className="absolute top-3 left-3 z-20 bg-black/60 text-stone-300 text-[11px] px-2.5 py-1 rounded">
            No foreground PNG actors on this beat yet — click &ldquo;Add Actor&rdquo; below
          </div>
        )}
      </div>
    </div>
  );
};
