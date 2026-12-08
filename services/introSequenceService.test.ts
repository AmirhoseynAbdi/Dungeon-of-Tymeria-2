import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_GOTHAM_INTRO_CONFIG,
  DEFAULT_TYMERIA_INTRO_CONFIG,
  INTRO_STAGE_ORDER,
  applyIntroGearGrantsToAgent,
  canAdvanceIntroStage,
  collectAllIntroGearGrants,
  createInitialIntroSessionState,
  getDefaultIntroConfigForTheme,
  normalizeIntroConfig,
  resolveIntroDrillTurn,
  resolveIntroSkillCheck,
} from './introSequenceService';
import {
  GOTHAM_SIGNATURE_ITEMS,
  getPackDefaultHeroName,
} from './packContentService';
import { GOTHAM_AGENTS } from './gothamStoryData';
import { INITIAL_PLAYER } from '../static/agentData';
import { ITEM_DEFINITIONS } from '../static/itemData';
import { statService } from './statService';
import { ItemDefinition } from '../types';

function buildGothamItemRegistry(): Record<string, ItemDefinition> {
  const reg: Record<string, ItemDefinition> = { ...ITEM_DEFINITIONS };
  for (const item of GOTHAM_SIGNATURE_ITEMS) {
    reg[item.id] = item;
  }
  return reg;
}

test('Gotham default intro defines all 6 rigid stages with Batcomputer/Alfred guides and Cowl -> Belt -> Suit relics', () => {
  const cfg = getDefaultIntroConfigForTheme('gotham');
  assert.equal(INTRO_STAGE_ORDER.length, 6);
  assert.equal(cfg.enabled, true);
  assert.equal(cfg.themeTone, 'NOIR_BATCAVE');
  assert.match(cfg.stages.discoveryCard.guideName, /Batcomputer/i);
  assert.match(cfg.stages.skillCheckGear.guideName, /Alfred/i);
  assert.equal(cfg.stages.skillCheckGear.gear.itemId, 'gotham_bat_cowl');
  assert.equal(cfg.stages.skillCheckGear.gear.slot, 'head');
  assert.equal(cfg.stages.hudAndGear.gear.itemId, 'gotham_utility_belt');
  assert.equal(cfg.stages.hudAndGear.gear.slot, 'amulet');
  assert.equal(cfg.stages.suitAndCombatDrill.gear.itemId, 'gotham_kevlar_batsuit');
  assert.equal(cfg.stages.suitAndCombatDrill.gear.slot, 'body');
  assert.ok(cfg.stages.signalClimax.reactions.length >= 4);
});

test('normalizeIntroConfig preserves custom designer edits and clamps out-of-range numbers', () => {
  const normalized = normalizeIntroConfig(
    {
      enabled: false,
      packTitle: 'Custom Noir Prologue',
      stages: {
        ...DEFAULT_GOTHAM_INTRO_CONFIG.stages,
        skillCheckGear: {
          ...DEFAULT_GOTHAM_INTRO_CONFIG.stages.skillCheckGear,
          dc: 99,
        },
        suitAndCombatDrill: {
          ...DEFAULT_GOTHAM_INTRO_CONFIG.stages.suitAndCombatDrill,
          drillEnemyMaxHp: 2,
        },
      },
    },
    'gotham'
  );

  assert.equal(normalized.enabled, false);
  assert.equal(normalized.packTitle, 'Custom Noir Prologue');
  assert.equal(normalized.stages.skillCheckGear.dc, 25);
  assert.equal(normalized.stages.suitAndCombatDrill.drillEnemyMaxHp, 10);

  const tymeriaFallback = normalizeIntroConfig(undefined, 'default');
  assert.equal(tymeriaFallback.themeTone, DEFAULT_TYMERIA_INTRO_CONFIG.themeTone);
});

test('resolveIntroSkillCheck computes modifier, crits, and fail-forward override cleanly', () => {
  const pass = resolveIntroSkillCheck(10, 14, 11);
  assert.equal(pass.modifier, 2);
  assert.equal(pass.total, 12);
  assert.equal(pass.passed, true);
  assert.equal(pass.failForwardOverride, false);

  const fail = resolveIntroSkillCheck(4, 10, 11);
  assert.equal(fail.passed, false);
  assert.equal(fail.failForwardOverride, true);

  const nat20 = resolveIntroSkillCheck(20, 6, 25);
  assert.equal(nat20.isCritSuccess, true);
  assert.equal(nat20.passed, true);
});

test('resolveIntroDrillTurn deals scaled damage and completes within 2 tactical turns', () => {
  const cfg = getDefaultIntroConfigForTheme('gotham');
  const session = createInitialIntroSessionState(cfg);
  const strike = cfg.stages.suitAndCombatDrill.moves[0];
  const gadget = cfg.stages.suitAndCombatDrill.moves[1];

  const turn1 = resolveIntroDrillTurn(session.drillState, strike, {
    str: 14,
    dex: 13,
    int: 14,
    ac: 15,
  });
  assert.equal(turn1.turnsTaken, 1);
  assert.ok(turn1.lastDamageDealt >= 11);
  assert.ok(turn1.enemyHp < turn1.enemyMaxHp);

  const turn2 = resolveIntroDrillTurn(turn1, gadget, {
    str: 14,
    dex: 13,
    int: 14,
    ac: 15,
  });
  assert.equal(turn2.completed, true);
  assert.equal(turn2.enemyHp, 0);
});

test('canAdvanceIntroStage enforces each stage interactive milestone', () => {
  const cfg = getDefaultIntroConfigForTheme('gotham');
  let session = createInitialIntroSessionState(cfg);

  assert.equal(canAdvanceIntroStage(0, session, cfg), false);
  session = { ...session, chosenCardOptionId: cfg.stages.discoveryCard.choices[0].id };
  assert.equal(canAdvanceIntroStage(0, session, cfg), true);

  assert.equal(canAdvanceIntroStage(1, session, cfg), false);
  session = {
    ...session,
    skillCheckResult: resolveIntroSkillCheck(15, 14, 11),
  };
  assert.equal(canAdvanceIntroStage(1, session, cfg), false);
  session = {
    ...session,
    claimedGearIds: [cfg.stages.skillCheckGear.gear.itemId],
  };
  assert.equal(canAdvanceIntroStage(1, session, cfg), true);

  assert.equal(canAdvanceIntroStage(4, session, cfg), false);
  session = { ...session, signalIgnited: true };
  assert.equal(canAdvanceIntroStage(4, session, cfg), true);
  assert.equal(canAdvanceIntroStage(5, session, cfg), true);
});

test('applyIntroGearGrantsToAgent equips Cowl, Belt, and Batsuit and reconciles Skip without duplicates', () => {
  const cfg = getDefaultIntroConfigForTheme('gotham');
  const registry = buildGothamItemRegistry();
  const baseHero = statService.recalculateDerivedStats(
    {
      ...INITIAL_PLAYER,
      equipment: { mainHand: 'rusty_sword' },
      inventory: [{ itemId: 'potion_heal_minor', quantity: 2 }],
    },
    registry
  );

  // Step 1: Claim Cowl live on Stage 2
  const afterCowl = applyIntroGearGrantsToAgent(
    baseHero,
    { gear: [cfg.stages.skillCheckGear.gear] },
    registry
  );
  assert.equal(afterCowl.equipment.head, 'gotham_bat_cowl');
  assert.ok(afterCowl.stats.ac > baseHero.stats.ac);

  // Step 2: Player clicks Skip — reconcile remaining Belt, Suit, and consumables without duplicating Cowl
  const allGrants = collectAllIntroGearGrants(cfg);
  const afterSkip = applyIntroGearGrantsToAgent(
    afterCowl,
    allGrants,
    registry,
    ['gotham_bat_cowl'],
    false
  );

  assert.equal(afterSkip.equipment.head, 'gotham_bat_cowl');
  assert.equal(afterSkip.equipment.amulet, 'gotham_utility_belt');
  assert.equal(afterSkip.equipment.body, 'gotham_kevlar_batsuit');
  assert.ok(afterSkip.stats.ac > afterCowl.stats.ac);
  assert.ok(afterSkip.stats.maxHp > afterCowl.stats.maxHp);
  assert.ok(afterSkip.stats.maxMana > afterCowl.stats.maxMana);

  const batarangs = afterSkip.inventory.find((i) => i.itemId === 'gotham_cryo_batarang');
  assert.equal(batarangs?.quantity, 1);

  // Calling reconcile again with consumablesAlreadyGranted=true must NOT duplicate consumables
  const afterDuplicateGuard = applyIntroGearGrantsToAgent(
    afterSkip,
    allGrants,
    registry,
    ['gotham_bat_cowl', 'gotham_utility_belt', 'gotham_kevlar_batsuit'],
    true
  );
  const batarangsAfter = afterDuplicateGuard.inventory.find((i) => i.itemId === 'gotham_cryo_batarang');
  assert.equal(batarangsAfter?.quantity, 1);
});

test('Gotham Story Pack aligns with Batman-is-dead successor premise', () => {
  assert.notEqual(getPackDefaultHeroName('gotham'), 'Bruce');
  assert.ok(GOTHAM_SIGNATURE_ITEMS.some((i) => i.id === 'gotham_bat_cowl'));
  assert.ok(GOTHAM_SIGNATURE_ITEMS.some((i) => i.id === 'gotham_utility_belt'));
  assert.ok(GOTHAM_SIGNATURE_ITEMS.some((i) => i.id === 'gotham_kevlar_batsuit'));
  assert.match(GOTHAM_AGENTS.npc_gotham_gordon.dialogues[0], /not him|grave/i);
  assert.match(GOTHAM_AGENTS.npc_gotham_oracle.dialogues[0], /biometrics aren’t Bruce|successor/i);
  assert.match(GOTHAM_AGENTS.npc_gotham_joker.dialogues[0], /replacement|not MY Batsy/i);
});

test('Tymeria default intro defines all 3 real equippable relics, live stat boosts, and 4 faction reactions', () => {
  const cfg = getDefaultIntroConfigForTheme('default');
  assert.equal(cfg.enabled, true);
  assert.equal(cfg.stages.discoveryCard.choices.length, 3);
  assert.ok(cfg.stages.signalClimax.reactions.length >= 4);

  const helmId = cfg.stages.skillCheckGear.gear.itemId;
  const charmId = cfg.stages.hudAndGear.gear.itemId;
  const armorId = cfg.stages.suitAndCombatDrill.gear.itemId;
  assert.ok(ITEM_DEFINITIONS[helmId], `Missing Tymeria intro item: ${helmId}`);
  assert.ok(ITEM_DEFINITIONS[charmId], `Missing Tymeria intro item: ${charmId}`);
  assert.ok(ITEM_DEFINITIONS[armorId], `Missing Tymeria intro item: ${armorId}`);

  const baseHero = statService.recalculateDerivedStats(
    {
      ...INITIAL_PLAYER,
      equipment: { mainHand: 'rusty_sword' },
      inventory: [{ itemId: 'potion_heal_minor', quantity: 1 }],
    },
    ITEM_DEFINITIONS
  );

  const allGrants = collectAllIntroGearGrants(cfg);
  const outfitted = applyIntroGearGrantsToAgent(baseHero, allGrants, ITEM_DEFINITIONS);
  assert.equal(outfitted.equipment.head, helmId);
  assert.equal(outfitted.equipment.amulet, charmId);
  assert.equal(outfitted.equipment.body, armorId);
  assert.ok(outfitted.stats.ac >= baseHero.stats.ac + 3);
  assert.ok(outfitted.stats.maxHp > baseHero.stats.maxHp);
  assert.ok(outfitted.stats.maxMana > baseHero.stats.maxMana);
});

test('Super Mario default intro defines 6 Mushroom Kingdom stages and 3 equippable Mario relics', () => {
  const cfg = getDefaultIntroConfigForTheme('mario');
  assert.equal(cfg.enabled, true);
  assert.equal(cfg.stages.skillCheckGear.gear.itemId, 'mario_hero_cap');
  assert.equal(cfg.stages.hudAndGear.gear.itemId, 'mario_star_brooch');
  assert.equal(cfg.stages.suitAndCombatDrill.gear.itemId, 'mario_star_overalls');
  assert.ok(cfg.stages.signalClimax.reactions.length >= 4);
});
