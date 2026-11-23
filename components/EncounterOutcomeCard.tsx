import React, { useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Coins,
  Heart,
  Sparkles,
  TrendingUp,
  CheckCircle2,
  AlertCircle,
  Package,
  Dices,
  Activity,
  HeartHandshake,
  SlidersHorizontal,
} from 'lucide-react';
import { WorldNode } from '../types';
import { EncounterOutcomeReport, EncounterGainEntry } from '../services/encounterOutcomeService';
import { assetService } from '../services/assetService';
import { PopupBiomeStage } from './PopupBiomeStage';
import { useMotionValue } from 'framer-motion';

interface EncounterOutcomeCardProps {
  report: EncounterOutcomeReport;
  location: WorldNode;
  onContinue: () => void;
  hasMoreEncounters: boolean;
}

const MotionDiv = motion.div as any;

export const EncounterOutcomeCard: React.FC<EncounterOutcomeCardProps> = ({
  report,
  location,
  onContinue,
  hasMoreEncounters,
}) => {
  const zeroX = useMotionValue(0);
  const zeroY = useMotionValue(0);

  const biome = assetService.resolveBiome(
    `${location.backgroundImage || ''} ${location.name || ''} ${location.type || ''}`
  );
  const avatarUrl = assetService.getAvatarUrl(report.agentIcon);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onContinue();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onContinue]);

  const renderGainIcon = (gain: EncounterGainEntry) => {
    if ((gain.kind === 'item_gain' || gain.kind === 'item_loss') && gain.icon) {
      return (
        <img
          src={assetService.getItemUrl(gain.icon)}
          alt={gain.label}
          className="w-6 h-6 object-contain shrink-0"
        />
      );
    }
    if (gain.kind === 'gold') {
      return <Coins size={16} className="text-[#dfb563] shrink-0" />;
    }
    if (gain.kind === 'hp') {
      return (
        <Heart
          size={16}
          className={gain.isPositive ? 'text-[#59a976] shrink-0' : 'text-[#cf564e] shrink-0'}
        />
      );
    }
    if (gain.kind === 'stamina') {
      return <Activity size={16} className="text-[#dfb563] shrink-0" />;
    }
    if (gain.kind === 'xp' || gain.kind === 'level') {
      return <Sparkles size={16} className="text-[#ecc981] shrink-0" />;
    }
    if (gain.kind === 'stat' || gain.kind === 'mana') {
      return <TrendingUp size={16} className="text-[#6c9be8] shrink-0" />;
    }
    if (gain.kind === 'relation') {
      return (
        <HeartHandshake
          size={16}
          className={gain.isPositive ? 'text-[#59a976] shrink-0' : 'text-[#cf564e] shrink-0'}
        />
      );
    }
    if (gain.kind === 'variable') {
      return <SlidersHorizontal size={16} className="text-[#dfb563] shrink-0" />;
    }
    return <Package size={16} className="text-[#b6a68d] shrink-0" />;
  };

  return (
    <div
      data-testid="encounter-outcome-card"
      className="relative w-full h-full overflow-hidden select-none flex items-center justify-center bg-[#120f0c] px-4 py-16"
    >
      {/* Ambient Stage Backdrop */}
      <PopupBiomeStage
        biome={biome}
        environmentTheme={location.environmentTheme}
        backgroundImage={location.backgroundImage}
        locationName={location.name}
        dragX={zeroX}
        dragY={zeroY}
      />
      <div className="absolute inset-0 bg-[#0c0a08]/60 backdrop-blur-[2px] pointer-events-none z-10" />

      {/* Center Outcome & Gains Panel */}
      <MotionDiv
        initial={{ opacity: 0, y: 20, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -16, scale: 0.97 }}
        transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-30 w-full max-w-md rounded-2xl border border-[#e8ce9e]/20 bg-[#1b1612]/96 p-5 sm:p-6 shadow-2xl flex flex-col gap-4"
      >
        {/* Top Row: Subject Portrait + Action Taken */}
        <div className="flex items-center gap-3.5 pb-3.5 border-b border-[#e8ce9e]/14">
          <div className="w-14 h-14 rounded-xl overflow-hidden border border-[#e8ce9e]/20 bg-[#241d17] shrink-0">
            <img
              src={avatarUrl}
              alt={report.agentName}
              className="w-full h-full object-cover object-[50%_15%]"
            />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-[#dfb563]">
              {report.success ? (
                <CheckCircle2 size={13} className="text-[#59a976] shrink-0" />
              ) : (
                <AlertCircle size={13} className="text-[#cf564e] shrink-0" />
              )}
              <span className="truncate">{report.actionLabel}</span>
            </div>
            <h3 className="font-serif font-semibold text-base sm:text-lg text-[#f4ead5] truncate mt-0.5">
              {report.agentName}
            </h3>
          </div>
        </div>

        {/* Optional Dice Roll Breakdown */}
        {report.rollSummary && (
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[#241d17] border border-[#dfb563]/35 text-xs font-mono tabular-nums text-[#f4ead5]">
            <Dices size={15} className="text-[#dfb563] shrink-0" />
            <span>{report.rollSummary}</span>
          </div>
        )}

        {/* Outcome Narrative */}
        <div className="space-y-1.5">
          <div className="text-[10px] font-mono uppercase tracking-widest text-[#9d8e77]">
            Outcome
          </div>
          <div className="rounded-xl bg-[#241d17]/90 border border-[#e8ce9e]/12 p-3.5 space-y-1.5">
            {report.narrativeMessages.map((msg, idx) => (
              <p
                key={idx}
                className="font-serif text-xs sm:text-sm text-[#f4ead5] leading-relaxed"
              >
                {msg}
              </p>
            ))}
          </div>
        </div>

        {/* Gains & Changes */}
        <div className="space-y-2">
          <div className="text-[10px] font-mono uppercase tracking-widest text-[#9d8e77]">
            Gains &amp; Effects
          </div>
          {report.gains.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {report.gains.map((gain) => (
                <MotionDiv
                  key={gain.id}
                  initial={{ opacity: 0, scale: 0.94 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.24, delay: 0.05 }}
                  className={`flex items-center gap-2.5 px-3 py-2 rounded-xl border font-mono text-xs tabular-nums ${
                    gain.isPositive
                      ? 'bg-[#17231b] border-[#59a976]/35 text-[#a5dcba]'
                      : 'bg-[#261515] border-[#cf564e]/40 text-[#f4c0bc]'
                  }`}
                >
                  {renderGainIcon(gain)}
                  <div className="min-w-0 flex-1">
                    <div className="font-bold truncate">{gain.amountText}</div>
                    <div className="text-[10px] text-[#b6a68d] truncate font-sans">
                      {gain.label}
                    </div>
                  </div>
                </MotionDiv>
              ))}
            </div>
          ) : (
            <div className="px-3.5 py-2.5 rounded-xl bg-[#241d17]/60 border border-[#e8ce9e]/10 text-xs text-[#b6a68d]">
              No items, gold, or stats changed from this action.
            </div>
          )}
        </div>

        {/* Player-Paced Continue Button */}
        <div className="pt-1 flex items-center justify-between gap-3">
          <span className="text-[11px] font-mono text-[#9d8e77] hidden sm:inline">
            Space or Enter to continue
          </span>
          <button
            type="button"
            data-testid="next-encounter-btn"
            onClick={onContinue}
            className="w-full sm:w-auto sm:ml-auto flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#dfb563] hover:bg-[#ecc981] text-[#120f0c] font-semibold text-xs sm:text-sm transition-colors cursor-pointer active:scale-95 whitespace-nowrap"
          >
            <span>{hasMoreEncounters ? 'Next Encounter' : 'Finish Location'}</span>
            <ArrowRight size={15} />
          </button>
        </div>
      </MotionDiv>
    </div>
  );
};
