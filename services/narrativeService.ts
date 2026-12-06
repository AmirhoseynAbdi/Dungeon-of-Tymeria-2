import {
  NarrativeBeat,
  NarrativeKind,
  NarrativeScene,
  NarrativeTriggerType,
} from '../types';
import { assetService, BiomeType } from './assetService';
import { normalizeCutsceneBeatFields } from './cutsceneService';
import { normalizeDirectorStep } from './directorService';
import { normalizeNarrativeMedia } from './narrativeMediaService';

const clone = <T>(val: T): T => JSON.parse(JSON.stringify(val));

export function normalizeNarrativeScene(scene: Partial<NarrativeScene>, fallbackId = 'nar_custom'): NarrativeScene {
  const kind: NarrativeKind =
    scene.kind === 'WRITING'
      ? 'WRITING'
      : scene.kind === 'DIRECTOR'
        ? 'DIRECTOR'
        : scene.kind === 'CINEMATIC'
          ? 'CINEMATIC'
          : 'CUTSCENE';

  const safeBeats: NarrativeBeat[] =
    Array.isArray(scene.beats) && scene.beats.length > 0
      ? scene.beats.map((b, idx) => ({
          id: b?.id || `${scene.id || fallbackId}_beat_${idx + 1}`,
          heading: b?.heading || '',
          speaker: b?.speaker || undefined,
          portrait: b?.portrait || undefined,
          backgroundImage: b?.backgroundImage || undefined,
          media: normalizeNarrativeMedia(b?.media),
          body: (b?.body || '').trim() || 'An unwritten passage awaits your chronicle.',
          caption: b?.caption || undefined,
          ...normalizeCutsceneBeatFields(b || {}),
        }))
      : [
          {
            id: `${scene.id || fallbackId}_beat_1`,
            heading: scene.title || 'Opening Beat',
            body: scene.summary || 'An unwritten passage awaits your chronicle.',
            ...normalizeCutsceneBeatFields({}),
          },
        ];

  const safeDirectorSteps =
    kind === 'DIRECTOR'
      ? Array.isArray(scene.directorSteps) && scene.directorSteps.length > 0
        ? scene.directorSteps.map((s, idx) => normalizeDirectorStep(s, idx))
        : []
      : undefined;

  return {
    id: (scene.id || fallbackId).trim(),
    title: (scene.title || 'Untitled Cutscene').trim(),
    subtitle: scene.subtitle?.trim() || undefined,
    kind,
    author: scene.author?.trim() || undefined,
    eraLabel: scene.eraLabel?.trim() || undefined,
    icon: scene.icon?.trim() || undefined,
    backgroundImage: scene.backgroundImage?.trim() || undefined,
    summary: (scene.summary || '').trim() || safeBeats[0].body.slice(0, 120),
    trigger: {
      type: scene.trigger?.type || 'MANUAL',
      targetId: scene.trigger?.targetId?.trim() || undefined,
      once: scene.trigger?.once !== undefined ? Boolean(scene.trigger.once) : true,
    },
    beats: safeBeats,
    ...(kind === 'DIRECTOR'
      ? {
          directorSteps: safeDirectorSteps,
          autoPlay: scene.autoPlay !== false,
        }
      : {}),
  };
}

export function mergeNarrativeScenes(
  baseNarratives: NarrativeScene[],
  customNarratives: NarrativeScene[] | undefined,
  deletedIds: string[] = []
): NarrativeScene[] {
  const deletedSet = new Set(deletedIds);
  const map = new Map<string, NarrativeScene>();

  baseNarratives.forEach((n) => {
    if (!deletedSet.has(n.id)) {
      map.set(n.id, normalizeNarrativeScene(clone(n), n.id));
    }
  });

  if (Array.isArray(customNarratives)) {
    customNarratives.forEach((n) => {
      if (n && n.id && !deletedSet.has(n.id)) {
        map.set(n.id, normalizeNarrativeScene(clone(n), n.id));
      }
    });
  }

  return Array.from(map.values());
}

/**
 * Finds the first matching narrative scene for a given game event trigger,
 * honoring `trigger.once` against `seenNarrativeIds`.
 */
export function findTriggeredNarrative(
  narratives: NarrativeScene[],
  triggerType: NarrativeTriggerType,
  targetId: string | undefined,
  seenNarrativeIds: string[] = []
): NarrativeScene | null {
  const seen = new Set(seenNarrativeIds);
  for (const scene of narratives) {
    if (!scene?.trigger || scene.trigger.type !== triggerType) continue;
    if (scene.trigger.targetId && scene.trigger.targetId !== targetId) continue;
    if (scene.trigger.once !== false && seen.has(scene.id)) continue;
    return scene;
  }
  return null;
}

/**
 * Returns narratives available in the player's Journal library:
 * - All MANUAL cinematics and writings are immediately available to view/read.
 * - Triggered scenes appear once seen (or unlocked), with a flag indicating seen status.
 */
export function getJournalNarratives(
  narratives: NarrativeScene[],
  seenNarrativeIds: string[] = []
): Array<{ scene: NarrativeScene; unlocked: boolean; seen: boolean }> {
  const seenSet = new Set(seenNarrativeIds);
  return narratives.map((scene) => {
    const seen = seenSet.has(scene.id);
    const unlocked = scene.trigger.type === 'MANUAL' || seen;
    return { scene, unlocked, seen };
  });
}

export function resolveNarrativeBiome(scene: NarrativeScene, beat?: NarrativeBeat): BiomeType {
  const hint = `${beat?.backgroundImage || ''} ${scene.backgroundImage || ''} ${scene.title} ${beat?.heading || ''}`;
  return assetService.resolveBiome(hint);
}
