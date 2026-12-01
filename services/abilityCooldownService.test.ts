import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clearAbilityCooldowns,
  formatCooldownBadge,
  formatRemainingTurnsLabel,
  getAbilityCooldownRemaining,
  getAbilityCooldownTurns,
  isAbilityOnCooldown,
  setAbilityCooldown,
  tickAbilityCooldowns,
} from './abilityCooldownService';
import { combatService } from './combatService';
import { buildCombatCommandSummary } from './combatHudModel';
import { INITIAL_PLAYER, NPC_ORC_GRUNT } from '../static/agentData';
import { Agent } from '../types';

const cloneAgent = (agent: Agent): Agent => JSON.parse(JSON.stringify(agent));

test('abilityCooldownService helpers set, query, tick, and clear cooldowns immutably', () => {
  const hero = cloneAgent(INITIAL_PLAYER);
  assert.equal(getAbilityCooldownRemaining(hero, 'power_strike'), 0);
  assert.equal(isAbilityOnCooldown(hero, 'power_strike'), false);

  const onCd = setAbilityCooldown(hero, 'power_strike', 2);
  assert.equal(getAbilityCooldownRemaining(hero, 'power_strike'), 0, 'original agent unchanged');
  assert.equal(getAbilityCooldownRemaining(onCd, 'power_strike'), 2);
  assert.equal(isAbilityOnCooldown(onCd, 'power_strike'), true);

  const after1 = tickAbilityCooldowns(onCd);
  assert.equal(getAbilityCooldownRemaining(after1, 'power_strike'), 1);

  const after2 = tickAbilityCooldowns(after1);
  assert.equal(getAbilityCooldownRemaining(after2, 'power_strike'), 0);
  assert.equal(isAbilityOnCooldown(after2, 'power_strike'), false);

  const cleared = clearAbilityCooldowns(onCd);
  assert.equal(getAbilityCooldownRemaining(cleared, 'power_strike'), 0);
});

test('abilityCooldownService formats remaining turns and cooldown badges cleanly', () => {
  assert.equal(formatRemainingTurnsLabel(0), '');
  assert.equal(formatRemainingTurnsLabel(1), '1 turn left');
  assert.equal(formatRemainingTurnsLabel(3), '3 turns left');
  assert.equal(formatCooldownBadge(0), '');
  assert.equal(formatCooldownBadge(2), '2T CD');
  assert.equal(getAbilityCooldownTurns({ cooldown: 3 }), 3);
  assert.equal(getAbilityCooldownTurns({ cooldown: -2 }), 0);
  assert.equal(getAbilityCooldownTurns(undefined), 0);
});

test('combatService enforces ability cooldowns across turns and ticks them on non-item actions', () => {
  let hero = cloneAgent(INITIAL_PLAYER);
  hero.knownAbilities = ['power_strike', 'second_wind'];
  hero.stats.stamina = 10;
  hero.stats.maxStamina = 10;
  hero.stats.concentration = 1;
  hero.stats.maxConcentration = 1;

  const goblin = cloneAgent(NPC_ORC_GRUNT);
  goblin.stats.hp = 999;
  goblin.stats.maxHp = 999;

  // Turn 1: Use Power Strike (cooldown = 2)
  const actionsT1 = combatService.getAvailableCombatActions(hero);
  const powerStrike = actionsT1.find((a) => a.id === 'power_strike');
  assert.ok(powerStrike, 'power_strike should be available on Turn 1');
  assert.equal(powerStrike.disabled, false);
  assert.equal(powerStrike.cooldownTurns, 2);

  const r1 = combatService.processPlayerTurn(
    hero,
    { [goblin.id]: goblin },
    {},
    { ...powerStrike, targetIds: [goblin.id] }
  );
  assert.ok(r1.updatedPlayer);
  hero = r1.updatedPlayer!;
  assert.equal(getAbilityCooldownRemaining(hero, 'power_strike'), 2);

  // Start Turn 2: Power Strike must be blocked with 2 turns left
  hero.stats.concentration = 1;
  hero.stats.stamina = 10;
  const actionsT2 = combatService.getAvailableCombatActions(hero);
  const psT2 = actionsT2.find((a) => a.id === 'power_strike');
  assert.ok(psT2);
  assert.equal(psT2.disabled, true);
  assert.equal(psT2.cooldownRemaining, 2);
  assert.equal(psT2.disabledReason, '2 turns left');

  // HUD model also surfaces remaining turns & skillsReady count
  const hudT2 = buildCombatCommandSummary(hero, goblin);
  const hudSkill = hudT2.skills.find((s) => s.id === 'power_strike');
  assert.ok(hudSkill);
  assert.equal(hudSkill.disabled, true);
  assert.equal(hudSkill.cooldownRemaining, 2);
  assert.equal(hudT2.counts.skillsReady, 1);

  // Attempting to force-execute on cooldown is rejected without spending AP
  const blockedRes = combatService.processPlayerTurn(
    hero,
    { [goblin.id]: goblin },
    {},
    { ...psT2, targetIds: [goblin.id] }
  );
  assert.equal(blockedRes.updatedPlayer?.stats.concentration, 1);
  assert.match(blockedRes.logs[0] || '', /cooldown/i);

  // Turn 2: Standard attack (non-item action) ticks cooldown from 2 -> 1
  const attackAction = actionsT2.find((a) => a.type === 'attack');
  assert.ok(attackAction, 'standard attack action should be available');
  const r2 = combatService.processPlayerTurn(
    hero,
    { [goblin.id]: goblin },
    {},
    { ...attackAction, targetIds: [goblin.id] }
  );
  hero = r2.updatedPlayer!;
  assert.equal(getAbilityCooldownRemaining(hero, 'power_strike'), 1);

  // Free item action must NOT tick cooldown prematurely
  hero.stats.concentration = 1;
  const itemCheck = combatService.processPlayerTurn(
    hero,
    { [goblin.id]: goblin },
    {},
    {
      id: 'noop_item',
      name: 'Inspect',
      type: 'item',
      damage: '0',
      damageType: 'physical',
      costs: { concentration: 0 },
    }
  );
  if (itemCheck.updatedPlayer) {
    assert.equal(getAbilityCooldownRemaining(itemCheck.updatedPlayer, 'power_strike'), 1);
  }

  // Turn 3: Standard attack again ticks cooldown from 1 -> 0 (ready on Turn 4)
  hero.stats.concentration = 1;
  const r3 = combatService.processPlayerTurn(
    hero,
    { [goblin.id]: goblin },
    {},
    { ...attackAction, targetIds: [goblin.id] }
  );
  hero = r3.updatedPlayer!;
  assert.equal(getAbilityCooldownRemaining(hero, 'power_strike'), 0);

  const actionsT4 = combatService.getAvailableCombatActions(hero);
  const psT4 = actionsT4.find((a) => a.id === 'power_strike');
  assert.equal(psT4?.disabled, false);
  assert.equal(psT4?.cooldownRemaining, 0);
});
