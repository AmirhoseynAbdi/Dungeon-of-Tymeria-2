
import React from 'react';
import { audioService } from '../services/audioService';
import { hapticService } from '../services/hapticService';
import { GameSettings } from '../types';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: GameSettings;
  onUpdateSettings: (newSettings: Partial<GameSettings>) => void;
  onResetGame: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ 
  isOpen, 
  onClose, 
  settings, 
  onUpdateSettings, 
  onResetGame 
}) => {
  if (!isOpen) return null;

  const handleToggleMute = () => {
    const newMuteState = audioService.toggleMute();
    onUpdateSettings({ isMuted: newMuteState });
    audioService.playUiSound('click');
  };

  const handleToggleVibration = () => {
    const newState = !settings.isVibrationEnabled;
    onUpdateSettings({ isVibrationEnabled: newState });
    // Update service immediately so the click feedback uses the new setting
    hapticService.setEnabled(newState); 
    if (newState) hapticService.impactMedium(); // Demonstrate vibration
    audioService.playUiSound('click');
  };

  const handleToggleRL = () => {
      onUpdateSettings({ useRLCombat: !settings.useRLCombat });
      audioService.playUiSound('click');
  };

  const handleControlChange = (mode: 'swipe' | 'button' | 'hunter') => {
    onUpdateSettings({ controlMode: mode });
    audioService.playUiSound('click');
    hapticService.impactLight();
  };

  const handleEventModeChange = (mode: 'manual' | 'auto') => {
    onUpdateSettings({ eventMode: mode });
    audioService.playUiSound('click');
  };

  const handleAiSpeedChange = (speed: 'fast' | 'normal' | 'slow') => {
    onUpdateSettings({ aiSpeed: speed });
    audioService.playUiSound('click');
  };

  const handleFontSizeChange = (size: 'normal' | 'large' | 'huge') => {
    onUpdateSettings({ fontSize: size });
    audioService.playUiSound('click');
  };

  const handleReset = () => {
    onResetGame();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/90 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-sm bg-rpg-slate rounded-lg shadow-2xl border border-gray-600 flex flex-col overflow-hidden max-h-[90vh]">
        
        {/* Header */}
        <div className="flex justify-between items-center p-4 border-b border-gray-700 bg-gray-800">
          <h2 className="text-xl font-serif text-rpg-gold font-bold tracking-widest uppercase">System</h2>
          <button 
            onClick={() => { audioService.playUiSound('click'); onClose(); }}
            className="text-gray-400 hover:text-white p-2 rounded hover:bg-white/10 transition-colors"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-8 overflow-y-auto no-scrollbar">
          
          {/* Gameplay Settings */}
          <div className="space-y-3">
             <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider border-b border-gray-700 pb-1">Gameplay</h3>
             
             {/* Event Mode Toggle */}
             <div className="flex gap-2 bg-stone-900 p-1 rounded-lg border border-stone-800 mb-2">
                <button
                    onClick={() => handleEventModeChange('manual')}
                    className={`flex-1 py-2 rounded text-xs font-bold uppercase transition-all ${settings.eventMode === 'manual' ? 'bg-stone-700 text-white shadow-sm' : 'text-stone-500 hover:text-stone-300'}`}
                >
                    Manual Travel
                </button>
                <button
                    onClick={() => handleEventModeChange('auto')}
                    className={`flex-1 py-2 rounded text-xs font-bold uppercase transition-all ${settings.eventMode === 'auto' ? 'bg-purple-700 text-white shadow-sm' : 'text-stone-500 hover:text-stone-300'}`}
                >
                    Auto Narrative
                </button>
             </div>

             {/* AI Speed Toggle */}
             <label className="text-[10px] font-bold text-gray-400 uppercase block mb-1">AI Thinking Speed</label>
             <div className="flex gap-1 bg-stone-900 p-1 rounded-lg border border-stone-800">
                <button onClick={() => handleAiSpeedChange('fast')} className={`flex-1 py-2 rounded text-[10px] font-bold uppercase transition-all ${settings.aiSpeed === 'fast' ? 'bg-blue-600 text-white' : 'text-stone-500 hover:text-stone-300'}`}>Fast</button>
                <button onClick={() => handleAiSpeedChange('normal')} className={`flex-1 py-2 rounded text-[10px] font-bold uppercase transition-all ${settings.aiSpeed === 'normal' ? 'bg-green-600 text-white' : 'text-stone-500 hover:text-stone-300'}`}>Normal</button>
                <button onClick={() => handleAiSpeedChange('slow')} className={`flex-1 py-2 rounded text-[10px] font-bold uppercase transition-all ${settings.aiSpeed === 'slow' ? 'bg-purple-600 text-white' : 'text-stone-500 hover:text-stone-300'}`}>Immersive</button>
             </div>

             {/* RL EXPERIMENT TOGGLE */}
             <label className="flex items-center justify-between cursor-pointer bg-stone-900 p-2 rounded-lg border border-stone-800 mt-2">
                 <span className="text-xs font-bold text-purple-400 uppercase tracking-wide">RL Experiment (Beta)</span>
                 <div className="relative" onClick={handleToggleRL}>
                     <div className={`w-10 h-5 bg-stone-700 rounded-full shadow-inner transition-colors ${settings.useRLCombat ? 'bg-purple-600' : ''}`}></div>
                     <div className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${settings.useRLCombat ? 'translate-x-5' : ''}`}></div>
                 </div>
             </label>
             {settings.useRLCombat && (
                 <p className="text-[9px] text-stone-500 italic px-1">AI will learn from combat outcomes (Q-Learning).</p>
             )}
          </div>

          {/* Audio & Haptic Settings */}
          <div className="space-y-3">
             <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider border-b border-gray-700 pb-1">Sensory</h3>
             
             {/* Audio Toggle */}
             <button 
               onClick={handleToggleMute}
               className={`w-full flex justify-between items-center p-3 rounded border transition-all mb-2 ${settings.isMuted ? 'bg-red-900/30 border-red-800 text-gray-400' : 'bg-gray-700 border-gray-600 text-white'}`}
             >
                <span className="font-bold text-sm">{settings.isMuted ? 'Sound Muted' : 'Sound On'}</span>
                {settings.isMuted ? (
                   <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                     <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
                     <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2" />
                   </svg>
                ) : (
                   <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-rpg-gold" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                     <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
                   </svg>
                )}
             </button>

             {/* Vibration Toggle */}
             <button 
               onClick={handleToggleVibration}
               className={`w-full flex justify-between items-center p-3 rounded border transition-all ${!settings.isVibrationEnabled ? 'bg-gray-800 border-gray-700 text-gray-400' : 'bg-gray-700 border-gray-600 text-white'}`}
             >
                <span className="font-bold text-sm">{settings.isVibrationEnabled ? 'Haptics On' : 'Haptics Off'}</span>
                {settings.isVibrationEnabled ? (
                   <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-rpg-gold" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                     <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z" />
                     <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8l2-2m0 0l2 2M6 6L4 4m2 2l2 2" />
                     <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 8l-2-2m0 0l-2 2m2-2l2 2m-2 2l2 2" />
                   </svg>
                ) : (
                   <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z" />
                   </svg>
                )}
             </button>
          </div>

          {/* Font Size Settings */}
          <div className="space-y-3">
             <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider border-b border-gray-700 pb-1">Font Size</h3>
             <div className="flex gap-2">
                {(['normal', 'large', 'huge'] as const).map(size => (
                    <button
                        key={size}
                        onClick={() => handleFontSizeChange(size)}
                        className={`flex-1 p-2 rounded border text-sm font-bold capitalize transition-all ${settings.fontSize === size ? 'bg-rpg-gold text-black border-yellow-500' : 'bg-gray-800 text-gray-400 border-gray-700 hover:bg-gray-700'}`}
                    >
                        {size}
                    </button>
                ))}
             </div>
          </div>

          {/* Control Settings */}
          <div className="space-y-3">
             <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider border-b border-gray-700 pb-1">Interaction Mode</h3>
             <div className="grid grid-cols-3 gap-2">
                <button 
                   onClick={() => handleControlChange('swipe')}
                   className={`p-3 rounded border text-xs font-bold flex flex-col items-center gap-2 transition-all ${settings.controlMode === 'swipe' ? 'bg-rpg-gold text-black border-yellow-500 shadow-lg' : 'bg-gray-800 text-gray-400 border-gray-700 hover:bg-gray-700'}`}
                >
                   <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 11.5V14m0-2.5v-6a1.5 1.5 0 113 0m-3 6a1.5 1.5 0 00-3 0v2a7.5 7.5 0 0015 0v-5a1.5 1.5 0 00-3 0m-6-3V11m0-5.5v-1a1.5 1.5 0 013 0v1m0 0V11m0-5.5a1.5 1.5 0 013 0v3m0 0V11" />
                   </svg>
                   Swipe
                </button>
                <button 
                   onClick={() => handleControlChange('button')}
                   className={`p-3 rounded border text-xs font-bold flex flex-col items-center gap-2 transition-all ${settings.controlMode === 'button' ? 'bg-rpg-gold text-black border-yellow-500 shadow-lg' : 'bg-gray-800 text-gray-400 border-gray-700 hover:bg-gray-700'}`}
                >
                   <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 15l-2 5L9 9l11 4-5 2zm0 0l5 5M7.188 2.239l.777 2.897M5.136 7.965l-2.898-.777M13.95 4.05l-2.122 2.122m-5.657 5.656l-2.12 2.122" />
                   </svg>
                   Buttons
                </button>
                <button 
                   onClick={() => handleControlChange('hunter')}
                   className={`p-3 rounded border text-xs font-bold flex flex-col items-center gap-2 transition-all ${settings.controlMode === 'hunter' ? 'bg-rpg-gold text-black border-yellow-500 shadow-lg' : 'bg-gray-800 text-gray-400 border-gray-700 hover:bg-gray-700'}`}
                >
                   <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm12 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z" />
                   </svg>
                   Hunter
                </button>
             </div>
             <p className="text-[10px] text-gray-500 italic text-center mt-2">
                {settings.controlMode === 'swipe' && 'Swipe cards left/right/up/down.'}
                {settings.controlMode === 'button' && 'Use standard action buttons.'}
                {settings.controlMode === 'hunter' && 'Use WASD keys or on-screen D-Pad.'}
             </p>
          </div>

          {/* Danger Zone */}
          <div className="space-y-3 pt-4 border-t border-gray-700">
             <button 
                onClick={handleReset}
                className="w-full bg-red-900/50 hover:bg-red-800 text-red-200 border border-red-700 p-3 rounded font-bold uppercase tracking-widest text-sm flex items-center justify-center gap-2 transition-colors"
             >
               <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
               </svg>
               Reset Game
             </button>
          </div>

        </div>
      </div>
    </div>
  );
};
