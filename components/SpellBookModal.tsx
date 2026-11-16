import React, { useEffect } from 'react';
import { Agent, Spell } from '../types';
import { audioService } from '../services/audioService';
import { spellService } from '../services/spellService';
import { BookOpen, X } from 'lucide-react';

interface SpellBookModalProps {
  isOpen: boolean;
  onClose: () => void;
  agent: Agent;
  onCast: (spell: Spell) => void;
}

export const SpellBookModal: React.FC<SpellBookModalProps> = ({ isOpen, onClose, agent, onCast }) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        audioService.playUiSound('click');
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleCastClick = (spell: Spell) => {
    if (spellService.canCast(agent, spell)) {
      onCast(spell);
    } else {
      audioService.playUiSound('error');
    }
  };

  return (
    <div className="fixed inset-0 z-[160] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
      <div className="relative w-full max-w-lg bg-[#111316] rounded-2xl shadow-2xl border border-white/12 flex flex-col max-h-[85vh] overflow-hidden">

        {/* Header */}
        <div className="flex justify-between items-center px-5 py-4 border-b border-white/10 bg-[#16191e]">
          <div className="flex items-center gap-2.5">
            <BookOpen size={18} className="text-[#5b95f9]" />
            <h2 className="text-lg font-serif text-[#f3efe7] font-semibold tracking-tight">Grimoire</h2>
          </div>
          <button
            onClick={() => { audioService.playUiSound('click'); onClose(); }}
            aria-label="Close Grimoire"
            className="text-stone-400 hover:text-white p-1.5 rounded-lg bg-[#0b0d0e] border border-white/10 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Resources Context */}
        <div className="bg-[#0b0d0e] px-5 py-3 border-b border-white/10 grid grid-cols-2 gap-4">
          <div>
            <div className="flex justify-between text-[11px] text-stone-400 font-medium mb-1">
              <span>Mana</span>
              <span className="font-mono tabular-nums text-[#5b95f9]">{agent.stats.mana} / {agent.stats.maxMana}</span>
            </div>
            <div className="h-1.5 w-full bg-[#16191e] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#5b95f9] transition-all duration-300"
                style={{ width: `${Math.min(100, (agent.stats.mana / Math.max(1, agent.stats.maxMana)) * 100)}%` }}
              />
            </div>
          </div>
          <div>
            <div className="flex justify-between text-[11px] text-stone-400 font-medium mb-1">
              <span>Health</span>
              <span className="font-mono tabular-nums text-[#e05252]">{agent.stats.hp} / {agent.stats.maxHp}</span>
            </div>
            <div className="h-1.5 w-full bg-[#16191e] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#e05252] transition-all duration-300"
                style={{ width: `${Math.min(100, (agent.stats.hp / Math.max(1, agent.stats.maxHp)) * 100)}%` }}
              />
            </div>
          </div>
        </div>

        {/* Spell List */}
        <div className="p-4 overflow-y-auto space-y-2.5 custom-scrollbar bg-[#0b0d0e]">
          {agent.knownSpells.length === 0 ? (
            <div className="text-center py-10 text-stone-500 text-xs">
              <p>Your mind is blank.</p>
              <p className="mt-1">Find scrolls to learn new magic.</p>
            </div>
          ) : (
            agent.knownSpells.map(spell => {
              const canAfford = spellService.canCast(agent, spell);

              return (
                <div
                  key={spell.id}
                  className="bg-[#111316] rounded-xl border border-white/8 p-3 flex gap-3 items-center group hover:border-white/20 transition-colors"
                >
                  <div
                    className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 text-xl ${
                      canAfford
                        ? 'bg-[#16191e] border-white/10'
                        : 'bg-[#0b0d0e] border-white/5 opacity-45'
                    }`}
                  >
                    {spell.icon}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between items-center mb-1 gap-2">
                      <h4 className={`text-sm font-semibold truncate ${canAfford ? 'text-[#f3efe7]' : 'text-stone-500'}`}>
                        {spell.name}
                      </h4>
                      <div className="flex gap-1.5 text-[10px] font-mono tabular-nums shrink-0">
                        {spell.costs &&
                          Object.entries(spell.costs).map(([k, v]) => (
                            <span
                              key={k}
                              className={`uppercase ${
                                canAfford
                                  ? k === 'mana'
                                    ? 'text-[#5b95f9]'
                                    : k === 'hp'
                                    ? 'text-[#e05252]'
                                    : 'text-[#d99b38]'
                                  : 'text-stone-600'
                              }`}
                            >
                              {v} {k.slice(0, 2)}
                            </span>
                          ))}
                      </div>
                    </div>
                    <p className={`text-xs leading-snug mb-2 ${canAfford ? 'text-stone-400' : 'text-stone-600'}`}>
                      {spell.description}
                    </p>

                    <div className="flex gap-1.5 text-[10px] uppercase tracking-wide">
                      {spell.targetType === 'self' && (
                        <span className="bg-emerald-950/40 text-emerald-300 px-1.5 py-0.5 rounded border border-emerald-500/25">Self</span>
                      )}
                      {spell.targetType === 'aoe' && (
                        <span className="bg-sky-950/40 text-sky-300 px-1.5 py-0.5 rounded border border-sky-500/25">AOE</span>
                      )}
                      {spell.targetType === 'single' && (
                        <span className="bg-rose-950/40 text-rose-300 px-1.5 py-0.5 rounded border border-rose-500/25">Target</span>
                      )}
                      {spell.duration > 0 && (
                        <span className="bg-[#16191e] text-stone-300 px-1.5 py-0.5 rounded border border-white/10 font-mono">
                          {spell.duration}t
                        </span>
                      )}
                    </div>
                  </div>

                  <button
                    onClick={() => handleCastClick(spell)}
                    disabled={!canAfford}
                    className={`px-3.5 py-2 rounded-lg font-semibold uppercase text-xs tracking-wider transition-colors shrink-0 ${
                      canAfford
                        ? 'bg-[#5b95f9] text-[#0b0d0e] hover:bg-sky-300'
                        : 'bg-[#16191e] text-stone-600 cursor-not-allowed border border-white/8'
                    }`}
                  >
                    Cast
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
