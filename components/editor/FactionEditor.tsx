import React, { useEffect, useMemo, useState } from 'react';
import { Agent, FactionDefinition, WorldNode } from '../../types';
import { modService } from '../../services/modService';
import { getFactionStandingTier, resolveCanonicalFactionId } from '../../services/realmService';
import { useGame } from '../../context/GameContext';
import {
  ArrowLeft,
  CheckCircle2,
  MapPin,
  Plus,
  Save,
  Search,
  Shield,
  Trash2,
} from 'lucide-react';

interface FactionEditorProps {
  initialSelectedId?: string | null;
  onBack: () => void;
}

const ACCENT_PRESETS = [
  '#d9b664',
  '#46b978',
  '#5b95f9',
  '#a78bfa',
  '#34d399',
  '#e05252',
  '#f59e0b',
  '#ec4899',
];

const createBlankFaction = (): FactionDefinition => ({
  id: `FACTION_${Date.now().toString().slice(-4)}`,
  name: 'New Realm Faction',
  motto: 'Unity in purpose, strength in resolve.',
  description: 'Define this faction’s political agenda, territory goals, and diplomatic stance.',
  accentColor: '#d9b664',
  leaderAgentId: 'npc_elder_thorn',
  homeLocationId: 'crossroads',
  startingStanding: 0,
  rivalFactionIds: ['HORDE'],
});

export const FactionEditor: React.FC<FactionEditorProps> = ({
  initialSelectedId,
  onBack,
}) => {
  const { actions } = useGame();
  const [factions, setFactions] = useState<FactionDefinition[]>([]);
  const [worldNodes, setWorldNodes] = useState<Record<string, WorldNode>>({});
  const [agentsMap, setAgentsMap] = useState<Record<string, Agent>>({});
  const [selectedId, setSelectedId] = useState<string>('');
  const [formData, setFormData] = useState<FactionDefinition>(() => createBlankFaction());
  const [search, setSearch] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3000);
  };

  const loadAll = (selectTargetId?: string | null) => {
    const mods = modService.loadMods();
    const mergedFactions = modService.getMergedFactions(mods);
    setFactions(mergedFactions);
    setWorldNodes(modService.getMergedWorldNodes(mods));
    setAgentsMap(modService.getAllAgentsAndMobs(mods));

    if (selectTargetId === '__NEW__') {
      const fresh = createBlankFaction();
      setSelectedId(fresh.id);
      setFormData(fresh);
      setConfirmDelete(false);
      return;
    }

    const chosen =
      mergedFactions.find((f) => f.id === (selectTargetId || selectedId)) || mergedFactions[0];
    if (chosen) {
      setSelectedId(chosen.id);
      setFormData(JSON.parse(JSON.stringify(chosen)));
    } else {
      const fresh = createBlankFaction();
      setSelectedId(fresh.id);
      setFormData(fresh);
    }
    setConfirmDelete(false);
  };

  useEffect(() => {
    loadAll(initialSelectedId);
  }, [initialSelectedId]);

  const handleSelect = (faction: FactionDefinition) => {
    setSelectedId(faction.id);
    setFormData(JSON.parse(JSON.stringify(faction)));
    setConfirmDelete(false);
  };

  const handleCreateNew = () => {
    const fresh = createBlankFaction();
    setSelectedId(fresh.id);
    setFormData(fresh);
    setConfirmDelete(false);
    showToast('New faction draft ready — customize and click Save Faction.');
  };

  const handleSave = () => {
    const cleanId = formData.id.trim().toUpperCase();
    if (!cleanId || !formData.name.trim()) {
      showToast('Faction ID and Name are required.');
      return;
    }
    const normalized: FactionDefinition = {
      ...formData,
      id: cleanId,
      name: formData.name.trim(),
      motto: formData.motto.trim() || 'Ever steadfast.',
      startingStanding: Math.max(-100, Math.min(100, Math.round(formData.startingStanding || 0))),
      rivalFactionIds: (formData.rivalFactionIds || []).filter((id) => id !== cleanId),
    };
    modService.upsertFaction(normalized);
    actions.reloadMods();
    loadAll(normalized.id);
    showToast(`Saved faction "${normalized.name}" (${normalized.id}).`);
  };

  const handleDelete = () => {
    modService.deleteFaction(formData.id);
    actions.reloadMods();
    loadAll(null);
    showToast(`Removed faction "${formData.name}".`);
  };

  const toggleRival = (rivalId: string) => {
    setFormData((prev) => {
      const current = prev.rivalFactionIds || [];
      const next = current.includes(rivalId)
        ? current.filter((id) => id !== rivalId)
        : [...current, rivalId];
      return { ...prev, rivalFactionIds: next };
    });
  };

  const filteredFactions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return factions.filter(
      (f) =>
        !q ||
        f.name.toLowerCase().includes(q) ||
        f.id.toLowerCase().includes(q) ||
        f.motto.toLowerCase().includes(q)
    );
  }, [factions, search]);

  const controlledLocations = useMemo(() => {
    const knownIds = factions.map((f) => f.id);
    const targetId = formData.id.trim().toUpperCase();
    return (Object.values(worldNodes) as WorldNode[]).filter(
      (n) => resolveCanonicalFactionId(n.controllingFaction, knownIds) === targetId
    );
  }, [worldNodes, factions, formData.id]);

  const npcList = useMemo(
    () => (Object.values(agentsMap) as Agent[]).filter((a) => a.id !== 'player'),
    [agentsMap]
  );

  const standingTier = getFactionStandingTier(formData.startingStanding || 0);

  return (
    <div
      data-testid="faction-editor"
      className="flex flex-col h-full bg-[#0b0d0e] text-stone-200 overflow-hidden"
    >
      {/* Top Bar */}
      <div className="px-4 py-3 border-b border-white/10 bg-[#111316] flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-1.5 text-stone-300 hover:text-white bg-[#16191e] hover:bg-[#1e2229] px-3 py-1.5 rounded-lg border border-white/10 text-xs font-medium cursor-pointer transition-colors whitespace-nowrap"
          >
            <ArrowLeft size={14} /> Dashboard
          </button>
          <div>
            <h1 className="text-base md:text-lg font-serif font-semibold text-[#f3efe7] flex items-center gap-2">
              <Shield size={17} className="text-[#d9b664]" />
              <span>Faction &amp; Diplomacy Editor</span>
            </h1>
            <p className="text-[11px] text-stone-400">
              Define realm powers, starting standings, rivalries, envoys, and home strongholds
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {toast && (
            <div className="flex items-center gap-1.5 bg-emerald-950/90 border border-emerald-500/40 text-emerald-300 px-3 py-1.5 rounded-lg text-xs">
              <CheckCircle2 size={14} />
              <span>{toast}</span>
            </div>
          )}

          <button
            type="button"
            data-testid="faction-editor-create-btn"
            onClick={handleCreateNew}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#16191e] hover:bg-[#1e2229] text-[#d9b664] border border-[#d9b664]/40 text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap"
          >
            <Plus size={14} /> New Faction
          </button>

          {factions.some((f) => f.id === formData.id) &&
            (!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-950/50 hover:bg-rose-900/70 text-rose-300 border border-rose-500/30 text-xs font-medium cursor-pointer transition-colors whitespace-nowrap"
              >
                <Trash2 size={13} /> Delete
              </button>
            ) : (
              <div className="flex items-center gap-1.5 bg-rose-950/80 border border-rose-500/50 px-2.5 py-1 rounded-lg text-xs">
                <span className="text-rose-200">Delete?</span>
                <button
                  type="button"
                  onClick={handleDelete}
                  className="px-2 py-0.5 rounded bg-rose-600 hover:bg-rose-500 text-white font-semibold cursor-pointer"
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="px-2 py-0.5 rounded bg-[#16191e] text-stone-300 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            ))}

          <button
            type="button"
            data-testid="faction-editor-save-btn"
            onClick={handleSave}
            className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#d9b664] hover:bg-[#e5c77e] text-[#0b0d0e] font-semibold text-xs cursor-pointer transition-colors whitespace-nowrap"
          >
            <Save size={14} /> Save Faction
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 flex flex-col md:flex-row min-h-0 overflow-hidden">
        {/* Left List */}
        <div className="w-full md:w-72 border-b md:border-b-0 md:border-r border-white/10 bg-[#111316]/70 flex flex-col shrink-0 max-h-60 md:max-h-none">
          <div className="p-3 border-b border-white/8">
            <div className="relative">
              <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-stone-500" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search factions..."
                className="w-full bg-[#0b0d0e] border border-white/10 focus:border-[#d9b664] rounded-lg pl-7 pr-2.5 py-1.5 text-xs text-stone-100 outline-none"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
            {filteredFactions.map((f) => {
              const isSelected = f.id === formData.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  data-testid={`faction-item-${f.id}`}
                  onClick={() => handleSelect(f)}
                  className={`w-full text-left p-2.5 rounded-xl border transition-colors cursor-pointer flex items-center gap-2.5 ${
                    isSelected
                      ? 'bg-[#1a1d24] border-[#d9b664]/70 text-white'
                      : 'bg-[#111316]/60 border-white/5 text-stone-300 hover:bg-[#16191e]'
                  }`}
                >
                  <span
                    className="w-3 h-3 rounded-full shrink-0"
                    style={{ backgroundColor: f.accentColor }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="font-serif font-semibold text-xs truncate">{f.name}</div>
                    <div className="text-[10px] font-mono text-stone-500 tabular-nums">
                      {f.id} · Start {f.startingStanding > 0 ? `+${f.startingStanding}` : f.startingStanding}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Form */}
        <div className="flex-1 overflow-y-auto p-4 md:p-6">
          <div className="max-w-3xl space-y-5">
            <div className="bg-[#111316] border border-white/10 rounded-xl p-4 space-y-4">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[#d9b664]">
                Faction Identity
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[10px] font-semibold uppercase text-stone-400 mb-1">
                    Faction Key (UPPERCASE)
                  </label>
                  <input
                    type="text"
                    data-testid="faction-id-input"
                    value={formData.id}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, id: e.target.value.toUpperCase() }))
                    }
                    className="w-full bg-[#0b0d0e] border border-white/10 focus:border-[#d9b664] rounded-lg px-3 py-1.5 text-xs font-mono text-[#d9b664] outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[10px] font-semibold uppercase text-stone-400 mb-1">
                    Faction Display Name
                  </label>
                  <input
                    type="text"
                    data-testid="faction-name-input"
                    value={formData.name}
                    onChange={(e) => setFormData((prev) => ({ ...prev, name: e.target.value }))}
                    className="w-full bg-[#0b0d0e] border border-white/10 focus:border-[#d9b664] rounded-lg px-3 py-1.5 text-sm font-serif font-semibold text-white outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-semibold uppercase text-stone-400 mb-1">
                  Faction Motto
                </label>
                <input
                  type="text"
                  value={formData.motto}
                  onChange={(e) => setFormData((prev) => ({ ...prev, motto: e.target.value }))}
                  className="w-full bg-[#0b0d0e] border border-white/10 rounded-lg px-3 py-1.5 text-xs italic text-stone-200"
                />
              </div>

              <div>
                <label className="block text-[10px] font-semibold uppercase text-stone-400 mb-1">
                  Lore &amp; Political Agenda
                </label>
                <textarea
                  rows={3}
                  value={formData.description}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, description: e.target.value }))
                  }
                  className="w-full bg-[#0b0d0e] border border-white/10 rounded-lg p-2.5 text-xs text-stone-200"
                />
              </div>

              {/* Accent Swatches */}
              <div>
                <label className="block text-[10px] font-semibold uppercase text-stone-400 mb-1.5">
                  Banner Accent Color
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  {ACCENT_PRESETS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setFormData((prev) => ({ ...prev, accentColor: hex }))}
                      className={`w-7 h-7 rounded-lg border-2 cursor-pointer transition-transform ${
                        formData.accentColor === hex
                          ? 'border-white scale-110'
                          : 'border-white/10 hover:scale-105'
                      }`}
                      style={{ backgroundColor: hex }}
                      aria-label={`Select accent ${hex}`}
                    />
                  ))}
                  <input
                    type="text"
                    value={formData.accentColor}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, accentColor: e.target.value }))
                    }
                    className="w-24 bg-[#0b0d0e] border border-white/10 rounded-lg px-2 py-1 text-xs font-mono text-stone-300"
                  />
                </div>
              </div>
            </div>

            {/* Diplomacy & Strongholds */}
            <div className="bg-[#111316] border border-white/10 rounded-xl p-4 space-y-4">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[#d9b664]">
                Standing, Leadership &amp; Rivalries
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-semibold uppercase text-stone-400 mb-1">
                    Primary Envoy / Leader
                  </label>
                  <select
                    value={formData.leaderAgentId || ''}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        leaderAgentId: e.target.value || undefined,
                      }))
                    }
                    className="w-full bg-[#0b0d0e] border border-white/10 rounded-lg px-3 py-2 text-xs text-white"
                  >
                    <option value="">None Assigned</option>
                    {npcList.map((ag) => (
                      <option key={ag.id} value={ag.id}>
                        {ag.name} ({ag.id})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-semibold uppercase text-stone-400 mb-1">
                    Home Stronghold
                  </label>
                  <select
                    value={formData.homeLocationId || ''}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        homeLocationId: e.target.value || undefined,
                      }))
                    }
                    className="w-full bg-[#0b0d0e] border border-white/10 rounded-lg px-3 py-2 text-xs text-white"
                  >
                    <option value="">None Assigned</option>
                    {(Object.values(worldNodes) as WorldNode[]).map((loc) => (
                      <option key={loc.id} value={loc.id}>
                        {loc.name} ({loc.id})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Starting Standing Slider */}
              <div className="p-3 rounded-xl bg-[#0b0d0e] border border-white/8 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-stone-300">Starting Player Standing</span>
                  <span className="font-mono font-bold text-[#d9b664] tabular-nums">
                    {formData.startingStanding > 0
                      ? `+${formData.startingStanding}`
                      : formData.startingStanding}{' '}
                    · {standingTier}
                  </span>
                </div>
                <input
                  type="range"
                  min={-100}
                  max={100}
                  step={5}
                  value={formData.startingStanding}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      startingStanding: Number(e.target.value) || 0,
                    }))
                  }
                  className="w-full accent-[#d9b664]"
                />
                <div className="flex justify-between text-[10px] font-mono text-stone-500">
                  <span>-100 Hostile</span>
                  <span>0 Neutral</span>
                  <span>+100 Allied</span>
                </div>
              </div>

              {/* Rivals */}
              <div>
                <label className="block text-[10px] font-semibold uppercase text-stone-400 mb-1.5">
                  Rival Factions (Gaining Standing Here Slightly Reduces Rival Standing)
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {factions
                    .filter((f) => f.id !== formData.id)
                    .map((other) => {
                      const isRival = (formData.rivalFactionIds || []).includes(other.id);
                      return (
                        <button
                          key={other.id}
                          type="button"
                          onClick={() => toggleRival(other.id)}
                          className={`p-2 rounded-lg border text-left text-xs transition-colors cursor-pointer flex items-center gap-2 ${
                            isRival
                              ? 'bg-rose-950/35 border-rose-500/60 text-rose-200'
                              : 'bg-[#0b0d0e] border-white/8 text-stone-400 hover:border-white/20'
                          }`}
                        >
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: other.accentColor }}
                          />
                          <span className="truncate">{other.name}</span>
                        </button>
                      );
                    })}
                </div>
              </div>

              {/* Controlled Territories Live Readout */}
              <div className="pt-2 border-t border-white/8">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-stone-500 mb-1.5 flex items-center gap-1.5">
                  <MapPin size={12} className="text-[#d9b664]" />
                  <span>Controlled World Territories ({controlledLocations.length})</span>
                </div>
                {controlledLocations.length === 0 ? (
                  <p className="text-xs text-stone-500">
                    No locations currently assign <span className="font-mono">{formData.id}</span> as their controlling faction. Edit regions in Locations &amp; Decks to assign territory.
                  </p>
                ) : (
                  <p className="text-xs text-stone-300 font-mono">
                    {controlledLocations.map((n) => `${n.name} (${n.stability}% stab)`).join(' · ')}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
