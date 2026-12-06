import React, { useEffect } from 'react';
import {
  Volume2,
  VolumeX,
  Sparkles,
  Trees,
  Smartphone,
  ShieldAlert,
  Play,
  Dices,
  Type,
  LogOut,
  X,
  Image as ImageIcon,
  Upload,
} from 'lucide-react';
import { audioService } from '../services/audioService';
import {
  AmbientGameState,
  ambientAudioManager,
  getSoundscapeForState,
} from '../services/AmbientAudioManager';
import {
  RETRO_MENU_TRACKS,
  retroMenuMusicEngine,
} from '../services/retroMenuMusicEngine';
import { hapticService } from '../services/hapticService';
import { FONT_PRESETS, resolveFontPreset } from '../services/fontService';
import { SCREEN_BACKDROP_PRESETS, resolveScreenBackdrop } from '../services/cardVisualService';
import {
  AmbientCadence,
  EnvironmentThemeId,
  FontPresetId,
  GameSettings,
  ScreenBackdropId,
} from '../types';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: GameSettings;
  onUpdateSettings: (newSettings: Partial<GameSettings>) => void;
  onExitToMenu: () => void;
  activeProfileLabel?: string;
  activeAmbientLabel?: string;
  activeAmbientTheme?: EnvironmentThemeId;
  activeAmbientState?: AmbientGameState;
  activeAmbientLoopLabel?: string;
  isMenuMusicActive?: boolean;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  settings,
  onUpdateSettings,
  onExitToMenu,
  activeProfileLabel,
  activeAmbientLabel,
  activeAmbientTheme = 'forest' as EnvironmentThemeId,
  activeAmbientState,
  activeAmbientLoopLabel,
  isMenuMusicActive = false,
}) => {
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

  const masterVolume = settings.masterVolume ?? 85;
  const sfxVolume = settings.sfxVolume ?? 80;
  const ambientVolume = settings.ambientVolume ?? 70;
  const isSfxMuted = Boolean(settings.isSfxMuted);
  const isAmbientMuted = Boolean(settings.isAmbientMuted);
  const ambientEnvironmentsEnabled = settings.ambientEnvironmentsEnabled ?? true;
  const ambientCadence = settings.ambientCadence ?? 'auto';
  const combatDucking = settings.combatDucking ?? true;
  const diceSpeed = settings.diceSpeed ?? 'normal';
  const resolvedAmbientState: AmbientGameState = activeAmbientState || activeAmbientTheme || 'forest';
  const resolvedLoop = getSoundscapeForState(resolvedAmbientState);
  const displayedLoopLabel = activeAmbientLoopLabel || resolvedLoop.label;

  const applyAndPersist = (patch: Partial<GameSettings>) => {
    const merged = { ...settings, ...patch };
    const nextEnvironmentsEnabled = merged.ambientEnvironmentsEnabled ?? true;
    void audioService.unlockAudio();
    audioService.applySoundSettings({
      ...merged,
      isAmbientMuted: Boolean(merged.isAmbientMuted) || !nextEnvironmentsEnabled,
    });
    ambientAudioManager.syncAudioSettings({
      ambientEnvironmentsEnabled: nextEnvironmentsEnabled,
      isMuted: merged.isMuted,
      isAmbientMuted: merged.isAmbientMuted,
      masterVolume: merged.masterVolume,
      ambientVolume: merged.ambientVolume,
      combatDucking: merged.combatDucking,
    });
    retroMenuMusicEngine.syncSettings({
      ambientEnvironmentsEnabled: nextEnvironmentsEnabled,
      isMuted: merged.isMuted,
      isAmbientMuted: merged.isAmbientMuted,
      masterVolume: merged.masterVolume,
      ambientVolume: merged.ambientVolume,
    });
    onUpdateSettings(patch);
  };

  const handleToggleMasterMute = () => {
    const nextMuted = !settings.isMuted;
    applyAndPersist({ isMuted: nextMuted });
    if (!nextMuted) {
      retroMenuMusicEngine.unlockFromUserGesture();
      audioService.playUiSound('click');
    }
  };

  const handleMasterVolumeChange = (val: number) => {
    const clamped = Math.max(0, Math.min(100, val));
    applyAndPersist({
      masterVolume: clamped,
      isMuted: clamped === 0 ? true : false,
    });
    if (clamped > 0) {
      retroMenuMusicEngine.unlockFromUserGesture();
    }
  };

  const handleToggleSfxMute = () => {
    const nextMuted = !isSfxMuted;
    applyAndPersist({ isSfxMuted: nextMuted });
    if (!nextMuted && !settings.isMuted) {
      audioService.playUiSound('click');
    }
  };

  const handleSfxVolumeChange = (val: number) => {
    const clamped = Math.max(0, Math.min(100, val));
    applyAndPersist({
      sfxVolume: clamped,
      isSfxMuted: clamped === 0,
    });
  };

  const handleToggleAmbientMute = () => {
    const nextMuted = !isAmbientMuted;
    applyAndPersist({ isAmbientMuted: nextMuted });
    if (!nextMuted && !settings.isMuted) {
      retroMenuMusicEngine.unlockFromUserGesture();
    }
    audioService.playUiSound('click');
  };

  const handleToggleAmbientEnvironments = () => {
    const nextEnabled = !ambientEnvironmentsEnabled;
    applyAndPersist({ ambientEnvironmentsEnabled: nextEnabled });
    if (nextEnabled && !settings.isMuted) {
      retroMenuMusicEngine.unlockFromUserGesture();
    }
    audioService.playUiSound('click');
  };

  const handleAmbientVolumeChange = (val: number) => {
    const clamped = Math.max(0, Math.min(100, val));
    applyAndPersist({
      ambientVolume: clamped,
      isAmbientMuted: clamped === 0,
    });
    if (clamped > 0 && !settings.isMuted) {
      retroMenuMusicEngine.unlockFromUserGesture();
    }
  };

  const handleAmbientCadenceChange = (cadence: 'auto' | AmbientCadence) => {
    applyAndPersist({ ambientCadence: cadence });
    audioService.playUiSound('click');
  };

  const handleToggleCombatDucking = () => {
    applyAndPersist({ combatDucking: !combatDucking });
    audioService.playUiSound('click');
  };

  const handleTestSfx = () => {
    if (settings.isMuted || isSfxMuted) {
      applyAndPersist({ isMuted: false, isSfxMuted: false });
    } else {
      void audioService.unlockAudio();
    }
    audioService.playUiSound('success');
  };

  const handleTestAmbient = () => {
    if (settings.isMuted || isAmbientMuted || !ambientEnvironmentsEnabled) {
      applyAndPersist({
        isMuted: false,
        isAmbientMuted: false,
        ambientEnvironmentsEnabled: true,
      });
    } else {
      void audioService.unlockAudio();
    }
    audioService.previewAmbientCue('auto', activeAmbientTheme, (ambientVolume || 70) / 100);
  };

  const handleToggleVibration = () => {
    const newState = !settings.isVibrationEnabled;
    onUpdateSettings({ isVibrationEnabled: newState });
    hapticService.setEnabled(newState);
    if (newState) hapticService.impactMedium();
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

  const handleDiceSpeedChange = (speed: 'normal' | 'quick') => {
    onUpdateSettings({ diceSpeed: speed });
    audioService.playUiSound('click');
  };

  const handleFontSizeChange = (size: 'normal' | 'large' | 'huge') => {
    onUpdateSettings({ fontSize: size });
    audioService.playUiSound('click');
  };

  const handleFontFamilyChange = (fontFamily: FontPresetId) => {
    onUpdateSettings({ fontFamily });
    audioService.playUiSound('click');
  };

  const handleScreenBackdropChange = (screenBackdrop: ScreenBackdropId) => {
    onUpdateSettings({ screenBackdrop });
    audioService.playUiSound('click');
  };

  const handleCustomBackdropUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUpdateSettings({
          screenBackdrop: 'custom',
          customScreenBackdropUrl: reader.result,
        });
        audioService.playUiSound('success');
      }
    };
    reader.readAsDataURL(file);
  };

  const activeFontPreset = resolveFontPreset(settings.fontFamily);
  const activeScreenBackdrop = resolveScreenBackdrop(
    settings.screenBackdrop,
    settings.customScreenBackdropUrl
  );

  const handleExitToMenu = () => {
    audioService.playUiSound('click');
    onClose();
    onExitToMenu();
  };

  return (
    <div
      data-testid="settings-modal"
      className="fixed inset-0 z-[115] flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md select-none"
    >
      <div className="relative w-full max-w-md bg-[#111316] rounded-2xl shadow-2xl border border-white/12 flex flex-col overflow-hidden max-h-[90vh]">
        {/* Header */}
        <div className="flex justify-between items-center px-5 py-3.5 border-b border-white/10 bg-[#16191e]">
          <div>
            <h2 className="text-lg font-serif text-[#f3efe7] font-semibold tracking-tight">
              Sound &amp; Game Settings
            </h2>
            <p className="text-[11px] text-stone-400">
              Configure audio channels, environmental soundscapes, and controls
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              audioService.playUiSound('click');
              onClose();
            }}
            aria-label="Close Settings"
            className="text-stone-400 hover:text-white p-1.5 rounded-lg bg-[#0b0d0e] border border-white/10 transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-4 sm:p-5 space-y-5 overflow-y-auto no-scrollbar bg-[#0b0d0e]">
          {/* SOUND SETTINGS SECTION */}
          <div className="space-y-3 rounded-xl bg-[#111316] border border-white/10 p-3.5">
            <div className="flex items-center justify-between">
              <h3 className="text-[11px] font-semibold text-[#d9b664] uppercase tracking-widest flex items-center gap-1.5">
                <Volume2 size={13} />
                <span>Sound Settings</span>
              </h3>
              <button
                type="button"
                data-testid="toggle-master-mute-btn"
                onClick={handleToggleMasterMute}
                className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
                  settings.isMuted
                    ? 'bg-rose-950/35 border-rose-500/40 text-rose-300'
                    : 'bg-[#16191e] border-[#d9b664]/40 text-[#f3efe7]'
                }`}
              >
                {settings.isMuted ? <VolumeX size={13} /> : <Volume2 size={13} className="text-[#d9b664]" />}
                <span>{settings.isMuted ? 'Master Muted' : 'Master On'}</span>
              </button>
            </div>

            {/* Master Volume Slider */}
            <div className="space-y-1.5 pt-1">
              <div className="flex items-center justify-between text-xs">
                <span className="text-stone-200 font-medium">Master Volume</span>
                <span className="font-mono text-[11px] text-[#d9b664] tabular-nums">
                  {settings.isMuted ? '0%' : `${masterVolume}%`}
                </span>
              </div>
              <input
                type="range"
                aria-label="Master Volume"
                data-testid="slider-master-volume"
                min={0}
                max={100}
                step={5}
                value={settings.isMuted ? 0 : masterVolume}
                onChange={(e) => handleMasterVolumeChange(Number(e.target.value))}
                className="w-full h-1.5 rounded-lg appearance-none bg-[#1c2026] accent-[#d9b664] cursor-pointer"
              />
            </div>

            {/* Sound Effects (SFX) Channel */}
            <div className="space-y-1.5 pt-2 border-t border-white/[0.06]">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    data-testid="toggle-sfx-mute-btn"
                    onClick={handleToggleSfxMute}
                    className={`px-2 py-0.5 rounded-md border text-[10px] font-mono uppercase transition-colors cursor-pointer ${
                      isSfxMuted || settings.isMuted
                        ? 'bg-rose-950/30 border-rose-500/30 text-rose-300'
                        : 'bg-[#16191e] border-white/10 text-emerald-300'
                    }`}
                  >
                    {isSfxMuted || settings.isMuted ? 'Off' : 'On'}
                  </button>
                  <span className="text-xs text-stone-200 font-medium flex items-center gap-1">
                    <Sparkles size={12} className="text-[#d9b664]" />
                    SFX &amp; Dice Rolls
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[11px] text-stone-300 tabular-nums">
                    {isSfxMuted || settings.isMuted ? '0%' : `${sfxVolume}%`}
                  </span>
                  <button
                    type="button"
                    data-testid="test-sfx-btn"
                    onClick={handleTestSfx}
                    className="px-2 py-0.5 rounded-md bg-[#16191e] hover:bg-[#1f242c] border border-white/10 text-[10px] font-medium text-[#d9b664] flex items-center gap-1 transition-colors cursor-pointer"
                  >
                    <Play size={9} />
                    Test
                  </button>
                </div>
              </div>
              <input
                type="range"
                aria-label="SFX Volume"
                data-testid="slider-sfx-volume"
                min={0}
                max={100}
                step={5}
                value={isSfxMuted || settings.isMuted ? 0 : sfxVolume}
                onChange={(e) => handleSfxVolumeChange(Number(e.target.value))}
                className="w-full h-1.5 rounded-lg appearance-none bg-[#1c2026] accent-[#d9b664] cursor-pointer"
              />
            </div>

            {/* Audio Environments Loop Toggle */}
            <div className="pt-2 border-t border-white/[0.06]">
              <button
                type="button"
                role="switch"
                aria-checked={ambientEnvironmentsEnabled}
                aria-label="Toggle Audio Environments"
                data-testid="toggle-ambient-environments-btn"
                onClick={handleToggleAmbientEnvironments}
                className={`w-full px-3 py-2.5 rounded-xl border text-left transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                  ambientEnvironmentsEnabled
                    ? 'bg-[#16191e] border-[#d9b664]/40 text-stone-100'
                    : 'bg-[#0b0d0e] border-white/10 text-stone-400'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-xs font-medium flex items-center gap-1.5 text-stone-100">
                    <Trees
                      size={13}
                      className={ambientEnvironmentsEnabled ? 'text-[#d9b664]' : 'text-stone-500'}
                    />
                    <span>Audio Environments</span>
                  </div>
                  <div
                    data-testid="active-ambient-loop-label"
                    className="text-[10px] font-mono text-stone-400 truncate mt-0.5"
                  >
                    {ambientEnvironmentsEnabled
                      ? isMenuMusicActive
                        ? `Menu · ${RETRO_MENU_TRACKS.sneaky_tavern.label}`
                        : `${resolvedLoop.shortLabel} · ${displayedLoopLabel}`
                      : 'Soundscape loops disabled'}
                  </div>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-md border text-[10px] font-mono uppercase shrink-0 ${
                    ambientEnvironmentsEnabled
                      ? 'bg-[#d9b664]/15 border-[#d9b664]/50 text-[#d9b664] font-semibold'
                      : 'bg-rose-950/30 border-rose-500/30 text-rose-300'
                  }`}
                >
                  {ambientEnvironmentsEnabled ? 'Enabled' : 'Disabled'}
                </span>
              </button>
            </div>

            {/* Ambient Soundscape Channel */}
            <div className={`space-y-1.5 pt-2 border-t border-white/[0.06] ${!ambientEnvironmentsEnabled ? 'opacity-55' : ''}`}>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    data-testid="toggle-ambient-mute-btn"
                    onClick={handleToggleAmbientMute}
                    className={`px-2 py-0.5 rounded-md border text-[10px] font-mono uppercase transition-colors cursor-pointer ${
                      !ambientEnvironmentsEnabled || isAmbientMuted || settings.isMuted
                        ? 'bg-rose-950/30 border-rose-500/30 text-rose-300'
                        : 'bg-[#16191e] border-white/10 text-emerald-300'
                    }`}
                  >
                    {!ambientEnvironmentsEnabled || isAmbientMuted || settings.isMuted ? 'Off' : 'On'}
                  </button>
                  <span className="text-xs text-stone-200 font-medium flex items-center gap-1">
                    <Trees size={12} className="text-[#d9b664]" />
                    Ambient Soundscape
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[11px] text-stone-300 tabular-nums">
                    {!ambientEnvironmentsEnabled || isAmbientMuted || settings.isMuted ? '0%' : `${ambientVolume}%`}
                  </span>
                  <button
                    type="button"
                    data-testid="test-ambient-btn"
                    onClick={handleTestAmbient}
                    className="px-2 py-0.5 rounded-md bg-[#16191e] hover:bg-[#1f242c] border border-white/10 text-[10px] font-medium text-[#d9b664] flex items-center gap-1 transition-colors cursor-pointer"
                  >
                    <Play size={9} />
                    Test
                  </button>
                </div>
              </div>
              <input
                type="range"
                aria-label="Ambient Soundscape Volume"
                data-testid="slider-ambient-volume"
                min={0}
                max={100}
                step={5}
                value={!ambientEnvironmentsEnabled || isAmbientMuted || settings.isMuted ? 0 : ambientVolume}
                onChange={(e) => handleAmbientVolumeChange(Number(e.target.value))}
                className="w-full h-1.5 rounded-lg appearance-none bg-[#1c2026] accent-[#d9b664] cursor-pointer"
              />
              {activeAmbientLabel && (
                <div className="text-[10px] font-mono text-stone-400">
                  Active Realm Cue · <span className="text-stone-300">{activeAmbientLabel}</span>
                </div>
              )}
            </div>

            {/* Ambient Frequency / Cadence */}
            <div className="space-y-1.5 pt-2 border-t border-white/[0.06]">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-stone-300 font-medium">Ambient Cue Frequency</span>
                <span className="font-mono text-[10px] text-stone-400 capitalize">
                  {ambientCadence}
                </span>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {(['auto', 'sparse', 'natural', 'lively'] as const).map((cadence) => (
                  <button
                    key={cadence}
                    type="button"
                    onClick={() => handleAmbientCadenceChange(cadence)}
                    className={`py-1.5 rounded-lg border text-[11px] font-medium capitalize transition-colors cursor-pointer ${
                      ambientCadence === cadence
                        ? 'bg-[#d9b664] text-[#0b0d0e] border-[#d9b664]'
                        : 'bg-[#16191e] text-stone-400 border-white/8 hover:text-stone-200'
                    }`}
                  >
                    {cadence}
                  </button>
                ))}
              </div>
            </div>

            {/* Combat Ducking & Haptics */}
            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/[0.06]">
              <button
                type="button"
                onClick={handleToggleCombatDucking}
                className={`px-3 py-2 rounded-xl border text-left transition-colors cursor-pointer flex items-center justify-between ${
                  combatDucking
                    ? 'bg-[#16191e] border-white/12 text-stone-100'
                    : 'bg-[#0b0d0e] border-white/8 text-stone-400'
                }`}
              >
                <span className="text-[11px] font-medium flex items-center gap-1.5">
                  <ShieldAlert size={13} className={combatDucking ? 'text-[#d9b664]' : 'text-stone-500'} />
                  <span>Combat Ducking</span>
                </span>
                <span className="font-mono text-[10px] text-[#d9b664]">
                  {combatDucking ? 'ON' : 'OFF'}
                </span>
              </button>

              <button
                type="button"
                onClick={handleToggleVibration}
                className={`px-3 py-2 rounded-xl border text-left transition-colors cursor-pointer flex items-center justify-between ${
                  settings.isVibrationEnabled
                    ? 'bg-[#16191e] border-white/12 text-stone-100'
                    : 'bg-[#0b0d0e] border-white/8 text-stone-400'
                }`}
              >
                <span className="text-[11px] font-medium flex items-center gap-1.5">
                  <Smartphone
                    size={13}
                    className={settings.isVibrationEnabled ? 'text-[#d9b664]' : 'text-stone-500'}
                  />
                  <span>Haptics</span>
                </span>
                <span className="font-mono text-[10px] text-[#d9b664]">
                  {settings.isVibrationEnabled ? 'ON' : 'OFF'}
                </span>
              </button>
            </div>
          </div>

          {/* Gameplay Pacing Settings */}
          <div className="space-y-3">
            <div className="space-y-2">
              <h3 className="text-[10px] font-semibold text-stone-500 uppercase tracking-widest">
                Gameplay Pacing
              </h3>
              <div className="flex gap-1 bg-[#111316] p-1 rounded-xl border border-white/8">
                <button
                  type="button"
                  onClick={() => handleEventModeChange('manual')}
                  className={`flex-1 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    settings.eventMode === 'manual'
                      ? 'bg-[#16191e] text-[#f3efe7] border border-white/10'
                      : 'text-stone-500 hover:text-stone-300'
                  }`}
                >
                  Manual
                </button>
                <button
                  type="button"
                  onClick={() => handleEventModeChange('auto')}
                  className={`flex-1 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    settings.eventMode === 'auto'
                      ? 'bg-[#16191e] text-[#d9b664] border border-[#d9b664]/40'
                      : 'text-stone-500 hover:text-stone-300'
                  }`}
                >
                  Auto Narrative
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[10px] font-semibold text-stone-500 uppercase tracking-widest">
                <span className="flex items-center gap-1.5">
                  <Dices size={11} className="text-[#d9b664]" />
                  Dice Roll Speed
                </span>
                <span className="font-mono text-stone-400">
                  {diceSpeed === 'quick' ? '0.45s' : '1.05s'}
                </span>
              </div>
              <div className="flex gap-1 bg-[#111316] p-1 rounded-xl border border-white/8">
                <button
                  type="button"
                  data-testid="dice-speed-normal"
                  onClick={() => handleDiceSpeedChange('normal')}
                  className={`flex-1 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    diceSpeed === 'normal'
                      ? 'bg-[#16191e] text-[#f3efe7] border border-white/10'
                      : 'text-stone-500 hover:text-stone-300'
                  }`}
                >
                  Normal
                </button>
                <button
                  type="button"
                  data-testid="dice-speed-quick"
                  onClick={() => handleDiceSpeedChange('quick')}
                  className={`flex-1 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    diceSpeed === 'quick'
                      ? 'bg-[#16191e] text-[#d9b664] border border-[#d9b664]/40'
                      : 'text-stone-500 hover:text-stone-300'
                  }`}
                >
                  Quick
                </button>
              </div>
            </div>
          </div>

          {/* Font Family & Size Settings */}
          <div className="space-y-3 rounded-xl bg-[#111316] border border-white/10 p-3.5">
            <div className="flex items-center justify-between">
              <h3 className="text-[11px] font-semibold text-[#d9b664] uppercase tracking-widest flex items-center gap-1.5">
                <Type size={13} />
                <span>Typography</span>
              </h3>
              <span className="font-mono text-[10px] text-stone-400">
                {activeFontPreset.name}
              </span>
            </div>

            <div className="space-y-1.5">
              <div className="text-[10px] font-semibold text-stone-500 uppercase tracking-widest">
                Font Style
              </div>
              <div className="grid grid-cols-1 gap-1.5">
                {FONT_PRESETS.map((preset) => {
                  const isSelected = activeFontPreset.id === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      data-testid={`font-preset-${preset.id}`}
                      onClick={() => handleFontFamilyChange(preset.id)}
                      className={`w-full px-3 py-2 rounded-xl border text-left transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                        isSelected
                          ? 'bg-[#241d17] border-[#d9b664] text-[#f4ead5]'
                          : 'bg-[#0b0d0e] border-white/8 text-stone-300 hover:border-white/20 hover:text-white'
                      }`}
                    >
                      <div className="min-w-0">
                        <div
                          className="text-xs font-semibold leading-tight truncate"
                          style={{ fontFamily: preset.serifStack }}
                        >
                          {preset.name}
                        </div>
                        <div
                          className="text-[11px] text-stone-400 truncate mt-0.5"
                          style={{ fontFamily: preset.sansStack }}
                        >
                          {preset.description}
                        </div>
                      </div>
                      <span
                        className={`text-[10px] font-mono uppercase shrink-0 ${
                          isSelected ? 'text-[#d9b664] font-bold' : 'text-stone-500'
                        }`}
                      >
                        {isSelected ? 'Active' : 'Select'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5 pt-2 border-t border-white/[0.06]">
              <div className="text-[10px] font-semibold text-stone-500 uppercase tracking-widest">
                Font Size
              </div>
              <div className="flex gap-1.5">
                {(['normal', 'large', 'huge'] as const).map((size) => (
                  <button
                    key={size}
                    type="button"
                    data-testid={`font-size-${size}`}
                    onClick={() => handleFontSizeChange(size)}
                    className={`flex-1 py-2 rounded-xl border text-xs font-medium capitalize transition-colors cursor-pointer ${
                      settings.fontSize === size
                        ? 'bg-[#d9b664] text-[#0b0d0e] border-[#d9b664]'
                        : 'bg-[#0b0d0e] text-stone-400 border-white/8 hover:text-stone-200'
                    }`}
                  >
                    {size}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Independent Whole-Screen Backdrop Settings */}
          <div className="space-y-3 rounded-xl bg-[#111316] border border-white/10 p-3.5">
            <div className="flex items-center justify-between">
              <h3 className="text-[11px] font-semibold text-[#d9b664] uppercase tracking-widest flex items-center gap-1.5">
                <ImageIcon size={13} />
                <span>Screen Backdrop</span>
              </h3>
              <span className="font-mono text-[10px] text-stone-400">
                {activeScreenBackdrop.name}
              </span>
            </div>
            <p className="text-[11px] text-stone-400 leading-snug">
              Independent background behind the encounter card (separate from each card&apos;s location scene).
            </p>

            <div className="grid grid-cols-2 gap-1.5">
              {SCREEN_BACKDROP_PRESETS.map((preset) => {
                const isSelected = activeScreenBackdrop.id === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    data-testid={`screen-backdrop-${preset.id}`}
                    onClick={() => handleScreenBackdropChange(preset.id)}
                    className={`px-2.5 py-2 rounded-xl border text-left transition-colors cursor-pointer flex items-center gap-2 ${
                      isSelected
                        ? 'bg-[#241d17] border-[#d9b664] text-[#f4ead5]'
                        : 'bg-[#0b0d0e] border-white/8 text-stone-300 hover:border-white/20'
                    }`}
                  >
                    <span
                      className="w-5 h-5 rounded-md border border-white/20 shrink-0"
                      style={{ background: preset.swatchCss }}
                    />
                    <span className="text-[11px] font-medium truncate">{preset.name}</span>
                  </button>
                );
              })}
            </div>

            <div className="pt-2 border-t border-white/[0.06] space-y-1.5">
              <div className="text-[10px] font-semibold text-stone-500 uppercase tracking-widest">
                Custom Screen Image (Optional)
              </div>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  data-testid="custom-screen-backdrop-url"
                  value={settings.customScreenBackdropUrl || ''}
                  onChange={(e) => {
                    const url = e.target.value;
                    onUpdateSettings({
                      customScreenBackdropUrl: url,
                      screenBackdrop: url.trim() ? 'custom' : 'obsidian_sanctuary',
                    });
                  }}
                  placeholder="Paste image URL or upload..."
                  className="flex-1 min-w-0 bg-[#0b0d0e] border border-white/12 rounded-lg px-2.5 py-1.5 text-xs text-stone-200 placeholder:text-stone-600 focus:border-[#d9b664] outline-none"
                />
                <label className="px-2.5 py-1.5 rounded-lg bg-[#16191e] hover:bg-[#1f242c] border border-white/12 text-xs text-[#d9b664] font-medium flex items-center gap-1 cursor-pointer shrink-0">
                  <Upload size={12} />
                  <span>Upload</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleCustomBackdropUpload}
                    className="hidden"
                  />
                </label>
              </div>
            </div>
          </div>

          {/* Control Settings */}
          <div className="space-y-2">
            <h3 className="text-[10px] font-semibold text-stone-500 uppercase tracking-widest">
              Interaction Mode
            </h3>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => handleControlChange('swipe')}
                className={`p-2.5 rounded-xl border text-xs font-medium flex flex-col items-center gap-1 transition-colors cursor-pointer ${
                  settings.controlMode === 'swipe'
                    ? 'bg-[#d9b664] text-[#0b0d0e] border-[#d9b664]'
                    : 'bg-[#111316] text-stone-400 border-white/8 hover:text-stone-200'
                }`}
              >
                <span>Swipe</span>
              </button>
              <button
                type="button"
                onClick={() => handleControlChange('button')}
                className={`p-2.5 rounded-xl border text-xs font-medium flex flex-col items-center gap-1 transition-colors cursor-pointer ${
                  settings.controlMode === 'button'
                    ? 'bg-[#d9b664] text-[#0b0d0e] border-[#d9b664]'
                    : 'bg-[#111316] text-stone-400 border-white/8 hover:text-stone-200'
                }`}
              >
                <span>Buttons</span>
              </button>
              <button
                type="button"
                onClick={() => handleControlChange('hunter')}
                className={`p-2.5 rounded-xl border text-xs font-medium flex flex-col items-center gap-1 transition-colors cursor-pointer ${
                  settings.controlMode === 'hunter'
                    ? 'bg-[#d9b664] text-[#0b0d0e] border-[#d9b664]'
                    : 'bg-[#111316] text-stone-400 border-white/8 hover:text-stone-200'
                }`}
              >
                <span>Hunter</span>
              </button>
            </div>
            <p className="text-[11px] text-stone-500 text-center pt-0.5">
              {settings.controlMode === 'swipe' && 'Swipe cards left, right, up, or down.'}
              {settings.controlMode === 'button' && 'Use standard action buttons.'}
              {settings.controlMode === 'hunter' && 'Use WASD keys or on-screen D-Pad.'}
            </p>
          </div>

          {/* Session Navigation */}
          <div className="pt-3 border-t border-white/8 space-y-2">
            {activeProfileLabel && (
              <div className="text-[11px] text-stone-400 text-center">
                Active Slot · <span className="text-stone-200 font-medium">{activeProfileLabel}</span>{' '}
                <span className="text-stone-500">(Progress Saved)</span>
              </div>
            )}
            <button
              type="button"
              data-testid="exit-to-menu-btn"
              onClick={handleExitToMenu}
              className="w-full bg-[#16191e] hover:bg-[#1f242c] text-[#f3efe7] border border-white/15 hover:border-[#d9b664]/50 py-2.5 rounded-xl font-semibold uppercase tracking-wider text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <LogOut size={14} className="text-[#d9b664]" />
              <span>Exit to Menu</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
