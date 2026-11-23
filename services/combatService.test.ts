import test from 'node:test';
import assert from 'node:assert/strict';
import {
  combatService,
  GUARD_BUFF_SOURCE_ID,
  isAgentGuarding,
} from './combatService';
import { INITIAL_AGENTS } from '../static/agentData';
import { Agent } from '../types';

const cloneAgent = (agent: Agent): Agent => JSON.parse(JSON.stringify(agent));

const makeTestEnemy = (overrides: Partial<Agent> = {}): Agent => {
  const base = cloneAgent(INITIAL_AGENTS.player);
  return {
    ...base,
    id: 'test_raider',
    name: 'Test Raider',
    type: 'MONSTER',
    level: 2,
    stats: {
      ...base.stats,
      hp: 40,
      maxHp: 40,
      ac: 11,
      str: 14,
      dex: 10,
      con: 10,
      int: 10,
      concentration: 2,
      maxConcentration: 2,
      damage: 2,
    },
    equipment: {
      mainHand: 'rusted_sword',
    },
    knownAbilities: [],
    knownSpells: [],
    activeBuffs: [],
    resistances: [],
    weaknesses: [],
    ...overrides,
  };
};

test('planEnemyIntent respects telegraphStyle and low-HP guardThresholdPct', () => {
  const player = cloneAgent(INITIAL_AGENTS.player);

  // HEAVY_HITTER telegraphs HEAVY_ATTACK with Heavy Cleave label
  const brute = makeTestEnemy({
    id: 'iron_brute',
    name: 'Iron Brute',
    behaviorProfile: {
      aggression: 'AGGRESSIVE',
      combatTactic: 'MELEE_RUSH',
      fleeThresholdPct: 0,
      preferSpellcasting: false,
      preferWeakestTarget: false,
      telegraphStyle: 'HEAVY_HITTER',
      guardThresholdPct: 0,
    },
  });
  const heavyIntent = combatService.planEnemyIntent(brute, [player], [brute], 1);
  assert.equal(heavyIntent.category, 'HEAVY_ATTACK');
  assert.equal(heavyIntent.label, 'Heavy Cleave');
  assert.ok((heavyIntent.estimatedDamage ?? 0) >= 1);

  // Even when evaluated between rounds at concentration = 0, Round 2 intent projects a real attack (not Wait)
  const depletedBrute = cloneAgent(brute);
  depletedBrute.stats.concentration = 0;
  const round2Intent = combatService.planEnemyIntent(depletedBrute, [player], [depletedBrute], 2);
  assert.equal(round2Intent.category, 'HEAVY_ATTACK');
  assert.notEqual(round2Intent.action.type, 'wait');

  // WARDEN below guardThresholdPct telegraphs DEFEND (Iron Guard)
  const warden = makeTestEnemy({
    id: 'shield_warden',
    name: 'Shield Warden',
    stats: {
      ...makeTestEnemy().stats,
      hp: 12,
      maxHp: 40,
    },
    behaviorProfile: {
      aggression: 'DEFENSIVE',
      combatTactic: 'TANK',
      fleeThresholdPct: 0,
      preferSpellcasting: false,
      preferWeakestTarget: false,
      telegraphStyle: 'WARDEN',
      guardThresholdPct: 50,
    },
  });
  const guardIntent = combatService.planEnemyIntent(warden, [player], [warden], 1);
  assert.equal(guardIntent.category, 'DEFEND');
  assert.equal(guardIntent.label, 'Iron Guard');
  assert.equal(guardIntent.action.type, 'guard');
});

test('Guard & Brace grants +4 AC, halves incoming damage, and triggers Counter-Riposte on melee strikes', () => {
  const player = cloneAgent(INITIAL_AGENTS.player);
  player.stats.hp = 60;
  player.stats.maxHp = 60;
  player.stats.ac = 10;
  player.stats.str = 16; // +3 mod -> riposte deals 5 dmg
  player.stats.con = 10; // 0 fortitude so mitigation comes purely from Guard
  player.stats.concentration = 2;
  player.activeBuffs = [];

  const enemy = makeTestEnemy({
    id: 'goblin_duelist',
    name: 'Goblin Duelist',
    stats: {
      ...makeTestEnemy().stats,
      hp: 30,
      maxHp: 30,
      str: 18,
      damage: 10,
      concentration: 2,
    },
  });

  // Step 1: Player activates Guard & Brace
  const guardAction = combatService.createGuardAction(player);
  const guardResult = combatService.processPlayerTurn(
    player,
    { [enemy.id]: enemy },
    {},
    guardAction
  );

  assert.ok(guardResult.updatedPlayer);
  const guardedPlayer = guardResult.updatedPlayer!;
  assert.equal(isAgentGuarding(guardedPlayer), true);
  assert.equal(guardedPlayer.stats.ac, 14);
  assert.ok(guardedPlayer.activeBuffs.some((b) => b.sourceId === GUARD_BUFF_SOURCE_ID));

  // Step 2: Enemy attacks the guarding player with a guaranteed hit (mock Math.random = 0.7 -> d20 = 15)
  const originalRandom = Math.random;
  Math.random = () => 0.7;
  try {
    const meleeStrike = {
      id: 'enemy_strike',
      name: 'Wicked Slash',
      type: 'attack' as const,
      damage: '1d8',
      damageType: 'slashing' as const,
      costs: { concentration: 1 },
      targetIds: [guardedPlayer.id],
    };

    const enemyTurn = combatService.processAiTurn(
      enemy,
      [guardedPlayer],
      [enemy],
      false,
      meleeStrike
    );

    // Damage was halved by Guard
    assert.ok(enemyTurn.rollBreakdown, 'Expected rollBreakdown on hit');
    assert.equal(enemyTurn.rollBreakdown!.isMiss, false);
    assert.ok(
      (enemyTurn.rollBreakdown!.guardedReduction ?? 0) > 0,
      'Expected guardedReduction > 0 when hitting a guarding target'
    );

    // Counter-Riposte damaged the attacking enemy
    const updatedEnemy = enemyTurn.updatedAllies[enemy.id];
    assert.ok(updatedEnemy.stats.hp < enemy.stats.hp, 'Expected Counter-Riposte to reduce attacker HP');
    assert.ok(
      enemyTurn.logs.some((line) => line.includes('Counter-Riposte')),
      'Expected Counter-Riposte log entry'
    );
  } finally {
    Math.random = originalRandom;
  }
});
