import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  formatDelimitedList,
  parseDelimitedList,
  renameEventInList,
  renameRecordKey,
  renameWorldNodeId,
} from './editorInputService';
import { EventDefinition, WorldNode } from '../types';

describe('editorInputService', () => {
  it('parses and formats comma- and pipe-delimited lists cleanly', () => {
    assert.deepEqual(parseDelimitedList('health_potion, iron_sword, ', ','), [
      'health_potion',
      'iron_sword',
    ]);
    assert.deepEqual(parseDelimitedList('Line one | Line two |  ', '|'), [
      'Line one',
      'Line two',
    ]);
    assert.deepEqual(parseDelimitedList('   ', ','), []);
    assert.equal(formatDelimitedList(['a', 'b'], ', '), 'a, b');
    assert.equal(formatDelimitedList(undefined, ' | '), '');
  });

  it('renames a record key while preserving order and guarding against invalid IDs', () => {
    const initial = {
      act_one: { id: 'act_one', label: 'One' },
      act_two: { id: 'act_two', label: 'Two' },
      act_three: { id: 'act_three', label: 'Three' },
    };

    const renamed = renameRecordKey(initial, 'act_two', '  act_custom_bribe  ');
    assert.equal(renamed.ok, true);
    if (renamed.ok) {
      assert.equal(renamed.renamed, true);
      assert.equal(renamed.nextId, 'act_custom_bribe');
      assert.deepEqual(Object.keys(renamed.nextRecord), [
        'act_one',
        'act_custom_bribe',
        'act_three',
      ]);
      assert.equal(renamed.nextRecord.act_custom_bribe.id, 'act_custom_bribe');
      assert.equal(renamed.nextRecord.act_custom_bribe.label, 'Two');
    }

    const empty = renameRecordKey(initial, 'act_two', '   ');
    assert.equal(empty.ok, false);

    const dup = renameRecordKey(initial, 'act_two', 'act_one');
    assert.equal(dup.ok, false);

    const same = renameRecordKey(initial, 'act_two', 'act_two');
    assert.equal(same.ok, true);
    if (same.ok) {
      assert.equal(same.renamed, false);
    }
  });

  it('renames an event ID in list and prevents duplicates or empty values', () => {
    const events: EventDefinition[] = [
      { id: 'evt_a', priority: 10, title: 'A', description: 'A', conditions: [], options: [] },
      { id: 'evt_b', priority: 20, title: 'B', description: 'B', conditions: [], options: [] },
    ];

    const ok = renameEventInList(events, 'evt_a', 'evt_royal_toll');
    assert.equal(ok.ok, true);
    if (ok.ok) {
      assert.equal(ok.renamed, true);
      assert.equal(ok.nextId, 'evt_royal_toll');
      assert.deepEqual(
        ok.nextEvents.map((e) => e.id),
        ['evt_royal_toll', 'evt_b']
      );
    }

    assert.equal(renameEventInList(events, 'evt_a', 'evt_b').ok, false);
    assert.equal(renameEventInList(events, 'evt_a', '').ok, false);
  });

  it('renames a world node ID, updates all neighbor links, and protects crossroads', () => {
    const makeNode = (id: string, neighbors: string[]): WorldNode => ({
      id,
      name: id,
      type: 'LANDMARK',
      description: '',
      x: 50,
      y: 50,
      neighbors,
      backgroundImage: '',
      presentAgentIds: [],
      stability: 50,
      controllingFaction: 'neutral',
      resources: [],
    });

    const nodes: Record<string, WorldNode> = {
      crossroads: makeNode('crossroads', ['node_old']),
      node_old: makeNode('node_old', ['crossroads', 'node_keep']),
      node_keep: makeNode('node_keep', ['node_old']),
    };

    const blocked = renameWorldNodeId(nodes, 'crossroads', 'hub');
    assert.equal(blocked.ok, false);

    const ok = renameWorldNodeId(nodes, 'node_old', 'ashwood_glade');
    assert.equal(ok.ok, true);
    if (ok.ok) {
      assert.equal(ok.renamed, true);
      assert.equal(ok.nextId, 'ashwood_glade');
      assert.deepEqual(ok.nextNodes.crossroads.neighbors, ['ashwood_glade']);
      assert.deepEqual(ok.nextNodes.node_keep.neighbors, ['ashwood_glade']);
      assert.equal(ok.nextNodes.ashwood_glade.id, 'ashwood_glade');
      assert.equal(ok.nextNodes.node_old, undefined);
    }
  });
});
