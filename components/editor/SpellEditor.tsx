import React, { useState, useEffect, useMemo } from 'react';
import { Spell, VFXType, CharacterStats, StatusEffectType } from '../../types';
import { ElementSelector } from './shared/ElementSelector';
import {
  Save,
  ArrowLeft,
  Wand2,
  Play,
  Flame,
  Heart,
  Zap,
  Coins,
  Clock,
  Activity,
  Users,
  User,
  Shield,
  Sword,
  Footprints,
  Brain,
  Eye,
  Crown,
  Sparkles,
  Minus,
  Plus,
  Smile,
  Trash2,
  Search,
  CheckCircle2
} from 'lucide-react';
import { useGame } from '../../context/GameContext';
import { VFXLayer } from '../VFXLayer';
import { modService } from '../../services/modService';
import { getVfxProfile } from '../../services/vfxService';

interface SpellEditorProps {
  onBack: () => void;
  initialSelectedId?: string | null;
}

const VFX_OPTIONS: VFXType[] = [
  'fire',
  'scorch',
  'meteor',
  'divine_fire',
  'frost_ray',
  'ice',
  'cold',
  'blizzard',
  'lightning',
  'chain_lightning',
  'force',
  'mage_armor',
  'teleport',
  'clairvoyance',
  'invisibility',
  'slow',
  'charm',
  'psychic',
  'silence',
  'heal',
  'buff',
  'shield',
  'blood_lance',
  'blood',
  'crimson_pact',
  'hemorrhage',
  'drain',
  'necrotic',
  'hex',
  'bane',
  'blind',
  'poison',
  'acid',
  'entangle',
  'stone',
  'strength',
  'speed',
  'frenzy'
];

const SPECIAL_EFFECTS = ['invisibility', 'charm', 'stun', 'root', 'silence', 'blind', 'regen', 'burn'];
const DIE_TYPES = ['d4', 'd6', 'd8', 'd10', 'd12', 'd20'];

const STAT_CONFIG: Record<string, { icon: React.ReactNode; label: string; color: string }> = {
  mana: { icon: <Zap size={14} />, label: 'Mana', color: 'text-blue-400 border-blue-500/50' },
  hp: { icon: <Heart size={14} />, label: 'Health', color: 'text-red-400 border-red-500/50' },
  stamina: { icon: <Activity size={14} />, label: 'Stamina', color: 'text-yellow-500 border-yellow-500/50' },
  gold: { icon: <Coins size={14} />, label: 'Gold', color: 'text-amber-400 border-amber-500/50' },
  xp: { icon: <Sparkles size={14} />, label: 'XP', color: 'text-purple-400 border-purple-500/50' },
  ac: { icon: <Shield size={14} />, label: 'AC', color: 'text-slate-300 border-slate-500/50' },
  str: { icon: <Sword size={14} />, label: 'STR', color: 'text-orange-400 border-orange-500/50' },
  dex: { icon: <Footprints size={14} />, label: 'DEX', color: 'text-green-400 border-green-500/50' },
  con: { icon: <Heart size={14} />, label: 'CON', color: 'text-red-600 border-red-700/50' },
  int: { icon: <Brain size={14} />, label: 'INT', color: 'text-blue-600 border-blue-700/50' },
  wis: { icon: <Eye size={14} />, label: 'WIS', color: 'text-cyan-400 border-cyan-500/50' },
  cha: { icon: <Crown size={14} />, label: 'CHA', color: 'text-pink-400 border-pink-500/50' }
};

const COST_KEYS = ['mana', 'hp', 'stamina', 'gold', 'xp'];
const EFFECT_KEYS = ['hp', 'mana', 'stamina', 'ac', 'str', 'dex', 'con', 'int', 'wis', 'cha'];

interface SpellStatGridProps {
  type: 'costs' | 'effects';
  keys: string[];
  data: Partial<CharacterStats>;
  onAdjust: (target: 'costs' | 'effects', key: keyof CharacterStats, delta: number) => void;
}

const StatGrid: React.FC<SpellStatGridProps> = ({ type, keys, data, onAdjust }) => (
  <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
    {keys.map(key => {
      const conf = STAT_CONFIG[key] || {
        icon: <Activity size={14} />,
        label: key,
        color: 'text-gray-400'
      };
      // @ts-ignore
      const val = data[key] || 0;
      const isActive = val !== 0;

      return (
        <div
          key={key}
          className={`relative flex items-center justify-between p-2 rounded-lg border transition-all ${
            isActive
              ? `bg-slate-900 border-opacity-100 ${conf.color}`
              : 'bg-slate-950 border-slate-800 border-dashed opacity-60 hover:opacity-100'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            {conf.icon}
            <span className="text-[10px] font-bold uppercase tracking-wide">{conf.label}</span>
          </div>

          <div className="flex items-center gap-1">
            {isActive && (
              <button
                type="button"
                onClick={() => onAdjust(type, key as keyof CharacterStats, -1)}
                className="p-1 hover:bg-white/10 rounded"
              >
                <Minus size={10} />
              </button>
            )}
            <span
              className={`text-sm font-mono font-bold w-6 text-center ${
                val < 0 ? 'text-red-400' : 'text-white'
              }`}
            >
              {isActive ? val : '-'}
            </span>
            <button
              type="button"
              onClick={() => onAdjust(type, key as keyof CharacterStats, 1)}
              className="p-1 hover:bg-white/10 rounded"
            >
              <Plus size={10} />
            </button>
          </div>
        </div>
      );
    })}
  </div>
);

const createBlankSpell = (): Spell => ({
  id: `spell_${Date.now()}`,
  name: 'New Arcane Spell',
  description: 'Channels raw arcane energy.',
  icon: '✨',
  costs: { mana: 5 },
  targetType: 'single',
  damage: '1d8',
  damageType: 'force',
  vfx: 'force',
  duration: 0,
  effects: {},
  status: []
});

export const SpellEditor: React.FC<SpellEditorProps> = ({ onBack, initialSelectedId }) => {
  const { state, actions } = useGame();
  const [spellsMap, setSpellsMap] = useState<Record<string, Spell>>({});
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [spell, setSpell] = useState<Spell>(createBlankSpell());
  const [diceCount, setDiceCount] = useState(1);
  const [diceFace, setDiceFace] = useState('d8');
  const [diceMod, setDiceMod] = useState(0);
  const [hasDamage, setHasDamage] = useState(true);

  const showToast = (msg: string) => {
    setStatusMsg(msg);
    setTimeout(() => {
      setStatusMsg(prev => (prev === msg ? null : prev));
    }, 3000);
  };

  const syncSpellIntoForm = (loaded: Spell) => {
    const copy: Spell = JSON.parse(JSON.stringify(loaded));
    if (!copy.costs) copy.costs = {};
    if (!copy.effects) copy.effects = {};
    if (!copy.status) copy.status = [];
    setSpell(copy);

    if (copy.damage) {
      setHasDamage(true);
      const parts = copy.damage.split('d');
      if (parts.length === 2) {
        setDiceCount(parseInt(parts[0]) || 1);
        const rest = parts[1].split('+');
        setDiceFace('d' + (parseInt(rest[0]) || 6));
        setDiceMod(rest.length > 1 ? parseInt(rest[1]) || 0 : 0);
      }
    } else {
      setHasDamage(false);
    }
  };

  const loadData = (selectId?: string | null) => {
    const mods = modService.loadMods();
    const allSpells = modService.getMergedSpells(mods);
    setSpellsMap(allSpells);

    if (selectId === '__NEW__') {
      const blank = createBlankSpell();
      setSelectedId(blank.id);
      syncSpellIntoForm(blank);
      return;
    }

    const targetId =
      selectId && allSpells[selectId] ? selectId : Object.keys(allSpells)[0] || null;
    if (targetId && allSpells[targetId]) {
      setSelectedId(targetId);
      syncSpellIntoForm(allSpells[targetId]);
    }
  };

  useEffect(() => {
    loadData(initialSelectedId);
  }, [initialSelectedId]);

  useEffect(() => {
    if (hasDamage) {
      const modStr = diceMod > 0 ? `+${diceMod}` : '';
      const diceStr = `${diceCount}${diceFace}${modStr}`;
      if (spell.damage !== diceStr) {
        setSpell(prev => ({ ...prev, damage: diceStr }));
      }
    } else if (spell.damage) {
      setSpell(prev => {
        const copy = { ...prev };
        delete copy.damage;
        return copy;
      });
    }
  }, [diceCount, diceFace, diceMod, hasDamage]);

  const handleSave = () => {
    if (!spell.id.trim() || !spell.name.trim()) {
      showToast('Both Spell ID and Name are required.');
      return;
    }
    const cleanSpell: Spell = {
      ...spell,
      id: spell.id.trim(),
      name: spell.name.trim()
    };
    if (cleanSpell.effects && Object.keys(cleanSpell.effects).length === 0) delete cleanSpell.effects;
    if (cleanSpell.status && cleanSpell.status.length === 0) delete cleanSpell.status;

    modService.upsertSpell(cleanSpell);
    actions.reloadMods();
    loadData(cleanSpell.id);
    showToast(`Saved spell "${cleanSpell.name}" (${cleanSpell.id})`);
  };

  const handleDelete = (idToDelete: string) => {
    const removedName = spellsMap[idToDelete]?.name || idToDelete;
    modService.deleteSpell(idToDelete);
    actions.reloadMods();
    loadData(null);
    showToast(`Removed spell "${removedName}"`);
  };

  const handleCreateNew = () => {
    const blank = createBlankSpell();
    setSelectedId(blank.id);
    syncSpellIntoForm(blank);
    showToast('Creating new spell — configure and click Scribe.');
  };

  const updateMapValue = (
    target: 'costs' | 'effects',
    key: keyof CharacterStats,
    delta: number
  ) => {
    setSpell(prev => {
      const map = prev[target] ? { ...prev[target] } : {};
      // @ts-ignore
      const current = (map[key] as number) || 0;
      const next = current + delta;

      if (target === 'costs' && next <= 0) {
        // @ts-ignore
        delete map[key];
      } else if (next === 0) {
        // @ts-ignore
        delete map[key];
      } else {
        // @ts-ignore
        map[key] = next;
      }
      return { ...prev, [target]: map };
    });
  };

  const toggleStatus = (status: string) => {
    const current = spell.status || [];
    if (current.includes(status as StatusEffectType)) {
      setSpell({ ...spell, status: current.filter(s => s !== status) });
    } else {
      setSpell({ ...spell, status: [...current, status as StatusEffectType] });
    }
  };

  const filteredSpells = useMemo(() => {
    return (Object.values(spellsMap) as Spell[]).filter(
      s =>
        s.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        s.id.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [spellsMap, searchTerm]);

  return (
    <div className="flex flex-col h-full bg-slate-950 text-slate-200 overflow-hidden relative">
      <div className="absolute inset-0 pointer-events-none z-[100]">
        <VFXLayer
          effect={state.currentVfx}
          hpPercentage={100}
          onEffectComplete={() => actions.setCurrentVfx(null)}
        />
      </div>

      {/* Header */}
      <div className="p-3 md:p-4 border-b border-slate-800 bg-slate-900 flex flex-wrap justify-between items-center gap-2 shadow-lg z-10 shrink-0">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-1.5 text-slate-400 hover:text-white bg-slate-800 px-3 py-1.5 rounded-lg border border-slate-700 text-xs font-bold uppercase transition-colors"
          >
            <ArrowLeft size={16} /> Back
          </button>
          <h2 className="text-base md:text-lg font-serif font-bold text-blue-400 tracking-widest uppercase flex items-center gap-2">
            <Wand2 size={18} /> Spell Grimoire Manager
          </h2>
        </div>

        <div className="flex items-center gap-2">
          {statusMsg && (
            <div className="flex items-center gap-1.5 bg-emerald-950/90 border border-emerald-700 text-emerald-300 px-3 py-1.5 rounded-lg text-xs font-medium">
              <CheckCircle2 size={14} />
              <span>{statusMsg}</span>
            </div>
          )}
          <button
            type="button"
            onClick={handleCreateNew}
            className="bg-slate-800 hover:bg-slate-700 text-blue-300 border border-blue-700/50 px-3 py-1.5 rounded-lg flex items-center gap-1.5 font-bold text-xs uppercase tracking-wider"
          >
            <Plus size={15} /> New Spell
          </button>
          {spellsMap[spell.id] && (
            <button
              type="button"
              onClick={() => handleDelete(spell.id)}
              className="bg-red-950/70 hover:bg-red-900 text-red-300 border border-red-800/70 px-3 py-1.5 rounded-lg flex items-center gap-1.5 font-bold text-xs uppercase tracking-wider"
            >
              <Trash2 size={15} /> Remove
            </button>
          )}
          <button
            type="button"
            onClick={handleSave}
            className="bg-blue-600 hover:bg-blue-500 text-white px-4 py-1.5 rounded-lg flex items-center gap-1.5 font-bold text-xs uppercase tracking-wider shadow-lg transition-all"
          >
            <Save size={15} /> Scribe Spell
          </button>
        </div>
      </div>

      <div className="flex-1 flex overflow-hidden">
        {/* LEFT SIDEBAR: EXISTING SPELLS */}
        <div className="w-64 md:w-72 bg-slate-900 border-r border-slate-800 flex flex-col shrink-0 overflow-hidden">
          <div className="p-3 border-b border-slate-800 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Existing Spells ({filteredSpells.length})
              </span>
              <button
                type="button"
                onClick={handleCreateNew}
                className="text-[11px] font-bold text-blue-400 hover:underline flex items-center gap-1"
              >
                <Plus size={12} /> Add New
              </button>
            </div>
            <div className="relative">
              <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                placeholder="Search spells..."
                className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-7 pr-2 py-1.5 text-xs text-white outline-none focus:border-blue-500"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-2 space-y-1">
            {filteredSpells.map(entry => {
              const isSelected = selectedId === entry.id || spell.id === entry.id;
              return (
                <div
                  key={entry.id}
                  onClick={() => {
                    setSelectedId(entry.id);
                    syncSpellIntoForm(entry);
                  }}
                  className={`group flex items-center justify-between p-2.5 rounded-lg cursor-pointer transition-all border ${
                    isSelected
                      ? 'bg-slate-800 border-blue-500/60 text-white shadow'
                      : 'border-transparent text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="text-xl shrink-0">{entry.icon}</span>
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">{entry.name}</div>
                      <div className="text-[10px] text-slate-500 font-mono truncate">
                        {entry.id}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={e => {
                      e.stopPropagation();
                      handleDelete(entry.id);
                    }}
                    className="opacity-70 group-hover:opacity-100 p-1 text-slate-500 hover:text-red-400"
                    title="Delete spell"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* RIGHT: FORM */}
        <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-6 pb-20">
          {/* SECTION 1: IDENTITY */}
          <div className="grid grid-cols-1 md:grid-cols-[120px_1fr] gap-6 bg-slate-900/50 p-4 rounded-xl border border-slate-800">
            <div className="flex flex-col gap-2 items-center">
              <label className="text-[10px] font-bold text-slate-500 uppercase">Icon</label>
              <div className="relative w-28 h-28 rounded-full border-2 border-slate-700 bg-slate-900 flex items-center justify-center overflow-hidden group shadow-lg hover:border-blue-400 transition-all">
                <input
                  type="text"
                  value={spell.icon}
                  onChange={e => setSpell({ ...spell, icon: e.target.value })}
                  className="w-full h-full bg-transparent text-center text-5xl focus:outline-none"
                  maxLength={5}
                  placeholder="✨"
                />
                <div className="absolute bottom-2 opacity-50 group-hover:opacity-100 transition-opacity pointer-events-none">
                  <Smile size={14} className="text-slate-500" />
                </div>
              </div>
            </div>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-1">
                    Spell ID
                  </label>
                  <input
                    type="text"
                    value={spell.id}
                    onChange={e => setSpell({ ...spell, id: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-700 rounded p-2 text-sm font-mono text-slate-300 focus:border-blue-500 outline-none"
                    placeholder="spell_fireball"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-1">
                    Name
                  </label>
                  <input
                    type="text"
                    value={spell.name}
                    onChange={e => setSpell({ ...spell, name: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-700 rounded p-2 text-sm font-bold text-white focus:border-blue-500 outline-none"
                    placeholder="Fireball"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">
                  Scope
                </label>
                <div className="flex gap-1 bg-slate-900 p-1 rounded border border-slate-700">
                  {['single', 'aoe', 'self'].map(t => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setSpell({ ...spell, targetType: t as any })}
                      className={`flex-1 py-1 rounded text-[10px] font-bold uppercase flex items-center justify-center gap-1 transition-all ${
                        spell.targetType === t
                          ? 'bg-slate-700 text-white shadow'
                          : 'text-slate-500'
                      }`}
                    >
                      {t === 'aoe' ? <Users size={12} /> : <User size={12} />} {t}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">
                  Description
                </label>
                <textarea
                  value={spell.description}
                  onChange={e => setSpell({ ...spell, description: e.target.value })}
                  className="w-full bg-slate-900 border border-slate-700 rounded p-2 text-sm text-slate-400 h-14 resize-none focus:border-blue-500 outline-none"
                />
              </div>
            </div>
          </div>

          {/* SECTION 2: COSTS */}
          <div className="bg-slate-900/50 border border-slate-800 rounded-xl p-4">
            <div className="flex items-center gap-2 mb-4 border-b border-slate-800 pb-2">
              <Coins size={16} className="text-yellow-500" />
              <h4 className="text-xs font-bold text-yellow-500 uppercase tracking-wider">
                Casting Costs
              </h4>
            </div>
            <StatGrid type="costs" keys={COST_KEYS} data={spell.costs} onAdjust={updateMapValue} />
          </div>

          {/* SECTION 3: OUTCOME */}
          <div className="bg-slate-900/50 border border-slate-800 rounded-xl p-4">
            <div className="flex items-center justify-between mb-4 border-b border-slate-800 pb-2">
              <div className="flex items-center gap-2">
                <Sparkles size={16} className="text-purple-400" />
                <h4 className="text-xs font-bold text-purple-400 uppercase tracking-wider">
                  Spell Effects
                </h4>
              </div>
              <div className="flex items-center gap-2 bg-slate-950 px-2 py-1 rounded border border-slate-800">
                <Clock
                  size={12}
                  className={spell.duration > 0 ? 'text-purple-400' : 'text-slate-500'}
                />
                <span className="text-[10px] uppercase font-bold text-slate-400 mr-1">
                  Duration:
                </span>
                <button
                  type="button"
                  onClick={() => setSpell(p => ({ ...p, duration: Math.max(0, p.duration - 1) }))}
                  className="p-0.5 hover:bg-white/10 rounded"
                >
                  <Minus size={10} />
                </button>
                <span className="text-xs font-mono font-bold w-4 text-center">
                  {spell.duration}
                </span>
                <button
                  type="button"
                  onClick={() => setSpell(p => ({ ...p, duration: p.duration + 1 }))}
                  className="p-0.5 hover:bg-white/10 rounded"
                >
                  <Plus size={10} />
                </button>
                <span
                  className={`text-[9px] font-bold uppercase ml-2 ${
                    spell.duration === 0 ? 'text-green-400' : 'text-purple-400'
                  }`}
                >
                  {spell.duration === 0 ? 'Instant' : 'Turns'}
                </span>
              </div>
            </div>

            <StatGrid type="effects" keys={EFFECT_KEYS} data={spell.effects || {}} onAdjust={updateMapValue} />

            <div className="mt-4 pt-4 border-t border-slate-800">
              <label className="block text-[10px] font-bold text-slate-500 uppercase mb-2">
                Status Conditions
              </label>
              <div className="flex flex-wrap gap-2">
                {SPECIAL_EFFECTS.map(status => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => toggleStatus(status)}
                    className={`px-3 py-1 rounded text-[10px] font-bold uppercase border transition-all ${
                      spell.status?.includes(status as any)
                        ? 'bg-purple-900/30 border-purple-500 text-purple-200'
                        : 'bg-slate-950 border-slate-800 text-slate-500 hover:border-slate-600'
                    }`}
                  >
                    {status}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* SECTION 4: DAMAGE FORMULA */}
          <div className="bg-slate-900/50 border border-slate-800 rounded-xl p-4">
            <div className="flex items-center gap-2 mb-4 border-b border-slate-800 pb-2">
              <Flame size={16} className="text-red-400" />
              <h4 className="text-xs font-bold text-red-400 uppercase tracking-wider">
                Destruction
              </h4>
              <label className="ml-auto flex items-center gap-2 cursor-pointer">
                <span className="text-[10px] font-bold uppercase text-slate-500">Deals Damage</span>
                <input
                  type="checkbox"
                  checked={hasDamage}
                  onChange={e => setHasDamage(e.target.checked)}
                  className="w-4 h-4 rounded bg-slate-800 border-slate-600"
                />
              </label>
            </div>

            {hasDamage && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-2">
                    Formula
                  </label>
                  <div className="flex items-center gap-2 bg-slate-950 border border-slate-700 rounded p-2">
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={diceCount}
                      onChange={e => setDiceCount(Math.max(1, parseInt(e.target.value) || 1))}
                      className="w-12 bg-transparent text-center font-bold text-white outline-none border-r border-slate-700 pr-2"
                    />
                    <select
                      value={diceFace}
                      onChange={e => setDiceFace(e.target.value)}
                      className="bg-transparent text-slate-300 font-bold outline-none text-center"
                    >
                      {DIE_TYPES.map(d => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                    <span className="text-slate-500 font-bold">+</span>
                    <input
                      type="number"
                      value={diceMod}
                      onChange={e => setDiceMod(parseInt(e.target.value) || 0)}
                      className="w-12 bg-transparent text-center font-bold text-blue-400 outline-none border-l border-slate-700 pl-2"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-2">
                    Type
                  </label>
                  <ElementSelector
                    value={spell.damageType}
                    onChange={t => setSpell({ ...spell, damageType: t })}
                  />
                </div>
              </div>
            )}
          </div>

          {/* VISUALS */}
          {(() => {
            const vfxProfile = getVfxProfile(spell.vfx || 'force');
            return (
              <div className="p-4 bg-slate-900/50 rounded-xl border border-slate-800 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <Sparkles size={16} style={{ color: vfxProfile.primaryColor }} />
                    <span className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                      Spell Visual Choreography
                    </span>
                    <span
                      className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-widest border"
                      style={{
                        color: vfxProfile.primaryColor,
                        borderColor: vfxProfile.primaryColor,
                        backgroundColor: vfxProfile.glowColor
                      }}
                    >
                      {vfxProfile.school}
                    </span>
                    <span className="text-[10px] font-mono text-slate-500">
                      {vfxProfile.durationMs}ms
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1 pr-1">
                      <span
                        className="w-3 h-3 rounded-full border border-white/20"
                        style={{ backgroundColor: vfxProfile.primaryColor }}
                        title={`Primary: ${vfxProfile.primaryColor}`}
                      />
                      <span
                        className="w-3 h-3 rounded-full border border-white/20"
                        style={{ backgroundColor: vfxProfile.secondaryColor }}
                        title={`Secondary: ${vfxProfile.secondaryColor}`}
                      />
                      <span
                        className="w-3 h-3 rounded-full border border-white/20"
                        style={{ backgroundColor: vfxProfile.accentColor }}
                        title={`Accent: ${vfxProfile.accentColor}`}
                      />
                    </div>
                    <select
                      aria-label="Spell Visual Effect"
                      value={spell.vfx || 'force'}
                      onChange={e => setSpell({ ...spell, vfx: e.target.value as VFXType })}
                      className="bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-bold text-slate-200 outline-none"
                    >
                      {VFX_OPTIONS.map(v => {
                        const prof = getVfxProfile(v);
                        return (
                          <option key={v || 'force'} value={v || 'force'}>
                            [{prof.school}] {prof.label} ({v})
                          </option>
                        );
                      })}
                    </select>
                    <button
                      type="button"
                      data-testid="spell-editor-test-vfx-btn"
                      onClick={() => actions.setCurrentVfx(spell.vfx || 'force')}
                      className="px-3 py-1.5 bg-blue-600 rounded-lg text-white text-xs font-bold flex items-center gap-1.5 hover:bg-blue-500 active:scale-95 transition-transform shadow-lg"
                    >
                      <Play size={12} fill="currentColor" />
                      Test Cast VFX
                    </button>
                  </div>
                </div>
                <p className="text-[11px] text-slate-400 italic">{vfxProfile.description}</p>
              </div>
            );
          })()}
        </div>
      </div>
    </div>
  );
};
