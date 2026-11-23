
import React from 'react';
import { WorldNode } from '../types';
import { assetService } from '../services/assetService';
import {
  Castle,
  Compass,
  Droplets,
  Home,
  Mountain,
  Skull,
  Snowflake,
  Sun,
  Trees,
} from 'lucide-react';

import { LocationStoryMarker } from '../services/storyTreeService';

interface WorldMapProps {
  nodes: Record<string, WorldNode>;
  activeNodeId?: string; // Current player location
  selectedNodeId?: string; // Node clicked by user
  reachableNodeIds?: string[]; // Nodes that can be traveled to
  storyLocationMarkers?: Record<string, LocationStoryMarker>;
  onNodeClick: (nodeId: string) => void;
}

const FACTION_ACCENTS: Record<string, string> = {
  kingdom: '#3b82f6',
  empire: '#ef4444',
  dwarves: '#f97316',
  elves: '#22c55e',
  neutral: '#a1a1aa',
  bandits: '#6b7280',
  horde: '#b91c1c',
  none: '#9ca3af',
};

const COMPACT_NODE_NAMES: Record<string, string> = {
  crossroads: 'Crossroads',
  oakhaven_town: 'Oakhaven',
  millbrook_town: 'Millbrook',
  highhaven_city: 'Highhaven',
  miners_path: "Miner's Path",
  ironhold: 'Ironhold',
  alerion: 'Alerion',
  farm_fields: 'Harveststead',
  whispering_woods: 'Whispering Woods',
  eldoria: 'Eldoria',
  silverlake: 'Silverlake',
  highpass: 'Frostwind Pass',
  obsidian_gate: 'Obsidian Gate',
};

function getCompactNodeLabel(node: WorldNode): string {
  if (COMPACT_NODE_NAMES[node.id]) return COMPACT_NODE_NAMES[node.id];
  const stripped = node.name.replace(/^The\s+/i, '').trim();
  if (stripped.length <= 16) return stripped;
  const words = stripped.split(/\s+/);
  return words.slice(0, 2).join(' ');
}

function getEdgeSeed(key: string): number {
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

/**
 * Generates an organic, slightly swirly S-curve cubic Bezier road path between two map coordinates (0-100 viewBox space).
 */
export function buildSwirlyRoadPath(
  from: { id: string; x: number; y: number },
  to: { id: string; x: number; y: number }
): string {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 0.01) return `M ${from.x} ${from.y} L ${to.x} ${to.y}`;

  const nx = -dy / dist;
  const ny = dx / dist;
  const canonicalKey = [from.id, to.id].sort().join('__');
  const seed = getEdgeSeed(canonicalKey);
  const sign = seed % 2 === 0 ? 1 : -1;
  const secondarySign = seed % 3 === 0 ? 0.55 : -0.85;
  const swirlAmp = Math.min(5.2, Math.max(2.1, dist * 0.14));

  const c1x = from.x + dx * 0.33 + nx * swirlAmp * sign;
  const c1y = from.y + dy * 0.33 + ny * swirlAmp * sign;
  const c2x = from.x + dx * 0.67 + nx * swirlAmp * sign * secondarySign;
  const c2y = from.y + dy * 0.67 + ny * swirlAmp * sign * secondarySign;

  return `M ${from.x.toFixed(2)} ${from.y.toFixed(2)} C ${c1x.toFixed(2)} ${c1y.toFixed(2)}, ${c2x.toFixed(2)} ${c2y.toFixed(2)}, ${to.x.toFixed(2)} ${to.y.toFixed(2)}`;
}

function renderNodeIcon(node: WorldNode, isActive: boolean, isSelected: boolean) {
  const colorClass = isActive
    ? 'text-[#0b0d0e]'
    : isSelected
      ? 'text-[#f3efe7]'
      : 'text-stone-200';
  const size = 12;

  if (node.type === 'CITY') return <Castle size={size} className={colorClass} />;
  if (node.type === 'VILLAGE') return <Home size={size} className={colorClass} />;
  if (node.type === 'DUNGEON') {
    if (node.environmentTheme === 'forest') return <Trees size={size} className={colorClass} />;
    if (node.environmentTheme === 'tundra') return <Snowflake size={size} className={colorClass} />;
    return <Skull size={size} className={colorClass} />;
  }

  switch (node.environmentTheme) {
    case 'mountain':
      return <Mountain size={size} className={colorClass} />;
    case 'swamp':
      return <Droplets size={size} className={colorClass} />;
    case 'desert':
      return <Sun size={size} className={colorClass} />;
    case 'forest':
      return <Trees size={size} className={colorClass} />;
    case 'tundra':
      return <Snowflake size={size} className={colorClass} />;
    default:
      return <Compass size={size} className={colorClass} />;
  }
}

export const WorldMap: React.FC<WorldMapProps> = ({
  nodes,
  activeNodeId,
  selectedNodeId,
  reachableNodeIds = [],
  storyLocationMarkers = {},
  onNodeClick,
}) => {
  const nodeList: WorldNode[] = Object.values(nodes);

  // Deduplicate undirected road connections cleanly so curves stay crisp
  const uniqueEdges: Array<{ key: string; from: WorldNode; to: WorldNode }> = [];
  const seenEdges = new Set<string>();

  nodeList.forEach(node => {
    (node.neighbors || []).forEach(neighborId => {
      const neighbor = nodes[neighborId];
      if (!neighbor) return;
      const canonical = [node.id, neighbor.id].sort().join('__');
      if (seenEdges.has(canonical)) return;
      seenEdges.add(canonical);
      const [first, second] = node.id < neighbor.id ? [node, neighbor] : [neighbor, node];
      uniqueEdges.push({ key: canonical, from: first, to: second });
    });
  });

  return (
    <div className="relative w-full aspect-square bg-[#0e1013] rounded-xl overflow-hidden border border-white/12 shadow-xl select-none">
      {/* Background Map Image */}
      <img
        src={assetService.getWorldMapUrl()}
        alt="World Map"
        className="absolute inset-0 w-full h-full object-cover opacity-35 grayscale"
      />

      {/* Subtle Cartographic Vignette */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 50% 50%, rgba(14,16,19,0.08) 35%, rgba(8,10,12,0.72) 100%)',
        }}
      />

      {/* SVG Layer for Swirly Small Road-Like Connections */}
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full pointer-events-none"
      >
        {uniqueEdges.map(({ key, from, to }) => {
          const isPathActive =
            (from.id === activeNodeId && to.id === selectedNodeId) ||
            (to.id === activeNodeId && from.id === selectedNodeId);
          const isFromCurrent = from.id === activeNodeId || to.id === activeNodeId;
          const d = buildSwirlyRoadPath(from, to);

          return (
            <g key={key}>
              {/* Outer dark roadbed halo */}
              <path
                d={d}
                fill="none"
                stroke="rgba(11, 13, 14, 0.78)"
                strokeWidth={isPathActive ? 1.55 : isFromCurrent ? 1.15 : 0.95}
                strokeLinecap="round"
              />
              {/* Swirly inner trail line */}
              <path
                d={d}
                fill="none"
                stroke={
                  isPathActive
                    ? '#d9b664'
                    : isFromCurrent
                      ? 'rgba(52, 211, 153, 0.72)'
                      : 'rgba(182, 168, 142, 0.45)'
                }
                strokeWidth={isPathActive ? 0.68 : 0.42}
                strokeDasharray={isPathActive ? 'none' : '1.4 1.15'}
                strokeLinecap="round"
              />
            </g>
          );
        })}
      </svg>

      {/* Map Nodes Layer with Icons, Small Names & Simple Player Location Highlight */}
      {nodeList.map(node => {
        const factionKey = (node.controllingFaction || 'neutral').toLowerCase();
        const factionColor = FACTION_ACCENTS[factionKey] || '#9ca3af';
        const isActiveLocation = activeNodeId === node.id;
        const isSelected = selectedNodeId === node.id;
        const isReachable = reachableNodeIds.includes(node.id);
        const label = getCompactNodeLabel(node);
        const storyMarker = storyLocationMarkers[node.id];
        const hasActiveStory = Boolean(storyMarker?.activeNode);
        const hasAvailableStory = (storyMarker?.availableNodes?.length || 0) > 0;

        return (
          <button
            key={node.id}
            type="button"
            title={
              storyMarker?.activeNode
                ? `${node.name} — Active Story Focus: ${storyMarker.activeNode.title}`
                : hasAvailableStory
                  ? `${node.name} — Story Focus Available: ${storyMarker.availableNodes[0].title}`
                  : node.name
            }
            data-testid={`map-node-${node.id}`}
            data-player-here={isActiveLocation ? 'true' : undefined}
            data-story-focus={hasActiveStory ? 'active' : hasAvailableStory ? 'available' : undefined}
            onClick={() => onNodeClick(node.id)}
            className={`absolute -translate-x-1/2 -translate-y-1/2 group flex flex-col items-center cursor-pointer transition-transform duration-150 focus:outline-none ${
              isActiveLocation
                ? 'z-30 scale-110'
                : isSelected
                  ? 'z-25 scale-105'
                  : 'z-10 hover:scale-105'
            }`}
            style={{ left: `${node.x}%`, top: `${node.y}%` }}
          >
            {/* Node Medallion + Simple Player Highlight Effect */}
            <div className="relative flex items-center justify-center">
              {isActiveLocation && (
                <>
                  <span
                    aria-hidden="true"
                    className="absolute -inset-2 rounded-full bg-[#d9b664]/20 blur-[2px] pointer-events-none"
                  />
                  <span
                    aria-hidden="true"
                    className="absolute -inset-1 rounded-full border border-[#d9b664]/80 pointer-events-none"
                  />
                </>
              )}

              <div
                className={`w-6 h-6 sm:w-7 sm:h-7 rounded-full border flex items-center justify-center shadow-md transition-colors ${
                  isActiveLocation
                    ? 'bg-[#d9b664] border-[#fff3d1] shadow-[0_0_16px_rgba(217,182,100,0.85)]'
                    : isSelected
                      ? 'bg-[#1c2026] border-[#d9b664] shadow-[0_0_10px_rgba(217,182,100,0.45)]'
                      : isReachable
                        ? 'bg-[#151a1d] border-emerald-400/80 shadow-[0_0_8px_rgba(52,211,153,0.28)]'
                        : 'bg-[#121519]/95 border-white/20 group-hover:border-white/50'
                }`}
              >
                {renderNodeIcon(node, isActiveLocation, isSelected)}
              </div>

              {/* Story Focus Marker Pin (Top-Right of Node Medallion) */}
              {(hasActiveStory || hasAvailableStory) && (
                <span
                  aria-label={hasActiveStory ? 'Active Story Focus' : 'Available Story Focus'}
                  className={`absolute -top-1.5 -right-1.5 w-3.5 h-3.5 rounded-full border border-[#0b0d0e] flex items-center justify-center text-[8px] font-bold leading-none shadow ${
                    hasActiveStory
                      ? 'bg-[#d9b664] text-[#0b0d0e]'
                      : 'bg-[#1a1f26] text-[#d9b664] border-[#d9b664]/80'
                  }`}
                >
                  ★
                </span>
              )}

              {/* Tiny Faction Rim Dot (only non-player nodes for subtle territory cue without clutter) */}
              {!isActiveLocation && (
                <span
                  aria-hidden="true"
                  className="absolute -bottom-0.5 -right-0.5 w-2 h-2 rounded-full border border-[#0b0d0e]"
                  style={{ backgroundColor: factionColor }}
                />
              )}
            </div>

            {/* Compact Node Name Directly Below Icon (No big player stamp) */}
            <span
              className={`mt-1 px-1.5 py-0.5 rounded text-[9px] sm:text-[10px] leading-none whitespace-nowrap tracking-tight pointer-events-none ${
                isActiveLocation
                  ? 'bg-[#0b0d0e]/90 text-[#f8e3a3] font-semibold'
                  : isSelected
                    ? 'bg-[#0b0d0e]/90 text-[#f3efe7] font-semibold'
                    : isReachable
                      ? 'bg-[#0b0d0e]/80 text-emerald-200 font-medium'
                      : 'bg-[#0b0d0e]/75 text-stone-300 font-medium'
              }`}
            >
              {label}
            </span>
          </button>
        );
      })}
    </div>
  );
};

