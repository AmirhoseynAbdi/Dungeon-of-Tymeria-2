import React, { useState } from 'react';
import {
  ActionDefinition,
  ActionEffect,
  ActionOp,
  ActionOutcome,
  Agent,
  CardSwipeSlot,
  CreateLocationEffectPayload,
  CustomAudioAsset,
  EnvironmentThemeId,
  FactionDefinition,
  InlineCinematicPayload,
  ItemDefinition,
  NarrativeScene,
  NpcAttachedOptionPayload,
  QuestDefinition,
  StoryTreeNode,
  WorldNode,
} from '../../../types';
import {
  BACKGROUND_TEMPLATE_LIST,
  ENVIRONMENT_THEME_LIST,
  GENERATED_ASSETS,
} from '../../../services/assetService';
import { AMBIENT_CUE_OPTIONS } from '../../../services/ambientAudioConfig';
import { AMBIENT_SOUNDSCAPE_LOOPS } from '../../../services/AmbientAudioManager';
import { modService } from '../../../services/modService';
import { hasConfiguredOutcome } from '../../../services/actionService';
import { Swords, Trophy, Skull, Footprints, Upload, Film, Music, MapPin } from 'lucide-react';

export const PORTRAIT_PRESETS: Array<{ label: string; value: string }> = [
  { label: 'Spellblade Hero (PNG)', value: GENERATED_ASSETS.valerius },
  { label: 'Vanguard Knight (PNG)', value: GENERATED_ASSETS.heroVanguard },
  { label: 'Shadow Rogue (PNG)', value: GENERATED_ASSETS.heroRogue },
  { label: 'Arcane Mage (PNG)', value: GENERATED_ASSETS.heroMage },
  { label: 'Forest Warden (PNG)', value: GENERATED_ASSETS.heroWarden },
  { label: 'Merchant Eldric (PNG)', value: GENERATED_ASSETS.eldric },
  { label: 'Archmage Elara (PNG)', value: GENERATED_ASSETS.elara },
  { label: 'Goblin Raider (PNG)', value: GENERATED_ASSETS.goblinRaider },
  { label: 'Bandit Cutthroat (PNG)', value: GENERATED_ASSETS.banditCutthroat },
  { label: 'Dire Wolf (PNG)', value: GENERATED_ASSETS.direWolf },
  { label: 'Sun Shrine Landmark (PNG)', value: GENERATED_ASSETS.sunShrine },
];

export const SFX_PRESETS: Array<{ label: string; value: string }> = [
  { label: 'Success Chime', value: 'success' },
  { label: 'Steel Clash', value: 'clash' },
  { label: 'Damage / Hurt', value: 'hurt' },
  { label: 'Equip / Gear', value: 'equip' },
  { label: 'Error / Deny', value: 'error' },
  { label: 'UI Click', value: 'click' },
  { label: 'Miss / Whoosh', value: 'miss' },
  { label: 'Reset / Page', value: 'reset' },
  { label: 'Fire Spell', value: 'fire' },
  { label: 'Ice Spell', value: 'ice' },
  { label: 'Lightning Spell', value: 'lightning' },
  { label: 'Heal / Holy Spell', value: 'heal' },
  { label: 'Shadow Spell', value: 'shadow' },
  { label: 'Arcane Spell', value: 'arcane' },
];

const SWIPE_SLOTS: CardSwipeSlot[] = ['LEFT', 'RIGHT', 'UP', 'DOWN'];

const readFileAsDataUrl = (file: File, onLoad: (dataUrl: string) => void) => {
  const reader = new FileReader();
  reader.onload = () => {
    if (typeof reader.result === 'string') {
      onLoad(reader.result);
    }
  };
  reader.readAsDataURL(file);
};

export const PortraitOrImagePicker: React.FC<{
  value: string;
  onChange: (next: string) => void;
  mode: 'portrait' | 'background';
  ariaLabel?: string;
}> = ({ value, onChange, mode, ariaLabel = 'Image asset' }) => {
  const rawPresets =
    mode === 'portrait'
      ? PORTRAIT_PRESETS
      : [
          ...BACKGROUND_TEMPLATE_LIST.map((b) => ({
            label: `${b.name} (${b.id})`,
            value: b.imageUrl,
          })),
          { label: 'Realm Vista Backdrop (PNG)', value: GENERATED_ASSETS.realmBackdrop },
        ];
  const seenVals = new Set<string>();
  const presets = rawPresets.filter((p) => {
    if (!p.value || seenVals.has(p.value)) return false;
    seenVals.add(p.value);
    return true;
  });

  const isPreset = presets.some((p) => p.value === value);
  const previewSrc =
    value && (/^(data:image\/|https?:\/\/|\/)/i.test(value)) ? value : null;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-1.5">
        {previewSrc && (
          <img
            src={previewSrc}
            alt="Preview"
            className="w-7 h-7 rounded object-cover border border-stone-700 shrink-0 bg-stone-950"
          />
        )}
        <select
          aria-label={ariaLabel}
          value={isPreset ? value : '__CUSTOM__'}
          onChange={(e) => {
            if (e.target.value !== '__CUSTOM__') {
              onChange(e.target.value);
            }
          }}
          className="flex-1 min-w-0 bg-stone-900 text-xs text-amber-200 border border-stone-700 rounded px-1.5 py-1"
        >
          {presets.map((p, idx) => (
            <option key={`${p.value}_${idx}`} value={p.value}>
              {p.label}
            </option>
          ))}
          <option value="__CUSTOM__">Custom PNG / URL...</option>
        </select>
        <label
          className="bg-stone-800 hover:bg-stone-700 text-stone-200 border border-stone-700 rounded px-2 py-1 text-[10px] font-bold uppercase flex items-center gap-1 cursor-pointer shrink-0"
          title="Upload local PNG / Image"
        >
          <Upload size={11} />
          PNG
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) readFileAsDataUrl(f, onChange);
            }}
          />
        </label>
      </div>
      <input
        type="text"
        value={value || ''}
        onChange={(e) => onChange(e.target.value)}
        placeholder="/assets/images/lowres_npc_eldric.png or data:image/png..."
        className="w-full bg-stone-900 text-[11px] font-mono text-stone-200 border border-stone-800 rounded px-2 py-1"
      />
    </div>
  );
};

export const NpcAttachedOptionEditor: React.FC<{
  op: ActionOp;
  value: any;
  onChange: (nextVal: any) => void;
  actionsMap?: Record<string, ActionDefinition>;
}> = ({ op, value, onChange, actionsMap }) => {
  const catalog = actionsMap && Object.keys(actionsMap).length > 0 ? actionsMap : modService.getMergedActions();
  const actionIds = Object.keys(catalog).sort();

  if (op === 'REMOVE') {
    const idVal = typeof value === 'string' ? value : value?.id || '';
    return (
      <input
        type="text"
        aria-label="Option ID to detach"
        value={idVal}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Option ID to remove (e.g. opt_secret_deal)"
        className="w-full bg-stone-900 text-xs font-mono text-amber-200 border border-stone-700 rounded px-2 py-1"
      />
    );
  }

  const payload: NpcAttachedOptionPayload =
    value && typeof value === 'object'
      ? value
      : {
          id: `opt_npc_${Date.now().toString(36)}`,
          label: 'Special Choice',
          actionId: actionIds[0] || 'act_leave',
          slot: 'UP',
        };

  const patch = (next: Partial<NpcAttachedOptionPayload>) => onChange({ ...payload, ...next });

  return (
    <div className="grid grid-cols-1 sm:grid-cols-12 gap-1.5 bg-stone-900/60 border border-amber-900/40 rounded p-2">
      <input
        type="text"
        aria-label="Attached option label"
        value={payload.label || ''}
        onChange={(e) => patch({ label: e.target.value })}
        placeholder="Button Label (e.g. Claim Secret Key)"
        className="sm:col-span-4 bg-stone-950 text-xs text-white border border-stone-700 rounded px-2 py-1"
      />
      <select
        aria-label="Attached option action template"
        value={payload.actionId || ''}
        onChange={(e) => patch({ actionId: e.target.value })}
        className="sm:col-span-4 bg-stone-950 text-xs font-mono text-amber-300 border border-stone-700 rounded px-1.5 py-1"
      >
        {actionIds.map((aid) => (
          <option key={aid} value={aid}>
            {aid}
          </option>
        ))}
      </select>
      <select
        aria-label="Attached option swipe slot"
        value={payload.slot || 'UP'}
        onChange={(e) => patch({ slot: e.target.value as CardSwipeSlot })}
        className="sm:col-span-2 bg-stone-950 text-xs font-mono text-sky-300 border border-stone-700 rounded px-1.5 py-1"
      >
        {SWIPE_SLOTS.map((s) => (
          <option key={s} value={s}>
            {s}
          </option>
        ))}
      </select>
      <input
        type="text"
        aria-label="Attached option ID"
        value={payload.id || ''}
        onChange={(e) => patch({ id: e.target.value })}
        placeholder="opt_id"
        className="sm:col-span-2 bg-stone-950 text-[11px] font-mono text-stone-300 border border-stone-700 rounded px-1.5 py-1"
      />
    </div>
  );
};

export const CreateLocationEffectEditor: React.FC<{
  value: any;
  onChange: (next: CreateLocationEffectPayload) => void;
  worldNodes: Record<string, WorldNode>;
  factions: Array<{ id: string; name: string }>;
}> = ({ value, onChange, worldNodes, factions }) => {
  const nodeList = Object.values(worldNodes) as WorldNode[];
  const payload: CreateLocationEffectPayload =
    value && typeof value === 'object'
      ? value
      : {
          id: `loc_secret_${Date.now().toString(36)}`,
          name: 'Hidden Sanctum',
          type: 'LANDMARK',
          environmentTheme: 'dungeon',
          x: 52,
          y: 44,
          neighbors: nodeList[0] ? [nodeList[0].id] : [],
          stability: 60,
          controllingFaction: factions[0]?.id || 'KINGDOM',
          teleportPlayer: false,
        };

  const patch = (updates: Partial<CreateLocationEffectPayload>) => onChange({ ...payload, ...updates });

  const primaryNeighbor = payload.neighbors?.[0] || '';

  return (
    <div className="bg-stone-900/70 border border-emerald-900/50 rounded-lg p-2.5 space-y-2">
      <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-400">
        <MapPin size={12} /> Create Dynamic World Location
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-1.5">
        <input
          type="text"
          aria-label="New location ID"
          value={payload.id || ''}
          onChange={(e) => patch({ id: e.target.value })}
          placeholder="loc_hidden_vault"
          className="sm:col-span-4 bg-stone-950 text-xs font-mono text-amber-300 border border-stone-700 rounded px-2 py-1"
        />
        <input
          type="text"
          aria-label="New location name"
          value={payload.name || ''}
          onChange={(e) => patch({ name: e.target.value })}
          placeholder="Location Display Name"
          className="sm:col-span-5 bg-stone-950 text-xs text-white font-semibold border border-stone-700 rounded px-2 py-1"
        />
        <select
          aria-label="New location type"
          value={payload.type || 'LANDMARK'}
          onChange={(e) => patch({ type: e.target.value as CreateLocationEffectPayload['type'] })}
          className="sm:col-span-3 bg-stone-950 text-xs text-sky-300 border border-stone-700 rounded px-1.5 py-1"
        >
          <option value="LANDMARK">Landmark</option>
          <option value="DUNGEON">Dungeon</option>
          <option value="VILLAGE">Village</option>
          <option value="CITY">City</option>
        </select>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-12 gap-1.5">
        <select
          aria-label="New location theme"
          value={payload.environmentTheme || 'dungeon'}
          onChange={(e) => patch({ environmentTheme: e.target.value as EnvironmentThemeId })}
          className="sm:col-span-4 bg-stone-950 text-xs text-stone-200 border border-stone-700 rounded px-1.5 py-1"
        >
          {ENVIRONMENT_THEME_LIST.map((t) => (
            <option key={t.id} value={t.id}>
              Theme: {t.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Connect road to location"
          value={primaryNeighbor}
          onChange={(e) => patch({ neighbors: e.target.value ? [e.target.value] : [] })}
          className="sm:col-span-4 bg-stone-950 text-xs text-emerald-300 border border-stone-700 rounded px-1.5 py-1"
        >
          <option value="">Connect to Current Location</option>
          {nodeList.map((n) => (
            <option key={n.id} value={n.id}>
              Road ↔ {n.name}
            </option>
          ))}
        </select>

        <div className="sm:col-span-2 flex items-center gap-1">
          <span className="text-[10px] font-mono text-stone-500">X</span>
          <input
            type="number"
            min={5}
            max={95}
            aria-label="Map X coordinate"
            value={payload.x ?? 50}
            onChange={(e) => patch({ x: Number(e.target.value) || 50 })}
            className="w-full bg-stone-950 text-xs font-mono text-center text-white border border-stone-700 rounded px-1 py-1"
          />
        </div>
        <div className="sm:col-span-2 flex items-center gap-1">
          <span className="text-[10px] font-mono text-stone-500">Y</span>
          <input
            type="number"
            min={5}
            max={95}
            aria-label="Map Y coordinate"
            value={payload.y ?? 50}
            onChange={(e) => patch({ y: Number(e.target.value) || 50 })}
            className="w-full bg-stone-950 text-xs font-mono text-center text-white border border-stone-700 rounded px-1 py-1"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-12 gap-1.5 items-center">
        <div className="sm:col-span-8">
          <PortraitOrImagePicker
            mode="background"
            ariaLabel="New location background art"
            value={payload.backgroundImage || ''}
            onChange={(url) => patch({ backgroundImage: url })}
          />
        </div>
        <label className="sm:col-span-4 flex items-center gap-2 text-xs text-amber-200 font-semibold cursor-pointer bg-stone-950/80 border border-stone-800 rounded px-2.5 py-1.5">
          <input
            type="checkbox"
            checked={Boolean(payload.teleportPlayer)}
            onChange={(e) => patch({ teleportPlayer: e.target.checked })}
          />
          Teleport Hero Here
        </label>
      </div>

      <input
        type="text"
        aria-label="New location description"
        value={payload.description || ''}
        onChange={(e) => patch({ description: e.target.value })}
        placeholder="Description shown when arriving at this newly revealed location..."
        className="w-full bg-stone-950 text-xs text-stone-200 border border-stone-800 rounded px-2 py-1"
      />
    </div>
  );
};

export const AudioEffectEditor: React.FC<{
  effect: ActionEffect;
  onChange: (patch: Partial<ActionEffect>) => void;
  customAudioAssets?: CustomAudioAsset[];
}> = ({ effect, onChange, customAudioAssets }) => {
  const assets =
    customAudioAssets && customAudioAssets.length > 0
      ? customAudioAssets
      : modService.getCustomAudioAssets();
  const field = effect.field || 'playSfx';
  const ambientStates = Object.values(AMBIENT_SOUNDSCAPE_LOOPS);

  return (
    <div className="bg-stone-900/70 border border-sky-900/50 rounded-lg p-2.5 space-y-2">
      <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-sky-400">
        <Music size={12} /> Music, Soundscape &amp; Audio Trigger
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-1.5 items-center">
        <select
          aria-label="Audio action mode"
          value={field}
          onChange={(e) => {
            const nextField = e.target.value;
            let defaultVal: any = 'success';
            if (nextField === 'ambientState') defaultVal = 'dungeon';
            else if (nextField === 'ambientCue') defaultVal = 'cavern_drips';
            else if (nextField === 'playCustomAudio') defaultVal = assets[0]?.id || '';
            else if (nextField === 'stopAmbient') defaultVal = true;
            onChange({ field: nextField, op: 'SET', value: defaultVal });
          }}
          className="sm:col-span-5 bg-stone-950 text-xs text-sky-200 font-semibold border border-stone-700 rounded px-2 py-1"
        >
          <option value="playSfx">Play SFX / Spell Sound</option>
          <option value="ambientState">Switch Music / Ambient Soundscape</option>
          <option value="ambientCue">Set Ambient Environment Cue</option>
          <option value="playCustomAudio">Play Custom Audio Track / Asset</option>
          <option value="stopAmbient">Stop All Music &amp; Ambient</option>
        </select>

        <div className="sm:col-span-7">
          {field === 'playSfx' && (
            <select
              aria-label="SFX preset"
              value={String(effect.value || 'success')}
              onChange={(e) => onChange({ value: e.target.value })}
              className="w-full bg-stone-950 text-xs text-white border border-stone-700 rounded px-2 py-1"
            >
              {SFX_PRESETS.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label} ({s.value})
                </option>
              ))}
            </select>
          )}
          {field === 'ambientState' && (
            <select
              aria-label="Ambient soundscape state"
              value={String(effect.value || 'forest')}
              onChange={(e) => onChange({ value: e.target.value })}
              className="w-full bg-stone-950 text-xs text-white border border-stone-700 rounded px-2 py-1"
            >
              {ambientStates.map((loop) => (
                <option key={loop.state} value={loop.state}>
                  {loop.label} ({loop.state})
                </option>
              ))}
            </select>
          )}
          {field === 'ambientCue' && (
            <select
              aria-label="Ambient cue preset"
              value={
                typeof effect.value === 'object'
                  ? effect.value?.cueId || 'woodland_breeze'
                  : String(effect.value || 'woodland_breeze')
              }
              onChange={(e) => onChange({ value: e.target.value })}
              className="w-full bg-stone-950 text-xs text-white border border-stone-700 rounded px-2 py-1"
            >
              {AMBIENT_CUE_OPTIONS.filter((c) => c.id !== 'auto').map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          )}
          {field === 'playCustomAudio' && (
            <div className="flex gap-1.5">
              {assets.length > 0 && (
                <select
                  aria-label="Custom audio asset"
                  value={String(effect.value || '')}
                  onChange={(e) => onChange({ value: e.target.value })}
                  className="flex-1 bg-stone-950 text-xs text-amber-200 border border-stone-700 rounded px-2 py-1"
                >
                  <option value="">Pick Audio Asset...</option>
                  {assets.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({a.category})
                    </option>
                  ))}
                </select>
              )}
              <input
                type="text"
                aria-label="Custom audio URL or ID"
                value={String(effect.value || '')}
                onChange={(e) => onChange({ value: e.target.value })}
                placeholder="Audio asset ID or /assets/audio/..."
                className="flex-1 bg-stone-950 text-xs font-mono text-white border border-stone-700 rounded px-2 py-1"
              />
            </div>
          )}
          {field === 'stopAmbient' && (
            <div className="text-[11px] font-mono text-stone-400 px-2 py-1 bg-stone-950 rounded border border-stone-800">
              Silences active soundscape, ambient cues &amp; custom audio
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const CinematicEffectEditor: React.FC<{
  effect: ActionEffect;
  onChange: (patch: Partial<ActionEffect>) => void;
  narratives?: NarrativeScene[];
}> = ({ effect, onChange, narratives }) => {
  const scenes =
    narratives && narratives.length > 0 ? narratives : modService.getMergedNarratives();
  const mode = effect.field === 'inline' ? 'inline' : 'sceneId';
  const inlineVal: InlineCinematicPayload =
    effect.value && typeof effect.value === 'object'
      ? effect.value
      : {
          title: 'Dramatic Turn',
          speaker: 'Narrator',
          text: 'The skies darken as fate takes hold.',
          mediaUrl: '',
        };

  return (
    <div className="bg-stone-900/70 border border-purple-900/50 rounded-lg p-2.5 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-purple-300">
          <Film size={12} /> Trigger Cinematic / Director Cutscene
        </span>
        <select
          aria-label="Cinematic trigger mode"
          value={mode}
          onChange={(e) => {
            if (e.target.value === 'inline') {
              onChange({
                field: 'inline',
                op: 'SET',
                value: inlineVal,
              });
            } else {
              onChange({
                field: 'sceneId',
                op: 'SET',
                value: scenes[0]?.id || '',
              });
            }
          }}
          className="bg-stone-950 text-xs text-purple-200 border border-stone-700 rounded px-2 py-1"
        >
          <option value="sceneId">Play Saved Cinematic / Director Scene</option>
          <option value="inline">Quick Inline Cutscene (Title + Text + Media)</option>
        </select>
      </div>

      {mode === 'sceneId' ? (
        <select
          aria-label="Saved cinematic scene"
          value={typeof effect.value === 'string' ? effect.value : ''}
          onChange={(e) => onChange({ value: e.target.value })}
          className="w-full bg-stone-950 text-xs text-white border border-stone-700 rounded px-2 py-1.5"
        >
          <option value="">Select Narrative / Cinematic / Director Scene...</option>
          {scenes.map((s) => (
            <option key={s.id} value={s.id}>
              [{s.kind}] {s.title} ({s.id})
            </option>
          ))}
        </select>
      ) : (
        <div className="space-y-1.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            <input
              type="text"
              aria-label="Inline cinematic title"
              value={inlineVal.title || ''}
              onChange={(e) => onChange({ value: { ...inlineVal, title: e.target.value } })}
              placeholder="Cutscene Title"
              className="bg-stone-950 text-xs font-semibold text-amber-200 border border-stone-700 rounded px-2 py-1"
            />
            <input
              type="text"
              aria-label="Inline cinematic speaker"
              value={inlineVal.speaker || ''}
              onChange={(e) => onChange({ value: { ...inlineVal, speaker: e.target.value } })}
              placeholder="Speaker (optional)"
              className="bg-stone-950 text-xs text-stone-200 border border-stone-700 rounded px-2 py-1"
            />
          </div>
          <textarea
            rows={2}
            aria-label="Inline cinematic body"
            value={inlineVal.text || ''}
            onChange={(e) => onChange({ value: { ...inlineVal, text: e.target.value } })}
            placeholder="Write the cinematic narrative beat..."
            className="w-full bg-stone-950 text-xs text-stone-100 border border-stone-700 rounded px-2 py-1 font-serif"
          />
          <PortraitOrImagePicker
            mode="background"
            ariaLabel="Inline cinematic photo or media"
            value={inlineVal.mediaUrl || ''}
            onChange={(url) => onChange({ value: { ...inlineVal, mediaUrl: url } })}
          />
        </div>
      )}
    </div>
  );
};

export const QuestEffectEditor: React.FC<{
  effect: ActionEffect;
  onChange: (patch: Partial<ActionEffect>) => void;
  quests?: QuestDefinition[];
}> = ({ effect, onChange, quests }) => {
  const questList = quests && quests.length > 0 ? quests : modService.getMergedQuests();
  const field = effect.field || 'start';
  const questId = effect.targetId || (field !== 'flag' ? String(effect.value || '') : '') || questList[0]?.id || '';

  return (
    <div className="grid grid-cols-1 sm:grid-cols-12 gap-1.5 items-center bg-stone-900/70 border border-amber-900/40 rounded-lg p-2">
      <select
        aria-label="Quest control action"
        value={field}
        onChange={(e) => {
          const nextField = e.target.value;
          onChange({
            field: nextField,
            targetId: questId,
            op: nextField === 'flag' ? 'PUSH' : 'SET',
            value: nextField === 'flag' ? 'quest_flag_1' : questId,
          });
        }}
        className="sm:col-span-4 bg-stone-950 text-xs font-semibold text-amber-200 border border-stone-700 rounded px-2 py-1"
      >
        <option value="start">Start / Accept Quest</option>
        <option value="complete">Complete Quest</option>
        <option value="fail">Fail / Abandon Quest</option>
        <option value="flag">Add / Remove Quest Flag</option>
      </select>

      <select
        aria-label="Target quest"
        value={questId}
        onChange={(e) =>
          onChange({
            targetId: e.target.value,
            value: field === 'flag' ? effect.value : e.target.value,
          })
        }
        className="sm:col-span-5 bg-stone-950 text-xs text-white border border-stone-700 rounded px-2 py-1"
      >
        <option value="">Select Quest...</option>
        {questList.map((q) => (
          <option key={q.id} value={q.id}>
            {q.title} ({q.id})
          </option>
        ))}
      </select>

      {field === 'flag' ? (
        <div className="sm:col-span-3 flex gap-1">
          <select
            aria-label="Quest flag operation"
            value={effect.op === 'REMOVE' ? 'REMOVE' : 'PUSH'}
            onChange={(e) => onChange({ op: e.target.value as ActionOp })}
            className="bg-stone-950 text-[11px] font-mono text-sky-300 border border-stone-700 rounded px-1 py-1"
          >
            <option value="PUSH">+</option>
            <option value="REMOVE">−</option>
          </select>
          <input
            type="text"
            aria-label="Quest flag name"
            value={String(effect.value || '')}
            onChange={(e) => onChange({ value: e.target.value })}
            placeholder="flag_key"
            className="flex-1 min-w-0 bg-stone-950 text-xs font-mono text-white border border-stone-700 rounded px-1.5 py-1"
          />
        </div>
      ) : (
        <div className="sm:col-span-3 text-[11px] font-mono text-stone-400 px-1.5">
          {field === 'start' ? 'Activates quest' : field === 'complete' ? 'Marks completed' : 'Marks failed'}
        </div>
      )}
    </div>
  );
};

export interface CombatOutcomesSectionProps {
  outcome: ActionOutcome;
  onChange: (nextOutcome: ActionOutcome) => void;
  renderEffectList: (
    effects: ActionEffect[],
    onEffectsChange: (next: ActionEffect[]) => void,
    testIdPrefix: string
  ) => React.ReactNode;
  testIdPrefix?: string;
}

export const CombatOutcomesSection: React.FC<CombatOutcomesSectionProps> = ({
  outcome,
  onChange,
  renderEffectList,
  testIdPrefix = 'combat-outcomes',
}) => {
  const [activeTab, setActiveTab] = useState<'VICTORY' | 'DEFEAT' | 'FLEE'>('VICTORY');

  const isCombatTrigger =
    outcome.trigger === 'COMBAT' || outcome.trigger === 'SIEGE' || outcome.trigger === 'DEFEND';
  if (!isCombatTrigger) return null;

  const keyMap = {
    VICTORY: 'combatVictoryOutcome',
    DEFEAT: 'combatDefeatOutcome',
    FLEE: 'combatFleeOutcome',
  } as const;

  const branchKey = keyMap[activeTab];
  const branchOutcome: ActionOutcome = outcome[branchKey] || {};

  const updateBranch = (patch: Partial<ActionOutcome>) => {
    const merged: ActionOutcome = { ...branchOutcome, ...patch };
    onChange({
      ...outcome,
      [branchKey]: merged,
    });
  };

  const hasVictory = hasConfiguredOutcome(outcome.combatVictoryOutcome);
  const hasDefeat = hasConfiguredOutcome(outcome.combatDefeatOutcome);
  const hasFlee = hasConfiguredOutcome(outcome.combatFleeOutcome);

  return (
    <div
      data-testid={testIdPrefix}
      className="border border-red-900/60 bg-red-950/20 rounded-xl p-3 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-red-300">
          <Swords size={14} /> Combat Resolution Outcomes (Victory / Defeat / Flee)
        </div>
        <span className="text-[10px] text-stone-400">
          Runs full world, NPC, audio &amp; cinematic effects when this battle ends
        </span>
      </div>

      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          data-testid={`${testIdPrefix}-tab-victory`}
          onClick={() => setActiveTab('VICTORY')}
          className={`px-2.5 py-1 rounded text-[11px] font-bold uppercase border flex items-center gap-1.5 cursor-pointer transition-colors ${
            activeTab === 'VICTORY'
              ? 'bg-emerald-950/90 border-emerald-500 text-emerald-200'
              : 'bg-stone-950 border-stone-800 text-stone-400 hover:text-stone-200'
          }`}
        >
          <Trophy size={12} /> On Combat Victory
          {hasVictory && <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />}
        </button>

        <button
          type="button"
          data-testid={`${testIdPrefix}-tab-defeat`}
          onClick={() => setActiveTab('DEFEAT')}
          className={`px-2.5 py-1 rounded text-[11px] font-bold uppercase border flex items-center gap-1.5 cursor-pointer transition-colors ${
            activeTab === 'DEFEAT'
              ? 'bg-rose-950/90 border-rose-500 text-rose-200'
              : 'bg-stone-950 border-stone-800 text-stone-400 hover:text-stone-200'
          }`}
        >
          <Skull size={12} /> On Combat Defeat
          {hasDefeat && <span className="w-1.5 h-1.5 rounded-full bg-rose-400" />}
        </button>

        <button
          type="button"
          data-testid={`${testIdPrefix}-tab-flee`}
          onClick={() => setActiveTab('FLEE')}
          className={`px-2.5 py-1 rounded text-[11px] font-bold uppercase border flex items-center gap-1.5 cursor-pointer transition-colors ${
            activeTab === 'FLEE'
              ? 'bg-amber-950/90 border-amber-500 text-amber-200'
              : 'bg-stone-950 border-stone-800 text-stone-400 hover:text-stone-200'
          }`}
        >
          <Footprints size={12} /> On Combat Flee
          {hasFlee && <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />}
        </button>
      </div>

      <div className="bg-stone-950/80 border border-stone-800 rounded-lg p-3 space-y-2.5">
        {activeTab === 'DEFEAT' && (
          <div className="text-[11px] text-rose-200/80 bg-rose-950/30 border border-rose-900/40 rounded px-2.5 py-1.5">
            Tip: For scripted survival / capture on defeat, add a <strong>Hero HP → Set To 10</strong> effect (plus optional teleport or cinematic) to prevent Game Over and continue the story!
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <div>
            <label className="block text-[10px] uppercase font-bold text-stone-500 mb-1">
              {activeTab === 'VICTORY'
                ? 'Victory Log Message'
                : activeTab === 'DEFEAT'
                  ? 'Defeat Log Message'
                  : 'Flee Log Message'}
            </label>
            <input
              type="text"
              data-testid={`${testIdPrefix}-${activeTab.toLowerCase()}-log`}
              value={branchOutcome.log || ''}
              onChange={(e) => updateBranch({ log: e.target.value })}
              placeholder={
                activeTab === 'VICTORY'
                  ? 'e.g. You vanquish the tyrant and claim the citadel!'
                  : activeTab === 'DEFEAT'
                    ? 'e.g. You awaken chained inside the iron dungeon...'
                    : 'e.g. You slip away into the mist.'
              }
              className="w-full bg-stone-900 border border-stone-700 rounded px-2 py-1.5 text-xs text-white"
            />
          </div>
          <div>
            <label className="block text-[10px] uppercase font-bold text-amber-400/90 mb-1">
              Next-Encounter NPC Dialogues (Optional, 1 per line)
            </label>
            <textarea
              rows={1}
              value={(branchOutcome.nextDialogues || []).join('\n')}
              onChange={(e) => {
                const raw = e.target.value;
                updateBranch({ nextDialogues: raw.trim() ? raw.split('\n') : undefined });
              }}
              placeholder="Updates target NPC dialogue after battle..."
              className="w-full bg-stone-900 border border-stone-700 rounded px-2 py-1.5 text-xs text-stone-200 font-serif"
            />
          </div>
        </div>

        {renderEffectList(
          branchOutcome.effects || [],
          (nextEffects) => updateBranch({ effects: nextEffects }),
          `${testIdPrefix}-${activeTab.toLowerCase()}-effects`
        )}
      </div>
    </div>
  );
};
