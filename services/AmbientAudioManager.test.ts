import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AMBIENT_SOUNDSCAPE_LOOPS,
  AmbientAudioManager,
  getSoundscapeForState,
  resolveAmbientGameState,
} from './AmbientAudioManager';

test('AMBIENT_SOUNDSCAPE_LOOPS maps dungeon, forest, combat, and all realm themes to unique loop definitions', () => {
  const requiredStates = ['dungeon', 'forest', 'combat', 'town', 'castle', 'desert', 'mountain', 'swamp', 'tundra'] as const;
  const ids = new Set<string>();

  for (const state of requiredStates) {
    const loop = AMBIENT_SOUNDSCAPE_LOOPS[state];
    assert.ok(loop, `Missing soundscape loop for state "${state}"`);
    assert.equal(loop.state, state);
    assert.ok(loop.label.length > 0);
    assert.ok(loop.baseGain > 0 && loop.baseGain <= 1);
    assert.ok(!ids.has(loop.id), `Duplicate soundscape id "${loop.id}"`);
    ids.add(loop.id);
  }

  assert.ok(
    (AMBIENT_SOUNDSCAPE_LOOPS.combat.synth.pulseBpm || 0) > 0,
    'combat soundscape should include a rhythmic pulse'
  );
  assert.notEqual(
    getSoundscapeForState('dungeon').id,
    getSoundscapeForState('forest').id
  );
});

test('resolveAmbientGameState prioritizes combat when active and falls back to location theme', () => {
  assert.equal(
    resolveAmbientGameState({ isCombatOpen: true, environmentTheme: 'forest' }),
    'combat'
  );
  assert.equal(
    resolveAmbientGameState({ isCombatOpen: false, environmentTheme: 'dungeon' }),
    'dungeon'
  );
  assert.equal(
    resolveAmbientGameState({ isCombatOpen: false, environmentTheme: 'forest' }),
    'forest'
  );
  assert.equal(
    resolveAmbientGameState({ isCombatOpen: false, locationName: 'Ironhold Deep Mine', locationType: 'DUNGEON' }),
    'dungeon'
  );
  assert.equal(
    resolveAmbientGameState({ isCombatOpen: false, locationName: 'Oakhaven Market Town', locationType: 'VILLAGE' }),
    'town'
  );
});

test('AmbientAudioManager tracks state transitions, enable/disable toggle, volume, and stopAll safely', () => {
  const manager = new AmbientAudioManager();
  assert.equal(manager.isEnabled(), true);
  assert.equal(manager.getActiveState(), null);

  const forestLoop = manager.setGameState('forest');
  assert.equal(forestLoop.id, 'loop_forest_canopy');
  assert.equal(manager.getActiveState(), 'forest');
  assert.equal(manager.getSnapshot().isPlaying, true);

  const dungeonLoop = manager.setGameState('dungeon');
  assert.equal(dungeonLoop.id, 'loop_dungeon_cavern');
  assert.equal(manager.getActiveState(), 'dungeon');

  const combatLoop = manager.setGameState('combat');
  assert.equal(combatLoop.id, 'loop_combat_drums');
  assert.equal(manager.getActiveState(), 'combat');

  // Disabling audio environments silences playback while preserving mapped state for seamless re-enabling
  manager.setEnabled(false);
  assert.equal(manager.isEnabled(), false);
  assert.equal(manager.getSnapshot().isPlaying, false);
  assert.equal(manager.getSnapshot().effectiveVolume, 0);
  assert.equal(manager.getActiveState(), 'combat');

  // Re-enabling restores active state playback
  manager.setEnabled(true);
  assert.equal(manager.isEnabled(), true);
  assert.equal(manager.getSnapshot().isPlaying, true);
  assert.ok(manager.getSnapshot().effectiveVolume > 0);

  // Syncing mute or zero volume respects audio preferences
  manager.syncAudioSettings({ masterVolume: 50, ambientVolume: 50, isMuted: false, isAmbientMuted: false });
  assert.equal(manager.getSnapshot().effectiveVolume, 0.25);

  manager.syncAudioSettings({ isMuted: true });
  assert.equal(manager.getSnapshot().effectiveVolume, 0);
  assert.equal(manager.getSnapshot().isPlaying, false);

  manager.stopAll();
  assert.equal(manager.getActiveState(), null);
  assert.equal(manager.getActiveLoop(), null);
});

test('all AMBIENT_SOUNDSCAPE_LOOPS keep noiseGain restrained to avoid harsh white-noise hiss', () => {
  for (const [state, loop] of Object.entries(AMBIENT_SOUNDSCAPE_LOOPS)) {
    assert.ok(
      loop.synth.noiseGain <= 0.16,
      `Expected gentle ambient noiseGain <= 0.16 for "${state}", got ${loop.synth.noiseGain}`
    );
    assert.ok(
      loop.synth.droneGain > 0 && loop.synth.droneGain <= 0.35,
      `Expected warm harmonic droneGain for "${state}", got ${loop.synth.droneGain}`
    );
  }
});

