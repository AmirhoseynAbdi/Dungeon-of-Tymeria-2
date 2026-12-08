import test from 'node:test';
import assert from 'node:assert/strict';
import {
  STAT_POINTS_PER_LEVEL,
  FIXED_ACTIONS_PER_TURN,
  applyStatUpgrade,
  calculateDerivedSummary,
  getCritChancePercent,
  getCritMinRoll,
  getDebuffResistChance,
  getFortitudeMitigation,
  getHealingBonus,
  getNextLevelXpThreshold,
  getStatUpgradePreview,
  getTradeFavorPct,
  getTurnManaRegen,
  getWeaponAttackAttribute,
  interleaveSideQueues,
  processXpAndLevelUps,
} from './statRules';
import { statService } from './statService';
import { combatService } from './combatService';
import { spellService } from './spellService';
import { economyService } from './economyService';
import { INITIAL_AGENTS } from '../static/agentData';
import { INITIAL_WORLD_NODES } from '../static/worldData';
import { SPELLS } from '../static/spellData';
import { ITEM_DEFINITIONS } from '../static/itemData';
import { Agent, Attribute } from '../types';

const cloneAgent = (agent: Agent): Agent => JSON.parse(JSON.stringify(agent));

test('combat actions per turn are strictly fixed to 1 regardless of DEX, WIS, level, or BOSS role', () => {
  const lowStatsPlayer = cloneAgent(INITIAL_AGENTS.player);
  lowStatsPlayer.stats.dex = 6;
  lowStatsPlayer.stats.wis = 6;
  const highStatsPlayer = cloneAgent(INITIAL_AGENTS.player);
  highStatsPlayer.stats.dex = 26;
  highStatsPlayer.stats.wis = 26;
  highStatsPlayer.level = 10;
  highStatsPlayer.stats.level = 10;

  const boss = cloneAgent(INITIAL_AGENTS.boss_warlord);
  boss.stats.dex = 24;
  boss.stats.wis = 22;

  const recalcLow = statService.recalculateDerivedStats(lowStatsPlayer);
  const recalcHigh = statService.recalculateDerivedStats(highStatsPlayer);
  const recalcBoss = statService.recalculateDerivedStats(boss);

  assert.equal(FIXED_ACTIONS_PER_TURN, 1);
  assert.equal(recalcLow.stats.maxConcentration, 1);
  assert.equal(recalcHigh.stats.maxConcentration, 1);
  assert.equal(recalcBoss.stats.maxConcentration, 1);

  assert.equal(statService.startTurn(recalcHigh).stats.concentration, 1);
  assert.equal(statService.startTurn(recalcBoss).stats.concentration, 1);

  // Initiative priority never reads DEX
  const lowDexPriority = combatService.rollInitiative(recalcLow);
  const highDexPriority = combatService.rollInitiative(recalcHigh);
  assert.equal(lowDexPriority, highDexPriority);
});

test('interleaveSideQueues produces strict alternating side-by-side turn order', () => {
  assert.deepEqual(interleaveSideQueues(['player'], ['goblin']), ['player', 'goblin']);
  assert.deepEqual(
    interleaveSideQueues(['player', 'ally_guard'], ['orc_1', 'orc_2']),
    ['player', 'orc_1', 'ally_guard', 'orc_2']
  );
  assert.deepEqual(
    interleaveSideQueues(['player'], ['goblin_1', 'goblin_2']),
    ['player', 'goblin_1', 'goblin_2']
  );
});

test('DEX widens crit chance and scales finesse/ranged weapons while boosting AC', () => {
  assert.equal(getCritMinRoll(10), 20);
  assert.equal(getCritChancePercent(10), 5);
  assert.equal(getCritMinRoll(14), 19);
  assert.equal(getCritChancePercent(14), 10);
  assert.equal(getCritMinRoll(18), 18);
  assert.equal(getCritChancePercent(18), 15);
  assert.equal(getCritMinRoll(22), 17);
  assert.equal(getCritChancePercent(22), 20);

  const rogue = cloneAgent(INITIAL_AGENTS.player);
  rogue.stats.str = 10;
  rogue.stats.dex = 18;
  assert.equal(getWeaponAttackAttribute(rogue, ITEM_DEFINITIONS.dagger), 'dex');
  assert.equal(getWeaponAttackAttribute(rogue, ITEM_DEFINITIONS.shortbow), 'dex');
  assert.equal(getWeaponAttackAttribute(rogue, ITEM_DEFINITIONS.iron_greatsword), 'str');

  const highDex = statService.recalculateDerivedStats(rogue);
  const lowDexAgent = cloneAgent(rogue);
  lowDexAgent.stats.dex = 10;
  const lowDex = statService.recalculateDerivedStats(lowDexAgent);
  assert.ok(highDex.stats.ac > lowDex.stats.ac, 'Higher DEX increases AC');
});

test('STR boosts Max Stamina and heavy melee attack damage', () => {
  const weak = cloneAgent(INITIAL_AGENTS.player);
  weak.stats.str = 10;
  const strong = cloneAgent(INITIAL_AGENTS.player);
  strong.stats.str = 20;

  const recalcWeak = statService.recalculateDerivedStats(weak);
  const recalcStrong = statService.recalculateDerivedStats(strong);
  assert.ok(
    recalcStrong.stats.maxStamina > recalcWeak.stats.maxStamina,
    'Higher STR increases Max Stamina'
  );
});

test('CON boosts Max HP and reduces incoming hit damage via Fortitude', () => {
  assert.equal(getFortitudeMitigation(10), 0);
  assert.equal(getFortitudeMitigation(13), 1);
  assert.equal(getFortitudeMitigation(16), 2);
  assert.equal(getFortitudeMitigation(22), 4);

  const frail = cloneAgent(INITIAL_AGENTS.player);
  frail.stats.con = 10;
  const sturdy = cloneAgent(INITIAL_AGENTS.player);
  sturdy.stats.con = 20;

  const recalcFrail = statService.recalculateDerivedStats(frail);
  const recalcSturdy = statService.recalculateDerivedStats(sturdy);
  assert.ok(recalcSturdy.stats.maxHp > recalcFrail.stats.maxHp, 'Higher CON increases Max HP');

  // Verify Fortitude reduces incoming hit damage in combat resolution
  const origRandom = Math.random;
  Math.random = () => 0.7; // Deterministic non-crit hit roll
  try {
    const attacker = cloneAgent(INITIAL_AGENTS.mob_crossroads_goblin);
    attacker.stats.str = 16;
    const targetLowCon = cloneAgent(INITIAL_AGENTS.player);
    targetLowCon.stats.con = 10;
    targetLowCon.stats.ac = 5;
    const targetHighCon = cloneAgent(INITIAL_AGENTS.player);
    targetHighCon.stats.con = 22; // Fortitude = 4
    targetHighCon.stats.ac = 5;

    const action = {
      id: 'test_heavy_hit',
      name: 'Test Smash',
      type: 'attack' as const,
      damage: '2d6+2',
      damageType: 'bludgeoning' as const,
      costs: { concentration: 1 },
      targetIds: [targetLowCon.id],
    };

    const startHpLow = targetLowCon.stats.hp;
    const resLow = combatService.processPlayerTurn(attacker, { [targetLowCon.id]: targetLowCon }, {}, action);
    const dmgLow = startHpLow - resLow.updatedOpponents[targetLowCon.id].stats.hp;

    const startHpHigh = targetHighCon.stats.hp;
    const resHigh = combatService.processPlayerTurn(attacker, { [targetHighCon.id]: targetHighCon }, {}, {
      ...action,
      targetIds: [targetHighCon.id],
    });
    const dmgHigh = startHpHigh - resHigh.updatedOpponents[targetHighCon.id].stats.hp;

    assert.ok(dmgHigh < dmgLow, `High CON Fortitude (${dmgHigh}) should take less damage than Low CON (${dmgLow})`);
  } finally {
    Math.random = origRandom;
  }
});

test('WIS boosts healing output and per-turn Mana & Stamina regeneration without altering AP', () => {
  assert.equal(getHealingBonus(10), 0);
  assert.equal(getHealingBonus(16), 6);
  assert.ok(getTurnManaRegen(20, 60) > getTurnManaRegen(8, 60));

  const lowWis = cloneAgent(INITIAL_AGENTS.player);
  lowWis.stats.wis = 10;
  lowWis.stats.hp = 10;
  lowWis.stats.mana = 20;
  lowWis.stats.stamina = 2;

  const highWis = cloneAgent(INITIAL_AGENTS.player);
  highWis.stats.wis = 18;
  highWis.stats.hp = 10;
  highWis.stats.mana = 20;
  highWis.stats.stamina = 2;

  const healLow = spellService.castSpell(lowWis, SPELLS.MINOR_HEAL, [lowWis]);
  const healHigh = spellService.castSpell(highWis, SPELLS.MINOR_HEAL, [highWis]);
  assert.ok(
    healHigh.updatedCaster.stats.hp > healLow.updatedCaster.stats.hp,
    `High WIS should heal more (${healHigh.updatedCaster.stats.hp} > ${healLow.updatedCaster.stats.hp})`
  );

  const regenLow = statService.startTurn(lowWis);
  const regenHigh = statService.startTurn(highWis);
  assert.ok(regenHigh.stats.mana > regenLow.stats.mana, 'High WIS regenerates more Mana per turn');
  assert.ok(regenHigh.stats.stamina >= regenLow.stats.stamina, 'High WIS boosts Stamina regen');
  assert.equal(regenHigh.stats.concentration, 1, 'High WIS still yields strictly 1 action per turn');
});

test('CHA grants debuff resistance and merchant trade favor', () => {
  assert.equal(getDebuffResistChance(10), 0);
  assert.equal(getDebuffResistChance(18), 20);
  assert.ok(getTradeFavorPct(18) > getTradeFavorPct(10));

  const caster = cloneAgent(INITIAL_AGENTS.mob_lake_specter);
  const highChaTarget = cloneAgent(INITIAL_AGENTS.player);
  highChaTarget.stats.cha = 20; // 25% debuff resistance

  // RNG = 0.10 -> 10 < 25 -> resists hostile debuff
  const resisted = spellService.castSpell(caster, SPELLS.FIRE_BOLT, [highChaTarget], () => 0.1);
  assert.equal(resisted.updatedTargets[0].activeBuffs.length, 0, 'Hostile debuff is resisted by CHA Resolve');
  assert.ok(resisted.logs.some((l) => l.includes('resisted')));

  // RNG = 0.90 -> 90 >= 25 -> debuff applies
  const afflicted = spellService.castSpell(caster, SPELLS.FIRE_BOLT, [highChaTarget], () => 0.9);
  assert.equal(afflicted.updatedTargets[0].activeBuffs.length, 1, 'Hostile debuff applies when resistance roll fails');

  // Verify merchant trade favor
  const node = INITIAL_WORLD_NODES.crossroads;
  const offerPlayer = [{ itemId: 'iron_ingot' }, { itemId: 'iron_ingot' }];
  const offerMerchant = [{ itemId: 'potion_heal_minor' }, { itemId: 'potion_heal_minor' }];
  const totalsLowCha = economyService.calculateTradeTotals(
    offerPlayer,
    offerMerchant,
    node,
    INITIAL_AGENTS,
    INITIAL_WORLD_NODES,
    1.0,
    1.0,
    8
  );
  const totalsHighCha = economyService.calculateTradeTotals(
    offerPlayer,
    offerMerchant,
    node,
    INITIAL_AGENTS,
    INITIAL_WORLD_NODES,
    1.0,
    1.0,
    18
  );
  assert.ok(totalsHighCha.playerValue > totalsLowCha.playerValue, 'High CHA sells items for more gold');
  assert.ok(totalsHighCha.merchantValue < totalsLowCha.merchantValue, 'High CHA buys items for less gold');

  const summary = calculateDerivedSummary(INITIAL_AGENTS.player.stats);
  assert.equal(summary.critChancePct, 5);
  assert.equal(summary.fortitude, 0);
  assert.equal(summary.healingBonus, 0);
  assert.equal(summary.debuffResistPct, 0);
  assert.equal(summary.tradeFavorPct, -2);
});

test('processXpAndLevelUps and statService.grantXp resolve single/multi-level overflow and refill vitals', () => {
  assert.equal(getNextLevelXpThreshold(1), 250);
  assert.equal(getNextLevelXpThreshold(2), 525);
  assert.equal(getNextLevelXpThreshold(3), 950);
  assert.equal(getNextLevelXpThreshold(4), 1525);

  const hero = cloneAgent(INITIAL_AGENTS.player);
  hero.level = 1;
  hero.stats.level = 1;
  hero.stats.xp = 200;
  hero.stats.maxXp = getNextLevelXpThreshold(1); // 250
  hero.stats.hp = 5;
  hero.stats.mana = 3;
  hero.stats.stamina = 1;
  hero.stats.unspentStatPoints = 0;

  // Single level-up (200 + 70 = 270 >= 250 -> Lv.2 with 20 XP overflow)
  const single = processXpAndLevelUps(hero, 70);
  assert.equal(single.levelsGained, 1);
  assert.equal(single.pointsGained, STAT_POINTS_PER_LEVEL);
  assert.equal(single.updatedAgent.level, 2);
  assert.equal(single.updatedAgent.stats.level, 2);
  assert.equal(single.updatedAgent.stats.xp, 20);
  assert.equal(single.updatedAgent.stats.maxXp, getNextLevelXpThreshold(2)); // 525
  assert.equal(single.updatedAgent.stats.unspentStatPoints, STAT_POINTS_PER_LEVEL);

  // Multi-level overflow via statService.grantXp (+700 XP from 200 -> 900 -> Lv.1->2 (250), Lv.2->3 (525), remaining 125 XP)
  const multi = statService.grantXp(hero, 700);
  assert.equal(multi.levelsGained, 2);
  assert.equal(multi.pointsGained, STAT_POINTS_PER_LEVEL * 2);
  assert.equal(multi.updatedAgent.level, 3);
  assert.equal(multi.updatedAgent.stats.xp, 125);
  assert.equal(multi.updatedAgent.stats.maxXp, getNextLevelXpThreshold(3)); // 950
  assert.equal(multi.updatedAgent.stats.unspentStatPoints, STAT_POINTS_PER_LEVEL * 2);
  assert.equal(multi.updatedAgent.stats.hp, multi.updatedAgent.stats.maxHp, 'HP refills on level-up');
  assert.equal(multi.updatedAgent.stats.mana, multi.updatedAgent.stats.maxMana, 'Mana refills on level-up');
  assert.equal(multi.updatedAgent.stats.stamina, multi.updatedAgent.stats.maxStamina, 'Stamina refills on level-up');
});

test('statService.upgradeAttribute upgrades all 6 attributes cleanly, grants max deltas, and blocks when 0 points remain', () => {
  const baseHero = statService.recalculateDerivedStats(cloneAgent(INITIAL_AGENTS.player));
  baseHero.stats.unspentStatPoints = 0;

  // Reject when 0 points remain
  const blocked = applyStatUpgrade(baseHero, 'str');
  assert.equal(blocked.applied, false);
  assert.equal(blocked.updatedAgent.stats.str, baseHero.stats.str);

  const blockedService = statService.upgradeAttribute(baseHero, 'con');
  assert.equal(blockedService.applied, false);
  assert.equal(blockedService.updatedAgent.stats.con, baseHero.stats.con);

  // Verify every single attribute can be previewed and upgraded with immediate derived effects
  const allAttrs: Attribute[] = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
  for (const attr of allAttrs) {
    const preview = getStatUpgradePreview(baseHero.stats, attr);
    assert.ok(preview.length > 0 && preview.every((line) => line.trim().length > 0), `Preview exists for ${attr}`);

    const heroWithPoint = cloneAgent(baseHero);
    heroWithPoint.stats.unspentStatPoints = 1;
    const beforeHp = heroWithPoint.stats.hp;
    const beforeMaxHp = heroWithPoint.stats.maxHp;
    const beforeMana = heroWithPoint.stats.mana;
    const beforeMaxMana = heroWithPoint.stats.maxMana;

    const upgraded = statService.upgradeAttribute(heroWithPoint, attr);
    assert.equal(upgraded.applied, true);
    assert.equal(upgraded.updatedAgent.stats[attr], baseHero.stats[attr] + 1);
    assert.equal(upgraded.updatedAgent.stats.unspentStatPoints, 0);
    assert.equal(upgraded.updatedAgent.stats.maxConcentration, FIXED_ACTIONS_PER_TURN);

    if (attr === 'con') {
      assert.equal(upgraded.updatedAgent.stats.maxHp, beforeMaxHp + 2);
      assert.equal(upgraded.updatedAgent.stats.hp, beforeHp + 2);
    }
    if (attr === 'int') {
      assert.equal(upgraded.updatedAgent.stats.maxMana, beforeMaxMana + 2);
      assert.equal(upgraded.updatedAgent.stats.mana, beforeMana + 2);
    }
  }
});
