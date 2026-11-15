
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
  activeProfileLabel?: string;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ 
  isOpen, 
  onClose, 
  settings, 
  onUpdateSettings, 
  onResetGame,
  activeProfileLabel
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

  const handleControlChange = (mode: 'swipe' | 'button' | 'hunter') => {
    onUpdateSettings({ controlMode: mode });
    audioService.playUiSound('click');
    hapticService.impactLight();
  };

  const handleEventModeChange = (mode: 'manual' | 'auto') => {
    onUpdateSettings({ eventMode: mode });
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
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
      <div className="relative w-full max-w-sm bg-[#111316] rounded-2xl shadow-2xl border border-white/12 flex flex-col overflow-hidden max-h-[90vh]">

        {/* Header */}
        <div className="flex justify-between items-center px-5 py-4 border-b border-white/10 bg-[#16191e]">
          <h2 className="text-lg font-serif text-[#f3efe7] font-semibold tracking-tight">Settings</h2>
          <button
            onClick={() => { audioService.playUiSound('click'); onClose(); }}
            aria-label="Close Settings"
            className="text-stone-400 hover:text-white p-1.5 rounded-lg bg-[#0b0d0e] border border-white/10 transition-colors"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Content */}
        <div className="p-5 space-y-6 overflow-y-auto no-scrollbar bg-[#0b0d0e]">

          {/* Gameplay Settings */}
          <div className="space-y-3">
            <h3 className="text-[10px] font-semibold text-stone-500 uppercase tracking-widest">Gameplay</h3>

            {/* Event Mode Toggle */}
            <div className="flex gap-1 bg-[#111316] p-1 rounded-xl border border-white/8">
              <button
                onClick={() => handleEventModeChange('manual')}
                className={`flex-1 py-2 rounded-lg text-xs font-medium transition-colors ${
                  settings.eventMode === 'manual' ? 'bg-[#16191e] text-[#f3efe7] border border-white/10' : 'text-stone-500 hover:text-stone-300'
                }`}
              >
                Manual
              </button>
              <button
                onClick={() => handleEventModeChange('auto')}
                className={`flex-1 py-2 rounded-lg text-xs font-medium transition-colors ${
                  settings.eventMode === 'auto' ? 'bg-[#16191e] text-[#d9b664] border border-[#d9b664]/40' : 'text-stone-500 hover:text-stone-300'
                }`}
              >
                Auto Narrative
              </button>
            </div>
          </div>

          {/* Audio & Haptic Settings */}
          <div className="space-y-2.5">
            <h3 className="text-[10px] font-semibold text-stone-500 uppercase tracking-widest">Sensory</h3>

            <button
              onClick={handleToggleMute}
              className={`w-full flex justify-between items-center px-3.5 py-2.5 rounded-xl border transition-colors ${
                settings.isMuted
                  ? 'bg-rose-950/25 border-rose-500/30 text-stone-400'
                  : 'bg-[#111316] border-white/10 text-stone-100'
              }`}
            >
              <span className="font-medium text-xs">{settings.isMuted ? 'Sound Muted' : 'Sound On'}</span>
              {settings.isMuted ? (
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-rose-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2" />
                </svg>
              ) : (
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-[#d9b664]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
                </svg>
              )}
            </button>

            <button
              onClick={handleToggleVibration}
              className={`w-full flex justify-between items-center px-3.5 py-2.5 rounded-xl border transition-colors ${
                !settings.isVibrationEnabled
                  ? 'bg-[#111316] border-white/8 text-stone-400'
                  : 'bg-[#111316] border-white/10 text-stone-100'
              }`}
            >
              <span className="font-medium text-xs">{settings.isVibrationEnabled ? 'Haptics On' : 'Haptics Off'}</span>
              {settings.isVibrationEnabled ? (
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-[#d9b664]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8l2-2m0 0l2 2M6 6L4 4m2 2l2 2" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 8l-2-2m0 0l-2 2m2-2l2 2m-2 2l2 2" />
                </svg>
              ) : (
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z" />
                </svg>
              )}
            </button>
          </div>

          {/* Font Size Settings */}
          <div className="space-y-2">
            <h3 className="text-[10px] font-semibold text-stone-500 uppercase tracking-widest">Font Size</h3>
            <div className="flex gap-1.5">
              {(['normal', 'large', 'huge'] as const).map(size => (
                <button
                  key={size}
                  onClick={() => handleFontSizeChange(size)}
                  className={`flex-1 py-2 rounded-xl border text-xs font-medium capitalize transition-colors ${
                    settings.fontSize === size
                      ? 'bg-[#d9b664] text-[#0b0d0e] border-[#d9b664]'
                      : 'bg-[#111316] text-stone-400 border-white/8 hover:text-stone-200'
                  }`}
                >
                  {size}
                </button>
              ))}
            </div>
          </div>

          {/* Control Settings */}
          <div className="space-y-2">
            <h3 className="text-[10px] font-semibold text-stone-500 uppercase tracking-widest">Interaction Mode</h3>
            <div className="grid grid-cols-3 gap-2">
              <button
                onClick={() => handleControlChange('swipe')}
                className={`p-3 rounded-xl border text-xs font-medium flex flex-col items-center gap-1.5 transition-colors ${
                  settings.controlMode === 'swipe'
                    ? 'bg-[#d9b664] text-[#0b0d0e] border-[#d9b664]'
                    : 'bg-[#111316] text-stone-400 border-white/8 hover:text-stone-200'
                }`}
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 11.5V14m0-2.5v-6a1.5 1.5 0 113 0m-3 6a1.5 1.5 0 00-3 0v2a7.5 7.5 0 0015 0v-5a1.5 1.5 0 00-3 0m-6-3V11m0-5.5v-1a1.5 1.5 0 013 0v1m0 0V11m0-5.5a1.5 1.5 0 013 0v3m0 0V11" />
                </svg>
                Swipe
              </button>
              <button
                onClick={() => handleControlChange('button')}
                className={`p-3 rounded-xl border text-xs font-medium flex flex-col items-center gap-1.5 transition-colors ${
                  settings.controlMode === 'button'
                    ? 'bg-[#d9b664] text-[#0b0d0e] border-[#d9b664]'
                    : 'bg-[#111316] text-stone-400 border-white/8 hover:text-stone-200'
                }`}
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 15l-2 5L9 9l11 4-5 2zm0 0l5 5M7.188 2.239l.777 2.897M5.136 7.965l-2.898-.777M13.95 4.05l-2.122 2.122m-5.657 5.656l-2.12 2.122" />
                </svg>
                Buttons
              </button>
              <button
                onClick={() => handleControlChange('hunter')}
                className={`p-3 rounded-xl border text-xs font-medium flex flex-col items-center gap-1.5 transition-colors ${
                  settings.controlMode === 'hunter'
                    ? 'bg-[#d9b664] text-[#0b0d0e] border-[#d9b664]'
                    : 'bg-[#111316] text-stone-400 border-white/8 hover:text-stone-200'
                }`}
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm12 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z" />
                </svg>
                Hunter
              </button>
            </div>
            <p className="text-[11px] text-stone-500 text-center pt-1">
              {settings.controlMode === 'swipe' && 'Swipe cards left, right, up, or down.'}
              {settings.controlMode === 'button' && 'Use standard action buttons.'}
              {settings.controlMode === 'hunter' && 'Use WASD keys or on-screen D-Pad.'}
            </p>
          </div>

          {/* Danger Zone */}
          <div className="pt-3 border-t border-white/8 space-y-2">
            {activeProfileLabel && (
              <div className="text-[11px] text-stone-400 text-center">
                Active Slot · <span className="text-stone-200 font-medium">{activeProfileLabel}</span>
              </div>
            )}
            <button
              onClick={handleReset}
              className="w-full bg-rose-950/35 hover:bg-rose-900/50 text-rose-200 border border-rose-500/35 py-2.5 rounded-xl font-semibold uppercase tracking-wider text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
              {activeProfileLabel ? `Reset ${activeProfileLabel}` : 'Reset Game'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
