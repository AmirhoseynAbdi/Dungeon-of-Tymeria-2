
import React, { useState } from 'react';
import { Agent, AgentType, AgentRole, DamageType } from '../../types';
import { StatStepper } from './shared/StatStepper';
import { TagSelector } from './shared/TagSelector';
import { Upload, Save, ArrowLeft } from 'lucide-react';
import { INITIAL_PLAYER } from '../../static/agentData';

interface AgentEditorProps {
  onBack: () => void;
}

const DAMAGE_TYPES: DamageType[] = ['fire', 'ice', 'lightning', 'poison', 'necrotic', 'radiant', 'physical', 'psychic', 'force'];
const FACTIONS = ['kingdom', 'empire', 'bandits', 'neutral', 'elves', 'dwarves', 'monsters'];

export const AgentEditor: React.FC<AgentEditorProps> = ({ onBack }) => {
  const [agent, setAgent] = useState<Agent>({
    ...INITIAL_PLAYER,
    id: '',
    name: '',
    type: 'NPC',
    role: 'VILLAGER',
    icon: 'default.png', 
    level: 1,
    gold: 0,
    power: 0,
    stats: { ...INITIAL_PLAYER.stats, name: '', class: 'Commoner', hp: 10, maxHp: 10, mana: 0, maxMana: 0 },
    resistances: [],
    weaknesses: [],
    factions: []
  });

  const [previewImage, setPreviewImage] = useState<string | null>(null);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const result = reader.result as string;
        setPreviewImage(result);
        setAgent(prev => ({ ...prev, icon: result }));
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSave = () => {
    if (!agent.id || !agent.name) {
      alert("ID and Name are required.");
      return;
    }

    try {
      const existingData = localStorage.getItem('dungeon_mods');
      const mods = existingData ? JSON.parse(existingData) : { agents: [] };
      
      const idx = mods.agents.findIndex((a: Agent) => a.id === agent.id);
      if (idx >= 0) {
        mods.agents[idx] = agent;
      } else {
        mods.agents.push(agent);
      }

      localStorage.setItem('dungeon_mods', JSON.stringify(mods));
      alert(`Agent "${agent.name}" saved to Local Storage!`);
      onBack();
    } catch (e) {
      console.error(e);
      alert("Failed to save. Storage might be full.");
    }
  };

  return (
    <div className="flex flex-col h-full bg-stone-900 text-stone-200 overflow-hidden">
      {/* Header */}
      <div className="p-4 border-b border-stone-700 bg-stone-800 flex justify-between items-center shadow-md z-10 shrink-0">
        <button onClick={onBack} className="flex items-center gap-2 text-stone-400 hover:text-white transition-colors active:scale-95">
          <ArrowLeft size={18} /> <span className="hidden md:inline">Back</span>
        </button>
        <h2 className="text-lg font-serif font-bold text-rpg-gold tracking-widest uppercase">Agent Creator</h2>
        <button 
          onClick={handleSave}
          className="bg-green-700 hover:bg-green-600 text-white px-4 py-2 rounded flex items-center gap-2 font-bold text-xs uppercase tracking-wider shadow-lg transition-all active:scale-95"
        >
          <Save size={16} /> <span className="hidden md:inline">Save</span>
        </button>
      </div>

      {/* Scrollable Form */}
      <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-8 pb-20">
        
        {/* SECTION 1: IDENTITY */}
        <div className="grid grid-cols-1 md:grid-cols-[200px_1fr] gap-8">
          
          {/* Image Upload */}
          <div className="flex flex-col gap-2 items-center md:items-start">
            <label className="text-xs font-bold text-stone-500 uppercase">Avatar</label>
            <div className="relative w-40 h-40 md:w-48 md:h-48 bg-stone-950 border-2 border-dashed border-stone-700 rounded-xl flex flex-col items-center justify-center overflow-hidden hover:border-rpg-gold transition-colors group cursor-pointer">
              {previewImage ? (
                <img src={previewImage} className="w-full h-full object-cover" alt="Preview" />
              ) : (
                <div className="text-stone-600 group-hover:text-rpg-gold flex flex-col items-center">
                  <Upload size={32} className="mb-2" />
                  <span className="text-xs uppercase font-bold">Upload</span>
                </div>
              )}
              <input type="file" accept="image/*" onChange={handleImageUpload} className="absolute inset-0 opacity-0 cursor-pointer" />
            </div>
          </div>

          {/* Core Info Inputs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 content-start">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-stone-500 uppercase mb-1">Unique ID</label>
              <input 
                type="text" 
                value={agent.id} 
                onChange={e => setAgent({...agent, id: e.target.value})}
                placeholder="e.g. npc_blacksmith_bob"
                className="w-full bg-stone-950 border border-stone-700 rounded p-3 text-base md:text-sm text-white focus:border-rpg-gold outline-none font-mono"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-stone-500 uppercase mb-1">Display Name</label>
              <input 
                type="text" 
                value={agent.name}
                onChange={e => setAgent({...agent, name: e.target.value, stats: {...agent.stats, name: e.target.value}})}
                placeholder="e.g. Bob the Builder"
                className="w-full bg-stone-950 border border-stone-700 rounded p-3 text-base md:text-sm text-white focus:border-rpg-gold outline-none"
              />
            </div>
            
            <div>
              <label className="block text-xs font-bold text-stone-500 uppercase mb-1">Type</label>
              <select 
                value={agent.type} 
                onChange={e => setAgent({...agent, type: e.target.value as AgentType})}
                className="w-full bg-stone-950 border border-stone-700 rounded p-3 text-base md:text-sm text-white focus:border-rpg-gold outline-none"
              >
                <option value="NPC">NPC</option>
                <option value="MONSTER">Monster</option>
                <option value="CITY">City</option>
                <option value="PLAYER">Player</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-500 uppercase mb-1">Role</label>
              <select 
                value={agent.role} 
                onChange={e => setAgent({...agent, role: e.target.value as AgentRole})}
                className="w-full bg-stone-950 border border-stone-700 rounded p-3 text-base md:text-sm text-white focus:border-rpg-gold outline-none"
              >
                <option value="NONE">None</option>
                <option value="MERCHANT">Merchant</option>
                <option value="GUARD">Guard</option>
                <option value="VILLAGER">Villager</option>
                <option value="LEADER">Leader</option>
                <option value="BOSS">Boss</option>
                <option value="BLIGHT">Blight</option>
                <option value="ALCHEMIST">Alchemist</option>
                <option value="HERO">Hero</option>
              </select>
            </div>

            <div>
               <label className="block text-xs font-bold text-stone-500 uppercase mb-1">Level</label>
               <input type="number" value={agent.level} onChange={e => setAgent({...agent, level: parseInt(e.target.value)})} className="w-full bg-stone-950 border border-stone-700 rounded p-3 text-base md:text-sm text-white" />
            </div>
            <div>
               <label className="block text-xs font-bold text-stone-500 uppercase mb-1">Gold</label>
               <input type="number" value={agent.gold} onChange={e => setAgent({...agent, gold: parseInt(e.target.value)})} className="w-full bg-stone-950 border border-stone-700 rounded p-3 text-base md:text-sm text-rpg-gold" />
            </div>
          </div>
        </div>

        {/* SECTION 2: STATS */}
        <div className="bg-stone-800/50 p-4 md:p-6 rounded-xl border border-stone-700">
          <h3 className="text-rpg-gold font-serif font-bold tracking-wider mb-6 border-b border-stone-700 pb-2">Attributes & Vitals</h3>
          
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-x-4 gap-y-6 mb-8">
            <StatStepper label="STR" value={agent.stats.str} onChange={v => setAgent({...agent, stats: {...agent.stats, str: v}})} />
            <StatStepper label="DEX" value={agent.stats.dex} onChange={v => setAgent({...agent, stats: {...agent.stats, dex: v}})} />
            <StatStepper label="CON" value={agent.stats.con} onChange={v => setAgent({...agent, stats: {...agent.stats, con: v}})} />
            <StatStepper label="INT" value={agent.stats.int} onChange={v => setAgent({...agent, stats: {...agent.stats, int: v}})} />
            <StatStepper label="WIS" value={agent.stats.wis} onChange={v => setAgent({...agent, stats: {...agent.stats, wis: v}})} />
            <StatStepper label="CHA" value={agent.stats.cha} onChange={v => setAgent({...agent, stats: {...agent.stats, cha: v}})} />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
             <div>
                <label className="block text-xs font-bold text-red-400 uppercase mb-1">Max HP</label>
                <input type="number" value={agent.stats.maxHp} 
                  onChange={e => setAgent({...agent, stats: {...agent.stats, maxHp: parseInt(e.target.value), hp: parseInt(e.target.value)}})} 
                  className="w-full bg-stone-950 border border-stone-700 rounded p-3 text-center font-bold text-lg" 
                />
             </div>
             <div>
                <label className="block text-xs font-bold text-blue-400 uppercase mb-1">Max Mana</label>
                <input type="number" value={agent.stats.maxMana} 
                  onChange={e => setAgent({...agent, stats: {...agent.stats, maxMana: parseInt(e.target.value), mana: parseInt(e.target.value)}})} 
                  className="w-full bg-stone-950 border border-stone-700 rounded p-3 text-center font-bold text-lg" 
                />
             </div>
             <div>
                <label className="block text-xs font-bold text-gray-400 uppercase mb-1">Armor Class (AC)</label>
                <input type="number" value={agent.stats.ac} 
                  onChange={e => setAgent({...agent, stats: {...agent.stats, ac: parseInt(e.target.value)}})} 
                  className="w-full bg-stone-950 border border-stone-700 rounded p-3 text-center font-bold text-lg" 
                />
             </div>
          </div>
        </div>

        {/* SECTION 3: TRAITS */}
        <div className="grid grid-cols-1 gap-6">
           <div className="bg-stone-800/50 p-4 rounded-xl border border-stone-700">
              <TagSelector 
                label="Resistances" 
                options={DAMAGE_TYPES} 
                selected={agent.resistances} 
                onChange={tags => setAgent({...agent, resistances: tags as DamageType[]})}
                color="green" 
              />
           </div>
           <div className="bg-stone-800/50 p-4 rounded-xl border border-stone-700">
              <TagSelector 
                label="Weaknesses" 
                options={DAMAGE_TYPES} 
                selected={agent.weaknesses} 
                onChange={tags => setAgent({...agent, weaknesses: tags as DamageType[]})}
                color="red" 
              />
           </div>
           <div className="bg-stone-800/50 p-4 rounded-xl border border-stone-700">
              <TagSelector 
                label="Factions" 
                options={FACTIONS} 
                selected={agent.factions} 
                onChange={tags => setAgent({...agent, factions: tags as any})}
                color="purple" 
              />
           </div>
        </div>

      </div>
    </div>
  );
};
