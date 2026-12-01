import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DIRECTOR_RECIPES,
  compileDirectorTimeline,
  createDirectorStep,
  describeDirectorStep,
  estimateDirectorDurationSec,
} from './directorService';
import { normalizeNarrativeScene } from './narrativeService';
import { INITIAL_NARRATIVES } from '../static/narrativeData';
import { NarrativeScene } from '../types';

test('compileDirectorTimeline expands chained scenes, delays, fades, and shakes in order', () => {
  const storm = INITIAL_NARRATIVES.find((n) => n.id === 'nar_director_storm_overture');
  assert.ok(storm, 'Expected starter director sequence nar_director_storm_overture');

  const cues = compileDirectorTimeline(storm!, INITIAL_NARRATIVES);
  // 1 FADE + 1 inline SEGMENT + 1 FLASH FADE + 1 SHAKE + 1 DELAY + 3 beats from nar_crossroads_prelude + 1 FADE = 9 cues
  assert.equal(cues.length, 9);
  assert.equal(cues[0].type, 'FADE');
  assert.equal(cues[0].fadeStyle, 'FROM_BLACK');
  assert.equal(cues[1].type, 'SEGMENT');
  assert.equal(cues[1].heading, 'Thunder on the High Road');
  assert.equal(cues[2].type, 'FADE');
  assert.equal(cues[2].fadeStyle, 'FLASH');
  assert.equal(cues[3].type, 'SHAKE');
  assert.equal(cues[3].shakeIntensity, 'HEAVY');
  assert.equal(cues[4].type, 'DELAY');
  assert.equal(cues[5].type, 'SEGMENT');
  assert.equal(cues[5].sourceSceneTitle, 'Lanterns at the Crossroads');
  assert.equal(cues[7].heading, 'The Deck of Fate');
  assert.equal(cues[8].type, 'FADE');
  assert.equal(cues[8].fadeStyle, 'TO_BLACK');
});

test('compileDirectorTimeline prevents infinite recursion when a Director references itself or another Director', () => {
  const recursiveScene: NarrativeScene = normalizeNarrativeScene({
    id: 'nar_dir_loop',
    title: 'Loop Guard Test',
    kind: 'DIRECTOR',
    summary: 'Safety check',
    trigger: { type: 'MANUAL', once: false },
    directorSteps: [
      { id: 's1', type: 'SEGMENT', sceneId: 'nar_dir_loop', durationSec: 3 },
      { id: 's2', type: 'SEGMENT', sceneId: 'nar_director_storm_overture', durationSec: 3 },
      { id: 's3', type: 'SHAKE', shakeIntensity: 'QUAKE', durationSec: 0.5 },
    ],
  });

  const cues = compileDirectorTimeline(recursiveScene, [recursiveScene, ...INITIAL_NARRATIVES]);
  // Should safely fall back to inline frames rather than recursing infinitely
  assert.equal(cues.length, 3);
  assert.equal(cues[2].type, 'SHAKE');
  assert.equal(cues[2].shakeIntensity, 'QUAKE');
});

test('estimateDirectorDurationSec and recipes produce valid timed sequences', () => {
  const recipe = DIRECTOR_RECIPES[1]; // Ambush Cutscene
  const scene: NarrativeScene = normalizeNarrativeScene({
    id: 'nar_dir_ambush',
    title: recipe.name,
    kind: 'DIRECTOR',
    summary: recipe.description,
    trigger: { type: 'MANUAL', once: false },
    directorSteps: recipe.buildSteps(),
  });

  const stats = estimateDirectorDurationSec(scene, INITIAL_NARRATIVES);
  assert.equal(stats.cueCount, 5);
  assert.equal(stats.hasManualPause, false);
  assert.ok(stats.totalSec > 8 && stats.totalSec < 12, `Expected ~9.2s, got ${stats.totalSec}`);

  const manualStep = createDirectorStep('SEGMENT');
  manualStep.durationSec = 0;
  assert.ok(describeDirectorStep(manualStep, INITIAL_NARRATIVES).includes('Manual click'));
});
