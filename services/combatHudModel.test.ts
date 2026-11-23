import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Agent, EnemyPlannedIntent, Spell } from '../types';
import { GUARD_BUFF_SOURCE_ID } from './combatService';
import {
  buildCombatCommandSummary,
  cleanAttackLabel,
  formatActionCost,
  getEnemyThreatMeta,
  getHpTier,
  getPlayerVitalState,
} from './combatHudModel';

const makeAgent = (overrides: Partial<Agent> = {}): Agent => ({
  id: 'player',
  name: 'Aethelgard',
  type: 'PLAYER',
  role: 'HERO',
  level: 2,
  icon: 'hero_knight',
  locationId: 'crossroads',
  gold: 50,
  power: 12,
  stats: {
    hp: 36,
    maxHp: 40,
    mana: 18,
    maxMana: 24,
    stamina: 20,
    maxStamina: 25,
    concentration: 1,
    maxConcentration: 1,
    ac: 14,
    xp: 0,
    maxXp: 100,
    level: 2,
    name: 'Aethelgard',
    class: 'Vanguard',
    str: 14,
    dex: 12,
    con: 13,
    int: 11,
    wis: 10,
    cha: 10,
  },
  inventory: [{ itemId: 'potion_health_small', quantity: 2 }],
  equipment: { mainHand: 'iron_sword' },
  activeBuffs: [],
  knownSpells: [
    {
      id: 'fire_bolt',
      name: 'Fire Bolt',
      description: 'Hurl a mote of fire.',
      icon: 'fire',
      targetType: 'single',
      costs: { mana: 6 },
      damage: '1d10',
      damageType: 'fire',
      duration: 0,
    } as Spell,
  ],
  knownAbilities: ['power_strike'],
  resistances: [],
  weaknesses: [],
  factions: [],
  relationships: [],
  questIds: [],
  ...overrides,
});

describe('combatHudModel', () => {
  it('formats action costs concisely without duplicating AP', () => {
    assert.equal(formatActionCost({ concentration: 1 }), '1 AP');
    assert.equal(formatActionCost({ mana: 8, concentration: 1 }), '8 MP');
    assert.equal(formatActionCost({ stamina: 5, mana: 4, concentration: 1 }), '5 STA · 4 MP');
  });

  it('classifies HP tiers cleanly', () => {
    assert.equal(getHpTier(40, 40).tier, 'HEALTHY');
    assert.equal(getHpTier(20, 40).tier, 'BLOODIED');
    assert.equal(getHpTier(8, 40).tier, 'CRITICAL');
    assert.equal(getHpTier(0, 40).tier, 'DEFEATED');
  });

  it('derives enemy threat metadata and guard hint for heavy attacks', () => {
    const enemy = makeAgent({
      id: 'goblin',
      name: 'Goblin Raider',
      type: 'MONSTER',
      weaknesses: ['fire'],
      resistances: ['poison'],
      stats: { ...makeAgent().stats, hp: 10, maxHp: 20, ac: 12 },
    });
    const heavyIntent: EnemyPlannedIntent = {
      enemyId: 'goblin',
      category: 'HEAVY_ATTACK',
      label: 'Brutal Cleave',
      detail: '1d8+3 DMG',
      targetIds: ['player'],
      action: {
        id: 'cleave',
        name: 'Brutal Cleave',
        type: 'attack',
        damage: '1d8+3',
        damageType: 'slashing',
      },
    };

    const meta = getEnemyThreatMeta(enemy, heavyIntent);
    assert.equal(meta.hpTier.tier, 'BLOODIED');
    assert.equal(meta.isHighThreat, true);
    assert.equal(meta.tacticalHint, 'Guard [G] Recommended');
    assert.deepEqual(meta.weaknesses, ['fire']);
    assert.deepEqual(meta.resistances, ['poison']);
  });

  it('tracks player vitals, low-HP threshold, and guard stance', () => {
    const guardedHero = makeAgent({
      stats: { ...makeAgent().stats, hp: 12, maxHp: 40, concentration: 0 },
      activeBuffs: [
        {
          id: 'guard_1',
          sourceId: GUARD_BUFF_SOURCE_ID,
          name: 'Guard',
          remainingTurns: 1,
          effects: { ac: 4 },
          isDot: false,
        },
      ],
    });

    const vitals = getPlayerVitalState(guardedHero);
    assert.equal(vitals.isLowHp, true);
    assert.equal(vitals.canSpendAp, false);
    assert.equal(vitals.isGuarding, true);
    assert.equal(vitals.hpTier.tier, 'BLOODIED');
  });

  it('builds structured combat command summaries with primary strike and affordability', () => {
    const hero = makeAgent();
    const goblin = makeAgent({
      id: 'goblin',
      name: 'Goblin Raider',
      type: 'MONSTER',
      stats: { ...makeAgent().stats, hp: 20, maxHp: 20, ac: 12 },
    });

    const summary = buildCombatCommandSummary(hero, goblin);
    assert.ok(summary.primaryAttack);
    assert.equal(cleanAttackLabel('Attack (Iron Sword)'), 'Iron Sword');
    assert.equal(summary.attacks.length >= 1, true);
    assert.equal(summary.spells.length, 1);
    assert.equal(summary.spells[0].costText, '6 MP');
    assert.equal(summary.spells[0].canAfford, true);
    assert.ok(typeof summary.primaryAttack.hitChance === 'number');
  });
});
