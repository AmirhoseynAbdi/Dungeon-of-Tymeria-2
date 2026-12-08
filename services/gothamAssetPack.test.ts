import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { assetService, GENERATED_ASSETS } from './assetService';
import {
  GOTHAM_ENVIRONMENT_THEMES,
  GOTHAM_GENERATED_ASSETS,
  GOTHAM_ITEM_SVG_MAP,
  resolvePackAssetTheme,
} from './gothamAssetPack';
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

test('all generated Gotham noir asset files exist in public/assets/gotham', () => {
  const publicRoot = path.resolve(process.cwd(), 'public');
  Object.values(GOTHAM_GENERATED_ASSETS).forEach((relUrl) => {
    assert.ok(relUrl.startsWith('/assets/gotham/'), `expected /assets/gotham/ prefix for ${relUrl}`);
    const fullPath = path.join(publicRoot, relUrl.replace(/^\//, ''));
    assert.ok(fs.existsSync(fullPath), `missing Gotham asset file: ${fullPath}`);
    const stat = fs.statSync(fullPath);
    assert.ok(stat.size > 5_000, `Gotham asset ${fullPath} should be a non-trivial image (${stat.size} bytes)`);
  });
});

test('all Tymeria character and monster portrait assets exist and map to distinct individual portraits', () => {
  const publicRoot = path.resolve(process.cwd(), 'public');
  Object.values(GENERATED_ASSETS).forEach((relUrl) => {
    assert.ok(relUrl.startsWith('/assets/images/'), `expected /assets/images/ prefix for ${relUrl}`);
    const fullPath = path.join(publicRoot, relUrl.replace(/^\//, ''));
    assert.ok(fs.existsSync(fullPath), `missing Tymeria asset file: ${fullPath}`);
    const stat = fs.statSync(fullPath);
    assert.ok(stat.size > 5_000, `Tymeria asset ${fullPath} should be a non-trivial image (${stat.size} bytes)`);
  });

  assetService.setPackAssetTheme('default');
  const castUrls = [
    assetService.getAvatarUrl('king_alaric.png'),
    assetService.getAvatarUrl('npc_gorim.png'),
    assetService.getAvatarUrl('npc_eldric.png'),
    assetService.getAvatarUrl('npc_silas.png'),
    assetService.getAvatarUrl('npc_elara.png'),
    assetService.getAvatarUrl('npc_bram.png'),
    assetService.getAvatarUrl('orc_warlord.png'),
    assetService.getAvatarUrl('goblin.png'),
    assetService.getAvatarUrl('bandit.png'),
    assetService.getAvatarUrl('ghost.png'),
    assetService.getAvatarUrl('wolf.png'),
    assetService.getAvatarUrl('skeleton.png'),
  ];
  assert.equal(new Set(castUrls).size, 12, 'All 12 Tymeria NPCs and monsters should have distinct portrait files');
});

test('resolvePackAssetTheme strictly targets Gotham: Nocturne of Shadows and leaves other packs default', () => {
  assert.equal(resolvePackAssetTheme(null), 'default');
  assert.equal(resolvePackAssetTheme(undefined), 'default');
  assert.equal(
    resolvePackAssetTheme({ id: DEFAULT_STORY_PACK_ID, name: 'Chronicles of Tymeria' }),
    'default'
  );
  assert.equal(
    resolvePackAssetTheme({ id: 'pack_ashes', name: 'Ashes of Valen' }),
    'default'
  );
  assert.equal(
    resolvePackAssetTheme({ id: 'pack_gotham_1', name: 'Gotham: Nocturne of Shadows' }),
    'gotham'
  );
  assert.equal(
    resolvePackAssetTheme({ id: 'pack_custom', name: 'GOTHAM: NOCTURNE OF SHADOWS' }),
    'gotham'
  );
  assert.equal(
    resolvePackAssetTheme({ id: 'nocturne_of_shadows', name: 'Nocturne of Shadows' }),
    'gotham'
  );
});

test('Gotham noir assets activate ONLY when Gotham: Nocturne of Shadows is selected and restore Tymeria cleanly', async () => {
  resetEnv();
  storyPackLibraryService.bootstrapSync();

  // Baseline: Chronicles of Tymeria uses original medieval fantasy assets
  assert.equal(assetService.getPackAssetTheme(), 'default');
  assert.equal(assetService.getWorldMapUrl(), GENERATED_ASSETS.realmBackdrop);
  assert.equal(assetService.getAvatarUrl('valerius.png'), GENERATED_ASSETS.valerius);
  assert.equal(assetService.getAvatarUrl('bandit.png'), GENERATED_ASSETS.banditCutthroat);
  assert.equal(assetService.getEnvironmentThemes().castle.name, 'Castle');
  const tymeriaSword = assetService.getItemUrl('sword');

  // Create Gotham: Nocturne of Shadows pack (without activating yet -> Tymeria must remain untouched!)
  const gothamPack = await storyPackLibraryService.createPack({
    name: 'Gotham: Nocturne of Shadows',
    author: 'Dark Knight Author',
    description: 'Rain-soaked detective noir across Gotham City.',
    template: 'DEFAULT_COPY',
    activate: false,
  });

  // Still on Tymeria: zero bleed!
  assert.equal(assetService.getPackAssetTheme(), 'default');
  assert.equal(assetService.getWorldMapUrl(), GENERATED_ASSETS.realmBackdrop);
  assert.equal(assetService.getAvatarUrl('valerius.png'), GENERATED_ASSETS.valerius);

  // Per-pack cover preview in Library differentiates Tymeria vs Gotham without mutating active theme
  assert.equal(
    assetService.getWorldMapUrlForPack(gothamPack.manifest),
    GOTHAM_GENERATED_ASSETS.skylineBackdrop
  );
  assert.equal(
    assetService.getWorldMapUrlForPack({ id: DEFAULT_STORY_PACK_ID, name: 'Chronicles of Tymeria' }),
    GENERATED_ASSETS.realmBackdrop
  );

  // Switch into Gotham: Nocturne of Shadows
  await storyPackLibraryService.selectPack(gothamPack.id);

  assert.equal(assetService.getPackAssetTheme(), 'gotham');
  assert.equal(assetService.getWorldMapUrl(), GOTHAM_GENERATED_ASSETS.skylineBackdrop);
  assert.equal(assetService.getAvatarUrl('valerius.png'), GOTHAM_GENERATED_ASSETS.vigilante);
  assert.equal(assetService.getAvatarUrl('npc_eldric.png'), GOTHAM_GENERATED_ASSETS.lucius);
  assert.equal(assetService.getAvatarUrl('npc_elara.png'), GOTHAM_GENERATED_ASSETS.oracle);
  assert.equal(assetService.getAvatarUrl('bandit.png'), GOTHAM_GENERATED_ASSETS.twoface);
  assert.equal(assetService.getAvatarUrl('goblin.png'), GOTHAM_GENERATED_ASSETS.joker);
  assert.equal(assetService.getAvatarUrl('alfred.png'), GOTHAM_GENERATED_ASSETS.alfred);
  assert.equal(assetService.getAvatarUrl('catwoman.png'), GOTHAM_GENERATED_ASSETS.catwoman);
  assert.equal(assetService.getAvatarUrl('penguin.png'), GOTHAM_GENERATED_ASSETS.penguin);
  assert.equal(assetService.getAvatarUrl('scarecrow.png'), GOTHAM_GENERATED_ASSETS.scarecrow);
  assert.equal(assetService.getAvatarUrl('bane.png'), GOTHAM_GENERATED_ASSETS.bane);
  assert.equal(assetService.getAvatarUrl('gcpd.png'), GOTHAM_GENERATED_ASSETS.montoya);
  assert.equal(assetService.getAvatarUrl('temple_sun.png'), GOTHAM_GENERATED_ASSETS.asylumAlleyBg);

  // Context-aware Batman name matching works even on generic filenames
  assert.equal(assetService.getAvatarUrl('default.png', 'Batman'), GOTHAM_GENERATED_ASSETS.vigilante);
  assert.equal(assetService.getAvatarUrl('default.png', 'Commissioner Gordon'), GOTHAM_GENERATED_ASSETS.detective);
  assert.equal(assetService.getAvatarUrl('default.png', 'Alfred Pennyworth'), GOTHAM_GENERATED_ASSETS.alfred);
  assert.equal(assetService.getAvatarUrl('default.png', 'Selina Kyle Catwoman'), GOTHAM_GENERATED_ASSETS.catwoman);
  assert.equal(assetService.getAvatarUrl('default.png', 'The Joker'), GOTHAM_GENERATED_ASSETS.joker);

  // Legacy Tymeria /assets/images/lowres_* paths remap cleanly inside Gotham
  assert.equal(
    assetService.getAvatarUrl('/assets/images/lowres_hero_spellblade.png'),
    GOTHAM_GENERATED_ASSETS.vigilante
  );
  assert.equal(
    assetService.resolveStageBackground('/assets/images/lowres_bg_dungeon.png', 'Arkham Wing').imageUrl,
    GOTHAM_GENERATED_ASSETS.asylumAlleyBg
  );
  assert.equal(
    assetService.resolveStageBackground('bg_city.jpg', 'Midtown').imageUrl,
    GOTHAM_GENERATED_ASSETS.skylineBackdrop
  );
  assert.equal(assetService.getEnvironmentThemes().castle.name, GOTHAM_ENVIRONMENT_THEMES.castle.name);
  assert.equal(assetService.getItemUrl('sword'), GOTHAM_ITEM_SVG_MAP.sword);
  assert.notEqual(assetService.getItemUrl('sword'), tymeriaSword);

  // Custom user data: uploads are NEVER clobbered even in Gotham mode
  const customUpload = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
  assert.equal(assetService.getAvatarUrl(customUpload, 'Batman'), customUpload);
  assetService.setCustomMapImage(customUpload);
  assert.equal(assetService.getWorldMapUrl(), customUpload);

  // Switch back to Chronicles of Tymeria -> 100% restored to original fantasy assets
  await storyPackLibraryService.selectPack(DEFAULT_STORY_PACK_ID);

  assert.equal(assetService.getPackAssetTheme(), 'default');
  assert.equal(assetService.getWorldMapUrl(), GENERATED_ASSETS.realmBackdrop);
  assert.equal(assetService.getAvatarUrl('valerius.png'), GENERATED_ASSETS.valerius);
  assert.equal(assetService.getAvatarUrl('bandit.png'), GENERATED_ASSETS.banditCutthroat);
  assert.equal(assetService.getEnvironmentThemes().castle.name, 'Castle');
  assert.equal(assetService.getItemUrl('sword'), tymeriaSword);
});

test('collectStoryAssets bundles Gotham artwork for Gotham pack exports without leaking into Tymeria', async () => {
  resetEnv();
  storyPackLibraryService.bootstrapSync();

  const gothamPack = await storyPackLibraryService.createPack({
    name: 'Gotham: Nocturne of Shadows',
    template: 'DEFAULT_COPY',
    activate: false,
  });

  // Stay on Tymeria while collecting Gotham pack assets
  assert.equal(assetService.getPackAssetTheme(), 'default');

  const gothamData = await storyPackLibraryService.getPackCompleteData(gothamPack.id);
  gothamData.activeStoryPack = gothamPack.manifest;
  const gothamAssets = collectStoryAssets(gothamData, {
    includeBuiltinPhotos: true,
    includeBuiltinSounds: false,
  });

  // Active runtime theme must remain 'default' after exporting Gotham
  assert.equal(assetService.getPackAssetTheme(), 'default');
  assert.ok(
    gothamAssets.entries.some((e) => e.sourceUrl === GOTHAM_GENERATED_ASSETS.skylineBackdrop),
    'Gotham export should include Gotham skyline map/backdrop'
  );
  assert.ok(
    gothamAssets.entries.some((e) => e.sourceUrl === GOTHAM_GENERATED_ASSETS.detective || e.sourceUrl === GOTHAM_GENERATED_ASSETS.villain),
    'Gotham export should include Gotham noir portraits'
  );

  // Tymeria export still uses original Tymeria medieval assets
  const tymeriaData = await storyPackLibraryService.getPackCompleteData(DEFAULT_STORY_PACK_ID);
  const tymeriaAssets = collectStoryAssets(tymeriaData, {
    includeBuiltinPhotos: true,
    includeBuiltinSounds: false,
  });
  assert.ok(
    tymeriaAssets.entries.some((e) => e.sourceUrl === GENERATED_ASSETS.realmBackdrop),
    'Tymeria export should retain original realm backdrop'
  );
  assert.ok(
    !tymeriaAssets.entries.some((e) => (e.sourceUrl || '').includes('/assets/gotham/')),
    'Tymeria export must never contain Gotham assets'
  );
});
