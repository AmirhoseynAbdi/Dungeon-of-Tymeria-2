
import React from 'react';
import { WorldNode } from '../types';
import { assetService } from '../services/assetService';

interface WorldMapProps {
  nodes: Record<string, WorldNode>;
  activeNodeId?: string; // Current player location
  selectedNodeId?: string; // Node clicked by user
  reachableNodeIds?: string[]; // Nodes that can be traveled to
  onNodeClick: (nodeId: string) => void;
}

const FACTION_COLORS: Record<string, string> = {
  'kingdom': '#3b82f6', // blue
  'empire': '#ef4444', // red
  'dwarves': '#f97316', // orange
  'elves': '#22c55e', // green
  'neutral': '#a1a1aa', // gray
  'bandits': '#1f2937', // dark
};

export const WorldMap: React.FC<WorldMapProps> = ({ 
  nodes, 
  activeNodeId, 
  selectedNodeId, 
  reachableNodeIds = [], 
  onNodeClick 
}) => {
  const nodeList: WorldNode[] = Object.values(nodes);

  return (
    <div className="relative w-full aspect-square bg-gray-900 rounded-lg overflow-hidden border-2 border-rpg-gold shadow-2xl">
      {/* Background Map Image */}
      <img 
        src={assetService.getWorldMapUrl()} 
        alt="World Map" 
        className="absolute inset-0 w-full h-full object-cover opacity-50 grayscale hover:grayscale-0 transition-all duration-1000"
      />
      
      {/* Grid Overlay */}
      <div className="absolute inset-0" 
           style={{ 
             backgroundImage: 'linear-gradient(rgba(255, 255, 255, 0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(255, 255, 255, 0.05) 1px, transparent 1px)', 
             backgroundSize: '20px 20px' 
           }}>
      </div>

      {/* SVG Layer for Roads/Connections */}
      <svg className="absolute inset-0 w-full h-full pointer-events-none">
        {nodeList.map(node => (
          node.neighbors.map(neighborId => {
            const neighbor = nodes[neighborId];
            if (!neighbor) return null;
            
            const isPathActive = (node.id === activeNodeId && neighborId === selectedNodeId) || 
                                 (neighborId === activeNodeId && node.id === selectedNodeId);
            
            return (
              <line 
                key={`${node.id}-${neighborId}`}
                x1={`${node.x}%`} 
                y1={`${node.y}%`} 
                x2={`${neighbor.x}%`} 
                y2={`${neighbor.y}%`} 
                stroke={isPathActive ? "#dbbc7f" : "#4b5563"}
                strokeWidth={isPathActive ? "3" : "1"}
                strokeDasharray={isPathActive ? "none" : "4 2"}
                className="transition-all duration-300"
              />
            );
          })
        ))}
      </svg>

      {/* Nodes Layer */}
      {nodeList.map(node => {
        const factionColor = FACTION_COLORS[node.controllingFaction] || '#fff';
        const isActiveLocation = activeNodeId === node.id;
        const isSelected = selectedNodeId === node.id;
        const isReachable = reachableNodeIds.includes(node.id);

        let scaleClass = 'scale-100';
        if (isActiveLocation) scaleClass = 'scale-125 z-20';
        else if (isSelected) scaleClass = 'scale-110 z-20';

        let borderClass = 'border-gray-800';
        if (isActiveLocation) borderClass = 'border-white shadow-[0_0_15px_white]';
        else if (isSelected) borderClass = 'border-rpg-gold shadow-[0_0_10px_#dbbc7f]';
        else if (isReachable) borderClass = 'border-green-500/50 shadow-[0_0_5px_green]';

        return (
          <button
            key={node.id}
            onClick={() => onNodeClick(node.id)}
            className={`absolute transform -translate-x-1/2 -translate-y-1/2 group transition-all duration-300 z-10 ${scaleClass}`}
            style={{ left: `${node.x}%`, top: `${node.y}%` }}
          >
            {/* Blight Aura */}
            {node.blightLevel > 20 && (
               <div className="absolute inset-0 -m-2 rounded-full bg-purple-500/30 animate-pulse blur-md pointer-events-none"></div>
            )}
            
            {/* Reachable Pulse */}
            {isReachable && !isActiveLocation && !isSelected && (
                <div className="absolute inset-0 -m-1 rounded-full border border-green-500/30 animate-ping pointer-events-none"></div>
            )}

            {/* Node Icon */}
            <div 
              className={`w-4 h-4 rounded-full border-2 ${borderClass} transition-all duration-300`}
              style={{ backgroundColor: factionColor }}
            >
               {isActiveLocation && (
                 <div className="absolute inset-0 flex items-center justify-center">
                    <div className="w-1.5 h-1.5 bg-white rounded-full animate-pulse"></div>
                 </div>
               )}
            </div>

            {/* Label Tooltip */}
            <div className={`absolute top-6 left-1/2 -translate-x-1/2 whitespace-nowrap bg-black/80 px-2 py-1 rounded text-[10px] text-white border border-gray-700 pointer-events-none transition-opacity z-30 ${isSelected || isActiveLocation ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}>
              <div className="font-bold text-rpg-gold">{node.name}</div>
              {isActiveLocation && <div className="text-[9px] text-blue-300 font-bold uppercase tracking-wider text-center">You are here</div>}
            </div>
          </button>
        );
      })}
    </div>
  );
};
