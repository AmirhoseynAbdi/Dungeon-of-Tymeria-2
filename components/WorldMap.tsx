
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
    <div className="relative w-full aspect-square bg-[#111316] rounded-xl overflow-hidden border border-white/12 shadow-xl">
      {/* Background Map Image */}
      <img
        src={assetService.getWorldMapUrl()}
        alt="World Map"
        className="absolute inset-0 w-full h-full object-cover opacity-40 grayscale"
      />

      {/* Grid Overlay */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage:
            'linear-gradient(rgba(255, 255, 255, 0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(255, 255, 255, 0.04) 1px, transparent 1px)',
          backgroundSize: '24px 24px',
        }}
      />

      {/* SVG Layer for Roads/Connections */}
      <svg className="absolute inset-0 w-full h-full pointer-events-none">
        {nodeList.map(node =>
          node.neighbors.map(neighborId => {
            const neighbor = nodes[neighborId];
            if (!neighbor) return null;

            const isPathActive =
              (node.id === activeNodeId && neighborId === selectedNodeId) ||
              (neighborId === activeNodeId && node.id === selectedNodeId);

            return (
              <line
                key={`${node.id}-${neighborId}`}
                x1={`${node.x}%`}
                y1={`${node.y}%`}
                x2={`${neighbor.x}%`}
                y2={`${neighbor.y}%`}
                stroke={isPathActive ? '#d9b664' : '#4b5563'}
                strokeWidth={isPathActive ? '2.5' : '1'}
                strokeDasharray={isPathActive ? 'none' : '4 3'}
                className="transition-all duration-200"
              />
            );
          })
        )}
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

        let borderClass = 'border-[#0b0d0e]';
        if (isActiveLocation) borderClass = 'border-white shadow-[0_0_12px_rgba(255,255,255,0.6)]';
        else if (isSelected) borderClass = 'border-[#d9b664] shadow-[0_0_10px_rgba(217,182,100,0.6)]';
        else if (isReachable) borderClass = 'border-emerald-400';

        return (
          <button
            key={node.id}
            onClick={() => onNodeClick(node.id)}
            className={`absolute transform -translate-x-1/2 -translate-y-1/2 group transition-all duration-200 z-10 ${scaleClass}`}
            style={{ left: `${node.x}%`, top: `${node.y}%` }}
          >
            {/* Node Icon */}
            <div
              className={`w-4 h-4 rounded-full border-2 ${borderClass} transition-all duration-200 flex items-center justify-center`}
              style={{ backgroundColor: factionColor }}
            >
              {isActiveLocation && <div className="w-1.5 h-1.5 bg-white rounded-full" />}
            </div>

            {/* Label Tooltip */}
            <div
              className={`absolute top-5 left-1/2 -translate-x-1/2 whitespace-nowrap bg-[#111316]/95 px-2 py-1 rounded-lg text-[10px] text-white border border-white/12 pointer-events-none transition-opacity z-30 ${
                isSelected || isActiveLocation ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
              }`}
            >
              <div className="font-semibold text-[#f3efe7]">{node.name}</div>
              {isActiveLocation && (
                <div className="text-[9px] text-sky-300 font-medium text-center">You are here</div>
              )}
            </div>
          </button>
        );
      })}
    </div>
  );
};
