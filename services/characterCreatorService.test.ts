import { describe, it, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  adjustAttributeAllocation,
  applyOriginWorldImpacts,
  BONUS_ATTRIBUTE_POINTS,
  buildCustomPlayerAgent,
  createDefaultCharacterDraft,
  getClassBaseWithOrigin,
  getClassPrimaryAttributes,
  getCreatorConfig,
  getHeroClasses,
  getRemainingAttributePoints,
  getTotalAttributes,
  HERO_CLASSES,
  HERO_ORIGINS,
  HeroClassPreset,
  MAX_ATTRIBUTE,
  mergeHeroClasses,
  normalizeCreatorConfig,
  resetHeroCreatorRegistry,
  syncHeroCreatorRegistry,
  validateCharacterDraft,
  validateHeroName,
} from './characterCreatorService';
import { buildStoryPackFile, inspectStoryPackJson } from './storyPackService';
import { INITIAL_AGENTS } from '../static/agentData';

describe('characterCreatorService', () => {
  afterEach(() => {
    resetHeroCreatorRegistry();
  });

  it('enforces point-buy budget and attribute bounds cleanly', () => {
    let draft = createDefaultCharacterDraft('vanguard'); // STR 16 + wayfarer 0 = 16
    assert.equal(getRemainingAttributePoints(draft), BONUS_ATTRIBUTE_POINTS);

    // Can increment STR up to MAX_ATTRIBUTE (18), then blocks further increments
    draft = adjustAttributeAllocation(draft, 'str', 1);
    draft = adjustAttributeAllocation(draft, 'str', 1);
    draft = adjustAttributeAllocation(draft, 'str', 1); // capped at 18
    assert.equal(getTotalAttributes(draft).str, MAX_ATTRIBUTE);
    assert.equal(getRemainingAttributePoints(draft), BONUS_ATTRIBUTE_POINTS - 2);

    // Cannot decrement below 0 allocated
    const unchanged = adjustAttributeAllocation(draft, 'dex', -1);
    assert.equal(unchanged.bonusAllocation.dex, 0);

    // Spend remaining 6 points on CON/WIS
    for (let i = 0; i < 6; i++) {
      draft = adjustAttributeAllocation(draft, i < 3 ? 'con' : 'wis', 1);
    }
    assert.equal(getRemainingAttributePoints(draft), 0);

    // Further increments are ignored when budget is 0
    const blocked = adjustAttributeAllocation(draft, 'cha', 1);
    assert.equal(blocked.bonusAllocation.cha, 0);
  });

  it('validates hero name length and allowed characters', () => {
    const base = createDefaultCharacterDraft('spellblade');
    assert.equal(validateCharacterDraft({ ...base, name: 'A' }).ok, false);
    assert.equal(validateCharacterDraft({ ...base, name: 'A'.repeat(30) }).ok, false);
    assert.equal(validateCharacterDraft({ ...base, name: 'Kaelen<script>' }).ok, false);
    assert.equal(validateCharacterDraft({ ...base, name: "Ser Kaelen O'Connor" }).ok, true);
    assert.equal(validateHeroName('   ').ok, false);
    assert.equal(validateHeroName('Lyra').ok, true);
  });

  it('builds a full playable custom hero agent with derived vitals, class gear, spells, and origin bonuses', () => {
    let draft = createDefaultCharacterDraft('scholar');
    draft = {
      ...draft,
      name: 'Aurelius',
      originId: 'arcane',
      portraitId: 'hero_vanguard.png', // Even if draft has another portraitId, class binds its own portrait
    };
    draft = adjustAttributeAllocation(draft, 'int', 1);
    draft = adjustAttributeAllocation(draft, 'con', 1);
    draft = adjustAttributeAllocation(draft, 'con', 1);

    const hero = buildCustomPlayerAgent(draft);
    assert.equal(hero.name, 'Aurelius');
    assert.equal(hero.stats.name, 'Aurelius');
    assert.equal(hero.stats.class, 'Arcane Scholar');
    assert.equal(hero.icon, 'hero_mage.png');
    // Scholar base INT 16 + Arcane origin +1 + 1 allocated = 18
    assert.equal(hero.stats.int, 18);
    assert.equal(hero.stats.hp, hero.stats.maxHp);
    assert.equal(hero.stats.mana, hero.stats.maxMana);
    assert.ok(hero.knownSpells.some((s) => s.id === 'mage_armor'));
    assert.ok(hero.inventory.some((i) => i.itemId === 'weathered_notebook'));
    // Scholar 4 minor mana potions + Arcane origin 2 minor mana potions = 6
    const manaPots = hero.inventory.find((i) => i.itemId === 'potion_mana_minor');
    assert.equal(manaPots?.quantity, 6);
    assert.equal(hero.variables?.origin, 'Arcane Initiate');
  });

  it('applies starting origin world impacts to faction standings and NPC relations', () => {
    const draft = {
      ...createDefaultCharacterDraft('spellblade'),
      originId: 'wayfarer' as const,
    };
    const baseAgents = { ...INITIAL_AGENTS };
    const beforeRel = baseAgents['npc_merchant_eldric'].variables?.relation || 0;
    const { agents, factionStandings } = applyOriginWorldImpacts(draft, baseAgents, {
      MERCHANTS: 10,
      KINGDOM: 20,
    });
    assert.equal(factionStandings.MERCHANTS, 18);
    assert.equal(agents['npc_merchant_eldric'].variables?.relation, beforeRel + 8);
  });

  it('identifies class primary attributes and locks fixed class+origin baselines', () => {
    const vanguard = HERO_CLASSES.find((c) => c.id === 'vanguard')!;
    const primary = getClassPrimaryAttributes(vanguard);
    assert.deepEqual(primary, ['str', 'con']);

    const draft = {
      ...createDefaultCharacterDraft('vanguard'),
      originId: 'citadel', // +1 STR, +1 CON
    };
    const baseline = getClassBaseWithOrigin(draft);
    assert.equal(baseline.str, 17);
    assert.equal(baseline.con, 16);
  });

  it('supports editor-customized classes, stat budgets, caps, and Story Pack round-trip persistence', () => {
    const customClass: HeroClassPreset = {
      ...HERO_CLASSES[0],
      id: 'runesmith',
      name: 'Runesmith',
      tagline: 'Forge & Ward Master',
      defaultPortrait: 'hero_warden.png',
      baseAttributes: { str: 15, dex: 10, con: 16, int: 15, wis: 12, cha: 9 },
      startingGold: 200,
    };

    const merged = mergeHeroClasses(HERO_CLASSES, [customClass]);
    const customConfig = normalizeCreatorConfig({
      bonusAttributePoints: 12,
      minAttribute: 8,
      maxAttribute: 20,
      defaultName: 'Thorek',
    });

    syncHeroCreatorRegistry(merged, HERO_ORIGINS, customConfig);
    assert.equal(getHeroClasses().some((c) => c.id === 'runesmith'), true);
    assert.equal(getCreatorConfig().bonusAttributePoints, 12);
    assert.equal(getCreatorConfig().maxAttribute, 20);

    let draft = createDefaultCharacterDraft('runesmith');
    assert.equal(draft.name, 'Thorek');
    assert.equal(getRemainingAttributePoints(draft), 12);
    draft = adjustAttributeAllocation(draft, 'con', 1);
    draft = adjustAttributeAllocation(draft, 'con', 1);
    draft = adjustAttributeAllocation(draft, 'con', 1);
    draft = adjustAttributeAllocation(draft, 'con', 1); // 16 + 4 = 20 (custom max cap)
    assert.equal(getTotalAttributes(draft).con, 20);

    const hero = buildCustomPlayerAgent(draft);
    assert.equal(hero.stats.class, 'Runesmith');
    assert.equal(hero.stats.con, 20);
    assert.equal(hero.gold, 225); // 200 + 25 wayfarer

    // Verify Story Pack JSON preserves heroClasses & characterCreatorConfig
    const pack = buildStoryPackFile({
      name: 'Runesmith Chronicles',
      author: 'Tester',
      mode: 'PATCH',
      sourceData: {
        heroClasses: [customClass],
        characterCreatorConfig: customConfig,
      },
    });
    const inspected = inspectStoryPackJson(JSON.stringify(pack));
    assert.equal(inspected.ok, true);
    assert.equal(inspected.data?.heroClasses?.[0]?.id, 'runesmith');
    assert.equal(inspected.data?.characterCreatorConfig?.bonusAttributePoints, 12);
    assert.equal(inspected.data?.characterCreatorConfig?.maxAttribute, 20);
  });
});

