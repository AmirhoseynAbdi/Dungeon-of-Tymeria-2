import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { assetService, GENERATED_ASSETS } from './assetService';
import {
  GOTHAM_GENERATED_ASSETS,
  resolvePackAssetTheme,
} from './gothamAssetPack';
import {
  MARIO_ENVIRONMENT_THEMES,
  MARIO_GENERATED_ASSETS,
  MARIO_ITEM_SVG_MAP,
} from './marioAssetPack';
import {
  DEFAULT_STORY_PACK_ID,
  storyPackLibraryService,
} from './storyPackLibraryService';
import { collectStoryAssets } from './storyAssetBundleService';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

function resetEnv() {
  const mem = createMemoryStorage();
  Object.defineProperty(globalThis, 'localStorage', {
    value: mem,
    configurable: true,
    writable: true,
  });
  storyPackLibraryService.resetForTests();
  assetService.setPackAssetTheme('default');
  assetService.setCustomBackgrounds([]);
  assetService.setCustomMapImage(null);
}

test('all 6 generated Super Mario pixel-art asset files exist in public/assets/mario', () => {
  const publicRoot = path.resolve(process.cwd(), 'public');
  Object.values(MARIO_GENERATED_ASSETS).forEach((relUrl) => {
    assert.ok(relUrl.startsWith('/assets/mario/'), `expected /assets/mario/ prefix for ${relUrl}`);
    const fullPath = path.join(publicRoot, relUrl.replace(/^\//, ''));
    assert.ok(fs.existsSync(fullPath), `missing Mario asset file: ${fullPath}`);
    const stat = fs.statSync(fullPath);
    assert.ok(stat.size > 5_000, `Mario asset ${fullPath} should be a non-trivial image (${stat.size} bytes)`);
  });
});

test('resolvePackAssetTheme cleanly separates Tymeria, Gotham, and Super Mario packs', () => {
  assert.equal(resolvePackAssetTheme(null), 'default');
  assert.equal(
    resolvePackAssetTheme({ id: DEFAULT_STORY_PACK_ID, name: 'Chronicles of Tymeria' }),
    'default'
  );
  assert.equal(
    resolvePackAssetTheme({ id: 'pack_gotham', name: 'Gotham: Nocturne of Shadows' }),
    'gotham'
  );
  assert.equal(
    resolvePackAssetTheme({ id: 'pack_mario_1', name: 'Super Mario: Star Kingdom' }),
    'mario'
  );
  assert.equal(
    resolvePackAssetTheme({ id: 'pack_mario_2', name: 'Super Mario Bros' }),
    'mario'
  );
  assert.equal(
    resolvePackAssetTheme({ id: 'pack_mk', name: 'Quest of the Mushroom Kingdom' }),
    'mario'
  );
  assert.equal(
    resolvePackAssetTheme({ id: 'pack_tagged', name: 'Plumber Odyssey', tags: ['mario', 'retro'] }),
    'mario'
  );
  assert.equal(
    resolvePackAssetTheme({ id: 'pack_other', name: 'Chronicles of Starfall' }),
    'default'
  );
});

test('Super Mario assets activate ONLY for Mario packs and stay 100% isolated from Tymeria and Gotham', async () => {
  resetEnv();
  storyPackLibraryService.bootstrapSync();

  const tymeriaSword = assetService.getItemUrl('sword');

  // Create Gotham and Super Mario packs without activating yet -> Tymeria must remain untouched
  const gothamPack = await storyPackLibraryService.createPack({
    name: 'Gotham: Nocturne of Shadows',
    template: 'DEFAULT_COPY',
    activate: false,
  });
  const marioPack = await storyPackLibraryService.createPack({
    name: 'Super Mario: Star Kingdom',
    author: 'Mushroom Kingdom Author',
    description: 'Leap across Toad Town and storm Bowser Lava Fortress.',
    template: 'DEFAULT_COPY',
    activate: false,
  });

  // Still on Tymeria: zero bleed
  assert.equal(assetService.getPackAssetTheme(), 'default');
  assert.equal(assetService.getWorldMapUrl(), GENERATED_ASSETS.realmBackdrop);
  assert.equal(assetService.getAvatarUrl('valerius.png'), GENERATED_ASSETS.valerius);

  // Per-pack cover preview in Story Library distinguishes all 3 worlds without mutating active state
  assert.equal(
    assetService.getWorldMapUrlForPack({ id: DEFAULT_STORY_PACK_ID, name: 'Chronicles of Tymeria' }),
    GENERATED_ASSETS.realmBackdrop
  );
  assert.equal(
    assetService.getWorldMapUrlForPack(gothamPack.manifest),
    GOTHAM_GENERATED_ASSETS.skylineBackdrop
  );
  assert.equal(
    assetService.getWorldMapUrlForPack(marioPack.manifest),
    MARIO_GENERATED_ASSETS.kingdomBackdrop
  );

  // Switch into Super Mario pack
  await storyPackLibraryService.selectPack(marioPack.id);

  assert.equal(assetService.getPackAssetTheme(), 'mario');
  assert.equal(assetService.getWorldMapUrl(), MARIO_GENERATED_ASSETS.kingdomBackdrop);
  assert.equal(assetService.getAvatarUrl('valerius.png'), MARIO_GENERATED_ASSETS.heroPlumber);
  assert.equal(assetService.getAvatarUrl('npc_elara.png'), MARIO_GENERATED_ASSETS.egadd);
  assert.equal(assetService.getAvatarUrl('npc_eldric.png'), MARIO_GENERATED_ASSETS.toad);
  assert.equal(assetService.getAvatarUrl('bandit.png'), MARIO_GENERATED_ASSETS.shyguy);
  assert.equal(assetService.getAvatarUrl('goblin.png'), MARIO_GENERATED_ASSETS.goomba);
  assert.equal(assetService.getAvatarUrl('temple_sun.png'), MARIO_GENERATED_ASSETS.kingdomBackdrop);
  assert.equal(assetService.getAvatarUrl('tower_magic.png'), MARIO_GENERATED_ASSETS.lavaFortressBg);

  // Context-aware Mario name hints work even on generic filenames
  assert.equal(assetService.getAvatarUrl('default.png', 'Mario'), MARIO_GENERATED_ASSETS.heroPlumber);
  assert.equal(assetService.getAvatarUrl('default.png', 'Princess Peach'), MARIO_GENERATED_ASSETS.allyPrincess);
  assert.equal(assetService.getAvatarUrl('default.png', 'Luigi'), MARIO_GENERATED_ASSETS.luigi);
  assert.equal(assetService.getAvatarUrl('default.png', 'Yoshi'), MARIO_GENERATED_ASSETS.yoshi);
  assert.equal(assetService.getAvatarUrl('default.png', 'King Bowser'), MARIO_GENERATED_ASSETS.villainKoopa);
  assert.equal(assetService.getAvatarUrl('default.png', 'Goomba Patrol'), MARIO_GENERATED_ASSETS.goomba);

  // Legacy Tymeria /assets/images/lowres_* paths remap cleanly inside Mario
  assert.equal(
    assetService.getAvatarUrl('/assets/images/lowres_hero_spellblade.png'),
    MARIO_GENERATED_ASSETS.heroPlumber
  );
  assert.equal(
    assetService.resolveStageBackground('/assets/images/lowres_bg_dungeon.png', 'Lava Keep').imageUrl,
    MARIO_GENERATED_ASSETS.lavaFortressBg
  );
  assert.equal(
    assetService.resolveStageBackground('bg_city.jpg', "Peach's Castle").imageUrl,
    MARIO_GENERATED_ASSETS.kingdomBackdrop
  );
  assert.equal(assetService.getEnvironmentThemes().castle.name, MARIO_ENVIRONMENT_THEMES.castle.name);
  assert.equal(assetService.getItemUrl('sword'), MARIO_ITEM_SVG_MAP.sword);
  assert.notEqual(assetService.getItemUrl('sword'), tymeriaSword);

  // Custom user data: uploads are NEVER clobbered even in Mario mode
  const customUpload = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
  assert.equal(assetService.getAvatarUrl(customUpload, 'Mario'), customUpload);
  assetService.setCustomMapImage(customUpload);
  assert.equal(assetService.getWorldMapUrl(), customUpload);

  // Switch from Super Mario -> Gotham -> Gotham assets activate cleanly with zero Mario bleed
  await storyPackLibraryService.selectPack(gothamPack.id);
  assert.equal(assetService.getPackAssetTheme(), 'gotham');
  assert.equal(assetService.getWorldMapUrl(), GOTHAM_GENERATED_ASSETS.skylineBackdrop);
  assert.equal(assetService.getAvatarUrl('valerius.png'), GOTHAM_GENERATED_ASSETS.vigilante);

  // Switch from Gotham -> Tymeria -> original medieval fantasy assets 100% restored
  await storyPackLibraryService.selectPack(DEFAULT_STORY_PACK_ID);
  assert.equal(assetService.getPackAssetTheme(), 'default');
  assert.equal(assetService.getWorldMapUrl(), GENERATED_ASSETS.realmBackdrop);
  assert.equal(assetService.getAvatarUrl('valerius.png'), GENERATED_ASSETS.valerius);
  assert.equal(assetService.getEnvironmentThemes().castle.name, 'Castle');
  assert.equal(assetService.getItemUrl('sword'), tymeriaSword);
});

test('collectStoryAssets bundles Mario artwork strictly for Mario pack exports without leaking', async () => {
  resetEnv();
  storyPackLibraryService.bootstrapSync();

  const marioPack = await storyPackLibraryService.createPack({
    name: 'Super Mario: Mushroom Kingdom',
    template: 'DEFAULT_COPY',
    activate: false,
  });

  // Stay on Tymeria while collecting Mario pack assets
  assert.equal(assetService.getPackAssetTheme(), 'default');

  const marioData = await storyPackLibraryService.getPackCompleteData(marioPack.id);
  marioData.activeStoryPack = marioPack.manifest;
  const marioAssets = collectStoryAssets(marioData, {
    includeBuiltinPhotos: true,
    includeBuiltinSounds: false,
  });

  // Active runtime theme must remain 'default' after exporting Mario
  assert.equal(assetService.getPackAssetTheme(), 'default');
  assert.ok(
    marioAssets.entries.some((e) => e.sourceUrl === MARIO_GENERATED_ASSETS.kingdomBackdrop),
    'Mario export should include Mushroom Kingdom world backdrop'
  );
  assert.ok(
    marioAssets.entries.some(
      (e) =>
        e.sourceUrl === MARIO_GENERATED_ASSETS.allyPrincess ||
        e.sourceUrl === MARIO_GENERATED_ASSETS.allyYoshi ||
        e.sourceUrl === MARIO_GENERATED_ASSETS.villainKoopa
    ),
    'Mario export should include Super Mario character portraits'
  );
  assert.ok(
    !marioAssets.entries.some((e) => (e.sourceUrl || '').includes('/assets/gotham/')),
    'Mario export must never contain Gotham assets'
  );

  // Tymeria export still has zero Mario assets
  const tymeriaData = await storyPackLibraryService.getPackCompleteData(DEFAULT_STORY_PACK_ID);
  const tymeriaAssets = collectStoryAssets(tymeriaData, {
    includeBuiltinPhotos: true,
    includeBuiltinSounds: false,
  });
  assert.ok(
    !tymeriaAssets.entries.some((e) => (e.sourceUrl || '').includes('/assets/mario/')),
    'Tymeria export must never contain Mario assets'
  );
});
