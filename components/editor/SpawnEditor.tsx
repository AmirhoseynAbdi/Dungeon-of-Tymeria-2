
import React, { useState, useEffect } from 'react';
import { Agent, WorldNode } from '../../types';
import { MOB_SPAWN_TABLE, MOB_TEMPLATES } from '../../static/mobData';
import { INITIAL_AGENTS } from '../../static/agentData';
import { INITIAL_WORLD_NODES } from '../../static/worldData';
import { assetService } from '../../services/assetService';
import { Save, ArrowLeft, Skull, Plus, X, MapPin } from 'lucide-react';

interface SpawnEditorProps {
  onBack: () => void;
}

export const SpawnEditor: React.FC<SpawnEditorProps> = ({ onBack }) => {
  // --- STATE ---
  const [spawnTable, setSpawnTable] = useState<Record<string, string[]>>({});
  const [nodes, setNodes] = useState<Record<string, WorldNode>>({});
  const [availableMobs, setAvailableMobs] = useState<Agent[]>([]);
  
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [showMobModal, setShowMobModal] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  // --- INITIAL LOAD ---
  useEffect(() => {
    // 1. Load Nodes (Static + Mods)
    let loadedNodes = { ...INITIAL_WORLD_NODES };
    // 2. Load Spawn Table (Static + Mods)
    let loadedTable = { ...MOB_SPAWN_TABLE };
    
    // 3. Load Agents (World Entities + Mob Templates + Mods)
    // Generic mobs (Wolf, Goblin) are in MOB_TEMPLATES, not INITIAL_AGENTS
    let allDefinitions: Record<string, Agent> = { 
        ...INITIAL_AGENTS, 
        ...MOB_TEMPLATES 
    };

    try {
        const stored = localStorage.getItem('dungeon_mods');
        if (stored) {
            const mods = JSON.parse(stored);
            
            if (mods.worldNodes) {
                loadedNodes = { ...loadedNodes, ...mods.worldNodes };
            }
            if (mods.spawnTable) {
                loadedTable = { ...loadedTable, ...mods.spawnTable };
            }
            if (mods.agents) {
                // Merge custom agents from mods
                if (Array.isArray(mods.agents)) {
                    mods.agents.forEach((a: Agent) => {
                        allDefinitions[a.id] = a;
                    });
                }
            }
        }
    } catch (e) {
        console.error("Failed to load mods", e);
    }

    setNodes(loadedNodes);
    setSpawnTable(loadedTable);

    // Filter Agents to only Monsters/Bosses and Deduplicate
    const mobMap = new Map<string, Agent>();
    Object.values(allDefinitions).forEach(a => {
        if (a.type === 'MONSTER') {
            mobMap.set(a.id, a);
        }
    });
    setAvailableMobs(Array.from(mobMap.values()));
  }, []);

  // --- ACTIONS ---

  const handleSave = () => {
      try {
          const existingData = localStorage.getItem('dungeon_mods');
          const mods = existingData ? JSON.parse(existingData) : {};
          
          mods.spawnTable = spawnTable;

          localStorage.setItem('dungeon_mods', JSON.stringify(mods));
          alert("Spawn Tables Saved!");
          onBack();
      } catch (e) {
          console.error(e);
          alert("Failed to save.");
      }
  };

  const addMobToLocation = (mobId: string) => {
      if (!selectedNodeId) return;
      
      setSpawnTable(prev => {
          const currentList = prev[selectedNodeId] || [];
          // Avoid duplicates if desired, or allow for higher frequency?
          // Let's allow duplicates to increase weight/chance.
          return {
              ...prev,
              [selectedNodeId]: [...currentList, mobId]
          };
      });
      setShowMobModal(false);
  };

  const removeMobFromLocation = (index: number) => {
      if (!selectedNodeId) return;
      
      setSpawnTable(prev => {
          const currentList = [...(prev[selectedNodeId] || [])];
          currentList.splice(index, 1);
          return {
              ...prev,
              [selectedNodeId]: currentList
          };
      });
  };

  const selectedNode = selectedNodeId ? nodes[selectedNodeId] : null;
  const currentSpawns = selectedNodeId ? (spawnTable[selectedNodeId] || []) : [];

  return (
    <div className="flex flex-col h-full bg-stone-950 text-stone-200 overflow-hidden relative">
      
      {/* Header */}
      <div className="p-4 border-b border-stone-800 bg-stone-900 flex justify-between items-center shadow-lg z-10 shrink-0">
        <button onClick={onBack} className="flex items-center gap-2 text-stone-400 hover:text-white transition-colors">
          <ArrowLeft size={18} /> Back
        </button>
        <h2 className="text-lg font-serif font-bold text-red-500 tracking-widest uppercase flex items-center gap-2">
            <Skull size={20} /> Spawn Manager
        </h2>
        <button 
          onClick={handleSave}
          className="bg-green-700 hover:bg-green-600 text-white px-4 py-2 rounded-lg flex items-center gap-2 font-bold text-xs uppercase tracking-wider shadow-lg transition-all"
        >
          <Save size={16} /> Save
        </button>
      </div>

      <div className="flex-1 flex overflow-hidden">
          
          {/* LEFT: LOCATIONS LIST */}
          <div className={`
              flex-col overflow-y-auto shrink-0 bg-stone-900 border-r border-stone-800
              w-full md:w-64
              ${selectedNodeId ? 'hidden md:flex' : 'flex'}
          `}>
              <div className="p-3 border-b border-stone-800 bg-stone-900 sticky top-0 z-10">
                  <span className="text-xs font-bold text-stone-500 uppercase tracking-wider">Locations</span>
              </div>
              <div className="p-2 space-y-1">
                  {Object.values(nodes).map((node: WorldNode) => {
                      const hasSpawns = spawnTable[node.id] && spawnTable[node.id].length > 0;
                      const isSelected = selectedNodeId === node.id;
                      return (
                          <button
                            key={node.id}
                            onClick={() => setSelectedNodeId(node.id)}
                            className={`
                                w-full text-left p-3 rounded flex justify-between items-center transition-all
                                ${isSelected ? 'bg-stone-800 border border-stone-700 text-white shadow-md' : 'text-stone-400 hover:bg-stone-800/50 hover:text-stone-300'}
                            `}
                          >
                              <div className="flex items-center gap-2">
                                  <MapPin size={14} className={isSelected ? 'text-rpg-gold' : 'text-stone-600'} />
                                  <span className="text-xs font-bold truncate max-w-[140px]">{node.name}</span>
                              </div>
                              {hasSpawns && <div className="w-1.5 h-1.5 rounded-full bg-red-500/50"></div>}
                          </button>
                      );
                  })}
              </div>
          </div>

          {/* RIGHT: CONFIGURATION */}
          <div className={`
              flex-1 bg-stone-950 flex flex-col overflow-hidden relative
              ${!selectedNodeId ? 'hidden md:flex' : 'flex'}
          `}>
              {selectedNode ? (
                  <>
                    {/* Mobile Back Button */}
                    <div className="md:hidden p-2 border-b border-stone-800 bg-stone-900">
                        <button onClick={() => setSelectedNodeId(null)} className="flex items-center gap-2 text-stone-400 text-xs font-bold uppercase">
                            <ArrowLeft size={16} /> Locations
                        </button>
                    </div>

                    <div className="p-4 md:p-6 pb-2">
                        <div className="flex justify-between items-start mb-2">
                            <div>
                                <h1 className="text-xl md:text-2xl font-serif font-bold text-white">{selectedNode.name}</h1>
                                <p className="text-xs text-stone-500 uppercase tracking-wide">{selectedNode.type} • Stability {selectedNode.stability}%</p>
                            </div>
                            <div className="text-right">
                                <span className="text-xs text-stone-600 font-mono hidden md:inline">{selectedNodeId}</span>
                            </div>
                        </div>
                        <div className="h-px w-full bg-stone-800 mb-4"></div>
                        
                        <div className="flex justify-between items-center mb-4">
                            <h3 className="text-xs md:text-sm font-bold text-stone-400 uppercase tracking-wider flex items-center gap-2">
                                Current Spawns <span className="bg-stone-800 text-stone-500 px-2 py-0.5 rounded-full text-[10px]">{currentSpawns.length}</span>
                            </h3>
                            <button 
                                onClick={() => setShowMobModal(true)}
                                className="flex items-center gap-2 px-4 py-2 bg-red-900/30 border border-red-900/50 text-red-400 hover:bg-red-900/50 hover:text-white rounded-lg text-xs font-bold uppercase transition-all"
                            >
                                <Plus size={14} /> Add Monster
                            </button>
                        </div>
                    </div>

                    <div className="flex-1 overflow-y-auto p-4 md:p-6 pt-0">
                        {currentSpawns.length === 0 ? (
                            <div className="flex flex-col items-center justify-center h-40 border-2 border-dashed border-stone-800 rounded-xl bg-stone-900/20">
                                <Skull size={32} className="text-stone-700 mb-2" />
                                <span className="text-stone-600 text-xs font-bold uppercase">No Monsters Assigned</span>
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                                {currentSpawns.map((mobId, idx) => {
                                    const mob = availableMobs.find(m => m.id === mobId);
                                    if (!mob) return (
                                        <div key={idx} className="bg-red-900/10 border border-red-900/30 p-3 rounded flex items-center justify-between text-red-500 text-xs">
                                            <span>Unknown ID: {mobId}</span>
                                            <button onClick={() => removeMobFromLocation(idx)}><X size={14} /></button>
                                        </div>
                                    );

                                    return (
                                        <div key={idx} className="bg-stone-900 border border-stone-700 p-3 rounded-lg flex items-center gap-3 relative group hover:border-stone-500 transition-colors">
                                            <div className={`w-10 h-10 rounded border-2 overflow-hidden shrink-0 ${mob.role === 'BOSS' ? 'border-yellow-500' : 'border-stone-600'}`}>
                                                <img src={assetService.getAvatarUrl(mob.icon)} className="w-full h-full object-cover" />
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <div className={`font-bold text-sm truncate ${mob.role === 'BOSS' ? 'text-yellow-500' : 'text-stone-300'}`}>{mob.name}</div>
                                                <div className="text-[10px] text-stone-500 uppercase">Lvl {mob.level} {mob.role !== 'NONE' ? mob.role : ''}</div>
                                            </div>
                                            <button 
                                                onClick={() => removeMobFromLocation(idx)}
                                                className="absolute top-2 right-2 p-1 text-stone-600 hover:text-red-400 md:opacity-0 md:group-hover:opacity-100 transition-opacity"
                                            >
                                                <X size={14} />
                                            </button>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                  </>
              ) : (
                  <div className="flex items-center justify-center h-full text-stone-600 font-bold uppercase text-xs tracking-widest">
                      Select a location
                  </div>
              )}
          </div>
      </div>

      {/* MODAL: ADD MONSTER */}
      {showMobModal && (
          <div className="absolute inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-8 animate-in fade-in duration-200">
              <div className="w-full max-w-4xl h-[80vh] bg-stone-900 rounded-xl border border-stone-700 shadow-2xl flex flex-col">
                  
                  <div className="p-4 border-b border-stone-800 flex justify-between items-center bg-stone-950 rounded-t-xl">
                      <h2 className="text-lg font-serif font-bold text-white tracking-wider">Bestiary</h2>
                      <div className="flex items-center gap-4">
                          <input 
                            type="text" 
                            placeholder="Search..." 
                            value={searchTerm}
                            onChange={e => setSearchTerm(e.target.value)}
                            className="bg-stone-900 border border-stone-800 rounded px-3 py-1.5 text-xs text-white focus:border-stone-600 outline-none w-48"
                          />
                          <button onClick={() => setShowMobModal(false)} className="text-stone-500 hover:text-white"><X size={24} /></button>
                      </div>
                  </div>

                  <div className="flex-1 overflow-y-auto p-6 bg-stone-900">
                      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                          {availableMobs
                            .filter(m => m.name.toLowerCase().includes(searchTerm.toLowerCase()))
                            .map(mob => (
                              <button
                                key={mob.id}
                                onClick={() => addMobToLocation(mob.id)}
                                className={`
                                    flex flex-col items-center p-4 rounded-xl border-2 bg-stone-950 transition-all hover:-translate-y-1 hover:shadow-xl
                                    ${mob.role === 'BOSS' 
                                        ? 'border-yellow-900/50 hover:border-yellow-500' 
                                        : 'border-stone-800 hover:border-stone-500'}
                                `}
                              >
                                  <div className="w-16 h-16 rounded-full overflow-hidden mb-3 border-2 border-stone-700 shadow-lg">
                                      <img src={assetService.getAvatarUrl(mob.icon)} className="w-full h-full object-cover" />
                                  </div>
                                  <h3 className={`font-bold text-sm text-center mb-1 ${mob.role === 'BOSS' ? 'text-yellow-500' : 'text-stone-200'}`}>{mob.name}</h3>
                                  <span className="text-[10px] uppercase font-bold text-stone-500 bg-stone-900 px-2 py-0.5 rounded border border-stone-800">
                                      Lvl {mob.level} {mob.role !== 'NONE' ? mob.role : ''}
                                  </span>
                              </button>
                          ))}
                      </div>
                  </div>

              </div>
          </div>
      )}

    </div>
  );
};
