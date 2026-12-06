import {
  CutsceneActor,
  CutsceneActorAnimation,
  CutsceneActorExitAnimation,
  CutsceneActorIdleMotion,
  CutsceneBackgroundTransition,
  CutsceneOverlayTint,
  CutsceneScreenShake,
  CutsceneTextAnimation,
  CutsceneTextPosition,
  NarrativeBeat,
  NarrativeScene,
} from '../types';

export const ACTOR_ENTER_ANIMATIONS: Array<{ value: CutsceneActorAnimation; label: string }> = [
  { value: 'FADE_IN', label: 'Fade In' },
  { value: 'SLIDE_LEFT', label: 'Slide from Left' },
  { value: 'SLIDE_RIGHT', label: 'Slide from Right' },
  { value: 'SLIDE_UP', label: 'Rise from Below' },
  { value: 'SLIDE_DOWN', label: 'Drop from Above' },
  { value: 'ZOOM_IN', label: 'Zoom In' },
  { value: 'POP_BOUNCE', label: 'Pop Bounce' },
  { value: 'NONE', label: 'Instant Cut' },
];

export const ACTOR_EXIT_ANIMATIONS: Array<{ value: CutsceneActorExitAnimation; label: string }> = [
  { value: 'FADE_OUT', label: 'Fade Out' },
  { value: 'SLIDE_LEFT', label: 'Exit Left' },
  { value: 'SLIDE_RIGHT', label: 'Exit Right' },
  { value: 'SLIDE_DOWN', label: 'Sink Down' },
  { value: 'ZOOM_OUT', label: 'Shrink Out' },
  { value: 'NONE', label: 'Instant Cut' },
];

export const ACTOR_IDLE_MOTIONS: Array<{ value: CutsceneActorIdleMotion; label: string }> = [
  { value: 'NONE', label: 'Still' },
  { value: 'BREATHE', label: 'Subtle Breathe' },
  { value: 'FLOAT', label: 'Gentle Float' },
  { value: 'PULSE', label: 'Dramatic Pulse' },
];

export const BACKGROUND_TRANSITIONS: Array<{ value: CutsceneBackgroundTransition; label: string }> = [
  { value: 'FADE', label: 'Crossfade' },
  { value: 'ZOOM_IN', label: 'Slow Zoom In' },
  { value: 'ZOOM_OUT', label: 'Slow Pull Back' },
  { value: 'PAN_LEFT', label: 'Camera Pan Left' },
  { value: 'PAN_RIGHT', label: 'Camera Pan Right' },
  { value: 'FLASH', label: 'Flash Cut' },
  { value: 'CUT', label: 'Hard Cut' },
];

export const SCREEN_SHAKE_OPTIONS: Array<{ value: CutsceneScreenShake; label: string }> = [
  { value: 'NONE', label: 'Steady Camera' },
  { value: 'SUBTLE', label: 'Subtle Rumble' },
  { value: 'HEAVY', label: 'Heavy Impact' },
  { value: 'QUAKE', label: 'Earthquake' },
];

export const OVERLAY_TINT_OPTIONS: Array<{ value: CutsceneOverlayTint; label: string }> = [
  { value: 'NONE', label: 'Natural' },
  { value: 'NOIR', label: 'Noir Shadow' },
  { value: 'AMBER', label: 'Warm Torchlight' },
  { value: 'CRIMSON', label: 'Crimson Tension' },
  { value: 'MIST', label: 'Cool Mist' },
];

export const TEXT_ANIMATIONS: Array<{ value: CutsceneTextAnimation; label: string }> = [
  { value: 'FADE_UP', label: 'Fade Up' },
  { value: 'TYPEWRITER', label: 'Typewriter Reveal' },
  { value: 'SLIDE_LEFT', label: 'Slide In' },
  { value: 'FADE_IN', label: 'Soft Fade' },
  { value: 'NONE', label: 'Instant' },
];

export const TEXT_POSITIONS: Array<{ value: CutsceneTextPosition; label: string }> = [
  { value: 'BOTTOM', label: 'Bottom Stage' },
  { value: 'TOP', label: 'Top Banner' },
  { value: 'CENTER', label: 'Center Overlay' },
];

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, Number.isFinite(value) ? value : min));

const VALID_ENTER = new Set<CutsceneActorAnimation>(ACTOR_ENTER_ANIMATIONS.map((a) => a.value));
const VALID_EXIT = new Set<CutsceneActorExitAnimation>(ACTOR_EXIT_ANIMATIONS.map((a) => a.value));
const VALID_IDLE = new Set<CutsceneActorIdleMotion>(ACTOR_IDLE_MOTIONS.map((a) => a.value));
const VALID_BG_TRANS = new Set<CutsceneBackgroundTransition>(BACKGROUND_TRANSITIONS.map((a) => a.value));
const VALID_SHAKE = new Set<CutsceneScreenShake>(SCREEN_SHAKE_OPTIONS.map((a) => a.value));
const VALID_TINT = new Set<CutsceneOverlayTint>(OVERLAY_TINT_OPTIONS.map((a) => a.value));
const VALID_TEXT_ANIM = new Set<CutsceneTextAnimation>(TEXT_ANIMATIONS.map((a) => a.value));
const VALID_TEXT_POS = new Set<CutsceneTextPosition>(TEXT_POSITIONS.map((a) => a.value));

export function normalizeCutsceneActor(
  actor: Partial<CutsceneActor> | undefined,
  index = 0
): CutsceneActor {
  const enterAnim =
    actor?.enterAnimation && VALID_ENTER.has(actor.enterAnimation)
      ? actor.enterAnimation
      : 'FADE_IN';
  const exitAnim =
    actor?.exitAnimation && VALID_EXIT.has(actor.exitAnimation)
      ? actor.exitAnimation
      : 'FADE_OUT';
  const idle =
    actor?.idleMotion && VALID_IDLE.has(actor.idleMotion) ? actor.idleMotion : 'BREATHE';

  const enterDelaySec = clamp(Number(actor?.enterDelaySec ?? 0), 0, 30);
  const enterDurationSec = clamp(Number(actor?.enterDurationSec ?? 0.6), 0.05, 10);
  const rawExitAt = actor?.exitAtSec !== undefined ? Number(actor.exitAtSec) : 0;
  const exitAtSec = rawExitAt > 0 ? clamp(rawExitAt, 0.1, 60) : undefined;
  const exitDurationSec =
    actor?.exitDurationSec !== undefined
      ? clamp(Number(actor.exitDurationSec), 0.05, 10)
      : 0.45;

  return {
    id: (actor?.id || `actor_${index + 1}`).trim(),
    label: (actor?.label || `Actor ${index + 1}`).trim(),
    imageUrl: (actor?.imageUrl || 'hero_portrait.png').trim(),
    x: clamp(Number(actor?.x ?? 50), 0, 100),
    y: clamp(Number(actor?.y ?? 58), 0, 100),
    scale: clamp(Number(actor?.scale ?? 1), 0.3, 2.2),
    zIndex: Math.round(clamp(Number(actor?.zIndex ?? index + 1), 1, 20)),
    flipX: Boolean(actor?.flipX),
    opacity: clamp(Number(actor?.opacity ?? 1), 0.1, 1),
    enterAnimation: enterAnim,
    enterDelaySec,
    enterDurationSec,
    ...(exitAtSec ? { exitAtSec, exitAnimation: exitAnim, exitDurationSec } : {}),
    idleMotion: idle,
  };
}

export function createDefaultCutsceneActor(
  index = 0,
  overrides: Partial<CutsceneActor> = {}
): CutsceneActor {
  const defaultSlots = [
    { x: 26, y: 58, enterAnimation: 'SLIDE_LEFT' as CutsceneActorAnimation },
    { x: 74, y: 58, enterAnimation: 'SLIDE_RIGHT' as CutsceneActorAnimation },
    { x: 50, y: 54, enterAnimation: 'ZOOM_IN' as CutsceneActorAnimation },
    { x: 16, y: 62, enterAnimation: 'FADE_IN' as CutsceneActorAnimation },
    { x: 84, y: 62, enterAnimation: 'FADE_IN' as CutsceneActorAnimation },
  ];
  const slot = defaultSlots[index % defaultSlots.length];
  return normalizeCutsceneActor(
    {
      id: `actor_${Date.now()}_${index + 1}`,
      label: `Actor ${index + 1}`,
      imageUrl: 'hero_portrait.png',
      x: slot.x,
      y: slot.y,
      scale: 1,
      zIndex: index + 1,
      enterAnimation: slot.enterAnimation,
      enterDelaySec: Number((index * 0.35).toFixed(2)),
      enterDurationSec: 0.65,
      idleMotion: 'BREATHE',
      ...overrides,
    },
    index
  );
}

/**
 * Resolves the foreground actors for a beat.
 * If the beat uses the unified `actors` array, returns those normalized.
 * If a legacy beat only defined a single `portrait`, converts it seamlessly into a staged actor.
 */
export function resolveBeatActors(beat: NarrativeBeat): CutsceneActor[] {
  if (Array.isArray(beat.actors)) {
    return beat.actors.map((a, idx) => normalizeCutsceneActor(a, idx));
  }
  if (beat.portrait && beat.portrait.trim()) {
    return [
      normalizeCutsceneActor(
        {
          id: `${beat.id}_legacy_actor`,
          label: beat.speaker || beat.heading || 'Speaker',
          imageUrl: beat.portrait,
          x: 24,
          y: 56,
          scale: 1,
          zIndex: 2,
          enterAnimation: 'SLIDE_LEFT',
          enterDelaySec: 0.15,
          enterDurationSec: 0.55,
          idleMotion: 'BREATHE',
        },
        0
      ),
    ];
  }
  return [];
}

export function normalizeCutsceneBeatFields(beat: Partial<NarrativeBeat>): Partial<NarrativeBeat> {
  const backgroundTransition =
    beat.backgroundTransition && VALID_BG_TRANS.has(beat.backgroundTransition)
      ? beat.backgroundTransition
      : 'FADE';
  const screenShake =
    beat.screenShake && VALID_SHAKE.has(beat.screenShake) ? beat.screenShake : 'NONE';
  const overlayTint =
    beat.overlayTint && VALID_TINT.has(beat.overlayTint) ? beat.overlayTint : 'NONE';
  const textPosition =
    beat.textPosition && VALID_TEXT_POS.has(beat.textPosition) ? beat.textPosition : 'BOTTOM';
  const textAnimation =
    beat.textAnimation && VALID_TEXT_ANIM.has(beat.textAnimation) ? beat.textAnimation : 'FADE_UP';
  const durationSec =
    beat.durationSec !== undefined && Number(beat.durationSec) > 0
      ? clamp(Number(beat.durationSec), 0.5, 60)
      : 0;
  const textDelaySec = clamp(Number(beat.textDelaySec ?? 0.2), 0, 30);
  const textDurationSec = clamp(Number(beat.textDurationSec ?? 0.6), 0.1, 15);

  const normalizedActors = Array.isArray(beat.actors)
    ? beat.actors.map((a, idx) => normalizeCutsceneActor(a, idx))
    : undefined;

  return {
    backgroundTransition,
    screenShake,
    overlayTint,
    durationSec,
    textPosition,
    textAnimation,
    textDelaySec,
    textDurationSec,
    ...(normalizedActors ? { actors: normalizedActors } : {}),
  };
}

export function createBlankCutscene(index = 1): NarrativeScene {
  const id = `cutscene_${Date.now()}`;
  return {
    id,
    title: `New Cutscene ${index}`,
    subtitle: 'Staged Sequence',
    kind: 'CUTSCENE',
    backgroundImage: 'forest.jpg',
    summary: 'A staged cutscene with animated foreground actors, backdrop, and timed dialogue.',
    trigger: { type: 'MANUAL', once: false },
    beats: [
      {
        id: `${id}_beat_1`,
        heading: 'Opening Shot',
        speaker: 'Narrator',
        backgroundImage: 'forest.jpg',
        backgroundTransition: 'ZOOM_IN',
        screenShake: 'NONE',
        overlayTint: 'NONE',
        durationSec: 0,
        textPosition: 'BOTTOM',
        textAnimation: 'FADE_UP',
        textDelaySec: 0.35,
        textDurationSec: 0.6,
        actors: [
          normalizeCutsceneActor(
            {
              id: `${id}_actor_1`,
              label: 'Protagonist',
              imageUrl: 'hero_portrait.png',
              x: 28,
              y: 58,
              scale: 1,
              zIndex: 2,
              enterAnimation: 'SLIDE_LEFT',
              enterDelaySec: 0.15,
              enterDurationSec: 0.65,
              idleMotion: 'BREATHE',
            },
            0
          ),
        ],
        body: 'Write the dialogue or narration for this beat, drag foreground PNG actors onto the stage, and fine-tune their entrance timing.',
        caption: 'Act I',
      },
    ],
  };
}

/**
 * Computes the natural timeline span (in seconds) of a beat so timeline bars and previews scale cleanly.
 */
export function computeBeatTimelineSpanSec(beat: NarrativeBeat): number {
  const actors = resolveBeatActors(beat);
  let maxSec = Math.max(beat.durationSec || 0, (beat.textDelaySec ?? 0.2) + (beat.textDurationSec ?? 0.6) + 0.8, 3.5);
  for (const actor of actors) {
    const enterEnd = actor.enterDelaySec + actor.enterDurationSec + 0.5;
    const exitEnd = actor.exitAtSec ? actor.exitAtSec + (actor.exitDurationSec ?? 0.45) + 0.3 : 0;
    maxSec = Math.max(maxSec, enterEnd, exitEnd);
  }
  return Number(maxSec.toFixed(2));
}

export type ActorTimelinePhase = 'WAITING' | 'ENTERING' | 'ACTIVE' | 'EXITING' | 'EXITED';

export interface EvaluatedActorState {
  actor: CutsceneActor;
  phase: ActorTimelinePhase;
  visible: boolean;
  /** 0..1 progress within ENTERING or EXITING phase (1 when ACTIVE, 0 when WAITING/EXITED) */
  phaseProgress: number;
  /** Computed opacity multiplier (0..1) */
  opacity: number;
  /** Offset in pixels for slide/pop entrance/exit */
  offsetX: number;
  offsetY: number;
  /** Scale multiplier combined with actor.scale */
  scaleMultiplier: number;
}

export interface EvaluatedTextState {
  visible: boolean;
  progress: number;
  /** For TYPEWRITER animation, exact substring of beat.body revealed at elapsedSec */
  revealedBody: string;
}

export interface EvaluatedBeatTimeline {
  elapsedSec: number;
  actors: EvaluatedActorState[];
  text: EvaluatedTextState;
  autoAdvanceProgress: number; // 0..1 (0 if manual)
  shouldAutoAdvance: boolean;
}

const easeOutCubic = (t: number): number => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
const easeOutBack = (t: number): number => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const x = clamp(t, 0, 1);
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
};

/**
 * Pure deterministic evaluator of every actor's transform/opacity, dialogue text reveal,
 * and beat auto-advance state at `elapsedSec`.
 */
export function evaluateBeatTimeline(beat: NarrativeBeat, elapsedSec: number): EvaluatedBeatTimeline {
  const t = Math.max(0, Number.isFinite(elapsedSec) ? elapsedSec : 0);
  const actors = resolveBeatActors(beat);

  const evaluatedActors: EvaluatedActorState[] = actors.map((actor) => {
    const targetOpacity = actor.opacity ?? 1;
    const enterStart = actor.enterDelaySec;
    const enterDur = actor.enterAnimation === 'NONE' ? 0 : Math.max(0.05, actor.enterDurationSec);
    const enterEnd = enterStart + enterDur;
    const hasExit = Boolean(actor.exitAtSec && actor.exitAtSec > 0);
    const exitStart = hasExit ? Math.max(enterEnd, actor.exitAtSec!) : Infinity;
    const exitDur =
      actor.exitAnimation === 'NONE' ? 0 : Math.max(0.05, actor.exitDurationSec ?? 0.45);
    const exitEnd = exitStart + exitDur;

    if (t < enterStart) {
      return {
        actor,
        phase: 'WAITING',
        visible: false,
        phaseProgress: 0,
        opacity: 0,
        offsetX: 0,
        offsetY: 0,
        scaleMultiplier: 1,
      };
    }

    if (enterDur > 0 && t < enterEnd) {
      const rawP = clamp((t - enterStart) / enterDur, 0, 1);
      const p = actor.enterAnimation === 'POP_BOUNCE' ? easeOutBack(rawP) : easeOutCubic(rawP);
      let offsetX = 0;
      let offsetY = 0;
      let scaleMultiplier = 1;
      const opacity = targetOpacity * easeOutCubic(rawP);

      switch (actor.enterAnimation) {
        case 'SLIDE_LEFT':
          offsetX = -(1 - p) * 140;
          break;
        case 'SLIDE_RIGHT':
          offsetX = (1 - p) * 140;
          break;
        case 'SLIDE_UP':
          offsetY = (1 - p) * 110;
          break;
        case 'SLIDE_DOWN':
          offsetY = -(1 - p) * 110;
          break;
        case 'ZOOM_IN':
          scaleMultiplier = 0.72 + 0.28 * p;
          break;
        case 'POP_BOUNCE':
          scaleMultiplier = 0.5 + 0.5 * p;
          break;
        case 'FADE_IN':
        case 'NONE':
        default:
          break;
      }

      return {
        actor,
        phase: 'ENTERING',
        visible: true,
        phaseProgress: rawP,
        opacity,
        offsetX,
        offsetY,
        scaleMultiplier,
      };
    }

    if (hasExit && t >= exitEnd) {
      return {
        actor,
        phase: 'EXITED',
        visible: false,
        phaseProgress: 1,
        opacity: 0,
        offsetX: 0,
        offsetY: 0,
        scaleMultiplier: 1,
      };
    }

    if (hasExit && exitDur > 0 && t >= exitStart && t < exitEnd) {
      const rawP = clamp((t - exitStart) / exitDur, 0, 1);
      const p = easeOutCubic(rawP);
      let offsetX = 0;
      let offsetY = 0;
      let scaleMultiplier = 1;
      const opacity = targetOpacity * (1 - p);

      switch (actor.exitAnimation || 'FADE_OUT') {
        case 'SLIDE_LEFT':
          offsetX = -p * 140;
          break;
        case 'SLIDE_RIGHT':
          offsetX = p * 140;
          break;
        case 'SLIDE_DOWN':
          offsetY = p * 110;
          break;
        case 'ZOOM_OUT':
          scaleMultiplier = 1 - 0.3 * p;
          break;
        case 'FADE_OUT':
        case 'NONE':
        default:
          break;
      }

      return {
        actor,
        phase: 'EXITING',
        visible: true,
        phaseProgress: rawP,
        opacity,
        offsetX,
        offsetY,
        scaleMultiplier,
      };
    }

    return {
      actor,
      phase: 'ACTIVE',
      visible: true,
      phaseProgress: 1,
      opacity: targetOpacity,
      offsetX: 0,
      offsetY: 0,
      scaleMultiplier: 1,
    };
  });

  // Text timing evaluation
  const textDelay = beat.textDelaySec ?? 0.2;
  const textAnim = beat.textAnimation ?? 'FADE_UP';
  const body = beat.body || '';
  const textDur =
    textAnim === 'NONE'
      ? 0
      : textAnim === 'TYPEWRITER'
        ? Math.max(beat.textDurationSec ?? 1.6, Math.min(4.5, body.length * 0.025))
        : Math.max(0.1, beat.textDurationSec ?? 0.55);

  let textVisible = false;
  let textProgress = 0;
  let revealedBody = body;

  if (t >= textDelay) {
    textVisible = true;
    textProgress = textDur <= 0 ? 1 : clamp((t - textDelay) / textDur, 0, 1);
    if (textAnim === 'TYPEWRITER') {
      const count = Math.max(1, Math.floor(body.length * textProgress));
      revealedBody = body.slice(0, count);
    }
  } else {
    revealedBody = textAnim === 'TYPEWRITER' ? '' : body;
  }

  const autoDur = beat.durationSec && beat.durationSec > 0 ? beat.durationSec : 0;
  const autoAdvanceProgress = autoDur > 0 ? clamp(t / autoDur, 0, 1) : 0;
  const shouldAutoAdvance = autoDur > 0 && t >= autoDur;

  return {
    elapsedSec: t,
    actors: evaluatedActors,
    text: {
      visible: textVisible,
      progress: textProgress,
      revealedBody,
    },
    autoAdvanceProgress,
    shouldAutoAdvance,
  };
}
