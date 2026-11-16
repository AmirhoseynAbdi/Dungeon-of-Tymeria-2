import test from 'node:test';
import assert from 'node:assert/strict';
import { actionService } from './actionService';
import { buildEncounterOutcomeReport } from './encounterOutcomeService';
import { INITIAL_PLAYER, INITIAL_AGENTS } from '../static/agentData';
import { INITIAL_WORLD_NODES } from '../static/worldData';
import { ACT_PRAY, ACT_BRIBE_GUARD } from '../static/actionData';

test('actionService silently updates target NPC dialogues via nextDialogues without showing it in logs or outcome report', () => {
  const player = { ...INITIAL_PLAYER, gold: 100 };
  const target = { ...INITIAL_AGENTS['fac_temple_sun'] };
  const location = INITIAL_WORLD_NODES['sun_city'];

  const result = actionService.executeAction(ACT_PRAY, player, target, location);

  assert.equal(result.success, true);
  assert.ok(result.updatedTarget, 'Expected updatedTarget to be returned');
  assert.deepEqual(result.updatedTarget?.dialogues, ACT_PRAY.success.nextDialogues);

  // Verify the outcome logs and outcome report do not leak the next-encounter dialogue text
  const report = buildEncounterOutcomeReport({
    beforePlayer: player,
    afterPlayer: result.updatedPlayer || player,
    targetAgent: result.updatedTarget || target,
    actionLabel: 'Pray',
    logs: result.logs,
    success: true,
  });

  const combinedReportText = [
    report.headline,
    ...report.narrativeMessages,
    ...report.gains.map((g) => `${g.label} ${g.amountText}`),
  ].join(' ');
  assert.equal(
    combinedReportText.includes('The golden braziers flare in recognition'),
    false,
    'Next-encounter dialogue should not be shown on the outcome card'
  );
});

test('actionService updates guard dialogues after bribing and supports TARGET dialogues effect', () => {
  const player = { ...INITIAL_PLAYER, gold: 100 };
  const guard = { ...INITIAL_AGENTS['npc_guard_gorim'] };
  const location = INITIAL_WORLD_NODES['oakhaven'];

  const result = actionService.executeAction(ACT_BRIBE_GUARD, player, guard, location);
  assert.equal(result.success, true);
  assert.equal(result.updatedPlayer?.gold, 80);
  assert.deepEqual(result.updatedTarget?.dialogues, ACT_BRIBE_GUARD.success.nextDialogues);
});
