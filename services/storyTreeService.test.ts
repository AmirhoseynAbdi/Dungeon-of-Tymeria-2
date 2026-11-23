import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  activateStoryNode,
  applyStoryWorldChanges,
  buildEventForStoryNode,
  completeStoryNode,
  createInitialStoryTreeState,
  evaluateStoryNode,
  getActiveStoryOptionForAgent,
  getStoryLocationMarkers,
} from './storyTreeService';
import { STORY_TREE_NODES } from '../static/storyTreeData';
import { INITIAL_AGENTS, INITIAL_PLAYER } from '../static/agentData';
import { INITIAL_WORLD_NODES } from '../static/worldData';

describe('storyTreeService — Hearts of Iron-style Story Focus Engine', () => {
  it('unlocks root focus initially and keeps dependent tier nodes locked', () => {
    const state = createInitialStoryTreeState();
    const root = STORY_TREE_NODES.find((n) => n.id === 'story_crossroads_council')!;
    const crown = STORY_TREE_NODES.find((n) => n.id === 'story_crown_levy')!;
    const guild = STORY_TREE_NODES.find((n) => n.id === 'story_guild_charter')!;

    const rootEval = evaluateStoryNode(root, state, STORY_TREE_NODES, INITIAL_PLAYER);
    assert.equal(rootEval.status, 'available');
    assert.equal(rootEval.canChoose, true);

    const crownEval = evaluateStoryNode(crown, state, STORY_TREE_NODES, INITIAL_PLAYER);
    assert.equal(crownEval.status, 'locked');
    assert.equal(crownEval.canChoose, false);
    assert.ok(crownEval.lockReasons[0].includes('Crossroads War Council'));

    const guildEval = evaluateStoryNode(guild, state, STORY_TREE_NODES, INITIAL_PLAYER);
    assert.equal(guildEval.status, 'locked');
  });

  it('activates a node, builds its live GameEvent, and injects a Story Action onto the linked NPC', () => {
    const initial = createInitialStoryTreeState();
    const actRes = activateStoryNode(
      'story_crossroads_council',
      initial,
      STORY_TREE_NODES,
      INITIAL_PLAYER
    );
    assert.equal(actRes.activated, true);
    assert.equal(actRes.storyTreeState.activeNodeId, 'story_crossroads_council');

    const root = STORY_TREE_NODES.find((n) => n.id === 'story_crossroads_council')!;
    const builtEvent = buildEventForStoryNode(
      root,
      'crossroads',
      INITIAL_AGENTS,
      INITIAL_WORLD_NODES,
      INITIAL_PLAYER.id
    );
    assert.equal(builtEvent.storyNodeId, 'story_crossroads_council');
    assert.equal(builtEvent.targetAgentId, 'npc_merchant_eldric');
    assert.equal(builtEvent.locationId, 'crossroads');
    assert.ok(builtEvent.options.length >= 2);

    const npcInjection = getActiveStoryOptionForAgent(
      'npc_merchant_eldric',
      actRes.storyTreeState,
      STORY_TREE_NODES
    );
    assert.ok(npcInjection);
    assert.equal(npcInjection.node.id, 'story_crossroads_council');
    assert.equal(
      npcInjection.option.action.success?.completeStoryNodeId,
      'story_crossroads_council'
    );

    const unrelated = getActiveStoryOptionForAgent(
      'npc_guard_gorim',
      actRes.storyTreeState,
      STORY_TREE_NODES
    );
    assert.equal(unrelated, null);
  });

  it('completes root focus, mutates real world locations & NPC dialogues, and unlocks Tier 1 branches', () => {
    const initial = createInitialStoryTreeState();
    const beforeStability = INITIAL_WORLD_NODES.crossroads.stability;
    const beforeGold = INITIAL_PLAYER.gold;

    const completion = completeStoryNode(
      'story_crossroads_council',
      initial,
      STORY_TREE_NODES,
      INITIAL_AGENTS,
      INITIAL_WORLD_NODES,
      INITIAL_PLAYER.id,
      3
    );

    assert.ok(completion.storyTreeState.completedNodeIds.includes('story_crossroads_council'));
    assert.ok(completion.storyTreeState.storyFlags.includes('council_convened'));
    assert.equal(completion.worldNodes.crossroads.stability, Math.min(100, beforeStability + 10));
    assert.equal(completion.agents[INITIAL_PLAYER.id].gold, beforeGold + 30);
    assert.equal(completion.xpGranted, 45);
    assert.ok(
      completion.agents.npc_merchant_eldric.dialogues?.[0].includes('Crossroads Compact')
    );

    const crown = STORY_TREE_NODES.find((n) => n.id === 'story_crown_levy')!;
    const guild = STORY_TREE_NODES.find((n) => n.id === 'story_guild_charter')!;
    assert.equal(
      evaluateStoryNode(crown, completion.storyTreeState, STORY_TREE_NODES, INITIAL_PLAYER).status,
      'available'
    );
    assert.equal(
      evaluateStoryNode(guild, completion.storyTreeState, STORY_TREE_NODES, INITIAL_PLAYER).status,
      'available'
    );
  });

  it('enforces mutually exclusive doctrine forks (Crown Levy locks Merchant Syndicate Charter)', () => {
    const step1 = completeStoryNode(
      'story_crossroads_council',
      createInitialStoryTreeState(),
      STORY_TREE_NODES,
      INITIAL_AGENTS,
      INITIAL_WORLD_NODES,
      INITIAL_PLAYER.id,
      1
    );

    const step2 = completeStoryNode(
      'story_crown_levy',
      step1.storyTreeState,
      STORY_TREE_NODES,
      step1.agents,
      step1.worldNodes,
      INITIAL_PLAYER.id,
      2
    );

    const guildNode = STORY_TREE_NODES.find((n) => n.id === 'story_guild_charter')!;
    const guildEval = evaluateStoryNode(
      guildNode,
      step2.storyTreeState,
      STORY_TREE_NODES,
      step2.agents[INITIAL_PLAYER.id]
    );
    assert.equal(guildEval.status, 'exclusive_locked');
    assert.equal(guildEval.canChoose, false);

    // Attempting to activate the exclusive-locked node is rejected
    const attempt = activateStoryNode(
      'story_guild_charter',
      step2.storyTreeState,
      STORY_TREE_NODES,
      step2.agents[INITIAL_PLAYER.id]
    );
    assert.equal(attempt.activated, false);

    // Next tier on Crown branch is unlocked
    const ironholdNode = STORY_TREE_NODES.find((n) => n.id === 'story_ironhold_forge')!;
    const ironholdEval = evaluateStoryNode(
      ironholdNode,
      step2.storyTreeState,
      STORY_TREE_NODES,
      step2.agents[INITIAL_PLAYER.id]
    );
    assert.equal(ironholdEval.status, 'available');
    assert.ok(step2.agents[INITIAL_PLAYER.id].factions.includes('ROYAL_VANGUARD'));
  });

  it('supports ANY-prerequisite convergence nodes and generates accurate World Map location markers', () => {
    const s1 = completeStoryNode(
      'story_crossroads_council',
      createInitialStoryTreeState(),
      STORY_TREE_NODES,
      INITIAL_AGENTS,
      INITIAL_WORLD_NODES,
      INITIAL_PLAYER.id,
      1
    );
    const s2 = completeStoryNode(
      'story_crown_levy',
      s1.storyTreeState,
      STORY_TREE_NODES,
      s1.agents,
      s1.worldNodes,
      INITIAL_PLAYER.id,
      2
    );
    const s3 = completeStoryNode(
      'story_ironhold_forge',
      s2.storyTreeState,
      STORY_TREE_NODES,
      s2.agents,
      s2.worldNodes,
      INITIAL_PLAYER.id,
      3
    );

    const alerionNode = STORY_TREE_NODES.find((n) => n.id === 'story_alerion_rally')!;
    const evalAlerion = evaluateStoryNode(
      alerionNode,
      s3.storyTreeState,
      STORY_TREE_NODES,
      s3.agents[INITIAL_PLAYER.id]
    );
    assert.equal(evalAlerion.status, 'available');

    const activated = activateStoryNode(
      'story_alerion_rally',
      s3.storyTreeState,
      STORY_TREE_NODES,
      s3.agents[INITIAL_PLAYER.id]
    );
    const markers = getStoryLocationMarkers(
      STORY_TREE_NODES,
      activated.storyTreeState,
      s3.agents[INITIAL_PLAYER.id]
    );
    assert.equal(markers.alerion?.activeNode?.id, 'story_alerion_rally');
    assert.ok((markers.crossroads?.availableNodes.length || 0) >= 1); // Sun shrine still available
  });

  it('clamps location stability bounds cleanly during world mutations', () => {
    const res = applyStoryWorldChanges(
      [
        {
          kind: 'LOCATION_MUTATION',
          locationId: 'obsidian_gate',
          stabilityDelta: 500,
          isUnderSiege: false,
          controllingFaction: 'KINGDOM',
          summary: 'Liberated Obsidian Gate',
        },
      ],
      INITIAL_AGENTS,
      INITIAL_WORLD_NODES,
      INITIAL_PLAYER.id
    );
    assert.equal(res.worldNodes.obsidian_gate.stability, 100);
    assert.equal(res.worldNodes.obsidian_gate.isUnderSiege, false);
    assert.equal(res.worldNodes.obsidian_gate.controllingFaction, 'KINGDOM');
  });
});
