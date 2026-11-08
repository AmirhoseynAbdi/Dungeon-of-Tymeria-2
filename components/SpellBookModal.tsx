
import React from 'react';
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
  if (!isOpen) return null;

  const handleCastClick = (spell: Spell) => {
    if (spellService.canCast(agent, spell)) {
      onCast(spell);
    } else {
      audioService.playUiSound('error');
    }
  };

  return (
    <div className="fixed inset-0 z-[160] flex items-center justify-center p-4 bg-black/90 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-lg bg-rpg-slate rounded-lg shadow-2xl border border-gray-700 flex flex-col max-h-[85vh]">
        
        {/* Header */}
        <div className="flex justify-between items-center p-4 border-b border-gray-700 bg-gray-800">
          <div className="flex items-center gap-2">
            <BookOpen size={24} className="text-rpg-blue" />
            <h2 className="text-xl font-serif text-rpg-blue font-bold tracking-widest uppercase">Grimoire</h2>
          </div>
          <button 
            onClick={() => { audioService.playUiSound('click'); onClose(); }}
            className="text-gray-400 hover:text-white p-2 rounded hover:bg-white/10 transition-colors"
          >
            <X size={24} />
          </button>
        </div>

        {/* Resources Context */}
        <div className="bg-gray-900 p-3 border-b border-gray-700 grid grid-cols-2 gap-4">
            <div>
                <div className="flex justify-between text-xs text-rpg-blue font-bold uppercase mb-1">
                    <span>Mana</span>
                    <span>{agent.stats.mana} / {agent.stats.maxMana}</span>
                </div>
                <div className="h-2 w-full bg-gray-800 rounded-full overflow-hidden border border-gray-700">
                    <div className="h-full bg-blue-600 transition-all duration-500" style={{ width: `${(agent.stats.mana / agent.stats.maxMana) * 100}%` }} />
                </div>
            </div>
            <div>
                <div className="flex justify-between text-xs text-red-400 font-bold uppercase mb-1">
                    <span>HP</span>
                    <span>{agent.stats.hp} / {agent.stats.maxHp}</span>
                </div>
                <div className="h-2 w-full bg-gray-800 rounded-full overflow-hidden border border-gray-700">
                    <div className="h-full bg-red-600 transition-all duration-500" style={{ width: `${(agent.stats.hp / agent.stats.maxHp) * 100}%` }} />
                </div>
            </div>
        </div>

        {/* Spell List */}
        <div className="p-4 overflow-y-auto space-y-3 custom-scrollbar">
          {agent.knownSpells.length === 0 ? (
             <div className="text-center py-10 text-gray-500 italic">
                 <p>Your mind is blank.</p>
                 <p className="text-xs mt-2">Find scrolls to learn new magic.</p>
             </div>
          ) : (
             agent.knownSpells.map(spell => {
                const canAfford = spellService.canCast(agent, spell);
                
                return (
                   <div key={spell.id} className="bg-gray-800/60 rounded border border-gray-700 p-3 flex gap-3 items-center group hover:border-rpg-blue transition-colors relative overflow-hidden">
                       {canAfford && <div className="absolute inset-0 bg-blue-500/5 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none"></div>}

                       <div className={`
                           w-12 h-12 rounded-lg border flex items-center justify-center shadow-inner shrink-0 transition-colors text-2xl
                           ${canAfford ? 'bg-gray-900 border-gray-600 group-hover:border-rpg-blue' : 'bg-gray-950 border-gray-800 opacity-50'}
                       `}>
                          {spell.icon}
                       </div>

                       <div className="flex-1 min-w-0">
                          <div className="flex justify-between items-center mb-1">
                             <h4 className={`font-bold truncate ${canAfford ? 'text-gray-200 group-hover:text-white' : 'text-gray-600'}`}>{spell.name}</h4>
                             <div className="flex gap-1 text-[10px] font-bold">
                                 {spell.costs && Object.entries(spell.costs).map(([k, v]) => (
                                     <span key={k} className={`uppercase ${canAfford ? (k==='mana'?'text-blue-400':k==='hp'?'text-red-400':'text-yellow-500') : 'text-gray-600'}`}>
                                         {v} {k.slice(0,2)}
                                     </span>
                                 ))}
                             </div>
                          </div>
                          <p className={`text-xs leading-tight mb-2 ${canAfford ? 'text-gray-400' : 'text-gray-700'}`}>{spell.description}</p>
                          
                          <div className="flex gap-2">
                             {spell.targetType === 'self' && <span className="text-[10px] bg-green-900/30 text-green-300 px-1.5 py-0.5 rounded border border-green-800 uppercase tracking-wide">Self</span>}
                             {spell.targetType === 'aoe' && <span className="text-[10px] bg-blue-900/30 text-blue-300 px-1.5 py-0.5 rounded border border-blue-800 uppercase tracking-wide">AOE</span>}
                             {spell.targetType === 'single' && <span className="text-[10px] bg-red-900/30 text-red-300 px-1.5 py-0.5 rounded border border-red-800 uppercase tracking-wide">Target</span>}
                             {spell.duration > 0 && <span className="text-[10px] bg-purple-900/30 text-purple-300 px-1.5 py-0.5 rounded border border-purple-800 uppercase tracking-wide">{spell.duration} Turns</span>}
                          </div>
                       </div>

                       <button
                          onClick={() => handleCastClick(spell)}
                          disabled={!canAfford}
                          className={`
                             px-4 py-2 rounded font-bold uppercase text-xs tracking-wider transition-all
                             ${canAfford 
                                ? 'bg-rpg-blue text-black hover:bg-white hover:shadow-[0_0_15px_rgba(255,255,255,0.4)]' 
                                : 'bg-gray-800 text-gray-600 cursor-not-allowed border border-gray-700'}
                          `}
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
