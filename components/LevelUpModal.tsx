import React, { useEffect } from 'react';
import { motion } from 'framer-motion';
import { ArrowUpCircle, Sparkles, X, Plus } from 'lucide-react';
import { Agent, Attribute } from '../types';
import {
  STAT_ROLE_SUMMARIES,
  getAttributeMod,
  getStatUpgradePreview,
} from '../services/statRules';

interface LevelUpModalProps {
  isOpen: boolean;
  agent: Agent;
  onUpgradeStat: (attribute: Attribute) => void;
  onClose: () => void;
}

export const LevelUpModal: React.FC<LevelUpModalProps> = ({
  isOpen,
  agent,
  onUpgradeStat,
  onClose,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const { stats } = agent;
  const availablePoints = stats.unspentStatPoints || 0;

  return (
    <div
      data-testid="level-up-modal"
      className="fixed inset-0 z-[220] flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-3xl max-h-[90vh] bg-[#111316] border border-white/12 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-white/10 bg-[#16191e] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#0b0d0e] border border-[#d9b664]/45 flex items-center justify-center text-[#d9b664] shrink-0">
              <ArrowUpCircle size={20} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-lg sm:text-xl font-serif font-semibold text-[#f3efe7]">
                  Level Up · {agent.name}
                </h2>
                <span className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-[#0b0d0e] border border-white/10 text-[#d9b664]">
                  Lv.{agent.level}
                </span>
              </div>
              <p className="text-xs text-stone-400 mt-0.5">
                Choose an attribute to upgrade. Each stat card shows what it governs and your immediate +1 gain.
              </p>
            </div>
          </div>

          <button
            type="button"
            aria-label="Close Level Up Modal"
            onClick={onClose}
            className="p-2 rounded-xl bg-[#0b0d0e] border border-white/10 text-stone-400 hover:text-white hover:border-white/25 transition-colors cursor-pointer shrink-0"
          >
            <X size={16} />
          </button>
        </div>

        {/* Points Banner */}
        <div className="px-5 py-2.5 bg-[#0b0d0e] border-b border-white/[0.07] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 text-xs">
            <Sparkles size={14} className={availablePoints > 0 ? 'text-[#d9b664]' : 'text-emerald-400'} />
            <span
              data-testid="levelup-points-remaining"
              className={`font-semibold ${availablePoints > 0 ? 'text-[#d9b664]' : 'text-emerald-300'}`}
            >
              {availablePoints > 0
                ? `${availablePoints} Stat ${availablePoints === 1 ? 'Point' : 'Points'} Available`
                : 'All Stat Points Allocated'}
            </span>
          </div>
          <span className="text-[11px] font-mono text-stone-500 tabular-nums">
            XP {stats.xp}/{stats.maxXp}
          </span>
        </div>

        {/* 6 Attribute Upgrade Cards */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 bg-[#0b0d0e]">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {STAT_ROLE_SUMMARIES.map((role) => {
              const currentVal = stats[role.key];
              const mod = getAttributeMod(currentVal);
              const modText = mod >= 0 ? `+${mod}` : `${mod}`;
              const previewLines = getStatUpgradePreview(stats, role.key);

              return (
                <div
                  key={role.key}
                  data-testid={`levelup-card-${role.key}`}
                  className="bg-[#16191e] border border-white/10 rounded-xl p-3.5 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-mono font-bold text-stone-100">
                            {role.shortLabel}
                          </span>
                          <span className="text-sm font-serif font-semibold text-stone-200">
                            {role.name}
                          </span>
                        </div>
                        <div className="text-[10px] font-medium uppercase tracking-wider text-[#d9b664] mt-0.5">
                          {role.primaryRole}
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div className="text-base font-mono font-bold tabular-nums text-white">
                          {currentVal}
                          {availablePoints > 0 && (
                            <span className="text-emerald-400 text-xs ml-1">→ {currentVal + 1}</span>
                          )}
                        </div>
                        <div className="text-[10px] font-mono text-stone-400">
                          Mod {modText}
                        </div>
                      </div>
                    </div>

                    <p className="text-xs text-stone-300 leading-relaxed">
                      {role.effectsSummary}
                    </p>

                    <div className="pt-1 border-t border-white/[0.06] space-y-0.5">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-stone-500">
                        Next +1 Gain
                      </div>
                      <div className="text-[11px] font-mono text-emerald-300">
                        {previewLines.join(' · ')}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    data-testid={`levelup-upgrade-${role.key}`}
                    disabled={availablePoints <= 0}
                    onClick={() => onUpgradeStat(role.key)}
                    className={`w-full py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                      availablePoints > 0
                        ? 'bg-[#d9b664] hover:bg-[#e5c67a] text-[#0b0d0e] cursor-pointer active:scale-[0.99]'
                        : 'bg-[#111316] text-stone-500 border border-white/8 cursor-not-allowed'
                    }`}
                  >
                    <Plus size={14} />
                    <span>Upgrade {role.shortLabel} (+1)</span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-white/10 bg-[#16191e] flex items-center justify-end gap-2 shrink-0">
          <button
            type="button"
            data-testid="levelup-close"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-[#111316] hover:bg-[#1c2026] border border-white/12 text-xs font-semibold text-stone-200 transition-colors cursor-pointer"
          >
            {availablePoints > 0 ? 'Save Points for Later' : 'Done'}
          </button>
        </div>
      </motion.div>
    </div>
  );
};
