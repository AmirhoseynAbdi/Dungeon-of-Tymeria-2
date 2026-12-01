import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Agent, EventOption, WorldNode } from '../types';
import { INITIAL_PLAYER } from '../static/agentData';
import {
  applyUniversalEffects,
  evaluateCondition,
  getRelationTier,
  interpolateTemplate,
  normalizeAgentVariables,
  resolveEventOptions,
} from './variableEngine';

const makeNpc = (overrides: Partial<Agent> = {}): Agent => ({
  ...JSON.parse(JSON.stringify(INITIAL_PLAYER)),
  id: 'npc_guard_test',
  name: 'Captain Rowan',
  type: 'NPC',
  role: 'GUARD',
  gold: 40,
  factions: ['KINGDOM'],
  variables: undefined,
  ...overrides,
});

const makeLocation = (overrides: Partial<WorldNode> = {}): WorldNode => ({
  id: 'oakhaven',
  name: 'Oakhaven',
  type: 'VILLAGE',
  description: 'A timber village.',
  x: 40,
  y: 50,
  neighbors: [],
  backgroundImage: 'town.png',
  presentAgentIds: ['npc_guard_test'],
  stability: 65,
  controllingFaction: 'KINGDOM',
  isUnderSiege: false,
  ...overrides,
});

describe('variableEngine', () => {
  it('assigns sensible role-based default NPC variables and preserves custom personal variables', () => {
    const guard = makeNpc({ role: 'GUARD' });
    const guardVars = normalizeAgentVariables(guard);
    assert.equal(guardVars.relation, 5);
    assert.equal(guardVars.trust, 15);
    assert.equal(guardVars.mood, 'vigilant');

    const monster = makeNpc({
      type: 'MONSTER',
      role: 'NONE',
      variables: {
        relation: -60,
        trust: 0,
        fear: 45,
        debt: 0,
        mood: 'afraid',
        timesMet: 2,
        knowsSecret: true,
        bribesPaid: 1,
      },
    });
    const mVars = normalizeAgentVariables(monster);
    assert.equal(mVars.relation, -60);
    assert.equal(mVars.fear, 45);
    assert.equal(mVars.knowsSecret, true);
    assert.equal(mVars.bribesPaid, 1);
    assert.equal(getRelationTier(-60).label, 'Hostile');
    assert.equal(getRelationTier(65).label, 'Devoted');
  });

  it('evaluates NPC_VAR, PLAYER_VAR, LOCATION_VAR, FACTION_STANDING, and WORLD_VAR conditions accurately', () => {
    const player = JSON.parse(JSON.stringify(INITIAL_PLAYER)) as Agent;
    player.gold = 150;
    const npc = makeNpc({
      variables: {
        relation: 32,
        trust: 40,
        fear: 10,
        debt: 0,
        mood: 'grateful',
        timesMet: 3,
        knowsSecret: true,
      },
    });
    const location = makeLocation({ stability: 80, isUnderSiege: false });
    const ctx = {
      target: npc,
      player,
      location,
      factionStandings: { KINGDOM: 45, SYNDICATE: -10 },
      worldVariables: { curfewActive: true, bountyLevel: 3 },
      turnCount: 7,
    };

    assert.equal(
      evaluateCondition({ type: 'NPC_VAR', key: 'relation', op: '>=', value: 25 }, ctx),
      true
    );
    assert.equal(
      evaluateCondition({ type: 'NPC_VAR', key: 'knowsSecret', op: '==', value: true }, ctx),
      true
    );
    assert.equal(
      evaluateCondition({ type: 'NPC_VAR', key: 'mood', op: '==', value: 'grateful' }, ctx),
      true
    );
    assert.equal(
      evaluateCondition({ type: 'PLAYER_VAR', key: 'gold', op: '>=', value: 100 }, ctx),
      true
    );
    assert.equal(
      evaluateCondition({ type: 'LOCATION_VAR', key: 'stability', op: '>', value: 75 }, ctx),
      true
    );
    assert.equal(
      evaluateCondition({ type: 'FACTION_STANDING', key: 'KINGDOM', op: '>=', value: 40 }, ctx),
      true
    );
    assert.equal(
      evaluateCondition({ type: 'WORLD_VAR', key: 'curfewActive', op: '==', value: true }, ctx),
      true
    );
    assert.equal(
      evaluateCondition({ type: 'WORLD_VAR', key: 'bountyLevel', op: '<', value: 2 }, ctx),
      false
    );
  });

  it('transforms card options dynamically across variable thresholds (variants + template interpolation)', () => {
    const player = JSON.parse(JSON.stringify(INITIAL_PLAYER)) as Agent;
    const location = makeLocation();
    const baseOptions: EventOption[] = [
      {
        id: 'opt_guard_primary',
        label: 'Salute {{target.name}}',
        action: { id: 'act_salute', success: { log: 'Saluted.' } },
        variants: [
          {
            id: 'opt_guard_ally_backup',
            label: 'Call Ally Backup (Rel {{target.variables.relation}})',
            priority: 20,
            conditions: [{ type: 'NPC_VAR', key: 'relation', op: '>=', value: 25 }],
            action: { id: 'act_backup', success: { log: 'Backup arrives!' } },
          },
          {
            id: 'opt_guard_hostile_defuse',
            label: 'Defuse Hostile Watch',
            priority: 20,
            conditions: [{ type: 'NPC_VAR', key: 'relation', op: '<=', value: -20 }],
            action: { id: 'act_defuse', success: { log: 'Calmed down.' } },
          },
        ],
      },
      {
        id: 'opt_secret_option',
        label: 'Invoke Secret Oath',
        reqCondition: [{ type: 'NPC_VAR', key: 'oathSworn', op: '==', value: true }],
        action: { id: 'act_oath', success: { log: 'Oath honored.' } },
      },
    ];

    // Neutral NPC: default option, secret option hidden
    const neutralNpc = makeNpc({
      variables: { relation: 5, trust: 10, fear: 0, debt: 0, mood: 'calm', timesMet: 1 },
    });
    const neutralResolved = resolveEventOptions(baseOptions, {
      target: neutralNpc,
      player,
      location,
    });
    assert.equal(neutralResolved.length, 1);
    assert.equal(neutralResolved[0].label, 'Salute Captain Rowan');

    // Friendly NPC with oathSworn: primary transforms to Ally Backup, secret option unlocks
    const friendlyNpc = makeNpc({
      variables: {
        relation: 35,
        trust: 50,
        fear: 0,
        debt: 0,
        mood: 'friendly',
        timesMet: 4,
        oathSworn: true,
      },
    });
    const friendlyResolved = resolveEventOptions(baseOptions, {
      target: friendlyNpc,
      player,
      location,
    });
    assert.equal(friendlyResolved.length, 2);
    assert.equal(friendlyResolved[0].id, 'opt_guard_ally_backup');
    assert.equal(friendlyResolved[0].label, 'Call Ally Backup (Rel 35)');
    assert.equal(friendlyResolved[1].id, 'opt_secret_option');

    // Hostile NPC: primary transforms to Defuse Hostile Watch
    const hostileNpc = makeNpc({
      variables: { relation: -30, trust: 0, fear: 0, debt: 0, mood: 'angry', timesMet: 2 },
    });
    const hostileResolved = resolveEventOptions(baseOptions, {
      target: hostileNpc,
      player,
      location,
    });
    assert.equal(hostileResolved[0].id, 'opt_guard_hostile_defuse');
    assert.equal(
      interpolateTemplate('Standing in {{location.name}} ({{location.stability}}%)', {
        target: hostileNpc,
        player,
        location,
      }),
      'Standing in Oakhaven (65%)'
    );
  });

  it('mutates NPC variables, player stats, locations, factions, story flags, world vars, and other agents', () => {
    const player = JSON.parse(JSON.stringify(INITIAL_PLAYER)) as Agent;
    const guard = makeNpc();
    const merchant = makeNpc({ id: 'npc_merchant_eldric', name: 'Eldric', role: 'MERCHANT' });
    const location = makeLocation({ stability: 50, isUnderSiege: false });

    const res = applyUniversalEffects(
      [
        { target: 'TARGET', field: 'variables.relation', op: 'ADD', value: 25 },
        { target: 'TARGET', field: 'variables.mood', op: 'SET', value: 'grateful' },
        { target: 'TARGET', field: 'variables.bribesPaid', op: 'ADD', value: 1 },
        { target: 'TARGET', field: 'variables.knowsSecret', op: 'TOGGLE', value: true },
        { target: 'PLAYER', field: 'gold', op: 'SUB', value: 20 },
        { target: 'PLAYER', field: 'stats.cha', op: 'ADD', value: 1 },
        { target: 'WORLD', field: 'stability', op: 'ADD', value: 10 },
        { target: 'WORLD', field: 'isUnderSiege', op: 'TOGGLE', value: true },
        { target: 'FACTION', field: 'KINGDOM', op: 'ADD', value: 12 },
        { target: 'STORY', field: 'storyFlags', op: 'PUSH', value: 'watch_allied' },
        { target: 'GAME', field: 'variables.curfewActive', op: 'SET', value: true },
        { target: 'GAME', field: 'variables.rebellionHeat', op: 'ADD', value: 5 },
        {
          target: 'AGENT',
          targetId: 'npc_merchant_eldric',
          field: 'variables.relation',
          op: 'ADD',
          value: 15,
        },
      ],
      {
        player,
        target: guard,
        location,
        agents: { [player.id]: player, [guard.id]: guard, [merchant.id]: merchant },
        worldNodes: { [location.id]: location },
        worldVariables: { rebellionHeat: 10 },
      }
    );

    assert.equal(res.target.variables?.relation, 30); // default 5 + 25
    assert.equal(res.target.variables?.mood, 'grateful');
    assert.equal(res.target.variables?.bribesPaid, 1);
    assert.equal(res.target.variables?.knowsSecret, true);
    assert.equal(res.player.gold, INITIAL_PLAYER.gold - 20);
    assert.equal(res.player.stats.cha, INITIAL_PLAYER.stats.cha + 1);
    assert.equal(res.location?.stability, 60);
    assert.equal(res.location?.isUnderSiege, true);
    assert.deepEqual(res.factionChanges.KINGDOM, { op: 'ADD', value: 12 });
    assert.deepEqual(res.storyFlagsAdded, ['watch_allied']);
    assert.equal(res.worldVariables.curfewActive, true);
    assert.equal(res.worldVariables.rebellionHeat, 15);
    assert.equal(res.updatedOtherAgents['npc_merchant_eldric']?.variables?.relation, 25); // default 10 + 15
  });

  it('morphs Merchant Eldric card options after actionService raises relation and reports variable gains', async () => {
    const { eventService } = await import('./eventService');
    const { actionService } = await import('./actionService');
    const { buildEncounterOutcomeReport } = await import('./encounterOutcomeService');
    const { INITIAL_AGENTS } = await import('../static/agentData');

    const player = JSON.parse(JSON.stringify(INITIAL_PLAYER)) as Agent;
    const eldric = JSON.parse(JSON.stringify(INITIAL_AGENTS['npc_merchant_eldric'])) as Agent;
    const location = makeLocation({ id: 'crossroads', name: 'Highhaven Crossroads' });

    // 1. Initial merchant encounter: Ask for Work is active
    const firstEvent = eventService.getEvent(eldric, player, location, { currentTurn: 1 });
    const workOpt = firstEvent.options.find((o) => o.id === 'opt_merch_quest');
    assert.ok(workOpt, 'Expected opt_merch_quest on initial merchant encounter');
    assert.equal(workOpt.label, 'Ask for Work');

    // 2. Execute Ask for Work -> raises relation & trust & sets custom variable / faction standing
    const execRes = actionService.executeAction(workOpt.action, player, eldric, location, undefined, {
      agents: { [player.id]: player, [eldric.id]: eldric },
      worldNodes: { [location.id]: location },
      factionStandings: { MERCHANTS: 0 },
      worldVariables: {},
      turnCount: 1,
    });
    assert.equal(execRes.success, true);
    assert.ok(execRes.updatedTarget, 'Expected updatedTarget from actionService');
    const updatedEldric = execRes.updatedTarget!;
    const afterRel = normalizeAgentVariables(updatedEldric).relation;
    assert.ok(afterRel >= 20, `Expected relation >= 20 after helping merchant, got ${afterRel}`);

    // 3. Outcome report surfaces Relation gain
    const report = buildEncounterOutcomeReport({
      beforePlayer: player,
      afterPlayer: execRes.updatedPlayer || player,
      targetAgent: updatedEldric,
      beforeTarget: eldric,
      afterTarget: updatedEldric,
      effectNotes: execRes.effectNotes,
      actionLabel: workOpt.label,
      logs: execRes.logs,
      success: execRes.success,
    });
    assert.ok(
      report.gains.some((g) => g.kind === 'relation' && g.amountText.includes('Relation +')),
      'Expected Relation gain badge on encounter outcome report'
    );

    // 4. Next encounter with Eldric dynamically morphs option #3 into Claim Patron Gift!
    const secondEvent = eventService.getEvent(
      updatedEldric,
      execRes.updatedPlayer || player,
      location,
      { currentTurn: 2 }
    );
    const morphedOpt = secondEvent.options.find((o) => o.id === 'var_merch_patron_gift');
    assert.ok(morphedOpt, 'Expected option to morph into var_merch_patron_gift once relation >= 20');
    assert.equal(morphedOpt.label, 'Claim Patron Gift');
  });

  it('creates new locations with bidirectional road links and optional hero teleport, and edits existing locations', () => {
    const player = JSON.parse(JSON.stringify(INITIAL_PLAYER)) as Agent;
    player.locationId = 'oakhaven';
    const guard = makeNpc({ locationId: 'oakhaven' });
    const oakhaven = makeLocation({ id: 'oakhaven', name: 'Oakhaven', neighbors: [] });
    const citadel = makeLocation({
      id: 'citadel',
      name: 'Iron Citadel',
      neighbors: [],
      presentAgentIds: [],
    });

    const res = applyUniversalEffects(
      [
        {
          target: 'LOCATION_CREATE',
          field: 'create',
          op: 'SET',
          value: {
            id: 'loc_hidden_glade',
            name: 'Moonlit Glade',
            type: 'SHRINE',
            description: 'A glowing sanctum hidden beyond the ridge.',
            x: 68,
            y: 34,
            environmentTheme: 'forest',
            backgroundImage: 'https://example.com/glade.png',
            neighbors: ['oakhaven'],
            stability: 90,
            controllingFaction: 'DRUIDS',
            teleportPlayer: true,
            variables: { ritualLit: true, manaPool: 5 },
          },
        },
        { target: 'WORLD', field: 'name', op: 'SET', value: 'Oakhaven Sanctum' },
        { target: 'WORLD', field: 'environmentTheme', op: 'SET', value: 'ruins' },
        { target: 'WORLD', field: 'backgroundImage', op: 'SET', value: 'https://example.com/oakhaven_new.png' },
        { target: 'WORLD', field: 'ambientConfig.cueId', op: 'SET', value: 'mystic' },
        { target: 'WORLD', field: 'neighbors', op: 'PUSH', value: 'citadel' },
        { target: 'WORLD', field: 'variables.blessedLevel', op: 'ADD', value: 3 },
      ],
      {
        player,
        target: guard,
        location: oakhaven,
        agents: { [player.id]: player, [guard.id]: guard },
        worldNodes: { [oakhaven.id]: oakhaven, [citadel.id]: citadel },
      }
    );

    // Created location exists with bidirectional neighbor link and hero teleported
    const glade = res.createdLocations['loc_hidden_glade'];
    assert.ok(glade, 'Expected loc_hidden_glade to be created');
    assert.equal(glade.name, 'Moonlit Glade');
    assert.equal(glade.backgroundImage, 'https://example.com/glade.png');
    assert.equal(glade.controllingFaction, 'DRUIDS');
    assert.equal(glade.variables?.ritualLit, true);
    assert.ok(glade.neighbors.includes('oakhaven'));
    assert.ok(res.location?.neighbors.includes('loc_hidden_glade'));
    assert.equal(res.playerTeleportLocationId, 'loc_hidden_glade');
    assert.equal(res.player.locationId, 'loc_hidden_glade');
    assert.ok(glade.presentAgentIds.includes(player.id));

    // Existing location edits and bidirectional road link with citadel
    assert.equal(res.location?.name, 'Oakhaven Sanctum');
    assert.equal(res.location?.environmentTheme, 'ruins');
    assert.equal(res.location?.backgroundImage, 'https://example.com/oakhaven_new.png');
    assert.equal(res.location?.ambientConfig?.cueId, 'mystic');
    assert.ok(res.location?.neighbors.includes('citadel'));
    assert.ok(res.updatedOtherLocations['citadel']?.neighbors.includes('oakhaven'));
    assert.equal(res.location?.variables?.blessedLevel, 3);

    // LOCATION_VAR condition reads custom location.variables.*
    assert.equal(
      evaluateCondition(
        { type: 'LOCATION_VAR', key: 'blessedLevel', op: '>=', value: 3 },
        { player: res.player, target: guard, location: res.location }
      ),
      true
    );
  });

  it('mutates NPC PNG portraits, NPC-attached card options without altering global EventDefinitions, and relocates/spawns/despawns NPCs', async () => {
    const { eventService } = await import('./eventService');
    const { EVENT_DEFINITIONS } = await import('../static/eventData');

    const player = JSON.parse(JSON.stringify(INITIAL_PLAYER)) as Agent;
    const guard = makeNpc({ id: 'npc_guard_rowan', locationId: 'oakhaven', icon: 'guard' });
    const scout = makeNpc({ id: 'npc_scout_lyra', name: 'Lyra', locationId: 'oakhaven', icon: 'rogue' });
    const oakhaven = makeLocation({
      id: 'oakhaven',
      presentAgentIds: ['npc_guard_rowan', 'npc_scout_lyra'],
    });
    const harbor = makeLocation({ id: 'harbor', name: 'Harbor', presentAgentIds: [] });

    const beforeGlobalGuardEvent = JSON.stringify(EVENT_DEFINITIONS['evt_guard']);

    const res = applyUniversalEffects(
      [
        { target: 'TARGET', field: 'icon', op: 'SET', value: 'https://example.com/rowan_knight.png' },
        {
          target: 'TARGET',
          field: 'attachedOptions',
          op: 'PUSH',
          value: {
            id: 'opt_rowan_secret_oath',
            label: 'Swear Secret Vanguard Oath',
            slot: 'LEFT',
            priority: 25,
            actionId: 'act_guard_salute',
          },
        },
        { target: 'TARGET', field: 'removedOptionIds', op: 'PUSH', value: 'opt_guard_bribe' },
        { target: 'TARGET', field: 'locationId', op: 'SET', value: 'harbor' },
        {
          target: 'AGENT',
          targetId: 'npc_scout_lyra',
          field: 'spawnAtLocation',
          op: 'SET',
          value: {
            newId: 'npc_scout_twin',
            name: 'Shadow Scout',
            locationId: 'harbor',
            icon: 'https://example.com/shadow_scout.png',
          },
        },
        {
          target: 'AGENT',
          targetId: 'npc_scout_lyra',
          field: 'despawn',
          op: 'SET',
          value: true,
        },
      ],
      {
        player,
        target: guard,
        location: oakhaven,
        agents: { [player.id]: player, [guard.id]: guard, [scout.id]: scout },
        worldNodes: { [oakhaven.id]: oakhaven, [harbor.id]: harbor },
      }
    );

    // NPC portrait PNG updated
    assert.equal(res.target.icon, 'https://example.com/rowan_knight.png');
    // NPC relocated with synced presentAgentIds
    assert.equal(res.target.locationId, 'harbor');
    assert.equal(res.location?.presentAgentIds.includes('npc_guard_rowan'), false);
    assert.equal(res.updatedOtherLocations['harbor']?.presentAgentIds.includes('npc_guard_rowan'), true);
    // Spawned NPC added to harbor, original Lyra despawned & stripped from oakhaven
    assert.ok(res.spawnedAgents['npc_scout_twin']);
    assert.equal(res.spawnedAgents['npc_scout_twin'].icon, 'https://example.com/shadow_scout.png');
    assert.equal(res.updatedOtherLocations['harbor']?.presentAgentIds.includes('npc_scout_twin'), true);
    assert.deepEqual(res.despawnedAgentIds, ['npc_scout_lyra']);
    assert.equal(res.location?.presentAgentIds.includes('npc_scout_lyra'), false);

    // eventService.getEvent merges NPC-attached option and filters removedOptionIds
    const resolvedEvt = eventService.getEvent(res.target, res.player, res.updatedOtherLocations['harbor']);
    assert.ok(
      resolvedEvt.options.some((o) => o.id === 'opt_rowan_secret_oath' && o.label === 'Swear Secret Vanguard Oath'),
      'Expected NPC-attached card option to appear on NPC encounter'
    );
    assert.equal(
      resolvedEvt.options.some((o) => o.id === 'opt_guard_bribe'),
      false,
      'Expected removed option ID to be hidden on this NPC'
    );
    // Global standalone EVENT_DEFINITIONS must remain completely untouched
    assert.equal(JSON.stringify(EVENT_DEFINITIONS['evt_guard']), beforeGlobalGuardEvent);
  });

  it('produces AUDIO, CINEMATIC (saved scene + inline), and QUEST directives from card option effects', () => {
    const player = JSON.parse(JSON.stringify(INITIAL_PLAYER)) as Agent;
    const guard = makeNpc();
    const location = makeLocation();

    const res = applyUniversalEffects(
      [
        { target: 'AUDIO', field: 'playSfx', op: 'SET', value: 'victory' },
        { target: 'AUDIO', field: 'ambientState', op: 'SET', value: 'boss' },
        { target: 'AUDIO', field: 'playCustomAudio', op: 'SET', value: 'audio_war_drums' },
        { target: 'CINEMATIC', field: 'sceneId', op: 'SET', value: 'nar_coronation' },
        {
          target: 'CINEMATIC',
          field: 'inline',
          op: 'SET',
          value: {
            title: 'The Gates Open',
            speaker: 'Captain Rowan',
            text: 'The portcullis groans upward.',
            mediaUrl: 'https://example.com/gates.png',
          },
        },
        { target: 'QUEST', targetId: 'q_crown_oath', field: 'start', op: 'SET', value: true },
        { target: 'QUEST', targetId: 'q_crown_oath', field: 'flag', op: 'PUSH', value: 'gates_opened' },
        { target: 'QUEST', targetId: 'q_old_debt', field: 'complete', op: 'SET', value: { summary: 'Debt settled.' } },
        { target: 'QUEST', targetId: 'q_stealth_run', field: 'fail', op: 'SET', value: { summary: 'Alarm tripped.' } },
      ],
      {
        player,
        target: guard,
        location,
        agents: { [player.id]: player, [guard.id]: guard },
        worldNodes: { [location.id]: location },
      }
    );

    assert.equal(res.audioDirectives.length, 3);
    assert.deepEqual(res.audioDirectives[0], { kind: 'PLAY_SFX', value: 'victory' });
    assert.deepEqual(res.audioDirectives[1], { kind: 'SET_AMBIENT_STATE', value: 'boss' });
    assert.deepEqual(res.audioDirectives[2], { kind: 'PLAY_CUSTOM_AUDIO', value: 'audio_war_drums' });

    assert.equal(res.cinematicDirectives.length, 2);
    assert.deepEqual(res.cinematicDirectives[0], { kind: 'PLAY_SCENE_ID', sceneId: 'nar_coronation' });
    assert.equal(res.cinematicDirectives[1].kind, 'PLAY_INLINE');
    assert.equal(res.cinematicDirectives[1].inline?.title, 'The Gates Open');

    assert.equal(res.questDirectives.length, 4);
    assert.deepEqual(res.questDirectives[0], { kind: 'START_QUEST', questId: 'q_crown_oath' });
    assert.deepEqual(res.questDirectives[1], {
      kind: 'ADD_QUEST_FLAG',
      questId: 'q_crown_oath',
      flag: 'gates_opened',
    });
    assert.deepEqual(res.questDirectives[2], {
      kind: 'COMPLETE_QUEST',
      questId: 'q_old_debt',
      summary: 'Debt settled.',
    });
    assert.deepEqual(res.questDirectives[3], {
      kind: 'FAIL_QUEST',
      questId: 'q_stealth_run',
      summary: 'Alarm tripped.',
    });
  });
});


