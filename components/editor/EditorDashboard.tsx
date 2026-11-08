
import React from 'react';
import { User, Package, Map, Book, Swords, Skull, ArrowLeft, PlayCircle, Footprints } from 'lucide-react';

interface EditorDashboardProps {
  onSelectCategory: (category: string) => void;
  onExit: () => void;
}

export const EditorDashboard: React.FC<EditorDashboardProps> = ({ onSelectCategory, onExit }) => {
  
  const categories = [
    { id: 'agents', label: 'Agents', icon: <User size={32} />, desc: 'Create NPCs, Monsters & Heroes' },
    { id: 'items', label: 'Items', icon: <Package size={32} />, desc: 'Weapons, Armor & Consumables' },
    { id: 'world', label: 'World Map', icon: <Map size={32} />, desc: 'Locations & Connections' },
    { id: 'actions', label: 'Actions', icon: <PlayCircle size={32} />, desc: 'Templates & Chains' },
    { id: 'events', label: 'Events', icon: <Book size={32} />, desc: 'Narrative Scenarios' },
    { id: 'spells', label: 'Spells', icon: <Swords size={32} />, desc: 'Magic & Arcane Arts' },
    { id: 'skills', label: 'Skills', icon: <Footprints size={32} />, desc: 'Physical Abilities & Techs' },
    { id: 'mobs', label: 'Spawn Tables', icon: <Skull size={32} />, desc: 'Encounter Rates' },
  ];

  return (
    <div className="h-full bg-stone-950 flex flex-col">
      {/* Header */}
      <div className="p-4 md:p-6 border-b border-stone-800 flex justify-between items-center bg-stone-900 sticky top-0 z-10">
        <div>
          <h1 className="text-xl md:text-2xl font-serif font-bold text-rpg-gold tracking-widest">REALM EDITOR</h1>
          <p className="text-[10px] md:text-xs text-stone-500 uppercase tracking-wide">Modding Suite v1.1</p>
        </div>
        <button 
          onClick={onExit}
          className="flex items-center gap-2 text-stone-400 hover:text-white transition-colors bg-stone-800 px-3 py-2 md:px-4 md:py-2 rounded-lg border border-stone-700 active:scale-95"
        >
          <ArrowLeft size={18} /> <span className="hidden md:inline">Exit Editor</span>
        </button>
      </div>

      {/* Grid */}
      <div className="flex-1 overflow-y-auto p-4 md:p-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {categories.map(cat => (
            <button
              key={cat.id}
              onClick={() => onSelectCategory(cat.id)}
              className="bg-stone-900 border border-stone-800 p-6 rounded-xl text-left hover:border-rpg-gold hover:bg-stone-800 transition-all group shadow-lg flex flex-row sm:flex-col items-center sm:items-start gap-4 active:scale-[0.98]"
            >
              <div className="p-3 bg-stone-950 rounded-lg text-stone-400 group-hover:text-rpg-gold border border-stone-800 group-hover:border-stone-600 transition-colors shrink-0">
                {cat.icon}
              </div>
              <div>
                <h3 className="text-lg md:text-xl font-bold text-stone-200 group-hover:text-white mb-1">{cat.label}</h3>
                <p className="text-xs md:text-sm text-stone-500">{cat.desc}</p>
              </div>
            </button>
          ))}
        </div>
        
        <div className="mt-8 text-center pb-8">
           <p className="text-xs text-stone-600">
             Mods created here are saved to your browser's Local Storage. <br/>
             Export functionality coming soon.
           </p>
        </div>
      </div>
    </div>
  );
};
