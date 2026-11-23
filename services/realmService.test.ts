import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyFactionStandingDelta,
  applyQuestWorldImpact,
  computeRealmPulse,
  createInitialFactionStandings,
  getFactionStandingTier,
  simulateWorldTurnTick,
} from './realmService';
import { INITIAL_FACTIONS } from '../static/factionData';
import { INITIAL_WORLD_NODES } from '../static/worldData';
import { INITIAL_AGENTS } from '../static/agentData';
import { INITIAL_QUESTS } from '../static/questData';
import { createInitialStoryTreeState } from './storyTreeService';

test('getFactionStandingTier maps standing bands accurately', () => {
  assert.equal(getFactionStandingTier(75), 'Allied');
  assert.equal(getFactionStandingTier(60), 'Allied');
  assert.equal(getFactionStandingTier(25), 'Friendly');
  assert.equal(getFactionStandingTier(0), 'Neutral');
  assert.equal(getFactionStandingTier(-25), 'Wary');
  assert.equal(getFactionStandingTier(-60), 'Hostile');
});

test('applyFactionStandingDelta clamps scores and applies 25% rival spillover excluding HORDE', () => {
  const standings = createInitialFactionStandings(INITIAL_FACTIONS);
  const startCrown = standings.CROWN;
  const startMerchants = standings.MERCHANTS;
  const startHorde = standings.HORDE;

  const result = applyFactionStandingDelta(standings, 'CROWN', 20, INITIAL_FACTIONS, true);
  assert.equal(result.standings.CROWN, startCrown + 20);
  // MERCHANTS is a rival of CROWN -> should drop by round(20 * 0.25) = 5
  assert.equal(result.standings.MERCHANTS, startMerchants - 5);
  // HORDE is excluded from rival spillover
  assert.equal(result.standings.HORDE, startHorde);

  // Clamping upper and lower bounds
  const clampedHigh = applyFactionStandingDelta(result.standings, 'CROWN', 500, INITIAL_FACTIONS, false);
  assert.equal(clampedHigh.standings.CROWN, 100);

  const clampedLow = applyFactionStandingDelta(result.standings, 'CROWN', -500, INITIAL_FACTIONS, false);
  assert.equal(clampedLow.standings.CROWN, -100);
});

test('computeRealmPulse computes average stability, contested regions, territories, and active tensions', () => {
  const standings = createInitialFactionStandings(INITIAL_FACTIONS);
  const pulse = computeRealmPulse(INITIAL_WORLD_NODES, INITIAL_FACTIONS, standings);

  assert.ok(pulse.averageStability > 0 && pulse.averageStability <= 100);
  assert.ok(Array.isArray(pulse.contestedLocations));
  assert.ok(pulse.activeTensions.length > 0);
  assert.ok(Object.values(pulse.territoryCounts).some((count) => count > 0));
});

test('simulateWorldTurnTick is a no-op off cadence and applies frontier pressure / recovers stable cities on turn 3', () => {
  const worldNodes = JSON.parse(JSON.stringify(INITIAL_WORLD_NODES));
  const nodeIds = Object.keys(worldNodes);
  // Normalize all nodes to neutral baseline first
  nodeIds.forEach((id) => {
    worldNodes[id].stability = 60;
    worldNodes[id].isUnderSiege = false;
    worldNodes[id].controllingFaction = 'NEUTRAL';
  });

  const epicenterId = nodeIds[0];
  const neighborId = worldNodes[epicenterId].neighbors[0];

  worldNodes[epicenterId].controllingFaction = 'HORDE';
  worldNodes[epicenterId].stability = 20;
  worldNodes[neighborId].stability = 51;

  // Create a peaceful city candidate strictly outside the epicenter's neighbors
  const neighborSet = new Set([epicenterId, ...(worldNodes[epicenterId].neighbors || [])]);
  const peacefulId = nodeIds.find((id) => !neighborSet.has(id))!;
  worldNodes[peacefulId].stability = 75;
  worldNodes[peacefulId].isUnderSiege = false;

  // Off-cadence turns do nothing
  const turn1 = simulateWorldTurnTick(worldNodes, 1);
  assert.equal(turn1.worldNodes, worldNodes);
  assert.equal(turn1.chronicleEntries.length, 0);

  // Turn 3 triggers simulation
  const turn3 = simulateWorldTurnTick(worldNodes, 3);
  assert.equal(turn3.worldNodes[neighborId].stability, 49);
  assert.equal(turn3.chronicleEntries.length, 1);
  assert.equal(turn3.chronicleEntries[0].category, 'WORLD');
  assert.equal(turn3.worldNodes[peacefulId].stability, 76);
});

test('applyQuestWorldImpact mutates world nodes, faction standings, story flags, and logs a QUEST chronicle entry', () => {
  const questWithImpact = INITIAL_QUESTS.find((q) => q.worldImpact);
  assert.ok(questWithImpact, 'Expected at least one starter quest with worldImpact');

  const worldNodes = JSON.parse(JSON.stringify(INITIAL_WORLD_NODES));
  const agents = JSON.parse(JSON.stringify(INITIAL_AGENTS));
  const storyState = createInitialStoryTreeState();
  const standings = createInitialFactionStandings(INITIAL_FACTIONS);

  const result = applyQuestWorldImpact(
    questWithImpact!,
    worldNodes,
    agents,
    'player',
    storyState,
    standings,
    INITIAL_FACTIONS,
    7
  );

  assert.equal(result.chronicleEntry.category, 'QUEST');
  assert.equal(result.chronicleEntry.turn, 7);

  // Verify storyFlagsGranted were merged
  const grantedFlags = questWithImpact!.worldImpact?.storyFlagsGranted || [];
  grantedFlags.forEach((flag) => {
    assert.ok(result.storyTreeState.storyFlags.includes(flag), `Expected story flag ${flag}`);
  });

  // Verify faction standing deltas applied
  const factionDeltas = questWithImpact!.worldImpact?.factionDeltas || {};
  Object.entries(factionDeltas).forEach(([factionId, delta]) => {
    if (delta) {
      assert.notEqual(
        result.factionStandings[factionId],
        standings[factionId],
        `Expected faction ${factionId} standing to change`
      );
    }
  });
});
