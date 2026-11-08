
import React, { useState, useEffect } from 'react';
import { Ability, VFXType, CharacterStats, ItemRarity, StatusEffectType } from '../../types';
import { ElementSelector } from './shared/ElementSelector';
import { Save, ArrowLeft, Footprints, Play, Flame, Activity, Clock, Ghost, Users, User, Heart, Zap, Coins, Shield, Sword, Brain, Eye, Crown, Sparkles, Minus, Plus, Smile } from 'lucide-react';
import { useGame } from '../../context/GameContext';
import { VFXLayer } from '../VFXLayer';

interface AbilityEditorProps {
  onBack: () => void;
}

const VFX_OPTIONS: VFXType[] = [
  'slash', 'pierce', 'blunt', 'force', 'greatsword_swing', 'dagger_slash', 'hammer_smash', 'bow_shot', 'blood_splash',
  'fire', 'ice', 'lightning', 'poison', 'buff', 'strength', 'speed', 'frenzy', 'scorch', 'cold', 'hemorrhage'
];

const SPECIAL_EFFECTS = ['knockback', 'stun', 'root', 'blind', 'bleed'];
const DIE_TYPES = ['d4', 'd6', 'd8', 'd10', 'd12', 'd20'];
const RARITIES: ItemRarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary'];

const STAT_CONFIG: Record<string, { icon: React.ReactNode, label: string, color: string }> = {
    stamina: { icon: <Activity size={14} />, label: 'Stamina', color: 'text-orange-500 border-orange-500/50' },
    hp: { icon: <Heart size={14} />, label: 'Health', color: 'text-red-400 border-red-500/50' },
    mana: { icon: <Zap size={14} />, label: 'Mana', color: 'text-blue-400 border-blue-500/50' },
    gold: { icon: <Coins size={14} />, label: 'Gold', color: 'text-amber-400 border-amber-500/50' },
    xp: { icon: <Sparkles size={14} />, label: 'XP', color: 'text-purple-400 border-purple-500/50' },
    ac: { icon: <Shield size={14} />, label: 'AC', color: 'text-slate-300 border-slate-500/50' },
    str: { icon: <Sword size={14} />, label: 'STR', color: 'text-orange-400 border-orange-500/50' },
    dex: { icon: <Footprints size={14} />, label: 'DEX', color: 'text-green-400 border-green-500/50' },
    con: { icon: <Heart size={14} />, label: 'CON', color: 'text-red-600 border-red-700/50' },
    int: { icon: <Brain size={14} />, label: 'INT', color: 'text-blue-600 border-blue-700/50' },
    wis: { icon: <Eye size={14} />, label: 'WIS', color: 'text-cyan-400 border-cyan-500/50' },
    cha: { icon: <Crown size={14} />, label: 'CHA', color: 'text-pink-400 border-pink-500/50' },
};

const COST_KEYS = ['stamina', 'hp', 'mana', 'gold', 'xp'];
const EFFECT_KEYS = ['hp', 'stamina', 'ac', 'str', 'dex', 'con', 'damage'];

export const AbilityEditor: React.FC<AbilityEditorProps> = ({ onBack }) => {
  const { state, actions } = useGame();
  const [ability, setAbility] = useState<Ability>({
    id: '',
    name: '',
    description: '',
    icon: '👊',
    rarity: 'common',
    targetType: 'single',
    damageType: 'physical',
    vfx: 'slash',
    costs: { stamina: 2 },
    duration: 0,
    effects: {},
    status: []
  });

  // Logic State
  const [diceCount, setDiceCount] = useState(1);
  const [diceFace, setDiceFace] = useState('d4');
  const [diceMod, setDiceMod] = useState(0);
  const [hasDamage, setHasDamage] = useState(false);

  useEffect(() => {
    if (ability.damage) {
        setHasDamage(true);
        const parts = ability.damage.split('d');
        if (parts.length === 2) {
            setDiceCount(parseInt(parts[0]) || 1);
            const rest = parts[1].split('+');
            setDiceFace('d' + parseInt(rest[0]));
            if (rest.length > 1) setDiceMod(parseInt(rest[1]) || 0);
        }
    }
  }, []);

  useEffect(() => {
      if (hasDamage) {
          const modStr = diceMod > 0 ? `+${diceMod}` : '';
          const diceStr = `${diceCount}${diceFace}${modStr}`;
          if (ability.damage !== diceStr) {
              setAbility(prev => ({ ...prev, damage: diceStr }));
          }
      } else if (ability.damage) {
          setAbility(prev => {
              const copy = { ...prev };
              delete copy.damage;
              return copy;
          });
      }
  }, [diceCount, diceFace, diceMod, hasDamage]);

  const handleSave = () => {
    if (!ability.id || !ability.name) {
      alert("ID and Name are required.");
      return;
    }
    const cleanAbility = { ...ability };
    if (cleanAbility.effects && Object.keys(cleanAbility.effects).length === 0) delete cleanAbility.effects;
    if (cleanAbility.costs && Object.keys(cleanAbility.costs).length === 0) delete cleanAbility.costs;
    if (cleanAbility.status && cleanAbility.status.length === 0) delete cleanAbility.status;
    delete cleanAbility.buff;
    delete cleanAbility.staminaCost;

    try {
      const existingData = localStorage.getItem('dungeon_mods');
      const mods = existingData ? JSON.parse(existingData) : { agents: [], items: [], spells: [], abilities: [] };
      if (!mods.abilities) mods.abilities = [];

      const idx = mods.abilities.findIndex((a: Ability) => a.id === cleanAbility.id);
      if (idx >= 0) mods.abilities[idx] = cleanAbility;
      else mods.abilities.push(cleanAbility);

      localStorage.setItem('dungeon_mods', JSON.stringify(mods));
      alert(`Skill "${cleanAbility.name}" mastered!`);
      onBack();
    } catch (e) {
      console.error(e);
      alert("Failed to save.");
    }
  };

  const updateMapValue = (target: 'costs' | 'effects', key: keyof CharacterStats, delta: number) => {
      setAbility(prev => {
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
      const current = ability.status || [];
      if (current.includes(status as StatusEffectType)) {
          setAbility({ ...ability, status: current.filter(s => s !== status) });
      } else {
          setAbility({ ...ability, status: [...current, status as StatusEffectType] });
      }
  };

  const StatGrid = ({ type, keys, data }: { type: 'costs' | 'effects', keys: string[], data: Partial<CharacterStats> }) => (
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          {keys.map(key => {
              const conf = STAT_CONFIG[key] || { icon: <Activity size={14}/>, label: key, color: 'text-gray-400' };
              // @ts-ignore
              const val = data[key] || 0;
              const isActive = val !== 0;

              return (
                  <div key={key} className={`
                      relative flex items-center justify-between p-2 rounded-lg border transition-all
                      ${isActive ? `bg-stone-900 border-opacity-100 ${conf.color}` : 'bg-stone-950 border-stone-800 border-dashed opacity-60 hover:opacity-100'}
                  `}>
                      <div className="flex items-center gap-2 min-w-0">
                          {conf.icon}
                          <span className="text-[10px] font-bold uppercase tracking-wide">{conf.label}</span>
                      </div>
                      <div className="flex items-center gap-1">
                          {isActive && (
                              <button onClick={() => updateMapValue(type, key as keyof CharacterStats, -1)} className="p-1 hover:bg-white/10 rounded"><Minus size={10} /></button>
                          )}
                          <span className={`text-sm font-mono font-bold w-6 text-center ${val < 0 ? 'text-red-400' : 'text-white'}`}>
                              {isActive ? val : '-'}
                          </span>
                          <button onClick={() => updateMapValue(type, key as keyof CharacterStats, 1)} className="p-1 hover:bg-white/10 rounded"><Plus size={10} /></button>
                      </div>
                  </div>
              );
          })}
      </div>
  );

  return (
    <div className="flex flex-col h-full bg-stone-950 text-stone-200 overflow-hidden relative">
      
      {/* VFX Layer */}
      <div className="absolute inset-0 pointer-events-none z-[100]">
         <VFXLayer effect={state.currentVfx} hpPercentage={100} onEffectComplete={() => actions.setCurrentVfx(null)} />
      </div>

      <div className="p-4 border-b border-stone-800 bg-stone-900 flex justify-between items-center shadow-lg z-10 shrink-0">
        <button onClick={onBack} className="flex items-center gap-2 text-stone-400 hover:text-white transition-colors"><ArrowLeft size={18} /> Back</button>
        <h2 className="text-lg font-serif font-bold text-orange-500 tracking-widest uppercase flex items-center gap-2"><Footprints size={20} /> Skill Editor</h2>
        <button onClick={handleSave} className="bg-orange-700 hover:bg-orange-600 text-white px-4 py-2 rounded-lg flex items-center gap-2 font-bold text-xs uppercase tracking-wider shadow-lg transition-all"><Save size={16} /> Save</button>
      </div>

      <div className="flex-1 overflow-y-auto p-6 space-y-8 pb-20">
        
        {/* SECTION 1: IDENTITY */}
        <div className="grid grid-cols-1 md:grid-cols-[120px_1fr] gap-6">
            <div className="flex flex-col gap-2 items-center">
                <label className="text-[10px] font-bold text-slate-500 uppercase">Icon</label>
                <div className="relative w-28 h-28 rounded-xl border-2 border-stone-700 bg-stone-900 flex items-center justify-center overflow-hidden group shadow-lg hover:border-orange-500 transition-all">
                    <input 
                        type="text" 
                        value={ability.icon} 
                        onChange={e => setAbility({...ability, icon: e.target.value})} 
                        className="w-full h-full bg-transparent text-center text-6xl focus:outline-none"
                        maxLength={5} 
                        placeholder="👊"
                    />
                    <div className="absolute bottom-2 opacity-50 group-hover:opacity-100 transition-opacity pointer-events-none">
                        <Smile size={14} className="text-stone-500" />
                    </div>
                </div>
            </div>
            <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                    <div>
                        <label className="block text-xs font-bold text-stone-500 uppercase mb-1">Ability ID</label>
                        <input type="text" value={ability.id} onChange={e => setAbility({...ability, id: e.target.value})} className="w-full bg-stone-900 border border-stone-700 rounded p-2 text-sm font-mono text-stone-300 focus:border-orange-500 outline-none" placeholder="skill_power_strike" />
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-stone-500 uppercase mb-1">Name</label>
                        <input type="text" value={ability.name} onChange={e => setAbility({...ability, name: e.target.value})} className="w-full bg-stone-900 border border-stone-700 rounded p-2 text-sm font-bold text-white focus:border-orange-500 outline-none" placeholder="Power Strike" />
                    </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                    <div>
                        <label className="block text-xs font-bold text-stone-500 uppercase mb-1">Scope</label>
                        <div className="flex gap-1 bg-stone-900 p-1 rounded border border-stone-700">
                            {['single', 'aoe', 'self'].map(t => (
                                <button key={t} onClick={() => setAbility({...ability, targetType: t as any})} className={`flex-1 py-1 rounded text-[10px] font-bold uppercase flex items-center justify-center gap-1 transition-all ${ability.targetType === t ? 'bg-stone-700 text-white shadow' : 'text-stone-500'}`}>
                                    {t === 'aoe' ? <Users size={12}/> : <User size={12}/>} {t}
                                </button>
                            ))}
                        </div>
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-stone-500 uppercase mb-1">Rarity</label>
                        <select value={ability.rarity} onChange={e => setAbility({...ability, rarity: e.target.value as ItemRarity})} className="w-full bg-stone-900 border border-stone-700 rounded p-2 text-sm text-stone-300 outline-none capitalize">
                            {RARITIES.map(r => <option key={r} value={r}>{r}</option>)}
                        </select>
                    </div>
                </div>
                <div>
                    <label className="block text-xs font-bold text-stone-500 uppercase mb-1">Description</label>
                    <textarea value={ability.description} onChange={e => setAbility({...ability, description: e.target.value})} className="w-full bg-stone-900 border border-stone-700 rounded p-2 text-sm text-stone-400 h-14 resize-none focus:border-orange-500 outline-none" />
                </div>
            </div>
        </div>

        {/* SECTION 2: COSTS (Mirror types) */}
        <div className="bg-stone-900/50 border border-stone-800 rounded-xl p-4">
            <div className="flex items-center gap-2 mb-4 border-b border-stone-800 pb-2">
                <Activity size={16} className="text-orange-500" />
                <h4 className="text-xs font-bold text-orange-500 uppercase tracking-wider">Skill Costs</h4>
            </div>
            <StatGrid type="costs" keys={COST_KEYS} data={ability.costs} />
        </div>

        {/* SECTION 3: OUTCOME (Effects & Duration) */}
        <div className="bg-stone-900/50 border border-stone-800 rounded-xl p-4">
            <div className="flex items-center justify-between mb-4 border-b border-stone-800 pb-2">
                <div className="flex items-center gap-2">
                    <Ghost size={16} className="text-purple-400" />
                    <h4 className="text-xs font-bold text-purple-400 uppercase tracking-wider">Effects & Buffs</h4>
                </div>
                <div className="flex items-center gap-2 bg-stone-950 px-2 py-1 rounded border border-stone-800">
                    <Clock size={12} className={ability.duration > 0 ? "text-purple-400" : "text-stone-500"} />
                    <span className="text-[10px] uppercase font-bold text-stone-400 mr-1">Duration:</span>
                    <button onClick={() => setAbility(p => ({...p, duration: Math.max(0, p.duration - 1)}))} className="p-0.5 hover:bg-white/10 rounded"><Minus size={10}/></button>
                    <span className="text-xs font-mono font-bold w-4 text-center">{ability.duration}</span>
                    <button onClick={() => setAbility(p => ({...p, duration: p.duration + 1}))} className="p-0.5 hover:bg-white/10 rounded"><Plus size={10}/></button>
                    <span className={`text-[9px] font-bold uppercase ml-2 ${ability.duration === 0 ? 'text-green-400' : 'text-purple-400'}`}>
                        {ability.duration === 0 ? "Instant" : "Turns"}
                    </span>
                </div>
            </div>

            <StatGrid type="effects" keys={EFFECT_KEYS} data={ability.effects || {}} />
            
            <div className="mt-4 pt-4 border-t border-stone-800">
                <label className="block text-[10px] font-bold text-stone-500 uppercase mb-2">Conditions</label>
                <div className="flex flex-wrap gap-2">
                    {SPECIAL_EFFECTS.map(status => (
                        <button 
                            key={status}
                            onClick={() => toggleStatus(status)}
                            className={`px-3 py-1 rounded text-[10px] font-bold uppercase border transition-all ${ability.status?.includes(status as any) ? 'bg-purple-900/30 border-purple-500 text-purple-200' : 'bg-stone-950 border-stone-800 text-stone-500 hover:border-stone-600'}`}
                        >
                            {status}
                        </button>
                    ))}
                </div>
            </div>
        </div>

        {/* SECTION 4: DAMAGE */}
        <div className="bg-stone-900/50 border border-stone-800 rounded-xl p-4">
            <div className="flex items-center gap-2 mb-4 border-b border-stone-800 pb-2">
                <Flame size={16} className="text-red-400" />
                <h4 className="text-xs font-bold text-red-400 uppercase tracking-wider">Damage Output</h4>
                <label className="ml-auto flex items-center gap-2 cursor-pointer">
                    <span className="text-[10px] font-bold uppercase text-stone-500">Deals Damage</span>
                    <input type="checkbox" checked={hasDamage} onChange={e => setHasDamage(e.target.checked)} className="w-4 h-4 rounded bg-stone-800 border-stone-600" />
                </label>
            </div>

            {hasDamage && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-in fade-in">
                    <div>
                        <label className="block text-[10px] font-bold text-stone-500 uppercase mb-2">Formula</label>
                        <div className="flex items-center gap-2 bg-stone-950 border border-stone-700 rounded p-2">
                            <input type="number" min={1} max={20} value={diceCount} onChange={(e) => setDiceCount(Math.max(1, parseInt(e.target.value) || 1))} className="w-12 bg-transparent text-center font-bold text-white outline-none border-r border-stone-700 pr-2" />
                            <select value={diceFace} onChange={(e) => setDiceFace(e.target.value)} className="bg-transparent text-stone-300 font-bold outline-none text-center">
                                {DIE_TYPES.map(d => <option key={d} value={d}>{d}</option>)}
                            </select>
                            <span className="text-stone-500 font-bold">+</span>
                            <input type="number" value={diceMod} onChange={(e) => setDiceMod(parseInt(e.target.value) || 0)} className="w-12 bg-transparent text-center font-bold text-blue-400 outline-none border-l border-stone-700 pl-2" />
                        </div>
                    </div>
                    <div>
                        <label className="block text-[10px] font-bold text-stone-500 uppercase mb-2">Type</label>
                        <ElementSelector value={ability.damageType} onChange={t => setAbility({...ability, damageType: t})} />
                    </div>
                </div>
            )}
        </div>

        {/* VISUALS */}
        <div className="p-4 bg-stone-900/50 rounded-lg border border-stone-800 flex items-center justify-between">
            <span className="text-xs font-bold text-stone-500 uppercase">Visual Effects</span>
            <div className="flex items-center gap-2">
                <select value={ability.vfx || 'force'} onChange={e => setAbility({...ability, vfx: e.target.value as VFXType})} className="bg-stone-900 border border-stone-700 rounded p-1 text-xs text-stone-300 outline-none capitalize">
                    {VFX_OPTIONS.map(v => <option key={v} value={v}>{v}</option>)}
                </select>
                <button type="button" onClick={() => actions.setCurrentVfx(ability.vfx)} className="p-2 bg-orange-600 rounded text-white hover:bg-orange-500 active:scale-95 transition-transform"><Play size={12} fill="currentColor" /></button>
            </div>
        </div>

      </div>
    </div>
  );
};
