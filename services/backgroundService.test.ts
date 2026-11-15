import test from 'node:test';
import assert from 'node:assert/strict';
import {
  resolveBiomeFromText,
  resolveEnvironmentThemeId,
  resolveLocationStageBackground,
  resolveStageBackground,
  createCustomBackgroundAsset,
  pruneDeletedCustomBackgroundFromNodes,
} from './backgroundService';
import {
  BACKGROUND_TEMPLATE_LIST,
  ENVIRONMENT_THEMES,
  ENVIRONMENT_THEME_LIST,
} from '../static/backgroundData';
import { WorldNode } from '../types';

test('predefined Environment Themes library includes Dungeon, Forest, and Castle with standard images', () => {
  assert.equal(ENVIRONMENT_THEME_LIST.length, 8);
  assert.equal(BACKGROUND_TEMPLATE_LIST.length, 8);

  assert.equal(ENVIRONMENT_THEMES.dungeon.name, 'Dungeon');
  assert.equal(ENVIRONMENT_THEMES.forest.name, 'Forest');
  assert.equal(ENVIRONMENT_THEMES.castle.name, 'Castle');

  for (const theme of ENVIRONMENT_THEME_LIST) {
    assert.ok(theme.standardImage.length > 0, `Theme ${theme.name} has a standardImage`);
  }
});

test('locations with no custom background resolve to their assigned Environment Theme standard image', () => {
  const castleNode: WorldNode = {
    id: 'highhaven_city',
    name: 'Highhaven Crown City',
    type: 'CITY',
    description: 'Royal capital.',
    x: 50,
    y: 30,
    neighbors: [],
    environmentTheme: 'castle',
    backgroundImage: '',
    presentAgentIds: [],
    stability: 95,
    blightLevel: 0,
    controllingFaction: 'KINGDOM',
    resources: [],
  };

  const resolvedCastle = resolveLocationStageBackground(castleNode, [], ENVIRONMENT_THEMES);
  assert.equal(resolvedCastle.mode, 'template');
  assert.equal(resolvedCastle.themeId, 'castle');
  assert.equal(resolvedCastle.label, 'Castle');
  assert.equal(resolvedCastle.imageUrl, ENVIRONMENT_THEMES.castle.standardImage);

  const dungeonResolved = resolveStageBackground('', 'Blight Vault', [], 'dungeon', ENVIRONMENT_THEMES);
  assert.equal(dungeonResolved.mode, 'template');
  assert.equal(dungeonResolved.themeId, 'dungeon');
  assert.equal(dungeonResolved.imageUrl, ENVIRONMENT_THEMES.dungeon.standardImage);
});

test('resolveStageBackground and resolveEnvironmentThemeId preserve legacy tokens and location context fallback', () => {
  const town = resolveStageBackground('bg_town.jpg', 'Oakhaven Market Town');
  assert.equal(town.mode, 'template');
  assert.equal(town.themeId, 'town');
  assert.equal(town.label, 'Town');

  assert.equal(resolveEnvironmentThemeId(undefined, 'bg_city.jpg', ''), 'castle');
  assert.equal(resolveEnvironmentThemeId('castle', '', ''), 'castle');
  assert.equal(resolveBiomeFromText('Black Mire & Silverlake Ruins'), 'swamp');
});

test('custom background overrides Environment Theme standard image and reverts cleanly when pruned', () => {
  const uploaded = createCustomBackgroundAsset(
    'Crimson Keep',
    'data:image/webp;base64,UklGRh4AAABXRUJQVlA4',
    'custom_bg_keep'
  );

  const castleWithCustom: WorldNode = {
    id: 'custom_castle',
    name: 'Crimson Keep',
    type: 'CITY',
    description: 'Custom fortress.',
    x: 50,
    y: 50,
    neighbors: [],
    environmentTheme: 'castle',
    backgroundImage: 'custom_bg_keep',
    presentAgentIds: [],
    stability: 80,
    blightLevel: 0,
    controllingFaction: 'KINGDOM',
    resources: [],
  };

  const resolvedOverride = resolveLocationStageBackground(
    castleWithCustom,
    [uploaded],
    ENVIRONMENT_THEMES
  );
  assert.equal(resolvedOverride.mode, 'custom');
  assert.equal(resolvedOverride.themeId, 'castle');
  assert.equal(resolvedOverride.label, 'Crimson Keep');
  assert.equal(resolvedOverride.imageUrl, uploaded.dataUrl);

  const pruned = pruneDeletedCustomBackgroundFromNodes(
    { custom_castle: castleWithCustom },
    'custom_bg_keep'
  );
  assert.equal(pruned.custom_castle.backgroundImage, '');

  const reverted = resolveLocationStageBackground(
    pruned.custom_castle,
    [],
    ENVIRONMENT_THEMES
  );
  assert.equal(reverted.mode, 'template');
  assert.equal(reverted.themeId, 'castle');
  assert.equal(reverted.imageUrl, ENVIRONMENT_THEMES.castle.standardImage);
});
