import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALCHEMY_RECIPE_GUIDE,
  INTRO_SLIDES,
  PRACTICE_CARD_OPTIONS,
  STAT_GUIDE_ENTRIES,
  TUTORIAL_TABS,
  getTutorialTabById,
  searchTutorialContent,
} from './tutorialService';
import { STAT_ROLE_SUMMARIES } from './statRules';
import { RECIPES } from '../static/recipeData';

test('INTRO_SLIDES provide sequential narrative, HUD spotlight targets, and hands-on practice options', () => {
  assert.equal(INTRO_SLIDES.length, 5);

  const expectedSpotlights = [
    'stage',
    'card-stage',
    'hero-hud',
    'game-menu',
    'chronicle-log',
  ];

  INTRO_SLIDES.forEach((slide, idx) => {
    assert.equal(slide.stepNumber, idx + 1);
    assert.equal(slide.spotlightTarget, expectedSpotlights[idx]);
    assert.ok(slide.title.trim().length > 0);
    assert.ok(slide.narrative.trim().length > 20);
    assert.ok(slide.highlights.length >= 2);
  });

  // Step 2 includes interactive 4-direction practice options
  assert.equal(PRACTICE_CARD_OPTIONS.length, 4);
  assert.deepEqual(
    INTRO_SLIDES[1].practiceOptions?.map((o) => o.direction),
    ['LEFT', 'RIGHT', 'UP', 'DOWN']
  );

  // Step 3 includes interactive 6-attribute inspector
  assert.equal(INTRO_SLIDES[2].interactiveStatsPreview, true);
});

test('TUTORIAL_TABS, ALCHEMY_RECIPE_GUIDE, and searchTutorialContent cover all game mechanics', () => {
  const tabIds = TUTORIAL_TABS.map((t) => t.id);
  assert.deepEqual(tabIds, ['overview', 'combat', 'stats', 'world', 'quests']);

  TUTORIAL_TABS.forEach((tab) => {
    assert.ok(tab.blocks.length >= 1, `tab ${tab.id} should have content blocks`);
    tab.blocks.forEach((block) => {
      assert.ok(block.items.length >= 1, `block ${block.heading} should have items`);
    });
  });

  assert.equal(getTutorialTabById('world').id, 'world');
  assert.equal(getTutorialTabById('nonexistent' as any).id, 'overview');

  // Every attribute from STAT_ROLE_SUMMARIES is represented with formulaNote
  assert.equal(STAT_GUIDE_ENTRIES.length, STAT_ROLE_SUMMARIES.length);
  STAT_ROLE_SUMMARIES.forEach((role) => {
    const entry = STAT_GUIDE_ENTRIES.find((s) => s.key === role.key);
    assert.ok(entry, `missing tutorial stat guide entry for ${role.key}`);
    assert.equal(entry!.effectsSummary, role.effectsSummary);
    assert.ok(entry!.mechanicsDetail.length > 20);
    assert.ok(entry!.formulaNote.length > 10);
  });

  // Alchemy recipe guide matches RECIPES length and resolves ingredient names
  assert.equal(ALCHEMY_RECIPE_GUIDE.length, RECIPES.length);
  ALCHEMY_RECIPE_GUIDE.forEach((rec) => {
    assert.ok(rec.resultName.length > 0);
    assert.ok(rec.ingredientNames.length >= 2);
  });

  // Search finds relevant rules across tabs
  const staminaHits = searchTutorialContent('stamina');
  assert.ok(staminaHits.length >= 2);
  const haggleHits = searchTutorialContent('haggle');
  assert.ok(haggleHits.length >= 1);
  assert.equal(searchTutorialContent('   ').length, 0);
});
