
import React, { useState, useRef } from 'react';
import { WorldNode } from '../../types';
import { INITIAL_WORLD_NODES } from '../../static/worldData';
import { assetService } from '../../services/assetService';
import { TagSelector } from './shared/TagSelector';
import { Save, ArrowLeft, Plus, Map as MapIcon, Link as LinkIcon, Upload, Trash2, Crosshair, ChevronDown } from 'lucide-react';

interface WorldEditorProps {
  onBack: () => void;
}

const NODE_TYPES = ['CITY', 'VILLAGE', 'LANDMARK', 'DUNGEON'];
const FACTIONS = ['kingdom', 'empire', 'bandits', 'neutral', 'elves', 'dwarves'];
const RESOURCES = ['iron_ingot', 'gold', 'grain', 'elven_silk', 'mana_crystal', 'red_herb', 'blue_herb'];

export const WorldEditor: React.FC<WorldEditorProps> = ({ onBack }) => {
  const [nodes, setNodes] = useState<Record<string, WorldNode>>(JSON.parse(JSON.stringify(INITIAL_WORLD_NODES)));
  const [mapImage, setMapImage] = useState<string>(assetService.getWorldMapUrl());
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [mode, setMode] = useState<'SELECT' | 'CONNECT'>('SELECT');
  const [dragNodeId, setDragNodeId] = useState<string | null>(null);
  const [isInspectorOpen, setIsInspectorOpen] = useState(false); // Mobile toggle
  
  const mapRef = useRef<HTMLDivElement>(null);

  // --- MAP INTERACTIONS ---

  const handleMapClick = (e: React.MouseEvent) => {
    if (dragNodeId) return; 
    if (e.target === mapRef.current) {
        setSelectedNodeId(null);
        setIsInspectorOpen(false);
    }
  };

  const handleNodeClick = (nodeId: string, e: React.MouseEvent) => {
      e.stopPropagation();
      
      if (mode === 'CONNECT') {
          if (selectedNodeId) {
              if (selectedNodeId !== nodeId) {
                  toggleConnection(selectedNodeId, nodeId);
                  setSelectedNodeId(nodeId); 
              } else {
                  setSelectedNodeId(null);
              }
          } else {
              setSelectedNodeId(nodeId);
          }
      } else {
          setSelectedNodeId(nodeId);
          setIsInspectorOpen(true); // Open sheet on mobile
      }
  };

  const handlePointerDown = (nodeId: string, e: React.PointerEvent) => {
      e.stopPropagation();
      // Only process primary button
      if (e.button !== 0) return;
      
      if (mode === 'CONNECT') return;

      // Capture pointer to ensure smooth dragging even if cursor leaves node bounds visually
      const target = e.currentTarget as HTMLDivElement;
      target.setPointerCapture(e.pointerId);

      setDragNodeId(nodeId);
      setSelectedNodeId(nodeId);
      setIsInspectorOpen(false); // Minimize while dragging
  };

  const handlePointerMove = (e: React.PointerEvent) => {
      if (!dragNodeId || !mapRef.current) return;
      e.preventDefault(); 

      const rect = mapRef.current.getBoundingClientRect();
      const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
      const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));

      setNodes(prev => ({
          ...prev,
          [dragNodeId]: { ...prev[dragNodeId], x, y }
      }));
  };

  const handlePointerUp = (e: React.PointerEvent) => {
      if (dragNodeId) {
          e.stopPropagation();
          const target = e.currentTarget as HTMLDivElement;
          // Release capture if implicit capture logic needs explicit release, though usually auto-released on up
          if (target.hasPointerCapture && target.hasPointerCapture(e.pointerId)) {
             target.releasePointerCapture(e.pointerId);
          }
          setDragNodeId(null);
      }
  };

  // --- LOGIC ---

  const toggleConnection = (idA: string, idB: string) => {
      setNodes(prev => {
          const next = { ...prev };
          const nodeA = { ...next[idA] };
          const nodeB = { ...next[idB] };

          if (nodeA.neighbors.includes(idB)) {
              nodeA.neighbors = nodeA.neighbors.filter(n => n !== idB);
              nodeB.neighbors = nodeB.neighbors.filter(n => n !== idA);
          } else {
              nodeA.neighbors = [...nodeA.neighbors, idB];
              nodeB.neighbors = [...nodeB.neighbors, idA];
          }

          next[idA] = nodeA;
          next[idB] = nodeB;
          return next;
      });
  };

  const addNode = () => {
      const id = `node_${Date.now()}`;
      const newNode: WorldNode = {
          id,
          name: 'New Location',
          type: 'LANDMARK',
          description: 'An unexplored area.',
          x: 50, y: 50,
          neighbors: [],
          backgroundImage: 'default_bg.jpg',
          presentAgentIds: [],
          stability: 50,
          blightLevel: 0,
          controllingFaction: 'neutral',
          resources: []
      };
      setNodes(prev => ({ ...prev, [id]: newNode }));
      setSelectedNodeId(id);
      setMode('SELECT'); 
      setIsInspectorOpen(true);
  };

  const deleteNode = (id: string) => {
      if (!confirm("Delete node?")) return;
      
      setNodes(prev => {
          const next = { ...prev };
          Object.values(next).forEach((node: WorldNode) => {
              node.neighbors = node.neighbors.filter(n => n !== id);
          });
          delete next[id];
          return next;
      });
      setSelectedNodeId(null);
      setIsInspectorOpen(false);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) {
          const reader = new FileReader();
          reader.onloadend = () => {
              setMapImage(reader.result as string);
          };
          reader.readAsDataURL(file);
      }
  };

  const handleSave = () => {
      try {
          const existingData = localStorage.getItem('dungeon_mods');
          const mods = existingData ? JSON.parse(existingData) : { agents: [], items: [], spells: [], worldNodes: {} };
          
          mods.worldNodes = nodes;
          mods.customMapImage = mapImage;

          localStorage.setItem('dungeon_mods', JSON.stringify(mods));
          alert("World Map Saved!");
      } catch (e) {
          console.error(e);
          alert("Failed to save.");
      }
  };

  const updateSelectedNode = (updates: Partial<WorldNode>) => {
      if (!selectedNodeId) return;
      setNodes(prev => ({
          ...prev,
          [selectedNodeId]: { ...prev[selectedNodeId], ...updates }
      }));
  };

  const selectedNode = selectedNodeId ? nodes[selectedNodeId] : null;

  return (
    <div className="flex flex-col h-full bg-stone-950 text-stone-200 overflow-hidden relative">
      
      {/* Header */}
      <div className="p-4 border-b border-stone-800 bg-stone-900 flex justify-between items-center shadow-lg z-10 shrink-0">
        <button onClick={onBack} className="flex items-center gap-2 text-stone-400 hover:text-white transition-colors active:scale-95">
          <ArrowLeft size={18} />
        </button>
        <h2 className="text-lg font-serif font-bold text-rpg-gold tracking-widest uppercase flex items-center gap-2">
            <MapIcon size={20} /> <span className="hidden md:inline">Cartographer</span>
        </h2>
        <button 
          onClick={handleSave}
          className="bg-green-700 hover:bg-green-600 text-white px-3 py-1.5 rounded-lg flex items-center gap-2 font-bold text-xs uppercase tracking-wider shadow-lg transition-all active:scale-95"
        >
          <Save size={16} /> Save
        </button>
      </div>

      <div className="flex-1 flex overflow-hidden relative">
          
          {/* MAP CANVAS */}
          <div className="flex-1 relative bg-stone-900 overflow-hidden flex items-center justify-center">
              
              {/* Toolbar */}
              <div className="absolute top-4 left-4 z-20 flex flex-col gap-2">
                  <label className="bg-stone-800 p-3 rounded-full border border-stone-700 text-stone-400 hover:text-white hover:border-rpg-gold cursor-pointer shadow-xl transition-all active:scale-95" title="Upload Map">
                      <Upload size={20} />
                      <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
                  </label>
                  <button onClick={addNode} className="bg-stone-800 p-3 rounded-full border border-stone-700 text-stone-400 hover:text-green-400 hover:border-green-500 shadow-xl transition-all active:scale-95" title="Add Node">
                      <Plus size={20} />
                  </button>
                  <button 
                    onClick={() => setMode(mode === 'CONNECT' ? 'SELECT' : 'CONNECT')} 
                    className={`p-3 rounded-full border shadow-xl transition-all active:scale-95 ${mode === 'CONNECT' ? 'bg-blue-900 border-blue-500 text-blue-200' : 'bg-stone-800 border-stone-700 text-stone-400 hover:text-white'}`} 
                    title="Link Mode"
                  >
                      <LinkIcon size={20} />
                  </button>
              </div>

              {/* Map Container */}
              <div 
                ref={mapRef}
                className={`relative aspect-square w-full max-w-full md:max-w-[80vh] bg-black shadow-2xl ${mode === 'CONNECT' ? 'cursor-crosshair' : 'cursor-default'}`}
                onClick={handleMapClick}
                // We use touch-action: none to prevent scrolling while dragging on map
                style={{ touchAction: 'none' }}
                onPointerMove={handlePointerMove}
              >
                  <img src={mapImage} className="absolute inset-0 w-full h-full object-cover pointer-events-none opacity-50" />
                  <div className="absolute inset-0 pointer-events-none opacity-10" 
                       style={{ backgroundImage: 'linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)', backgroundSize: '25px 25px' }}>
                  </div>

                  <svg className="absolute inset-0 w-full h-full pointer-events-none">
                      {Object.values(nodes).map((node: WorldNode) => (
                          node.neighbors.map(nId => {
                              const neighbor = nodes[nId];
                              if (!neighbor) return null;
                              return (
                                  <line 
                                    key={`${node.id}-${nId}`}
                                    x1={`${node.x}%`} y1={`${node.y}%`}
                                    x2={`${neighbor.x}%`} y2={`${neighbor.y}%`}
                                    stroke={mode === 'CONNECT' && (selectedNodeId === node.id || selectedNodeId === nId) ? "#3b82f6" : "#57534e"}
                                    strokeWidth="2"
                                    strokeDasharray="4"
                                  />
                              );
                          })
                      ))}
                  </svg>

                  {Object.values(nodes).map((node: WorldNode) => {
                      const isSelected = selectedNodeId === node.id;
                      return (
                          <div
                            key={node.id}
                            onPointerDown={(e) => handlePointerDown(node.id, e)}
                            onPointerUp={handlePointerUp}
                            onClick={(e) => handleNodeClick(node.id, e)}
                            className={`
                                absolute w-8 h-8 -ml-4 -mt-4 rounded-full border-2 transition-transform shadow-lg flex items-center justify-center group touch-none
                                ${mode === 'CONNECT' ? 'cursor-pointer' : 'cursor-grab active:cursor-grabbing'}
                                ${isSelected ? 'scale-125 border-white bg-rpg-gold z-20' : 'bg-stone-800 border-stone-500 hover:border-rpg-gold'}
                            `}
                            style={{ left: `${node.x}%`, top: `${node.y}%` }}
                          >
                              {/* Selection Ring */}
                              {isSelected && <div className="absolute inset-0 -m-3 rounded-full border border-white animate-ping opacity-50 pointer-events-none"></div>}
                          </div>
                      );
                  })}
              </div>
          </div>

          {/* RIGHT: INSPECTOR (Desktop) / BOTTOM SHEET (Mobile) */}
          <div className={`
              fixed md:static inset-x-0 bottom-0 z-30
              flex flex-col bg-stone-900 border-t md:border-l border-stone-800 
              transition-all duration-300 ease-out
              ${isInspectorOpen && selectedNode ? 'h-[45%] md:h-full md:w-80 translate-y-0' : 'h-0 md:h-full md:w-0 translate-y-full md:translate-y-0'}
          `}>
              {/* Drag Handle (Mobile Only) */}
              <div className="md:hidden w-full h-6 flex items-center justify-center bg-stone-800 rounded-t-xl cursor-pointer border-t border-stone-700" onClick={() => setIsInspectorOpen(!isInspectorOpen)}>
                  <div className="w-12 h-1 bg-stone-600 rounded-full"></div>
              </div>

              {selectedNode ? (
                  <div className="flex-1 overflow-y-auto p-4 space-y-6">
                      <div className="flex justify-between items-start">
                          <h3 className="text-rpg-gold font-bold text-lg uppercase tracking-wide">Edit Location</h3>
                          <button onClick={() => setIsInspectorOpen(false)} className="md:hidden p-1 bg-stone-800 rounded-full"><ChevronDown size={20}/></button>
                      </div>

                      {/* Identity */}
                      <div className="space-y-3">
                          <div>
                            <label className="block text-[10px] font-bold text-stone-500 uppercase mb-1">ID</label>
                            <input disabled value={selectedNode.id} className="w-full bg-stone-950 border border-stone-800 rounded p-2 text-xs font-mono text-stone-500" />
                          </div>
                          
                          <div>
                            <label className="block text-[10px] font-bold text-stone-500 uppercase mb-1">Name</label>
                            <input 
                                value={selectedNode.name} 
                                onChange={e => updateSelectedNode({ name: e.target.value })}
                                className="w-full bg-stone-800 border border-stone-700 rounded p-2 text-base md:text-sm font-bold text-white focus:border-rpg-gold outline-none" 
                            />
                          </div>

                          <div className="grid grid-cols-2 gap-3">
                              <div>
                                <label className="block text-[10px] font-bold text-stone-500 uppercase mb-1">Type</label>
                                <select 
                                    value={selectedNode.type} 
                                    onChange={e => updateSelectedNode({ type: e.target.value as any })}
                                    className="w-full bg-stone-800 border border-stone-700 rounded p-2 text-sm text-stone-300 outline-none"
                                >
                                    {NODE_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                                </select>
                              </div>
                              <div>
                                <label className="block text-[10px] font-bold text-stone-500 uppercase mb-1">Faction</label>
                                <select 
                                    value={selectedNode.controllingFaction} 
                                    onChange={e => updateSelectedNode({ controllingFaction: e.target.value })}
                                    className="w-full bg-stone-800 border border-stone-700 rounded p-2 text-sm text-stone-300 outline-none"
                                >
                                    {FACTIONS.map(f => <option key={f} value={f}>{f}</option>)}
                                </select>
                              </div>
                          </div>
                      </div>

                      {/* Description */}
                      <div>
                          <label className="block text-[10px] font-bold text-stone-500 uppercase mb-1">Description</label>
                          <textarea 
                            value={selectedNode.description} 
                            onChange={e => updateSelectedNode({ description: e.target.value })}
                            className="w-full bg-stone-800 border border-stone-700 rounded p-2 text-base md:text-xs text-stone-400 h-24 resize-none focus:border-rpg-gold outline-none" 
                          />
                      </div>

                      {/* Sliders */}
                      <div className="bg-stone-950/50 p-4 rounded-xl border border-stone-800 space-y-4">
                          <div>
                              <div className="flex justify-between text-[10px] font-bold uppercase text-stone-500 mb-2">
                                  <span>Stability</span>
                                  <span className="text-blue-400">{selectedNode.stability}%</span>
                              </div>
                              <input 
                                type="range" min="0" max="100" 
                                value={selectedNode.stability} 
                                onChange={e => updateSelectedNode({ stability: parseInt(e.target.value) })}
                                className="w-full h-2 bg-stone-700 rounded-lg appearance-none cursor-pointer accent-blue-500"
                              />
                          </div>
                          <div>
                              <div className="flex justify-between text-[10px] font-bold uppercase text-stone-500 mb-2">
                                  <span>Blight Level</span>
                                  <span className="text-purple-400">{selectedNode.blightLevel}%</span>
                              </div>
                              <input 
                                type="range" min="0" max="100" 
                                value={selectedNode.blightLevel} 
                                onChange={e => updateSelectedNode({ blightLevel: parseInt(e.target.value) })}
                                className="w-full h-2 bg-stone-700 rounded-lg appearance-none cursor-pointer accent-purple-500"
                              />
                          </div>
                      </div>

                      <TagSelector 
                        label="Resources"
                        options={RESOURCES}
                        selected={selectedNode.resources}
                        onChange={tags => updateSelectedNode({ resources: tags })}
                        color="green"
                      />

                      <button 
                        onClick={() => deleteNode(selectedNode.id)}
                        className="w-full py-3 flex items-center justify-center gap-2 text-xs font-bold uppercase text-red-400 border border-red-900/30 rounded-lg hover:bg-red-900/20 transition-colors"
                      >
                          <Trash2 size={16} /> Delete Location
                      </button>
                      
                      {/* Spacer for bottom safe area on mobile */}
                      <div className="h-8 md:h-0"></div>
                  </div>
              ) : (
                  <div className="hidden md:flex h-full flex-col items-center justify-center text-stone-600 text-center space-y-4 p-4">
                      <Crosshair size={48} className="opacity-20" />
                      <div>
                          <p className="text-sm font-bold">No Location Selected</p>
                          <p className="text-xs mt-1">Tap a node to edit properties.</p>
                      </div>
                  </div>
              )}
          </div>

      </div>
    </div>
  );
};
