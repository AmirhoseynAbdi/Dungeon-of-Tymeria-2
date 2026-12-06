import React from 'react';
import { WorldNode } from '../types';
import { assetService } from '../services/assetService';
import {
  GOTHAM_COMPACT_NODE_LABELS,
  GOTHAM_WORLD_NODE_OVERRIDES,
  MARIO_COMPACT_NODE_LABELS,
  MARIO_WORLD_NODE_OVERRIDES,
  STOCK_TYMERIA_WORLD_NODE_NAMES,
} from '../services/packContentService';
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
  // Chronicles of Tymeria
  kingdom: '#3b82f6',
  empire: '#ef4444',
  dwarves: '#f97316',
  elves: '#22c55e',
  neutral: '#a1a1aa',
  bandits: '#6b7280',
  horde: '#b91c1c',
  none: '#9ca3af',
  // Gotham: Nocturne of Shadows
  gcpd: '#60a5fa',
  wayne: '#f5c46b',
  rogues: '#34d399',
  syndicate: '#f87171',
  arkham: '#a855f7',
  // Super Mario / Mushroom Kingdom
  mushroom_kingdom: '#f472b6',
  toad_brigade: '#38bdf8',
  yoshi_clan: '#4ade80',
  koopa_troop: '#fb923c',
  boo_legion: '#c084fc',
  star_council: '#fde047',
};

const COMPACT_TYMERIA_NODE_NAMES: Record<string, string> = {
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

export function getCompactNodeLabel(node: WorldNode): string {
  const stockTymeriaName = STOCK_TYMERIA_WORLD_NODE_NAMES[node.id];
  if (stockTymeriaName && node.name === stockTymeriaName && COMPACT_TYMERIA_NODE_NAMES[node.id]) {
    return COMPACT_TYMERIA_NODE_NAMES[node.id];
  }
  const gothamNode = GOTHAM_WORLD_NODE_OVERRIDES[node.id];
  if (gothamNode && node.name === gothamNode.name && GOTHAM_COMPACT_NODE_LABELS[node.id]) {
    return GOTHAM_COMPACT_NODE_LABELS[node.id];
  }
  const marioNode = MARIO_WORLD_NODE_OVERRIDES[node.id];
  if (marioNode && node.name === marioNode.name && MARIO_COMPACT_NODE_LABELS[node.id]) {
    return MARIO_COMPACT_NODE_LABELS[node.id];
  }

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
  const swirlAmp = Math.min(4.6, Math.max(1.8, dist * 0.12));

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
  const packTheme = assetService.getPackAssetTheme();
  const isCustomCartographicPack = packTheme === 'gotham' || packTheme === 'mario';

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
    <div
      data-testid="world-map-canvas"
      data-map-theme={packTheme}
      className="relative w-full aspect-square bg-[#0e1013] rpg-card-frame rounded-xl overflow-hidden shadow-2xl select-none"
    >
      {/* Background Map Image */}
      <div
        className="absolute inset-0"
        style={{
          background:
            packTheme === 'mario'
              ? 'radial-gradient(circle at 50% 45%, #165e9c 0%, #0d3a69 65%, #082342 100%)'
              : packTheme === 'gotham'
                ? 'radial-gradient(circle at 50% 45%, #141d31 0%, #0b101d 65%, #060911 100%)'
                : 'radial-gradient(circle at 50% 45%, #231b13 0%, #14100c 60%, #0b0907 100%)',
        }}
      />
      <img
        src={assetService.getCartographicMapUrl()}
        alt="World Map"
        onError={(e) => {
          (e.currentTarget as HTMLImageElement).style.display = 'none';
        }}
        className={`absolute inset-0 w-full h-full object-cover ${
          isCustomCartographicPack ? 'opacity-90' : 'opacity-65'
        }`}
        style={{ imageRendering: isCustomCartographicPack ? 'pixelated' : 'auto' }}
      />

      {/* Subtle Pixel Scanline & Cartographic Vignette */}
      <div className="absolute inset-0 pixel-scanlines opacity-15 pointer-events-none" />
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            packTheme === 'mario'
              ? 'radial-gradient(circle at 50% 50%, rgba(10,16,28,0.03) 48%, rgba(7,12,24,0.42) 100%)'
              : packTheme === 'gotham'
                ? 'radial-gradient(circle at 50% 50%, rgba(7,10,18,0.06) 45%, rgba(5,7,14,0.52) 100%)'
                : 'radial-gradient(circle at 50% 50%, rgba(14,12,10,0.12) 35%, rgba(8,7,6,0.78) 100%)',
        }}
      />

      {/* Borderless Cartographic Legend */}
      <div className="absolute top-2 left-2 z-30 flex items-center gap-2.5 px-2.5 py-1 rounded-md bg-[#110e0b]/88 backdrop-blur-sm shadow-md text-[9px] font-mono text-[#e5d7be] pointer-events-none">
        <span className="inline-flex items-center gap-1">
          <span className="w-2 h-2 bg-[#dfb563] shadow-[0_0_0_1px_#fff3d1]" />
          You
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="w-2 h-2 bg-[#17211a] shadow-[0_0_0_1px_#55c67a]" />
          1 Turn
        </span>
        <span className="inline-flex items-center gap-1 text-[#ecc981]">★ Story</span>
      </div>

      {/* SVG Layer for Pixel Road Connections */}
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
                stroke="rgba(11, 9, 7, 0.88)"
                strokeWidth={isPathActive ? 1.75 : isFromCurrent ? 1.3 : 1.05}
                strokeLinecap="square"
              />
              {/* Dotted pixel trail line */}
              <path
                d={d}
                fill="none"
                stroke={
                  isPathActive
                    ? '#f5d078'
                    : isFromCurrent
                      ? '#55c67a'
                      : packTheme === 'mario'
                        ? 'rgba(255, 248, 220, 0.82)'
                        : 'rgba(226, 210, 178, 0.65)'
                }
                strokeWidth={isPathActive ? 0.78 : 0.52}
                strokeDasharray={isPathActive ? 'none' : '1.4 1.2'}
                strokeLinecap="square"
              />
            </g>
          );
        })}
      </svg>

      {/* Map Nodes Layer with Square 16-Bit Pixel Pins */}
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
                  ? 'z-20 scale-105'
                  : 'z-10 hover:z-20 hover:scale-105'
            }`}
            style={{ left: `${node.x}%`, top: `${node.y}%` }}
          >
            {/* Square 16-Bit Pixel Node Pin */}
            <div className="relative flex items-center justify-center">
              {isActiveLocation && (
                <span
                  aria-hidden="true"
                  className="absolute -inset-1.5 border-2 border-[#ecc981] bg-[#dfb563]/18 pointer-events-none"
                />
              )}

              <div
                className={`w-7 h-7 sm:w-8 sm:h-8 border-2 flex items-center justify-center shadow-[3px_3px_0_#0b0907] transition-colors ${
                  isActiveLocation
                    ? 'bg-[#dfb563] border-[#fff3d1]'
                    : isSelected
                      ? 'bg-[#231d16] border-[#dfb563]'
                      : isReachable
                        ? 'bg-[#17211a] border-[#55c67a]'
                        : 'bg-[#16120e]/95 border-[#b7a98f]/65 group-hover:border-[#f4ead5]'
                }`}
              >
                {renderNodeIcon(node, isActiveLocation, isSelected)}
              </div>

              {/* Story Focus Marker Pin (Top-Right of Node) */}
              {(hasActiveStory || hasAvailableStory) && (
                <span
                  aria-label={hasActiveStory ? 'Active Story Focus' : 'Available Story Focus'}
                  className={`absolute -top-2 -right-2 w-4 h-4 border-2 border-[#0b0907] flex items-center justify-center text-[9px] font-bold leading-none shadow-[2px_2px_0_#0b0907] ${
                    hasActiveStory
                      ? 'bg-[#dfb563] text-[#0b0907]'
                      : 'bg-[#1f1913] text-[#ecc981] border-[#dfb563]'
                  }`}
                >
                  ★
                </span>
              )}

              {/* Tiny Square Faction Corner Pip */}
              {!isActiveLocation && (
                <span
                  aria-hidden="true"
                  className="absolute -bottom-1 -right-1 w-2.5 h-2.5 border border-[#0b0907]"
                  style={{ backgroundColor: factionColor }}
                />
              )}
            </div>

            {/* Compact High-Contrast Label Chip Below Pin */}
            <span
              className={`mt-1.5 px-1.5 py-0.5 rounded-sm text-[10px] leading-none whitespace-nowrap tracking-tight shadow-[0_2px_6px_rgba(0,0,0,0.85)] pointer-events-none ${
                isActiveLocation
                  ? 'bg-[#14100d]/95 text-[#f8e3a3] font-bold ring-1 ring-[#dfb563]/75'
                  : isSelected
                    ? 'bg-[#14100d]/95 text-[#f4ead5] font-semibold ring-1 ring-[#dfb563]/55'
                    : isReachable
                      ? 'bg-[#101914]/95 text-emerald-200 font-semibold ring-1 ring-[#55c67a]/55'
                      : 'bg-[#120f0c]/92 text-[#ece0c8] font-medium'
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
