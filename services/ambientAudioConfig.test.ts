import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AMBIENT_CUE_LIBRARY,
  AMBIENT_CUE_OPTIONS,
  CADENCE_INTERVALS_MS,
  THEME_DEFAULT_CUE,
  getAmbientProfileForTheme,
  resolveCombatSoundTarget,
  resolveLocationAmbientPlayback,
  resolveSpellSoundKey,
} from './ambientAudioConfig';
import { ENVIRONMENT_THEME_LIST } from '../static/backgroundData';

test('every EnvironmentThemeId maps to a distinct natural episodic sound cue', () => {
  const seenCues = new Set<string>();

  for (const theme of ENVIRONMENT_THEME_LIST) {
    const profile = getAmbientProfileForTheme(theme.id);
    assert.ok(profile.cueId in AMBIENT_CUE_LIBRARY);
    assert.notEqual(profile.cueId, 'silent');
    assert.ok(!seenCues.has(profile.cueId), `Duplicate default cue for theme ${theme.id}`);
    seenCues.add(profile.cueId);
    assert.ok(profile.label.length > 0);
    assert.equal(THEME_DEFAULT_CUE[theme.id], profile.cueId);
  }
});

test('resolveLocationAmbientPlayback resolves Auto from EnvironmentTheme even with custom backgroundImage', () => {
  const dungeonDefault = resolveLocationAmbientPlayback({
    id: 'obsidian_vault',
    name: 'Obsidian Vault',
    type: 'LANDMARK',
    environmentTheme: 'dungeon',
    backgroundImage: 'custom_bg_uploaded_123',
  });
  assert.equal(dungeonDefault.themeId, 'dungeon');
  assert.equal(dungeonDefault.cueId, 'cavern_drips');
  assert.equal(dungeonDefault.cadence, 'natural');
  assert.equal(dungeonDefault.volume, 0.65);
  assert.deepEqual(dungeonDefault.intervalMs, CADENCE_INTERVALS_MS.natural);
});

test('resolveLocationAmbientPlayback honors editable per-location cueId, cadence, silent mode, and volume', () => {
  const customTown = resolveLocationAmbientPlayback({
    id: 'haunted_inn',
    name: 'Haunted Inn',
    type: 'VILLAGE',
    environmentTheme: 'town',
    backgroundImage: '',
    ambientConfig: {
      cueId: 'cavern_drips',
      cadence: 'sparse',
      volume: 0.4,
    },
  });
  assert.equal(customTown.themeId, 'town');
  assert.equal(customTown.cueId, 'cavern_drips');
  assert.equal(customTown.cadence, 'sparse');
  assert.equal(customTown.volume, 0.4);
  assert.deepEqual(customTown.intervalMs, CADENCE_INTERVALS_MS.sparse);

  const silentLoc = resolveLocationAmbientPlayback({
    id: 'quiet_sanctuary',
    name: 'Quiet Sanctuary',
    type: 'LANDMARK',
    environmentTheme: 'castle',
    backgroundImage: '',
    ambientConfig: {
      cueId: 'silent',
      cadence: 'lively',
      volume: 2.0, // clamped to 1.0
    },
  });
  assert.equal(silentLoc.cueId, 'silent');
  assert.equal(silentLoc.volume, 1);
  assert.ok(AMBIENT_CUE_OPTIONS.some(o => o.id === 'auto'));
  assert.ok(AMBIENT_CUE_OPTIONS.some(o => o.id === 'silent'));
});

test('resolveSpellSoundKey normalizes spell IDs and VFX types into intuitive audio profiles', () => {
  assert.equal(resolveSpellSoundKey('fire_bolt'), 'fire');
  assert.equal(resolveSpellSoundKey('scorching_ray'), 'fire');
  assert.equal(resolveSpellSoundKey('frost_ray'), 'ice');
  assert.equal(resolveSpellSoundKey('chain_lightning'), 'lightning');
  assert.equal(resolveSpellSoundKey('cure_wounds'), 'heal');
  assert.equal(resolveSpellSoundKey('mage_armor'), 'shield');
  assert.equal(resolveSpellSoundKey('venom_bite'), 'poison');
  assert.equal(resolveSpellSoundKey('shadow_hex'), 'curse');
  assert.equal(resolveSpellSoundKey('blink_step'), 'teleport');
  assert.equal(resolveSpellSoundKey('haste_buff'), 'buff');
  assert.equal(resolveSpellSoundKey('magic_missile'), 'arcane');
  assert.equal(resolveSpellSoundKey(''), 'arcane');
});

test('resolveCombatSoundTarget splits physical hits, misses, and elemental spells accurately', () => {
  assert.deepEqual(resolveCombatSoundTarget('miss', 'player'), { kind: 'ui', key: 'miss' });
  assert.deepEqual(resolveCombatSoundTarget('miss', 'enemy'), { kind: 'ui', key: 'miss' });

  assert.deepEqual(resolveCombatSoundTarget('slash', 'player'), { kind: 'ui', key: 'clash' });
  assert.deepEqual(resolveCombatSoundTarget('slash', 'enemy'), { kind: 'ui', key: 'hurt' });
  assert.deepEqual(resolveCombatSoundTarget('hit', 'enemy'), { kind: 'ui', key: 'hurt' });

  assert.deepEqual(resolveCombatSoundTarget('fire', 'player'), { kind: 'spell', key: 'fire' });
  assert.deepEqual(resolveCombatSoundTarget('heal', 'player'), { kind: 'spell', key: 'heal' });
  assert.deepEqual(resolveCombatSoundTarget('lightning', 'enemy'), { kind: 'spell', key: 'lightning' });
  assert.deepEqual(resolveCombatSoundTarget('force', 'player'), { kind: 'spell', key: 'arcane' });
});
