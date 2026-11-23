import React, { useMemo, useState, useEffect } from 'react';
import {
  Agent,
  StoryNodeStatus,
  StoryTreeBranch,
  StoryTreeNode,
  StoryTreeState,
  WorldNode,
} from '../types';
import { evaluateStoryNode } from '../services/storyTreeService';
import { assetService } from '../services/assetService';
import {
  CheckCircle2,
  Compass,
  Crown,
  Flame,
  GitBranch,
  Lock,
  MapPin,
  Play,
  Scale,
  ShieldAlert,
  Sparkles,
  Swords,
  User,
} from 'lucide-react';

interface StoryTreeViewProps {
  nodes: StoryTreeNode[];
  storyTreeState: StoryTreeState;
  worldNodes: Record<string, WorldNode>;
  agentsMap: Record<string, Agent>;
  playerAgent?: Agent;
  currentLocationId?: string;
  onChooseStoryNode: (nodeId: string) => void;
  onOpenLocationOnMap: (locationId: string) => void;
}

const CANVAS_WIDTH = 668;
const NODE_WIDTH = 196;
const NODE_HEIGHT = 80;
const TIER_GAP_Y = 114;
const TOP_PADDING = 22;
const COL_CENTERS: Record<number, number> = {
  0: 108,
  0.5: 221,
  1: 334,
  1.5: 447,
  2: 560,
};

function getNodeCenter(node: StoryTreeNode): { x: number; y: number } {
  const x = COL_CENTERS[node.col] ?? 112 + node.col * 218;
  const y = TOP_PADDING + node.tier * TIER_GAP_Y + NODE_HEIGHT / 2;
  return { x, y };
}

function getBranchMeta(branch: StoryTreeBranch): {
  label: string;
  accentText: string;
  icon: React.ReactNode;
} {
  switch (branch) {
    case 'CROWN':
      return {
        label: 'Crown Doctrine',
        accentText: 'text-sky-300',
        icon: <Crown size={12} className="text-sky-300 shrink-0" />,
      };
    case 'GUILD':
      return {
        label: 'Guild Syndicate',
        accentText: 'text-amber-300',
        icon: <Scale size={12} className="text-amber-300 shrink-0" />,
      };
    case 'ARCANE':
      return {
        label: 'Arcane Concord',
        accentText: 'text-emerald-300',
        icon: <Sparkles size={12} className="text-emerald-300 shrink-0" />,
      };
    default:
      return {
        label: 'Realm Focus',
        accentText: 'text-[#dfb563]',
        icon: <Flame size={12} className="text-[#dfb563] shrink-0" />,
      };
  }
}

function getStatusDisplay(status: StoryNodeStatus): {
  label: string;
  textClass: string;
  cardClass: string;
} {
  switch (status) {
    case 'completed':
      return {
        label: 'Completed',
        textClass: 'text-[#89c99f]',
        cardClass: 'bg-[#17231b] border-[#59a976]/45 hover:border-[#59a976]/75',
      };
    case 'active':
      return {
        label: 'Active Focus',
        textClass: 'text-[#ecc981]',
        cardClass: 'bg-[#261e14] border-[#dfb563] shadow-[0_0_18px_rgba(223,181,99,0.22)]',
      };
    case 'available':
      return {
        label: 'Available',
        textClass: 'text-[#dfb563]',
        cardClass: 'bg-[#1b1612] border-[#dfb563]/50 hover:border-[#dfb563] hover:bg-[#241d17]',
      };
    case 'exclusive_locked':
      return {
        label: 'Exclusive Locked',
        textClass: 'text-[#cf564e]',
        cardClass: 'bg-[#1a1312] border-[#cf564e]/30 opacity-65 hover:opacity-85',
      };
    default:
      return {
        label: 'Locked',
        textClass: 'text-[#8e7f69]',
        cardClass: 'bg-[#16120e] border-[#e8ce9e]/12 opacity-70 hover:opacity-95',
      };
  }
}

export const StoryTreeView: React.FC<StoryTreeViewProps> = ({
  nodes,
  storyTreeState,
  worldNodes,
  agentsMap,
  playerAgent,
  currentLocationId,
  onChooseStoryNode,
  onOpenLocationOnMap,
}) => {
  const evaluations = useMemo(() => {
    const map: Record<string, ReturnType<typeof evaluateStoryNode>> = {};
    nodes.forEach((n) => {
      map[n.id] = evaluateStoryNode(n, storyTreeState, nodes, playerAgent);
    });
    return map;
  }, [nodes, storyTreeState, playerAgent]);

  const defaultSelectedId = useMemo(() => {
    if (storyTreeState.activeNodeId) return storyTreeState.activeNodeId;
    const firstAvailable = nodes.find((n) => evaluations[n.id]?.status === 'available');
    return firstAvailable?.id || nodes[0]?.id || '';
  }, [nodes, evaluations, storyTreeState.activeNodeId]);

  const [selectedNodeId, setSelectedNodeId] = useState<string>(defaultSelectedId);

  useEffect(() => {
    if (!selectedNodeId || !nodes.some((n) => n.id === selectedNodeId)) {
      setSelectedNodeId(defaultSelectedId);
    }
  }, [selectedNodeId, nodes, defaultSelectedId]);

  const selectedNode = nodes.find((n) => n.id === selectedNodeId) || nodes[0];
  const selectedEval = selectedNode ? evaluations[selectedNode.id] : undefined;
  const selectedLocation = selectedNode ? worldNodes[selectedNode.locationId] : undefined;
  const selectedAgent = selectedNode ? agentsMap[selectedNode.targetAgentId] : undefined;
  const selectedHistory = selectedNode
    ? storyTreeState.nodeHistory.find((h) => h.nodeId === selectedNode.id)
    : undefined;

  const maxTier = Math.max(0, ...nodes.map((n) => n.tier));
  const canvasHeight = TOP_PADDING * 2 + maxTier * TIER_GAP_Y + NODE_HEIGHT;

  // Build parent -> child edges
  const edges = useMemo(() => {
    const list: Array<{
      id: string;
      from: StoryTreeNode;
      to: StoryTreeNode;
      isDone: boolean;
      isUnlocked: boolean;
      isAny: boolean;
    }> = [];
    const byId = new Map<string, StoryTreeNode>(nodes.map((n) => [n.id, n]));
    nodes.forEach((child) => {
      child.prerequisites.forEach((parentId) => {
        const parent = byId.get(parentId);
        if (!parent) return;
        const parentDone = storyTreeState.completedNodeIds.includes(parent.id);
        const childDone = storyTreeState.completedNodeIds.includes(child.id);
        list.push({
          id: `${parent.id}__${child.id}`,
          from: parent,
          to: child,
          isDone: parentDone && childDone,
          isUnlocked: parentDone,
          isAny: child.prereqMode === 'ANY',
        });
      });
    });
    return list;
  }, [nodes, storyTreeState.completedNodeIds]);

  // Build mutually exclusive peer pairs (deduplicated)
  const exclusivePairs = useMemo(() => {
    const seen = new Set<string>();
    const pairs: Array<{ a: StoryTreeNode; b: StoryTreeNode; key: string }> = [];
    const byId = new Map<string, StoryTreeNode>(nodes.map((n) => [n.id, n]));
    nodes.forEach((node) => {
      (node.mutuallyExclusiveWith || []).forEach((peerId) => {
        const peer = byId.get(peerId);
        if (!peer) return;
        const key = [node.id, peer.id].sort().join('__');
        if (seen.has(key)) return;
        seen.add(key);
        pairs.push({ a: node, b: peer, key });
      });
    });
    return pairs;
  }, [nodes]);

  const completedCount = storyTreeState.completedNodeIds.length;
  const activeNode = storyTreeState.activeNodeId
    ? nodes.find((n) => n.id === storyTreeState.activeNodeId)
    : null;

  return (
    <div
      data-testid="story-tree-view"
      className="flex flex-col lg:flex-row gap-4 h-full min-h-0"
    >
      {/* LEFT: INTERACTIVE FOCUS TREE GRAPH */}
      <div className="flex-1 min-w-0 flex flex-col bg-[#16120e] border border-[#e8ce9e]/14 rounded-xl overflow-hidden">
        {/* Compact Summary Bar (Unboxed metadata) */}
        <div className="px-4 py-2.5 border-b border-[#e8ce9e]/12 bg-[#1b1612] flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex items-center gap-2 text-[#ddd0b8]">
            <GitBranch size={13} className="text-[#dfb563]" />
            <span className="font-serif font-semibold text-[#f4ead5]">Realm Focus Tree</span>
            <span className="text-[#8e7f69]">·</span>
            <span className="font-mono tabular-nums text-[#b6a68d]">
              {completedCount}/{nodes.length} Completed
            </span>
          </div>
          <div className="text-[#b6a68d] font-mono text-[10px]">
            {activeNode ? (
              <span className="text-[#dfb563]">Active Focus: {activeNode.title}</span>
            ) : (
              <span>Select a focus node to trigger its event</span>
            )}
          </div>
        </div>

        {/* Scrollable Graph Canvas */}
        <div className="flex-1 overflow-auto p-3 sm:p-4">
          <div
            className="relative mx-auto"
            style={{ width: `${CANVAS_WIDTH}px`, height: `${canvasHeight}px` }}
          >
            {/* SVG Connector Layer */}
            <svg
              width={CANVAS_WIDTH}
              height={canvasHeight}
              viewBox={`0 0 ${CANVAS_WIDTH} ${canvasHeight}`}
              className="absolute inset-0 pointer-events-none"
            >
              {edges.map((edge) => {
                const start = getNodeCenter(edge.from);
                const end = getNodeCenter(edge.to);
                const x1 = start.x;
                const y1 = start.y + NODE_HEIGHT / 2;
                const x2 = end.x;
                const y2 = end.y - NODE_HEIGHT / 2;
                const midY = y1 + (y2 - y1) * 0.52;
                const d = `M ${x1} ${y1} L ${x1} ${midY} L ${x2} ${midY} L ${x2} ${y2}`;

                const stroke = edge.isDone
                  ? '#59a976'
                  : edge.isUnlocked
                    ? '#dfb563'
                    : 'rgba(232,206,158,0.18)';

                return (
                  <path
                    key={edge.id}
                    d={d}
                    fill="none"
                    stroke={stroke}
                    strokeWidth={edge.isDone || edge.isUnlocked ? 2 : 1.5}
                    strokeDasharray={edge.isAny && !edge.isDone ? '5 4' : undefined}
                    strokeLinejoin="round"
                  />
                );
              })}

              {/* Mutually Exclusive Horizontal Bridge */}
              {exclusivePairs.map(({ a, b, key }) => {
                const ca = getNodeCenter(a);
                const cb = getNodeCenter(b);
                const leftX = Math.min(ca.x, cb.x) + NODE_WIDTH / 2;
                const rightX = Math.max(ca.x, cb.x) - NODE_WIDTH / 2;
                const y = (ca.y + cb.y) / 2;
                const midX = (leftX + rightX) / 2;
                return (
                  <g key={key}>
                    <line
                      x1={leftX}
                      y1={y}
                      x2={rightX}
                      y2={y}
                      stroke="rgba(244, 114, 114, 0.55)"
                      strokeWidth={1.5}
                      strokeDasharray="3 3"
                    />
                    <circle
                      cx={midX}
                      cy={y}
                      r={9}
                      fill="#241d17"
                      stroke="rgba(244, 114, 114, 0.65)"
                      strokeWidth={1.2}
                    />
                    <text
                      x={midX}
                      y={y + 3.5}
                      textAnchor="middle"
                      fill="#fca5a5"
                      fontSize="9"
                      fontFamily="monospace"
                    >
                      OR
                    </text>
                  </g>
                );
              })}
            </svg>

            {/* Focus Node Cards */}
            {nodes.map((node) => {
              const center = getNodeCenter(node);
              const evalRes = evaluations[node.id];
              const statusDisplay = getStatusDisplay(evalRes.status);
              const branchMeta = getBranchMeta(node.branch);
              const isSelected = selectedNode?.id === node.id;
              const loc = worldNodes[node.locationId];

              return (
                <button
                  key={node.id}
                  type="button"
                  data-testid={`story-node-${node.id}`}
                  data-story-status={evalRes.status}
                  onClick={() => setSelectedNodeId(node.id)}
                  style={{
                    left: `${center.x - NODE_WIDTH / 2}px`,
                    top: `${center.y - NODE_HEIGHT / 2}px`,
                    width: `${NODE_WIDTH}px`,
                    height: `${NODE_HEIGHT}px`,
                  }}
                  className={`absolute rounded-xl border px-2.5 py-2 text-left flex items-center gap-2.5 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d9b664] ${
                    statusDisplay.cardClass
                  } ${
                    isSelected
                      ? 'ring-2 ring-[#d9b664]/80 border-[#d9b664] z-20'
                      : 'z-10'
                  }`}
                >
                  <div className="relative w-10 h-10 rounded-lg overflow-hidden border border-[#e8ce9e]/18 bg-[#120f0c] shrink-0">
                    <img
                      src={assetService.getAvatarUrl(node.icon)}
                      alt={node.title}
                      className="w-full h-full object-cover object-top"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1 text-[9px] font-mono uppercase tracking-wide">
                      {evalRes.status === 'completed' ? (
                        <CheckCircle2 size={10} className="text-emerald-300 shrink-0" />
                      ) : evalRes.status === 'exclusive_locked' ? (
                        <ShieldAlert size={10} className="text-rose-400 shrink-0" />
                      ) : evalRes.status === 'locked' ? (
                        <Lock size={10} className="text-stone-500 shrink-0" />
                      ) : (
                        branchMeta.icon
                      )}
                      <span className={`truncate ${statusDisplay.textClass}`}>
                        {statusDisplay.label}
                      </span>
                    </div>
                    <div className="font-serif font-semibold text-[11.5px] text-[#f3efe7] leading-snug line-clamp-2 mt-0.5">
                      {node.title}
                    </div>
                    <div className="text-[10px] text-stone-400 truncate mt-0.5">
                      {loc?.name || node.locationId}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* RIGHT: FOCUS NODE INSPECTOR & EVENT LAUNCHER */}
      {selectedNode && selectedEval && (
        <aside
          data-testid="story-node-inspector"
          className="w-full lg:w-[340px] shrink-0 bg-[#1b1612] border border-[#e8ce9e]/14 rounded-xl flex flex-col overflow-hidden"
        >
          <div className="p-4 border-b border-[#e8ce9e]/12 bg-[#241d17]">
            <div className="flex items-start gap-3">
              <img
                src={assetService.getAvatarUrl(selectedNode.icon)}
                alt={selectedNode.title}
                className="w-12 h-12 rounded-xl object-cover object-top border border-[#e8ce9e]/18 bg-[#120f0c] shrink-0"
              />
              <div className="min-w-0 flex-1">
                <div className="text-[10px] font-mono uppercase tracking-wider text-[#b6a68d] flex items-center gap-1.5">
                  <span className={getBranchMeta(selectedNode.branch).accentText}>
                    {getBranchMeta(selectedNode.branch).label}
                  </span>
                  <span>·</span>
                  <span className={getStatusDisplay(selectedEval.status).textClass}>
                    {getStatusDisplay(selectedEval.status).label}
                  </span>
                </div>
                <h3 className="font-serif font-semibold text-base text-[#f4ead5] leading-snug mt-0.5">
                  {selectedNode.title}
                </h3>
              </div>
            </div>
            <p className="text-xs text-[#ddd0b8] leading-relaxed mt-3">
              {selectedNode.summary}
            </p>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {/* World & NPC Link */}
            <div className="space-y-1.5">
              <div className="text-[10px] font-mono uppercase tracking-wider text-[#9d8e77]">
                World &amp; NPC Link
              </div>
              <div className="p-3 rounded-lg bg-[#120f0c] border border-[#e8ce9e]/12 space-y-1.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-stone-200 font-medium truncate">
                    <MapPin size={12} className="text-[#d9b664] shrink-0" />
                    {selectedLocation?.name || selectedNode.locationId}
                  </span>
                  {selectedLocation?.id === currentLocationId ? (
                    <span className="text-[10px] font-mono text-emerald-300 shrink-0">
                      You Are Here
                    </span>
                  ) : (
                    <button
                      type="button"
                      data-testid="story-show-on-map-btn"
                      onClick={() => onOpenLocationOnMap(selectedNode.locationId)}
                      className="text-[10px] font-mono text-[#d9b664] hover:text-[#f3efe7] underline underline-offset-2 shrink-0 cursor-pointer"
                    >
                      View on Map
                    </button>
                  )}
                </div>

                {selectedLocation && (
                  <div className="text-[11px] font-mono tabular-nums text-stone-400">
                    Stability {selectedLocation.stability}% ·{' '}
                    {selectedLocation.controllingFaction}
                  </div>
                )}

                {selectedAgent && (
                  <div className="flex items-center gap-1.5 text-[11px] text-stone-300 pt-1 border-t border-white/[0.06]">
                    <User size={11} className="text-stone-400 shrink-0" />
                    <span>Key Contact:</span>
                    <span className="text-[#f3efe7] font-medium">{selectedAgent.name}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Triggered Game Event Preview */}
            <div className="space-y-1.5">
              <div className="text-[10px] font-mono uppercase tracking-wider text-[#9d8e77]">
                Triggered Event
              </div>
              <div className="p-3 rounded-lg bg-[#120f0c] border border-[#e8ce9e]/14 space-y-1.5">
                <div className="text-xs font-serif font-semibold text-[#f4ead5] flex items-center gap-1.5">
                  <Compass size={12} className="text-[#dfb563] shrink-0" />
                  <span>{selectedNode.eventTitle}</span>
                </div>
                <p className="text-[11px] text-[#b6a68d] leading-relaxed">
                  {selectedNode.worldObjectiveHint}
                </p>
              </div>
            </div>

            {/* Mutually Exclusive Warning */}
            {selectedNode.mutuallyExclusiveWith && selectedNode.mutuallyExclusiveWith.length > 0 && (
              <div className="p-2.5 rounded-lg bg-rose-950/20 border border-rose-500/25 text-[11px] text-rose-200/90 flex items-start gap-2">
                <Swords size={13} className="text-rose-400 shrink-0 mt-0.5" />
                <span>
                  Mutually exclusive with{' '}
                  <strong className="text-rose-100">
                    {selectedNode.mutuallyExclusiveWith
                      .map((id) => nodes.find((n) => n.id === id)?.title || id)
                      .join(', ')}
                  </strong>
                  . Completing this focus closes the rival doctrine.
                </span>
              </div>
            )}

            {/* World State Changes */}
            <div className="space-y-1.5">
              <div className="text-[10px] font-mono uppercase tracking-wider text-[#9d8e77]">
                World State Changes on Completion
              </div>
              <ul className="space-y-1 text-[11px] text-[#ddd0b8]">
                {selectedNode.worldChanges.map((change, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2 py-1 border-b border-[#e8ce9e]/[0.08] last:border-b-0"
                  >
                    <span className="text-[#dfb563] font-mono mt-px">▸</span>
                    <span className="leading-snug">{change.summary}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Lock Reasons */}
            {selectedEval.lockReasons.length > 0 && (
              <div className="p-2.5 rounded-lg bg-[#241d17] border border-[#e8ce9e]/14 text-[11px] text-[#ddd0b8] space-y-1">
                <div className="font-mono text-[10px] uppercase text-[#b6a68d] flex items-center gap-1.5">
                  <Lock size={11} />
                  <span>Requirements</span>
                </div>
                {selectedEval.lockReasons.map((reason, idx) => (
                  <div key={idx} className="text-[#b6a68d]">
                    {reason}
                  </div>
                ))}
              </div>
            )}

            {/* History Entry if Completed */}
            {selectedHistory && (
              <div className="p-2.5 rounded-lg bg-emerald-950/20 border border-emerald-500/25 text-[11px] text-emerald-200">
                Completed on Turn {selectedHistory.turn} — {selectedHistory.outcome}
              </div>
            )}
          </div>

          {/* Primary Action Footer */}
          <div className="p-4 border-t border-[#e8ce9e]/14 bg-[#241d17] space-y-2">
            {selectedEval.status === 'available' && (
              <button
                type="button"
                data-testid="choose-story-node-btn"
                onClick={() => onChooseStoryNode(selectedNode.id)}
                className="w-full py-2.5 px-4 rounded-xl bg-[#dfb563] hover:bg-[#ecc981] text-[#120f0c] font-semibold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Play size={13} />
                <span>Choose Focus &amp; Trigger Event</span>
              </button>
            )}

            {selectedEval.status === 'active' && (
              <div className="space-y-2">
                <button
                  type="button"
                  data-testid="choose-story-node-btn"
                  onClick={() => onChooseStoryNode(selectedNode.id)}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#dfb563] hover:bg-[#ecc981] text-[#120f0c] font-semibold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Play size={13} />
                  <span>Open Active Focus Event</span>
                </button>
                <p className="text-[10px] text-[#b6a68d] text-center">
                  Also active on {selectedAgent?.name || 'the target NPC'} in{' '}
                  {selectedLocation?.name || selectedNode.locationId}.
                </p>
              </div>
            )}

            {selectedEval.status === 'completed' && (
              <div className="w-full py-2 px-3 rounded-xl bg-[#17231b] border border-[#59a976]/35 text-[#89c99f] text-xs font-medium text-center flex items-center justify-center gap-1.5">
                <CheckCircle2 size={14} />
                <span>Focus Enacted in the Realm</span>
              </div>
            )}

            {(selectedEval.status === 'locked' || selectedEval.status === 'exclusive_locked') && (
              <button
                type="button"
                disabled
                className="w-full py-2.5 px-4 rounded-xl bg-[#120f0c] border border-[#e8ce9e]/12 text-[#8e7f69] font-semibold text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-not-allowed"
              >
                <Lock size={13} />
                <span>
                  {selectedEval.status === 'exclusive_locked'
                    ? 'Closed by Rival Doctrine'
                    : 'Prerequisites Not Met'}
                </span>
              </button>
            )}
          </div>
        </aside>
      )}
    </div>
  );
};
