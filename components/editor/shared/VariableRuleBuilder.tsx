import React from 'react';
import {
  ActionDefinition,
  ActionEffect,
  ActionOp,
  ActionTarget,
  Agent,
  Attribute,
  ComparisonOp,
  Condition,
  CustomAudioAsset,
  FactionDefinition,
  ItemDefinition,
  NarrativeScene,
  QuestDefinition,
  StoryTreeNode,
  WorldNode,
} from '../../../types';
import { coerceVariableValue, NPC_MOOD_PRESETS } from '../../../services/variableEngine';
import { ENVIRONMENT_THEME_LIST, GENERATED_ASSETS } from '../../../services/assetService';
import { AMBIENT_CUE_OPTIONS } from '../../../services/ambientAudioConfig';
import {
  AudioEffectEditor,
  CinematicEffectEditor,
  CreateLocationEffectEditor,
  NpcAttachedOptionEditor,
  PortraitOrImagePicker,
  QuestEffectEditor,
} from './UniversalEffectEditors';
import { Plus, Trash2 } from 'lucide-react';

const COMPARISON_OPS: Array<{ value: ComparisonOp; label: string }> = [
  { value: '>=', label: '≥ At least' },
  { value: '<=', label: '≤ At most' },
  { value: '>', label: '> Greater than' },
  { value: '<', label: '< Less than' },
  { value: '==', label: '= Equals' },
  { value: '!=', label: '≠ Not equal' },
  { value: 'CONTAINS', label: 'Contains' },
  { value: 'NOT_CONTAINS', label: 'Does not contain' },
];

const NPC_VAR_KEY_PRESETS = [
  { key: 'relation', label: 'Relation (-100 to 100)' },
  { key: 'trust', label: 'Trust (0 to 100)' },
  { key: 'fear', label: 'Fear (0 to 100)' },
  { key: 'debt', label: 'Debt (Gold)' },
  { key: 'mood', label: 'Mood (calm, friendly, hostile...)' },
  { key: 'timesMet', label: 'Times Met' },
  { key: 'favorsOwed', label: 'Favors Owed (Custom)' },
  { key: 'vipAccess', label: 'VIP Access (Custom)' },
  { key: 'notesShared', label: 'Notes Shared (Custom)' },
  { key: 'patrolPass', label: 'Patrol Pass (Custom)' },
  { key: 'bribesTaken', label: 'Bribes Taken (Custom)' },
  { key: 'royalFavor', label: 'Royal Favor (Custom)' },
  { key: 'gold', label: 'NPC Gold' },
  { key: 'stats.hp', label: 'NPC Current HP' },
];

const PLAYER_VAR_KEY_PRESETS = [
  { key: 'gold', label: 'Hero Gold' },
  { key: 'level', label: 'Hero Level' },
  { key: 'power', label: 'Hero Power' },
  { key: 'stats.hp', label: 'Hero HP' },
  { key: 'stats.mana', label: 'Hero Mana' },
  { key: 'stats.stamina', label: 'Hero Stamina' },
  { key: 'stats.str', label: 'Hero STR' },
  { key: 'stats.dex', label: 'Hero DEX' },
  { key: 'stats.con', label: 'Hero CON' },
  { key: 'stats.int', label: 'Hero INT' },
  { key: 'stats.wis', label: 'Hero WIS' },
  { key: 'stats.cha', label: 'Hero CHA' },
];

const LOCATION_VAR_KEY_PRESETS = [
  { key: 'stability', label: 'Location Stability (0-100)' },
  { key: 'controllingFaction', label: 'Controlling Faction' },
  { key: 'isUnderSiege', label: 'Under Siege (true/false)' },
  { key: 'type', label: 'Location Type' },
];

const WORLD_VAR_KEY_PRESETS = [
  { key: 'turnCount', label: 'Current Turn Number' },
  { key: 'merchantIntel', label: 'Merchant Intel' },
  { key: 'arcaneBreakthroughs', label: 'Arcane Breakthroughs' },
  { key: 'watchIntel', label: 'Watch Intel' },
  { key: 'heroNotoriety', label: 'Hero Notoriety' },
  { key: 'shrinesBlessed', label: 'Shrines Blessed' },
];

const VARIABLE_COND_TYPES = new Set<Condition['type']>([
  'NPC_VAR',
  'PLAYER_VAR',
  'LOCATION_VAR',
  'FACTION_STANDING',
  'WORLD_VAR',
]);

export interface ConditionListEditorProps {
  conditions: Condition[];
  onChange: (next: Condition[]) => void;
  addButtonLabel?: string;
  emptyText?: string;
  compact?: boolean;
  factions?: FactionDefinition[];
  testIdPrefix?: string;
}

export const ConditionListEditor: React.FC<ConditionListEditorProps> = ({
  conditions,
  onChange,
  addButtonLabel = 'Add Condition',
  emptyText = 'No conditions — always active.',
  compact = false,
  factions = [],
  testIdPrefix,
}) => {
  const addCondition = () => {
    const next: Condition = { type: 'NPC_VAR', key: 'relation', op: '>=', value: 20 };
    onChange([...conditions, next]);
  };

  const removeCondition = (idx: number) => {
    const next = [...conditions];
    next.splice(idx, 1);
    onChange(next);
  };

  const updateCondition = (idx: number, patch: Partial<Condition>) => {
    const next = [...conditions];
    const current = next[idx];
    const updated: Condition = { ...current, ...patch };

    if (patch.type && patch.type !== current.type) {
      if (patch.type === 'NPC_VAR') {
        updated.key = 'relation';
        updated.op = '>=';
        updated.value = 20;
      } else if (patch.type === 'PLAYER_VAR') {
        updated.key = 'gold';
        updated.op = '>=';
        updated.value = 50;
      } else if (patch.type === 'LOCATION_VAR') {
        updated.key = 'stability';
        updated.op = '>=';
        updated.value = 50;
      } else if (patch.type === 'FACTION_STANDING') {
        updated.key = factions[0]?.id || 'KINGDOM';
        updated.op = '>=';
        updated.value = 15;
      } else if (patch.type === 'WORLD_VAR') {
        updated.key = 'turnCount';
        updated.op = '>=';
        updated.value = 1;
      } else if (patch.type === 'AGENT_ROLE') {
        updated.key = undefined;
        updated.op = undefined;
        updated.value = 'MERCHANT';
      } else if (patch.type === 'AGENT_TYPE') {
        updated.key = undefined;
        updated.op = undefined;
        updated.value = 'NPC';
      } else if (patch.type === 'IS_UNDER_SIEGE') {
        updated.key = undefined;
        updated.op = undefined;
        updated.value = true;
      } else {
        updated.key = undefined;
        updated.op = undefined;
        updated.value = '';
      }
    }

    next[idx] = updated;
    onChange(next);
  };

  const getKeyPresets = (type: Condition['type']) => {
    if (type === 'NPC_VAR') return NPC_VAR_KEY_PRESETS;
    if (type === 'PLAYER_VAR') return PLAYER_VAR_KEY_PRESETS;
    if (type === 'LOCATION_VAR') return LOCATION_VAR_KEY_PRESETS;
    if (type === 'WORLD_VAR') return WORLD_VAR_KEY_PRESETS;
    if (type === 'FACTION_STANDING') {
      return factions.length > 0
        ? factions.map((f) => ({ key: f.id, label: `${f.name} (${f.id})` }))
        : [
            { key: 'KINGDOM', label: 'Kingdom (KINGDOM)' },
            { key: 'MERCHANTS', label: 'Merchants Guild (MERCHANTS)' },
            { key: 'MAGES', label: 'Arcane Order (MAGES)' },
            { key: 'DWARVES', label: 'Ironhold Clan (DWARVES)' },
            { key: 'ELVES', label: 'Eldoria Kin (ELVES)' },
            { key: 'HORDE', label: 'Iron Horde (HORDE)' },
          ];
    }
    return [];
  };

  return (
    <div className="space-y-2" data-testid={testIdPrefix}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
          Conditions ({conditions.length})
        </span>
        <button
          type="button"
          data-testid={testIdPrefix ? `${testIdPrefix}-add` : undefined}
          onClick={addCondition}
          className="text-[11px] font-bold text-emerald-400 hover:text-emerald-300 flex items-center gap-1 bg-emerald-950/50 border border-emerald-800/60 px-2 py-1 rounded transition-colors cursor-pointer"
        >
          <Plus size={12} /> {addButtonLabel}
        </button>
      </div>

      {conditions.length === 0 ? (
        <div className="text-[11px] text-stone-500 italic px-2 py-1.5 bg-stone-950/50 rounded border border-stone-800/70">
          {emptyText}
        </div>
      ) : (
        <div className="space-y-2">
          {conditions.map((cond, idx) => {
            const isVarCond = VARIABLE_COND_TYPES.has(cond.type);
            const presets = getKeyPresets(cond.type);
            const currentKey = cond.key || '';
            const isPresetKey = presets.some((p) => p.key === currentKey);

            return (
              <div
                key={idx}
                className={`bg-stone-950 border border-stone-800 rounded-lg ${
                  compact ? 'p-2' : 'p-2.5'
                } space-y-2`}
              >
                <div className="flex flex-wrap items-center gap-1.5">
                  <select
                    aria-label="Condition type"
                    value={cond.type}
                    onChange={(e) =>
                      updateCondition(idx, { type: e.target.value as Condition['type'] })
                    }
                    className="bg-stone-900 text-xs text-stone-100 border border-stone-700 rounded px-2 py-1 flex-1 min-w-[155px]"
                  >
                    <optgroup label="NPC & Relationship Variables">
                      <option value="NPC_VAR">NPC Variable (Relation / Personal)</option>
                    </optgroup>
                    <optgroup label="Hero & Inventory">
                      <option value="PLAYER_VAR">Player Stat / Variable</option>
                      <option value="HAS_ITEM">Player Has Item</option>
                      <option value="HAS_QUEST">Player Has Quest</option>
                    </optgroup>
                    <optgroup label="World, Location & Factions">
                      <option value="FACTION_STANDING">Faction Standing</option>
                      <option value="LOCATION_VAR">Location Variable</option>
                      <option value="WORLD_VAR">Global World Variable</option>
                      <option value="IS_UNDER_SIEGE">Location Under Siege</option>
                    </optgroup>
                    <optgroup label="NPC Identity & Story">
                      <option value="AGENT_ROLE">NPC Role</option>
                      <option value="AGENT_TYPE">NPC Card Type</option>
                      <option value="HAS_FACTION">NPC Belongs to Faction</option>
                      <option value="HAS_STORY_FLAG">Has Story Flag</option>
                      <option value="COMPLETED_STORY_NODE">Completed Story Node</option>
                      <option value="ACTIVE_STORY_NODE">Active Story Node</option>
                      <option value="MIN_POWER">Min NPC Power</option>
                      <option value="MAX_POWER">Max NPC Power</option>
                      <option value="MIN_LOCATION_STABILITY">Min Location Stability</option>
                      <option value="MAX_LOCATION_STABILITY">Max Location Stability</option>
                    </optgroup>
                  </select>

                  <button
                    type="button"
                    aria-label="Remove condition"
                    onClick={() => removeCondition(idx)}
                    className="text-stone-500 hover:text-red-400 p-1 cursor-pointer"
                    title="Remove condition"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>

                {isVarCond ? (
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-1.5 items-center">
                    <div className="sm:col-span-5 flex gap-1">
                      <select
                        aria-label="Variable preset"
                        value={isPresetKey ? currentKey : '__CUSTOM__'}
                        onChange={(e) => {
                          if (e.target.value !== '__CUSTOM__') {
                            updateCondition(idx, { key: e.target.value });
                          } else {
                            updateCondition(idx, { key: '' });
                          }
                        }}
                        className={`bg-stone-900 text-xs text-amber-300 border border-stone-700 rounded px-1.5 py-1 ${
                          !isPresetKey ? 'w-32 shrink-0' : 'flex-1 min-w-0'
                        }`}
                      >
                        {presets.map((p) => (
                          <option key={p.key} value={p.key}>
                            {p.label}
                          </option>
                        ))}
                        <option value="__CUSTOM__">Custom key...</option>
                      </select>
                      {!isPresetKey && (
                        <input
                          type="text"
                          aria-label="Custom variable name"
                          value={currentKey}
                          onChange={(e) => updateCondition(idx, { key: e.target.value })}
                          placeholder="varName"
                          className="bg-stone-900 text-xs font-mono text-amber-300 border border-amber-700/60 rounded px-2 py-1 flex-1 min-w-[130px]"
                        />
                      )}
                    </div>

                    <select
                      aria-label="Comparison operator"
                      value={cond.op || '>='}
                      onChange={(e) =>
                        updateCondition(idx, { op: e.target.value as ComparisonOp })
                      }
                      className="sm:col-span-3 bg-stone-900 text-xs text-sky-300 font-mono border border-stone-700 rounded px-1.5 py-1"
                    >
                      {COMPARISON_OPS.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>

                    <input
                      type="text"
                      aria-label="Comparison value"
                      value={String(cond.value ?? '')}
                      onChange={(e) =>
                        updateCondition(idx, { value: coerceVariableValue(e.target.value) })
                      }
                      placeholder="Value (20, true, calm)"
                      className="sm:col-span-4 bg-stone-900 text-xs font-mono text-white border border-stone-700 rounded px-2 py-1"
                    />
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-mono text-stone-500 uppercase">Value</span>
                    <input
                      type="text"
                      aria-label="Condition value"
                      value={String(cond.value ?? '')}
                      onChange={(e) => updateCondition(idx, { value: e.target.value })}
                      placeholder="e.g. MERCHANT, MONSTER, BANDITS"
                      className="flex-1 bg-stone-900 text-xs font-mono text-amber-300 border border-stone-700 rounded px-2 py-1"
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

// ============================================================================
// UNIVERSAL EFFECT BUILDER (MUTATES ANY GAME VARIABLE)
// ============================================================================

const TARGET_OPTIONS: Array<{ value: ActionTarget; label: string }> = [
  { value: 'TARGET', label: 'This NPC (Vars, PNG, Attached Options, Stats, Move)' },
  { value: 'PLAYER', label: 'Hero / Player (Stats, Gold, Items, PNG, Teleport, Vars)' },
  { value: 'AGENT', label: 'Specific NPC (Edit, PNG, Options, Spawn, Despawn)' },
  { value: 'WORLD', label: 'Edit Location (Name, Theme, PNG, Music, Roads, Vars)' },
  { value: 'LOCATION_CREATE', label: 'Create New Location (Map Node + Roads + Teleport)' },
  { value: 'AUDIO', label: 'Music, Ambient Soundscape & SFX' },
  { value: 'CINEMATIC', label: 'Trigger Cinematic / Director Scene' },
  { value: 'QUEST', label: 'Quest Control (Start / Complete / Fail / Flag)' },
  { value: 'FACTION', label: 'Faction Standing' },
  { value: 'GAME', label: 'Global World Variable / Turn' },
  { value: 'STORY', label: 'Story Flag / Story Node' },
];

interface EffectFieldPreset {
  field: string;
  label: string;
  kind:
    | 'number'
    | 'mood'
    | 'bool'
    | 'text'
    | 'inventory'
    | 'buff'
    | 'list'
    | 'image'
    | 'bgImage'
    | 'attachedOption'
    | 'location'
    | 'agent'
    | 'theme'
    | 'locType'
    | 'ambientCue'
    | 'cadence';
  defaultOp: ActionOp;
  defaultValue: any;
}

const AGENT_FIELD_PRESETS: EffectFieldPreset[] = [
  { field: 'variables.relation', label: 'NPC Relation (-100..100)', kind: 'number', defaultOp: 'ADD', defaultValue: 10 },
  { field: 'variables.trust', label: 'NPC Trust (0..100)', kind: 'number', defaultOp: 'ADD', defaultValue: 10 },
  { field: 'variables.fear', label: 'NPC Fear (0..100)', kind: 'number', defaultOp: 'ADD', defaultValue: 15 },
  { field: 'variables.debt', label: 'NPC Debt (Gold)', kind: 'number', defaultOp: 'ADD', defaultValue: 10 },
  { field: 'variables.mood', label: 'NPC Mood', kind: 'mood', defaultOp: 'SET', defaultValue: 'friendly' },
  { field: 'variables.timesMet', label: 'Times Met', kind: 'number', defaultOp: 'ADD', defaultValue: 1 },
  { field: 'icon', label: 'Portrait / PNG Image', kind: 'image', defaultOp: 'SET', defaultValue: GENERATED_ASSETS.eldric },
  {
    field: 'attachedOptions',
    label: 'Card Option Attached to NPC',
    kind: 'attachedOption',
    defaultOp: 'PUSH',
    defaultValue: { id: 'opt_npc_special', label: 'Special Offer', actionId: 'act_leave', slot: 'UP' },
  },
  { field: 'removedOptionIds', label: 'Hide Base Option ID on NPC', kind: 'list', defaultOp: 'PUSH', defaultValue: '' },
  { field: 'locationId', label: 'Move / Teleport to Location', kind: 'location', defaultOp: 'SET', defaultValue: 'crossroads' },
  { field: 'spawnAtLocation', label: 'Spawn NPC Copy at Location', kind: 'location', defaultOp: 'SET', defaultValue: 'crossroads' },
  { field: 'despawn', label: 'Despawn / Remove NPC from World', kind: 'bool', defaultOp: 'SET', defaultValue: true },
  { field: 'name', label: 'Display Name', kind: 'text', defaultOp: 'SET', defaultValue: '' },
  { field: 'role', label: 'NPC Role (MERCHANT, GUARD, BOSS...)', kind: 'text', defaultOp: 'SET', defaultValue: 'MERCHANT' },
  { field: 'gold', label: 'Gold', kind: 'number', defaultOp: 'ADD', defaultValue: 20 },
  { field: 'power', label: 'Power', kind: 'number', defaultOp: 'ADD', defaultValue: 1 },
  { field: 'stats.hp', label: 'HP', kind: 'number', defaultOp: 'ADD', defaultValue: 10 },
  { field: 'stats.maxHp', label: 'Max HP', kind: 'number', defaultOp: 'ADD', defaultValue: 5 },
  { field: 'stats.mana', label: 'Mana', kind: 'number', defaultOp: 'ADD', defaultValue: 10 },
  { field: 'stats.stamina', label: 'Stamina', kind: 'number', defaultOp: 'ADD', defaultValue: 5 },
  { field: 'stats.xp', label: 'XP', kind: 'number', defaultOp: 'ADD', defaultValue: 25 },
  { field: 'stats.str', label: 'STR Attribute', kind: 'number', defaultOp: 'ADD', defaultValue: 1 },
  { field: 'stats.dex', label: 'DEX Attribute', kind: 'number', defaultOp: 'ADD', defaultValue: 1 },
  { field: 'stats.con', label: 'CON Attribute', kind: 'number', defaultOp: 'ADD', defaultValue: 1 },
  { field: 'stats.int', label: 'INT Attribute', kind: 'number', defaultOp: 'ADD', defaultValue: 1 },
  { field: 'stats.wis', label: 'WIS Attribute', kind: 'number', defaultOp: 'ADD', defaultValue: 1 },
  { field: 'stats.cha', label: 'CHA Attribute', kind: 'number', defaultOp: 'ADD', defaultValue: 1 },
  { field: 'inventory', label: 'Inventory Item', kind: 'inventory', defaultOp: 'ADD', defaultValue: { itemId: 'potion_heal_minor', quantity: 1 } },
  { field: 'activeBuffs', label: 'Temporary Buff / Debuff', kind: 'buff', defaultOp: 'PUSH', defaultValue: { attribute: 'str', amount: 2, duration: 5, name: 'Blessing' } },
  { field: 'factions', label: 'Faction Membership Tag', kind: 'list', defaultOp: 'PUSH', defaultValue: 'KINGDOM' },
  { field: 'questIds', label: 'Quest Tag', kind: 'list', defaultOp: 'PUSH', defaultValue: '' },
  { field: 'knownSpells', label: 'Known Spell ID', kind: 'list', defaultOp: 'PUSH', defaultValue: 'fire_bolt' },
  { field: 'knownAbilities', label: 'Known Ability ID', kind: 'list', defaultOp: 'PUSH', defaultValue: '' },
  { field: 'dialogues', label: 'NPC Dialogue Lines', kind: 'text', defaultOp: 'SET', defaultValue: '' },
];

const WORLD_FIELD_PRESETS: EffectFieldPreset[] = [
  { field: 'stability', label: 'Location Stability (0..100)', kind: 'number', defaultOp: 'ADD', defaultValue: 5 },
  { field: 'isUnderSiege', label: 'Under Siege (true/false)', kind: 'bool', defaultOp: 'SET', defaultValue: false },
  { field: 'controllingFaction', label: 'Controlling Faction', kind: 'text', defaultOp: 'SET', defaultValue: 'KINGDOM' },
  { field: 'name', label: 'Rename Location', kind: 'text', defaultOp: 'SET', defaultValue: '' },
  { field: 'description', label: 'Location Description', kind: 'text', defaultOp: 'SET', defaultValue: '' },
  { field: 'type', label: 'Location Type', kind: 'locType', defaultOp: 'SET', defaultValue: 'LANDMARK' },
  { field: 'environmentTheme', label: 'Environment Theme', kind: 'theme', defaultOp: 'SET', defaultValue: 'dungeon' },
  { field: 'backgroundImage', label: 'Location Background PNG / Art', kind: 'bgImage', defaultOp: 'SET', defaultValue: GENERATED_ASSETS.realmBackdrop },
  { field: 'ambientConfig.cueId', label: 'Location Music / Ambient Cue', kind: 'ambientCue', defaultOp: 'SET', defaultValue: 'cavern_drips' },
  { field: 'ambientConfig.cadence', label: 'Location Ambient Cadence', kind: 'cadence', defaultOp: 'SET', defaultValue: 'natural' },
  { field: 'ambientConfig.volume', label: 'Location Ambient Volume (0..1)', kind: 'number', defaultOp: 'SET', defaultValue: 0.7 },
  { field: 'neighbors', label: 'Road Connection (Link/Unlink)', kind: 'location', defaultOp: 'PUSH', defaultValue: 'crossroads' },
  { field: 'presentAgentIds', label: 'Present NPC in Location', kind: 'agent', defaultOp: 'PUSH', defaultValue: '' },
  { field: 'resources', label: 'Location Resource Tag', kind: 'list', defaultOp: 'PUSH', defaultValue: 'Timber' },
];

const STORY_FIELD_PRESETS: EffectFieldPreset[] = [
  { field: 'storyFlags', label: 'Story Flag', kind: 'list', defaultOp: 'PUSH', defaultValue: 'flag_name' },
  { field: 'completeNode', label: 'Complete Story Node ID', kind: 'text', defaultOp: 'SET', defaultValue: '' },
  { field: 'activateNode', label: 'Activate Story Node ID', kind: 'text', defaultOp: 'SET', defaultValue: '' },
];

const OP_LABELS: Record<ActionOp, string> = {
  ADD: '+ Add',
  SUB: '− Subtract',
  SET: '= Set To',
  MUL: '× Multiply',
  TOGGLE: '⇄ Toggle Bool',
  PUSH: '+ Add / Push',
  REMOVE: '− Remove',
};

const ATTRIBUTES: Attribute[] = ['str', 'dex', 'con', 'int', 'wis', 'cha'];

export interface EffectListEditorProps {
  effects: ActionEffect[];
  onChange: (next: ActionEffect[]) => void;
  agents?: Record<string, Agent>;
  worldNodes?: Record<string, WorldNode>;
  factions?: FactionDefinition[];
  items?: Record<string, ItemDefinition>;
  storyNodes?: StoryTreeNode[];
  actionsMap?: Record<string, ActionDefinition>;
  narratives?: NarrativeScene[];
  quests?: QuestDefinition[];
  customAudioAssets?: CustomAudioAsset[];
  addButtonLabel?: string;
  emptyText?: string;
  testIdPrefix?: string;
}

export const EffectListEditor: React.FC<EffectListEditorProps> = ({
  effects,
  onChange,
  agents = {},
  worldNodes = {},
  factions = [],
  items = {},
  storyNodes = [],
  actionsMap,
  narratives,
  quests,
  customAudioAssets,
  addButtonLabel = 'Add World / Narrative Change',
  emptyText = 'No changes configured yet — card options can edit any NPC, PNG, attached option, location, music, cinematic, quest, or world variable.',
  testIdPrefix,
}) => {
  const agentList = (Object.values(agents) as Agent[]).filter((a) => a.id !== 'player');
  const nodeList = Object.values(worldNodes) as WorldNode[];
  const itemList = Object.values(items) as ItemDefinition[];
  const factionList =
    factions.length > 0
      ? factions
      : [
          { id: 'KINGDOM', name: 'Kingdom' },
          { id: 'MERCHANTS', name: 'Merchants Guild' },
          { id: 'MAGES', name: 'Arcane Order' },
          { id: 'DWARVES', name: 'Ironhold Clan' },
          { id: 'ELVES', name: 'Eldoria Kin' },
          { id: 'HORDE', name: 'Iron Horde' },
        ];

  const addEffect = () => {
    const nextEffect: ActionEffect = {
      target: 'TARGET',
      field: 'variables.relation',
      op: 'ADD',
      value: 10,
    };
    onChange([...effects, nextEffect]);
  };

  const removeEffect = (idx: number) => {
    const next = [...effects];
    next.splice(idx, 1);
    onChange(next);
  };

  const updateEffect = (idx: number, patch: Partial<ActionEffect>) => {
    const next = [...effects];
    const current = next[idx];
    const updated: ActionEffect = { ...current, ...patch };

    if (patch.target && patch.target !== current.target) {
      updated.targetId = undefined;
      if (patch.target === 'TARGET') {
        updated.field = 'variables.relation';
        updated.op = 'ADD';
        updated.value = 10;
      } else if (patch.target === 'PLAYER') {
        updated.field = 'gold';
        updated.op = 'ADD';
        updated.value = 20;
      } else if (patch.target === 'AGENT') {
        updated.targetId = agentList[0]?.id || '';
        updated.field = 'variables.relation';
        updated.op = 'ADD';
        updated.value = 10;
      } else if (patch.target === 'WORLD') {
        updated.field = 'stability';
        updated.op = 'ADD';
        updated.value = 5;
      } else if (patch.target === 'LOCATION_CREATE') {
        updated.field = 'create';
        updated.op = 'SET';
        updated.value = {
          id: `loc_${Date.now().toString(36)}`,
          name: 'Hidden Sanctum',
          type: 'LANDMARK',
          environmentTheme: 'dungeon',
          x: 52,
          y: 44,
          neighbors: nodeList[0] ? [nodeList[0].id] : [],
          stability: 60,
          controllingFaction: factionList[0]?.id || 'KINGDOM',
          teleportPlayer: false,
        };
      } else if (patch.target === 'AUDIO') {
        updated.field = 'playSfx';
        updated.op = 'SET';
        updated.value = 'success';
      } else if (patch.target === 'CINEMATIC') {
        updated.field = 'sceneId';
        updated.op = 'SET';
        updated.value = (narratives && narratives[0]?.id) || '';
      } else if (patch.target === 'QUEST') {
        const firstQuestId = (quests && quests[0]?.id) || '';
        updated.targetId = firstQuestId;
        updated.field = 'start';
        updated.op = 'SET';
        updated.value = firstQuestId;
      } else if (patch.target === 'FACTION') {
        const defaultFaction = factionList[0]?.id || 'KINGDOM';
        updated.targetId = defaultFaction;
        updated.field = defaultFaction;
        updated.op = 'ADD';
        updated.value = 5;
      } else if (patch.target === 'GAME') {
        updated.field = 'heroNotoriety';
        updated.op = 'ADD';
        updated.value = 1;
      } else if (patch.target === 'STORY') {
        updated.field = 'storyFlags';
        updated.op = 'PUSH';
        updated.value = 'custom_flag';
      }
    }

    next[idx] = updated;
    onChange(next);
  };

  const getPresetsForTarget = (target: ActionTarget): EffectFieldPreset[] => {
    if (target === 'TARGET' || target === 'PLAYER' || target === 'AGENT') {
      return AGENT_FIELD_PRESETS.filter((p) => {
        if (target === 'PLAYER') {
          return (
            p.field !== 'attachedOptions' &&
            p.field !== 'removedOptionIds' &&
            p.field !== 'spawnAtLocation' &&
            p.field !== 'despawn'
          );
        }
        return true;
      });
    }
    if (target === 'WORLD') return WORLD_FIELD_PRESETS;
    if (target === 'STORY') return STORY_FIELD_PRESETS;
    return [];
  };

  const getAllowedOps = (target: ActionTarget, field: string, preset?: EffectFieldPreset): ActionOp[] => {
    if (target === 'FACTION') return ['ADD', 'SUB', 'SET'];
    if (target === 'STORY') {
      return field === 'storyFlags' ? ['PUSH', 'REMOVE'] : ['SET'];
    }
    if (target === 'GAME') {
      return field === 'turnCount' ? ['ADD', 'SUB', 'SET'] : ['ADD', 'SUB', 'SET', 'MUL', 'TOGGLE'];
    }
    if (preset?.kind === 'attachedOption') return ['PUSH', 'REMOVE', 'SET'];
    if (preset?.kind === 'inventory') return ['ADD', 'REMOVE'];
    if (preset?.kind === 'buff') return ['PUSH'];
    if (preset?.kind === 'list') return ['PUSH', 'REMOVE', 'SET'];
    if (field === 'neighbors' || field === 'presentAgentIds') return ['PUSH', 'REMOVE', 'SET'];
    if (
      preset?.kind === 'image' ||
      preset?.kind === 'bgImage' ||
      preset?.kind === 'location' ||
      preset?.kind === 'theme' ||
      preset?.kind === 'locType' ||
      preset?.kind === 'ambientCue' ||
      preset?.kind === 'cadence'
    ) {
      return ['SET'];
    }
    if (preset?.kind === 'bool') return ['SET', 'TOGGLE'];
    if (preset?.kind === 'mood') return ['SET'];
    return ['ADD', 'SUB', 'SET', 'MUL', 'TOGGLE'];
  };

  return (
    <div className="space-y-2" data-testid={testIdPrefix}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
          Variable & State Changes ({effects.length})
        </span>
        <button
          type="button"
          data-testid={testIdPrefix ? `${testIdPrefix}-add` : undefined}
          onClick={addEffect}
          className="text-[11px] font-bold text-amber-300 hover:text-amber-200 flex items-center gap-1 bg-amber-950/40 border border-amber-700/50 px-2 py-1 rounded transition-colors cursor-pointer"
        >
          <Plus size={12} /> {addButtonLabel}
        </button>
      </div>

      {effects.length === 0 ? (
        <div className="text-[11px] text-stone-500 italic px-2 py-1.5 bg-stone-950/50 rounded border border-stone-800/70">
          {emptyText}
        </div>
      ) : (
        <div className="space-y-2">
          {effects.map((eff, idx) => {
            const presets = getPresetsForTarget(eff.target);
            const matchedPreset = presets.find((p) => p.field === eff.field);
            const isCustomVarField =
              !matchedPreset &&
              (eff.target === 'TARGET' ||
                eff.target === 'PLAYER' ||
                eff.target === 'AGENT' ||
                eff.target === 'WORLD');
            const customVarName = eff.field.startsWith('variables.')
              ? eff.field.slice('variables.'.length)
              : eff.field;
            const allowedOps = getAllowedOps(eff.target, eff.field, matchedPreset);

            return (
              <div
                key={idx}
                className="bg-stone-950 border border-stone-800 rounded-lg p-2.5 space-y-2"
              >
                {/* Row 1: Target Scope + Optional Specific Entity Picker + Delete */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <select
                    aria-label="Effect target scope"
                    value={eff.target}
                    onChange={(e) =>
                      updateEffect(idx, { target: e.target.value as ActionTarget })
                    }
                    className="bg-stone-900 text-xs font-semibold text-stone-100 border border-stone-700 rounded px-2 py-1 flex-1 min-w-[170px]"
                  >
                    {TARGET_OPTIONS.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>

                  {eff.target === 'AGENT' && (
                    <select
                      aria-label="Specific NPC target"
                      value={eff.targetId || ''}
                      onChange={(e) => updateEffect(idx, { targetId: e.target.value })}
                      className="bg-stone-900 text-xs text-amber-300 border border-stone-700 rounded px-2 py-1 max-w-[180px]"
                    >
                      <option value="">(Current NPC)</option>
                      {agentList.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name} ({a.id})
                        </option>
                      ))}
                    </select>
                  )}

                  {eff.target === 'WORLD' && nodeList.length > 0 && (
                    <select
                      aria-label="Location target"
                      value={eff.targetId || ''}
                      onChange={(e) => updateEffect(idx, { targetId: e.target.value || undefined })}
                      className="bg-stone-900 text-xs text-sky-300 border border-stone-700 rounded px-2 py-1 max-w-[180px]"
                    >
                      <option value="">Current Location</option>
                      {nodeList.map((n) => (
                        <option key={n.id} value={n.id}>
                          {n.name} ({n.id})
                        </option>
                      ))}
                    </select>
                  )}

                  {eff.target === 'FACTION' && (
                    <select
                      aria-label="Faction target"
                      value={eff.targetId || eff.field || 'KINGDOM'}
                      onChange={(e) =>
                        updateEffect(idx, { targetId: e.target.value, field: e.target.value })
                      }
                      className="bg-stone-900 text-xs text-purple-300 border border-stone-700 rounded px-2 py-1"
                    >
                      {factionList.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.name} ({f.id})
                        </option>
                      ))}
                    </select>
                  )}

                  <button
                    type="button"
                    aria-label="Remove effect"
                    onClick={() => removeEffect(idx)}
                    className="text-stone-500 hover:text-red-400 p-1 ml-auto cursor-pointer"
                    title="Remove effect"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>

                {/* Row 2: Specialized Universal Editors OR Field + Operation + Value */}
                {eff.target === 'LOCATION_CREATE' ? (
                  <CreateLocationEffectEditor
                    value={eff.value}
                    onChange={(nextVal) => updateEffect(idx, { field: 'create', op: 'SET', value: nextVal })}
                    worldNodes={worldNodes}
                    factions={factionList}
                  />
                ) : eff.target === 'AUDIO' ? (
                  <AudioEffectEditor
                    effect={eff}
                    onChange={(patch) => updateEffect(idx, patch)}
                    customAudioAssets={customAudioAssets}
                  />
                ) : eff.target === 'CINEMATIC' ? (
                  <CinematicEffectEditor
                    effect={eff}
                    onChange={(patch) => updateEffect(idx, patch)}
                    narratives={narratives}
                  />
                ) : eff.target === 'QUEST' ? (
                  <QuestEffectEditor
                    effect={eff}
                    onChange={(patch) => updateEffect(idx, patch)}
                    quests={quests}
                  />
                ) : (
                  <div className="space-y-2">
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-1.5 items-center">
                      {/* Field Selector / Input */}
                      {eff.target === 'FACTION' ? (
                        <div className="sm:col-span-5 text-[11px] font-mono text-stone-400 px-1">
                          Standing (-100 to +100)
                        </div>
                      ) : eff.target === 'GAME' ? (
                        <div className="sm:col-span-5 flex gap-1">
                          <select
                            aria-label="Global world variable preset"
                            value={
                              WORLD_VAR_KEY_PRESETS.some((p) => p.key === eff.field)
                                ? eff.field
                                : '__CUSTOM__'
                            }
                            onChange={(e) => {
                              if (e.target.value !== '__CUSTOM__') {
                                updateEffect(idx, { field: e.target.value });
                              } else {
                                updateEffect(idx, { field: 'customGlobalVar' });
                              }
                            }}
                            className={`bg-stone-900 text-xs text-amber-300 border border-stone-700 rounded px-1.5 py-1 ${
                              !WORLD_VAR_KEY_PRESETS.some((p) => p.key === eff.field)
                                ? 'w-32 shrink-0'
                                : 'flex-1 min-w-0'
                            }`}
                          >
                            {WORLD_VAR_KEY_PRESETS.map((p) => (
                              <option key={p.key} value={p.key}>
                                {p.label}
                              </option>
                            ))}
                            <option value="__CUSTOM__">Custom Global...</option>
                          </select>
                          {!WORLD_VAR_KEY_PRESETS.some((p) => p.key === eff.field) && (
                            <input
                              type="text"
                              aria-label="Custom global variable key"
                              value={eff.field}
                              onChange={(e) => updateEffect(idx, { field: e.target.value })}
                              placeholder="worldVarName"
                              className="bg-stone-900 text-xs font-mono text-amber-300 border border-amber-700/60 rounded px-2 py-1 flex-1 min-w-[130px]"
                            />
                          )}
                        </div>
                      ) : (
                        <div className="sm:col-span-5 flex gap-1">
                          <select
                            aria-label="Variable or field"
                            value={matchedPreset ? matchedPreset.field : '__CUSTOM_VAR__'}
                            onChange={(e) => {
                              const chosen = e.target.value;
                              if (chosen === '__CUSTOM_VAR__') {
                                updateEffect(idx, {
                                  field: 'variables.customVar',
                                  op: 'ADD',
                                  value: 1,
                                });
                                return;
                              }
                              const preset = presets.find((p) => p.field === chosen);
                              updateEffect(idx, {
                                field: chosen,
                                op: preset?.defaultOp || eff.op,
                                value: preset?.defaultValue ?? eff.value,
                              });
                            }}
                            className={`bg-stone-900 text-xs text-amber-300 font-medium border border-stone-700 rounded px-1.5 py-1 ${
                              isCustomVarField ? 'w-32 shrink-0' : 'flex-1 min-w-0'
                            }`}
                          >
                            {presets.map((p) => (
                              <option key={p.field} value={p.field}>
                                {p.label}
                              </option>
                            ))}
                            {(eff.target === 'TARGET' ||
                              eff.target === 'PLAYER' ||
                              eff.target === 'AGENT' ||
                              eff.target === 'WORLD') && (
                              <option value="__CUSTOM_VAR__">Custom Var...</option>
                            )}
                          </select>
                          {isCustomVarField && (
                            <input
                              type="text"
                              aria-label="Custom personal variable name"
                              value={customVarName}
                              onChange={(e) => {
                                const cleaned = e.target.value.replace(/^variables\./, '');
                                updateEffect(idx, { field: `variables.${cleaned}` });
                              }}
                              placeholder="favorsOwed"
                              className="bg-stone-900 text-xs font-mono text-amber-300 border border-amber-700/60 rounded px-2 py-1 flex-1 min-w-[130px]"
                            />
                          )}
                        </div>
                      )}

                      {/* Operator */}
                      <select
                        aria-label="Effect operation"
                        value={eff.op}
                        onChange={(e) => updateEffect(idx, { op: e.target.value as ActionOp })}
                        className="sm:col-span-3 bg-stone-900 text-xs text-sky-300 font-mono border border-stone-700 rounded px-1.5 py-1"
                      >
                        {allowedOps.map((op) => (
                          <option key={op} value={op}>
                            {OP_LABELS[op]}
                          </option>
                        ))}
                      </select>

                      {/* Value Editor (Compact inline) */}
                      <div className="sm:col-span-4">
                        {matchedPreset?.kind === 'attachedOption' ||
                        matchedPreset?.kind === 'image' ||
                        matchedPreset?.kind === 'bgImage' ? (
                          <div className="text-[11px] font-mono text-amber-300/80 px-2 py-1 bg-stone-900/60 rounded border border-stone-800">
                            {matchedPreset.kind === 'attachedOption'
                              ? 'Configure NPC option below'
                              : 'Choose / Upload PNG below'}
                          </div>
                        ) : eff.op === 'TOGGLE' ? (
                          <div className="text-[11px] font-mono text-stone-400 px-2 py-1 bg-stone-900/60 rounded border border-stone-800">
                            Flips true ⇄ false
                          </div>
                        ) : matchedPreset?.kind === 'mood' ? (
                          <select
                            aria-label="NPC Mood value"
                            value={String(eff.value || 'calm')}
                            onChange={(e) => updateEffect(idx, { value: e.target.value })}
                            className="w-full bg-stone-900 text-xs text-white border border-stone-700 rounded px-2 py-1 capitalize"
                          >
                            {NPC_MOOD_PRESETS.map((m) => (
                              <option key={m} value={m}>
                                {m}
                              </option>
                            ))}
                          </select>
                        ) : matchedPreset?.kind === 'location' ? (
                          <select
                            aria-label="Location value"
                            value={String(eff.value || '')}
                            onChange={(e) => updateEffect(idx, { value: e.target.value })}
                            className="w-full bg-stone-900 text-xs text-emerald-200 border border-stone-700 rounded px-2 py-1"
                          >
                            <option value="">Select Location...</option>
                            {nodeList.map((n) => (
                              <option key={n.id} value={n.id}>
                                {n.name} ({n.id})
                              </option>
                            ))}
                          </select>
                        ) : matchedPreset?.kind === 'agent' ? (
                          <select
                            aria-label="Agent value"
                            value={String(eff.value || '')}
                            onChange={(e) => updateEffect(idx, { value: e.target.value })}
                            className="w-full bg-stone-900 text-xs text-amber-200 border border-stone-700 rounded px-2 py-1"
                          >
                            <option value="">Select NPC...</option>
                            {agentList.map((a) => (
                              <option key={a.id} value={a.id}>
                                {a.name} ({a.id})
                              </option>
                            ))}
                          </select>
                        ) : matchedPreset?.kind === 'theme' ? (
                          <select
                            aria-label="Environment theme value"
                            value={String(eff.value || 'forest')}
                            onChange={(e) => updateEffect(idx, { value: e.target.value })}
                            className="w-full bg-stone-900 text-xs text-white border border-stone-700 rounded px-2 py-1"
                          >
                            {ENVIRONMENT_THEME_LIST.map((t) => (
                              <option key={t.id} value={t.id}>
                                {t.name} ({t.id})
                              </option>
                            ))}
                          </select>
                        ) : matchedPreset?.kind === 'locType' ? (
                          <select
                            aria-label="Location type value"
                            value={String(eff.value || 'LANDMARK')}
                            onChange={(e) => updateEffect(idx, { value: e.target.value })}
                            className="w-full bg-stone-900 text-xs text-white border border-stone-700 rounded px-2 py-1"
                          >
                            <option value="CITY">CITY</option>
                            <option value="VILLAGE">VILLAGE</option>
                            <option value="LANDMARK">LANDMARK</option>
                            <option value="DUNGEON">DUNGEON</option>
                          </select>
                        ) : matchedPreset?.kind === 'ambientCue' ? (
                          <select
                            aria-label="Location ambient cue value"
                            value={String(eff.value || 'auto')}
                            onChange={(e) => updateEffect(idx, { value: e.target.value })}
                            className="w-full bg-stone-900 text-xs text-sky-200 border border-stone-700 rounded px-2 py-1"
                          >
                            {AMBIENT_CUE_OPTIONS.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.label}
                              </option>
                            ))}
                          </select>
                        ) : matchedPreset?.kind === 'cadence' ? (
                          <select
                            aria-label="Ambient cadence value"
                            value={String(eff.value || 'natural')}
                            onChange={(e) => updateEffect(idx, { value: e.target.value })}
                            className="w-full bg-stone-900 text-xs text-white border border-stone-700 rounded px-2 py-1"
                          >
                            <option value="sparse">Sparse</option>
                            <option value="natural">Natural</option>
                            <option value="lively">Lively</option>
                          </select>
                        ) : matchedPreset?.kind === 'bool' ? (
                          <select
                            aria-label="Boolean value"
                            value={String(Boolean(eff.value))}
                            onChange={(e) =>
                              updateEffect(idx, { value: e.target.value === 'true' })
                            }
                            className="w-full bg-stone-900 text-xs font-mono text-white border border-stone-700 rounded px-2 py-1"
                          >
                            <option value="true">true (Yes)</option>
                            <option value="false">false (No)</option>
                          </select>
                        ) : matchedPreset?.kind === 'inventory' ? (
                          <div className="flex gap-1">
                            {itemList.length > 0 ? (
                              <select
                                aria-label="Item ID"
                                value={
                                  typeof eff.value === 'object'
                                    ? eff.value?.itemId || ''
                                    : String(eff.value || '')
                                }
                                onChange={(e) =>
                                  updateEffect(idx, {
                                    value: {
                                      itemId: e.target.value,
                                      quantity:
                                        typeof eff.value === 'object' ? eff.value?.quantity || 1 : 1,
                                    },
                                  })
                                }
                                className="flex-1 min-w-0 bg-stone-900 text-xs text-white border border-stone-700 rounded px-1.5 py-1"
                              >
                                {itemList.map((it) => (
                                  <option key={it.id} value={it.id}>
                                    {it.name}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <input
                                type="text"
                                placeholder="item_id"
                                value={
                                  typeof eff.value === 'object'
                                    ? eff.value?.itemId || ''
                                    : String(eff.value || '')
                                }
                                onChange={(e) =>
                                  updateEffect(idx, {
                                    value: {
                                      itemId: e.target.value,
                                      quantity:
                                        typeof eff.value === 'object' ? eff.value?.quantity || 1 : 1,
                                    },
                                  })
                                }
                                className="flex-1 min-w-0 bg-stone-900 text-xs font-mono text-white border border-stone-700 rounded px-1.5 py-1"
                              />
                            )}
                            <input
                              type="number"
                              min={1}
                              aria-label="Item quantity"
                              value={
                                typeof eff.value === 'object' ? eff.value?.quantity || 1 : 1
                              }
                              onChange={(e) =>
                                updateEffect(idx, {
                                  value: {
                                    itemId:
                                      typeof eff.value === 'object'
                                        ? eff.value?.itemId || ''
                                        : String(eff.value || ''),
                                    quantity: Math.max(1, parseInt(e.target.value, 10) || 1),
                                  },
                                })
                              }
                              className="w-14 bg-stone-900 text-xs font-mono text-center text-white border border-stone-700 rounded px-1 py-1"
                            />
                          </div>
                        ) : matchedPreset?.kind === 'buff' ? (
                          <div className="grid grid-cols-3 gap-1">
                            <select
                              aria-label="Buff attribute"
                              value={eff.value?.attribute || 'str'}
                              onChange={(e) =>
                                updateEffect(idx, {
                                  value: { ...(eff.value || {}), attribute: e.target.value },
                                })
                              }
                              className="bg-stone-900 text-[11px] text-white border border-stone-700 rounded px-1 py-1 uppercase"
                            >
                              {ATTRIBUTES.map((a) => (
                                <option key={a} value={a}>
                                  {a}
                                </option>
                              ))}
                            </select>
                            <input
                              type="number"
                              aria-label="Buff amount"
                              value={eff.value?.amount ?? 2}
                              onChange={(e) =>
                                updateEffect(idx, {
                                  value: {
                                    ...(eff.value || {}),
                                    amount: parseInt(e.target.value, 10) || 0,
                                  },
                                })
                              }
                              className="bg-stone-900 text-[11px] font-mono text-center text-white border border-stone-700 rounded px-1 py-1"
                              placeholder="+/-"
                            />
                            <input
                              type="number"
                              min={1}
                              aria-label="Buff turns"
                              value={eff.value?.duration ?? 5}
                              onChange={(e) =>
                                updateEffect(idx, {
                                  value: {
                                    ...(eff.value || {}),
                                    duration: Math.max(1, parseInt(e.target.value, 10) || 1),
                                  },
                                })
                              }
                              className="bg-stone-900 text-[11px] font-mono text-center text-white border border-stone-700 rounded px-1 py-1"
                              placeholder="Turns"
                            />
                          </div>
                        ) : eff.target === 'STORY' &&
                          (eff.field === 'completeNode' || eff.field === 'activateNode') &&
                          storyNodes.length > 0 ? (
                          <select
                            aria-label="Story node"
                            value={String(eff.value || '')}
                            onChange={(e) => updateEffect(idx, { value: e.target.value })}
                            className="w-full bg-stone-900 text-xs text-white border border-stone-700 rounded px-2 py-1"
                          >
                            <option value="">Select Story Node...</option>
                            {storyNodes.map((sn) => (
                              <option key={sn.id} value={sn.id}>
                                {sn.title} ({sn.id})
                              </option>
                            ))}
                          </select>
                        ) : matchedPreset?.kind === 'number' || eff.target === 'FACTION' ? (
                          <input
                            type="number"
                            step={eff.field === 'ambientConfig.volume' ? '0.05' : '1'}
                            aria-label="Numeric effect value"
                            value={typeof eff.value === 'number' ? eff.value : Number(eff.value) || 0}
                            onChange={(e) =>
                              updateEffect(idx, { value: Number(e.target.value) })
                            }
                            className="w-full bg-stone-900 text-xs font-mono text-white border border-stone-700 rounded px-2 py-1"
                          />
                        ) : (
                          <input
                            type="text"
                            aria-label="Effect value"
                            value={
                              typeof eff.value === 'object'
                                ? JSON.stringify(eff.value)
                                : String(eff.value ?? '')
                            }
                            onChange={(e) =>
                              updateEffect(idx, {
                                value:
                                  eff.target === 'STORY' ||
                                  matchedPreset?.kind === 'list' ||
                                  matchedPreset?.kind === 'text'
                                    ? e.target.value
                                    : coerceVariableValue(e.target.value),
                              })
                            }
                            placeholder="Value (number, text, true/false)"
                            className="w-full bg-stone-900 text-xs font-mono text-white border border-stone-700 rounded px-2 py-1"
                          />
                        )}
                      </div>
                    </div>

                    {/* Full-width sub-editor for PNG pickers and NPC attached card options */}
                    {matchedPreset?.kind === 'image' && (
                      <PortraitOrImagePicker
                        mode="portrait"
                        ariaLabel="NPC or Hero Portrait PNG"
                        value={String(eff.value || '')}
                        onChange={(url) => updateEffect(idx, { value: url })}
                      />
                    )}
                    {matchedPreset?.kind === 'bgImage' && (
                      <PortraitOrImagePicker
                        mode="background"
                        ariaLabel="Location Background PNG"
                        value={String(eff.value || '')}
                        onChange={(url) => updateEffect(idx, { value: url })}
                      />
                    )}
                    {matchedPreset?.kind === 'attachedOption' && (
                      <NpcAttachedOptionEditor
                        op={eff.op}
                        value={eff.value}
                        onChange={(nextVal) => updateEffect(idx, { value: nextVal })}
                        actionsMap={actionsMap}
                      />
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
