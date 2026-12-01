import {
  DirectorFadeStyle,
  DirectorShakeIntensity,
  DirectorStepType,
  NarrativeDirectorStep,
  NarrativeMediaAttachment,
  NarrativeScene,
} from '../types';
import { normalizeNarrativeMedia } from './narrativeMediaService';

export interface CompiledDirectorCue {
  id: string;
  stepId: string;
  type: DirectorStepType;
  durationMs: number;
  autoAdvance: boolean;
  /** Backdrop image carried forward across cues */
  backgroundImage: string;
  /** Segment display payload (present on SEGMENT cues) */
  heading?: string;
  speaker?: string;
  portrait?: string;
  media?: NarrativeMediaAttachment;
  body?: string;
  caption?: string;
  sourceSceneTitle?: string;
  /** Fade payload */
  fadeStyle?: DirectorFadeStyle;
  /** Shake payload */
  shakeIntensity?: DirectorShakeIntensity;
  /** Delay caption */
  holdCaption?: string;
}

export interface DirectorRecipe {
  id: string;
  name: string;
  description: string;
  buildSteps: (defaultSceneId?: string) => NarrativeDirectorStep[];
}

const makeStepId = (prefix: string): string =>
  `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

export function clampDirectorDuration(
  type: DirectorStepType,
  value: number | undefined
): number {
  const num = Number(value);
  if (!Number.isFinite(num)) {
    if (type === 'FADE') return 0.8;
    if (type === 'SHAKE') return 0.6;
    if (type === 'DELAY') return 1.5;
    return 4;
  }
  if (type === 'SEGMENT') {
    if (num <= 0) return 0; // Manual advance
    return Math.min(20, Math.max(1, Math.round(num * 10) / 10));
  }
  if (type === 'SHAKE') {
    return Math.min(3, Math.max(0.2, Math.round(num * 10) / 10));
  }
  if (type === 'FADE') {
    return Math.min(4, Math.max(0.2, Math.round(num * 10) / 10));
  }
  return Math.min(10, Math.max(0.3, Math.round(num * 10) / 10));
}

export function normalizeDirectorStep(
  raw: Partial<NarrativeDirectorStep>,
  idx = 0
): NarrativeDirectorStep {
  const type: DirectorStepType =
    raw.type === 'DELAY' || raw.type === 'FADE' || raw.type === 'SHAKE'
      ? raw.type
      : 'SEGMENT';

  const base: NarrativeDirectorStep = {
    id: (raw.id || `dir_step_${idx + 1}`).trim(),
    type,
    durationSec: clampDirectorDuration(type, raw.durationSec),
  };

  if (type === 'SEGMENT') {
    if (raw.sceneId?.trim()) {
      base.sceneId = raw.sceneId.trim();
    } else {
      base.heading = raw.heading?.trim() || 'Story Moment';
      base.speaker = raw.speaker?.trim() || undefined;
      base.portrait = raw.portrait?.trim() || undefined;
      base.backgroundImage = raw.backgroundImage?.trim() || undefined;
      base.media = normalizeNarrativeMedia(raw.media);
      base.body =
        raw.body?.trim() ||
        'Write a short story moment to play automatically in this sequence.';
      base.caption = raw.caption?.trim() || undefined;
    }
  } else if (type === 'FADE') {
    base.fadeStyle =
      raw.fadeStyle === 'FROM_BLACK' ||
      raw.fadeStyle === 'TO_AMBER' ||
      raw.fadeStyle === 'FLASH'
        ? raw.fadeStyle
        : 'TO_BLACK';
  } else if (type === 'SHAKE') {
    base.shakeIntensity =
      raw.shakeIntensity === 'SUBTLE' || raw.shakeIntensity === 'QUAKE'
        ? raw.shakeIntensity
        : 'HEAVY';
  } else if (type === 'DELAY') {
    base.holdCaption = raw.holdCaption?.trim() || undefined;
  }

  return base;
}

export function createDirectorStep(
  type: DirectorStepType,
  options?: { sceneId?: string; backgroundImage?: string }
): NarrativeDirectorStep {
  if (type === 'FADE') {
    return {
      id: makeStepId('fade'),
      type: 'FADE',
      fadeStyle: 'TO_BLACK',
      durationSec: 0.8,
    };
  }
  if (type === 'SHAKE') {
    return {
      id: makeStepId('shake'),
      type: 'SHAKE',
      shakeIntensity: 'HEAVY',
      durationSec: 0.6,
    };
  }
  if (type === 'DELAY') {
    return {
      id: makeStepId('delay'),
      type: 'DELAY',
      durationSec: 1.5,
      holdCaption: '',
    };
  }
  if (options?.sceneId) {
    return {
      id: makeStepId('seg'),
      type: 'SEGMENT',
      sceneId: options.sceneId,
      durationSec: 4.5,
    };
  }
  return {
    id: makeStepId('seg'),
    type: 'SEGMENT',
    heading: 'New Story Moment',
    backgroundImage: options?.backgroundImage || 'bg_forest.jpg',
    body: 'Lanterns sway as the next chapter unfolds across the borderland.',
    caption: 'Scene Beat',
    durationSec: 4.5,
  };
}

export const DIRECTOR_RECIPES: DirectorRecipe[] = [
  {
    id: 'dramatic_opening',
    name: 'Dramatic Opening',
    description: 'Fade in from black, show an opening beat, brief pause, then chain a scene.',
    buildSteps: (defaultSceneId) => [
      {
        id: makeStepId('fade'),
        type: 'FADE',
        fadeStyle: 'FROM_BLACK',
        durationSec: 0.9,
      },
      {
        id: makeStepId('seg'),
        type: 'SEGMENT',
        heading: 'Before the First Bell',
        backgroundImage: 'bg_forest.jpg',
        body: 'Mist curls over the wet stones as distant watchfires ignite along the frontier ridge.',
        caption: 'Act I',
        durationSec: 4,
      },
      {
        id: makeStepId('delay'),
        type: 'DELAY',
        durationSec: 1.2,
        holdCaption: 'Footsteps echo on the high road...',
      },
      defaultSceneId
        ? {
            id: makeStepId('seg'),
            type: 'SEGMENT',
            sceneId: defaultSceneId,
            durationSec: 4.5,
          }
        : {
            id: makeStepId('seg'),
            type: 'SEGMENT',
            heading: 'The Journey Begins',
            backgroundImage: 'bg_town.jpg',
            body: 'Every banner along the pass awaits your first move.',
            caption: 'The Crossroads',
            durationSec: 4,
          },
      {
        id: makeStepId('fade'),
        type: 'FADE',
        fadeStyle: 'TO_BLACK',
        durationSec: 0.8,
      },
    ],
  },
  {
    id: 'ambush_cutscene',
    name: 'Ambush Cutscene',
    description: 'Flash, heavy camera shake, urgent dialogue beat, and quick blackout.',
    buildSteps: () => [
      {
        id: makeStepId('seg'),
        type: 'SEGMENT',
        heading: 'Silence in the Pines',
        backgroundImage: 'bg_forest.jpg',
        body: 'The horses halt without a whistle. Not even a nightjar calls from the canopy.',
        caption: 'Whispering Woods',
        durationSec: 3.5,
      },
      {
        id: makeStepId('fade'),
        type: 'FADE',
        fadeStyle: 'FLASH',
        durationSec: 0.4,
      },
      {
        id: makeStepId('shake'),
        type: 'SHAKE',
        shakeIntensity: 'HEAVY',
        durationSec: 0.7,
      },
      {
        id: makeStepId('seg'),
        type: 'SEGMENT',
        heading: 'Steel in the Dark',
        speaker: 'Raider Captain',
        backgroundImage: 'bg_swamp.jpg',
        body: '“Drop the lantern and step away from the wagon—or leave your coin in the mud.”',
        caption: 'Ambush!',
        durationSec: 4,
      },
      {
        id: makeStepId('fade'),
        type: 'FADE',
        fadeStyle: 'TO_BLACK',
        durationSec: 0.6,
      },
    ],
  },
  {
    id: 'quiet_epilogue',
    name: 'Quiet Epilogue',
    description: 'Warm amber fade, reflective narration, gentle pause, and closing line.',
    buildSteps: () => [
      {
        id: makeStepId('fade'),
        type: 'FADE',
        fadeStyle: 'TO_AMBER',
        durationSec: 1.0,
      },
      {
        id: makeStepId('seg'),
        type: 'SEGMENT',
        heading: 'Dawn Over the Valley',
        backgroundImage: 'bg_town.jpg',
        body: 'By sunrise, hearthsmoke rises steady and clear above the timber roofs.',
        caption: 'Epilogue',
        durationSec: 4.5,
      },
      {
        id: makeStepId('delay'),
        type: 'DELAY',
        durationSec: 1.5,
        holdCaption: 'Word of your deed travels far...',
      },
      {
        id: makeStepId('fade'),
        type: 'FADE',
        fadeStyle: 'TO_BLACK',
        durationSec: 1.0,
      },
    ],
  },
];

/**
 * Compiles a Director NarrativeScene into a linear list of playable runtime cues,
 * expanding chained Cinematic/Writing scenes into their beats while preventing
 * circular references.
 */
export function compileDirectorTimeline(
  scene: NarrativeScene,
  allNarratives: NarrativeScene[] = []
): CompiledDirectorCue[] {
  const byId = new Map<string, NarrativeScene>();
  allNarratives.forEach((n) => {
    if (n && n.id) byId.set(n.id, n);
  });

  const steps = Array.isArray(scene.directorSteps) ? scene.directorSteps : [];
  const cues: CompiledDirectorCue[] = [];
  let currentBg = scene.backgroundImage || 'bg_forest.jpg';

  steps.forEach((rawStep, stepIdx) => {
    const step = normalizeDirectorStep(rawStep, stepIdx);

    if (step.type === 'FADE') {
      cues.push({
        id: `${step.id}_cue`,
        stepId: step.id,
        type: 'FADE',
        durationMs: Math.round(step.durationSec * 1000),
        autoAdvance: true,
        backgroundImage: currentBg,
        fadeStyle: step.fadeStyle || 'TO_BLACK',
      });
      return;
    }

    if (step.type === 'SHAKE') {
      cues.push({
        id: `${step.id}_cue`,
        stepId: step.id,
        type: 'SHAKE',
        durationMs: Math.round(step.durationSec * 1000),
        autoAdvance: true,
        backgroundImage: currentBg,
        shakeIntensity: step.shakeIntensity || 'HEAVY',
      });
      return;
    }

    if (step.type === 'DELAY') {
      cues.push({
        id: `${step.id}_cue`,
        stepId: step.id,
        type: 'DELAY',
        durationMs: Math.round(step.durationSec * 1000),
        autoAdvance: true,
        backgroundImage: currentBg,
        holdCaption: step.holdCaption,
      });
      return;
    }

    // SEGMENT step: either chain an existing non-director scene, or play an inline beat
    if (step.sceneId && step.sceneId !== scene.id) {
      const linked = byId.get(step.sceneId);
      if (linked && linked.kind !== 'DIRECTOR' && linked.beats.length > 0) {
        linked.beats.forEach((beat, beatIdx) => {
          const beatBg = beat.backgroundImage || linked.backgroundImage || currentBg;
          currentBg = beatBg;
          cues.push({
            id: `${step.id}_${beat.id || beatIdx}`,
            stepId: step.id,
            type: 'SEGMENT',
            durationMs: Math.round(step.durationSec * 1000),
            autoAdvance: step.durationSec > 0,
            backgroundImage: beatBg,
            heading: beat.heading || linked.title,
            speaker: beat.speaker,
            portrait: beat.portrait,
            media: normalizeNarrativeMedia(beat.media),
            body: beat.body,
            caption: beat.caption || linked.subtitle,
            sourceSceneTitle: linked.title,
          });
        });
        return;
      }
    }

    // Inline segment fallback (or missing referenced scene fallback)
    const segBg = step.backgroundImage || currentBg;
    currentBg = segBg;
    cues.push({
      id: `${step.id}_inline`,
      stepId: step.id,
      type: 'SEGMENT',
      durationMs: Math.round(step.durationSec * 1000),
      autoAdvance: step.durationSec > 0,
      backgroundImage: segBg,
      heading: step.heading || scene.title,
      speaker: step.speaker,
      portrait: step.portrait,
      media: normalizeNarrativeMedia(step.media),
      body: step.body || scene.summary || 'An unwritten moment unfolds.',
      caption: step.caption,
    });
  });

  // Fallback if a Director sequence has zero steps yet
  if (cues.length === 0) {
    cues.push({
      id: `${scene.id}_empty_fallback`,
      stepId: 'fallback',
      type: 'SEGMENT',
      durationMs: 4000,
      autoAdvance: false,
      backgroundImage: currentBg,
      heading: scene.title,
      body: scene.summary || 'Add steps in the Director editor to build an automatic sequence.',
      caption: 'Director Sequence',
    });
  }

  return cues;
}

export function estimateDirectorDurationSec(
  scene: NarrativeScene,
  allNarratives: NarrativeScene[] = []
): { totalSec: number; cueCount: number; hasManualPause: boolean } {
  const cues = compileDirectorTimeline(scene, allNarratives);
  let totalMs = 0;
  let hasManualPause = false;
  cues.forEach((cue) => {
    if (cue.autoAdvance && cue.durationMs > 0) {
      totalMs += cue.durationMs;
    } else {
      hasManualPause = true;
    }
  });
  return {
    totalSec: Math.round((totalMs / 1000) * 10) / 10,
    cueCount: cues.length,
    hasManualPause,
  };
}

export function describeDirectorStep(
  step: NarrativeDirectorStep,
  allNarratives: NarrativeScene[] = []
): string {
  if (step.type === 'DELAY') {
    return step.holdCaption
      ? `Wait ${step.durationSec}s · "${step.holdCaption}"`
      : `Wait ${step.durationSec}s`;
  }
  if (step.type === 'FADE') {
    const labelMap: Record<DirectorFadeStyle, string> = {
      TO_BLACK: 'Fade to Black',
      FROM_BLACK: 'Fade from Black',
      TO_AMBER: 'Amber Light Fade',
      FLASH: 'Quick Flash',
    };
    return `${labelMap[step.fadeStyle || 'TO_BLACK']} (${step.durationSec}s)`;
  }
  if (step.type === 'SHAKE') {
    const labelMap: Record<DirectorShakeIntensity, string> = {
      SUBTLE: 'Subtle Tremor',
      HEAVY: 'Heavy Impact',
      QUAKE: 'Earthquake',
    };
    return `${labelMap[step.shakeIntensity || 'HEAVY']} (${step.durationSec}s)`;
  }
  if (step.sceneId) {
    const target = allNarratives.find((n) => n.id === step.sceneId);
    const name = target ? target.title : step.sceneId;
    const timing = step.durationSec > 0 ? `${step.durationSec}s/beat` : 'Manual click';
    return `Chain "${name}" · ${timing}`;
  }
  const timing = step.durationSec > 0 ? `${step.durationSec}s` : 'Manual click';
  return `${step.heading || 'Inline Moment'} · ${timing}`;
}
