import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeBeatTimelineSpanSec,
  createBlankCutscene,
  createDefaultCutsceneActor,
  evaluateBeatTimeline,
  normalizeCutsceneActor,
  resolveBeatActors,
} from './cutsceneService';
import { actionService, hasConfiguredOutcome } from './actionService';
import { INITIAL_NARRATIVES } from '../static/narrativeData';
import { INITIAL_AGENTS } from '../static/agentData';
import { ACT_TRIGGER_CUTSCENE } from '../static/actionData';
import { applyPackNarrativeOverlay } from './packContentService';
import { ActionDefinition, NarrativeBeat } from '../types';

describe('cutsceneService timeline & actor staging', () => {
  it('evaluates WAITING -> ENTERING -> ACTIVE -> EXITING -> EXITED actor phases deterministically', () => {
    const beat: NarrativeBeat = {
      id: 'b_test',
      heading: 'Staged Clash',
      speaker: 'Hero',
      body: 'Steel meets thunder in the dark.',
      backgroundTransition: 'ZOOM_IN',
      durationSec: 6.0,
      textPosition: 'BOTTOM',
      textAnimation: 'TYPEWRITER',
      textDelaySec: 0.5,
      textDurationSec: 2.0,
      actors: [
        normalizeCutsceneActor(
          {
            id: 'a_left',
            label: 'Hero',
            imageUrl: 'valerius.png',
            x: 25,
            y: 55,
            scale: 1,
            zIndex: 2,
            enterAnimation: 'SLIDE_LEFT',
            enterDelaySec: 0.4,
            enterDurationSec: 0.6,
            exitAtSec: 3.0,
            exitAnimation: 'SLIDE_LEFT',
            exitDurationSec: 0.5,
          },
          0
        ),
        normalizeCutsceneActor(
          {
            id: 'a_right',
            label: 'Rival',
            imageUrl: 'bandit.png',
            x: 75,
            y: 55,
            scale: 1.1,
            zIndex: 3,
            enterAnimation: 'ZOOM_IN',
            enterDelaySec: 1.0,
            enterDurationSec: 0.5,
          },
          1
        ),
      ],
    };

    // Before first actor enters
    const t0 = evaluateBeatTimeline(beat, 0.2);
    assert.equal(t0.actors[0].phase, 'WAITING');
    assert.equal(t0.actors[0].visible, false);
    assert.equal(t0.text.visible, false);
    assert.equal(t0.text.revealedBody, '');
    assert.equal(t0.shouldAutoAdvance, false);

    // Mid-entrance of actor 0
    const tEnter = evaluateBeatTimeline(beat, 0.7);
    assert.equal(tEnter.actors[0].phase, 'ENTERING');
    assert.equal(tEnter.actors[0].visible, true);
    assert.ok(tEnter.actors[0].offsetX < 0, 'SLIDE_LEFT should start from negative X offset');
    assert.equal(tEnter.actors[1].phase, 'WAITING');
    assert.equal(tEnter.text.visible, true);
    assert.ok(
      tEnter.text.revealedBody.length > 0 && tEnter.text.revealedBody.length < beat.body.length,
      'TYPEWRITER should partially reveal body text'
    );

    // Both active
    const tActive = evaluateBeatTimeline(beat, 2.0);
    assert.equal(tActive.actors[0].phase, 'ACTIVE');
    assert.equal(tActive.actors[1].phase, 'ACTIVE');
    assert.equal(tActive.actors[0].offsetX, 0);

    // Actor 0 exiting
    const tExit = evaluateBeatTimeline(beat, 3.25);
    assert.equal(tExit.actors[0].phase, 'EXITING');
    assert.ok(tExit.actors[0].opacity < 1 && tExit.actors[0].opacity > 0);
    assert.equal(tExit.actors[1].phase, 'ACTIVE');

    // Actor 0 exited, beat auto-advances at 6.0s
    const tDone = evaluateBeatTimeline(beat, 6.1);
    assert.equal(tDone.actors[0].phase, 'EXITED');
    assert.equal(tDone.actors[0].visible, false);
    assert.equal(tDone.shouldAutoAdvance, true);
    assert.equal(tDone.autoAdvanceProgress, 1);
  });

  it('auto-upgrades legacy single-portrait beats into staged foreground actors', () => {
    const legacyBeat: NarrativeBeat = {
      id: 'legacy_1',
      heading: 'Old Note',
      speaker: 'Eldric',
      portrait: 'npc_eldric.png',
      body: 'Legacy scene beat.',
    };
    const actors = resolveBeatActors(legacyBeat);
    assert.equal(actors.length, 1);
    assert.equal(actors[0].imageUrl, 'npc_eldric.png');
    assert.equal(actors[0].label, 'Eldric');
  });

  it('creates valid blank cutscenes and default actors with non-zero timeline span', () => {
    const scene = createBlankCutscene(2);
    assert.equal(scene.kind, 'CUTSCENE');
    assert.equal(scene.beats.length, 1);
    assert.ok((scene.beats[0].actors || []).length >= 1);
    const secondActor = createDefaultCutsceneActor(1);
    assert.ok(secondActor.x >= 0 && secondActor.x <= 100);
    assert.ok(computeBeatTimelineSpanSec(scene.beats[0]) >= 3.5);
  });
});

describe('Trigger Cutscene card action integration', () => {
  const player = INITIAL_AGENTS.player;
  const target = Object.values(INITIAL_AGENTS).find((a) => a.id !== 'player')!;

  it('executes ACT_TRIGGER_CUTSCENE with triggerUi CUTSCENE and PLAY_SCENE_ID directive', () => {
    const res = actionService.executeAction(ACT_TRIGGER_CUTSCENE, player, target);
    assert.equal(res.triggerUi, 'CUTSCENE');
    assert.ok(
      res.cinematicDirectives?.some(
        (d) => d.kind === 'PLAY_SCENE_ID' && d.sceneId === 'nar_crossroads_prelude'
      )
    );
  });

  it('allows attaching cutsceneId to ANY card option outcome alongside normal effects', () => {
    const customAction: ActionDefinition = {
      id: 'act_custom_with_cutscene',
      success: {
        log: 'You share a secret toast.',
        trigger: 'CLOSE',
        cutsceneId: 'nar_director_storm_overture',
        effects: [{ target: 'PLAYER', field: 'gold', op: 'ADD', value: 10 }],
      },
    };
    assert.equal(hasConfiguredOutcome({ cutsceneId: 'nar_crossroads_prelude' }), true);

    const res = actionService.executeAction(customAction, player, target);
    assert.equal(res.updatedPlayer?.gold, player.gold + 10);
    assert.ok(
      res.cinematicDirectives?.some(
        (d) => d.kind === 'PLAY_SCENE_ID' && d.sceneId === 'nar_director_storm_overture'
      )
    );
  });
});

describe('In-game cutscenes & 3-way story pack isolation', () => {
  it('stages multi-actor PNGs across all Tymeria cutscenes', () => {
    assert.ok(INITIAL_NARRATIVES.length >= 6);
    for (const scene of INITIAL_NARRATIVES) {
      assert.ok(scene.beats.length >= 2, `${scene.id} should have multiple staged beats`);
      const totalActors = scene.beats.reduce(
        (sum, b) => sum + resolveBeatActors(b).length,
        0
      );
      assert.ok(totalActors >= 2, `${scene.id} should stage multiple foreground actors`);
    }
  });

  it('isolates Gotham and Super Mario cutscenes without touching Tymeria or user-edited scenes', () => {
    const tymeria = applyPackNarrativeOverlay(INITIAL_NARRATIVES, 'default');
    const gotham = applyPackNarrativeOverlay(INITIAL_NARRATIVES, 'gotham');
    const mario = applyPackNarrativeOverlay(INITIAL_NARRATIVES, 'mario');

    const tymPrelude = tymeria.find((s) => s.id === 'nar_crossroads_prelude')!;
    const gotPrelude = gotham.find((s) => s.id === 'nar_crossroads_prelude')!;
    const marPrelude = mario.find((s) => s.id === 'nar_crossroads_prelude')!;

    assert.equal(tymPrelude.title, 'Lanterns at the Crossroads');
    assert.equal(gotPrelude.title, 'Signal Over Midtown Plaza');
    assert.equal(marPrelude.title, 'Airships Over Toad Town');

    assert.ok(resolveBeatActors(gotPrelude.beats[0]).some((a) => a.imageUrl === 'batman.png'));
    assert.ok(
      marPrelude.beats.some((beat) =>
        resolveBeatActors(beat).some((a) => a.imageUrl === 'mario.png')
      )
    );

    // Non-destructive preservation: user-renamed cutscene is never overwritten by pack overlay
    const customEdited = INITIAL_NARRATIVES.map((s) =>
      s.id === 'nar_crossroads_prelude' ? { ...s, title: 'My Custom Opening' } : s
    );
    const preserved = applyPackNarrativeOverlay(customEdited, 'gotham');
    assert.equal(
      preserved.find((s) => s.id === 'nar_crossroads_prelude')?.title,
      'My Custom Opening'
    );
  });
});
