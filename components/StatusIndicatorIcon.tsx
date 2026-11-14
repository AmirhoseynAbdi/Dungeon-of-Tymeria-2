import React from 'react';
import {
  Flame,
  Skull,
  TrendingDown,
  Zap,
  Droplet,
  EyeOff,
  Footprints,
  VolumeX,
  Heart,
  Wind,
  Shield,
  Sword,
  Sparkles,
  Eye,
  ArrowDownCircle,
} from 'lucide-react';
import { PortraitStatusIndicator, StatusIconKey } from '../services/statusEffectService';

interface StatusEffectGlyphProps {
  iconKey: StatusIconKey;
  size?: number;
  className?: string;
}

export const StatusEffectGlyph: React.FC<StatusEffectGlyphProps> = ({
  iconKey,
  size = 12,
  className = '',
}) => {
  switch (iconKey) {
    case 'poison':
      return <Skull size={size} className={className} />;
    case 'burn':
      return <Flame size={size} className={className} />;
    case 'weakened':
      return <TrendingDown size={size} className={className} />;
    case 'stun':
      return <Zap size={size} className={className} />;
    case 'bleed':
      return <Droplet size={size} className={className} />;
    case 'blind':
      return <EyeOff size={size} className={className} />;
    case 'root':
      return <Footprints size={size} className={className} />;
    case 'silence':
      return <VolumeX size={size} className={className} />;
    case 'charm':
    case 'regen':
      return <Heart size={size} className={className} />;
    case 'knockback':
      return <ArrowDownCircle size={size} className={className} />;
    case 'invisible':
      return <Eye size={size} className={className} />;
    case 'armor':
      return <Shield size={size} className={className} />;
    case 'might':
      return <Sword size={size} className={className} />;
    case 'arcane':
      return <Sparkles size={size} className={className} />;
    case 'buff':
    default:
      return <Wind size={size} className={className} />;
  }
};

interface PortraitStatusChipProps {
  indicator: PortraitStatusIndicator;
  compact?: boolean;
}

/**
 * Compact visual icon + duration bar chip designed to sit directly on character portraits
 * without obscuring the portrait focal point.
 */
export const PortraitStatusChip: React.FC<PortraitStatusChipProps> = ({
  indicator,
  compact = false,
}) => {
  return (
    <div
      title={indicator.detail}
      data-testid={`status-chip-${indicator.key}`}
      className={`flex flex-col rounded border backdrop-blur-sm shadow-md overflow-hidden ${indicator.badgeBg} ${indicator.badgeBorder} ${indicator.badgeText}`}
      style={{ boxShadow: `0 0 8px ${indicator.glowColor}` }}
    >
      <div className="flex items-center gap-1 px-1.5 py-0.5 text-[9px] font-black uppercase tracking-tight leading-none whitespace-nowrap">
        <StatusEffectGlyph iconKey={indicator.iconKey} size={10} className="shrink-0" />
        <span>{compact ? indicator.shortLabel : indicator.label}</span>
        <span className="font-mono opacity-85 tabular-nums">{indicator.remainingTurns}t</span>
      </div>
      {/* Embedded duration progress bar */}
      <div className="h-[2.5px] w-full bg-black/60">
        <div
          className={`h-full ${indicator.barFill} transition-all duration-300`}
          style={{ width: `${indicator.progressPct}%` }}
        />
      </div>
    </div>
  );
};

interface PortraitStatusBarRowProps {
  indicator: PortraitStatusIndicator;
}

/**
 * Full status bar row displaying visual icon, effect name, stat/DoT tag, turn readout, and progress bar.
 */
export const PortraitStatusBarRow: React.FC<PortraitStatusBarRowProps> = ({ indicator }) => {
  return (
    <div
      title={indicator.detail}
      data-testid={`status-bar-${indicator.key}`}
      className={`flex flex-col gap-1 p-1.5 rounded-lg border ${indicator.badgeBg} ${indicator.badgeBorder} shadow-sm`}
    >
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <div className={`flex items-center gap-1.5 min-w-0 font-bold ${indicator.badgeText}`}>
          <span className="p-1 rounded bg-black/40 border border-white/10 shrink-0">
            <StatusEffectGlyph iconKey={indicator.iconKey} size={12} />
          </span>
          <span className="truncate">{indicator.label}</span>
          {indicator.statTag && (
            <span className="px-1.5 py-0.2 rounded bg-black/45 border border-white/10 text-[9px] font-mono font-bold shrink-0">
              {indicator.statTag}
            </span>
          )}
        </div>
        <span className="text-[10px] font-mono text-stone-300 tabular-nums shrink-0">
          {indicator.remainingTurns}/{indicator.maxTurns} trn
        </span>
      </div>
      <div className="h-1.5 w-full rounded-full bg-black/65 overflow-hidden">
        <div
          className={`h-full rounded-full ${indicator.barFill} transition-all duration-300`}
          style={{ width: `${indicator.progressPct}%` }}
        />
      </div>
    </div>
  );
};
