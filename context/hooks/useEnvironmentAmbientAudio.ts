import { useEffect, useMemo } from 'react';
import {
  EnvironmentTheme,
  EnvironmentThemeId,
  WorldNode,
} from '../../types';
import { audioService } from '../../services/audioService';
import {
  AmbientCuePresetId,
  ResolvedAmbientPlayback,
  resolveLocationAmbientPlayback,
} from '../../services/ambientAudioConfig';
import {
  AmbientGameState,
  AmbientSoundscapeLoopConfig,
  ambientAudioManager,
  getSoundscapeForState,
  resolveAmbientGameState,
} from '../../services/AmbientAudioManager';

interface UseEnvironmentAmbientAudioParams {
  currentLocation?: WorldNode | null;
  environmentThemes: Record<EnvironmentThemeId, EnvironmentTheme>;
  isMuted: boolean;
  masterVolume?: number;
  sfxVolume?: number;
  ambientVolume?: number;
  isSfxMuted?: boolean;
  isAmbientMuted?: boolean;
  ambientEnvironmentsEnabled?: boolean;
  ambientCadence?: 'auto' | 'sparse' | 'natural' | 'lively';
  combatDucking?: boolean;
  isCombatOpen?: boolean;
}

export interface EnvironmentAmbientAudioResult {
  activeAmbientTheme: EnvironmentThemeId;
  activeAmbientCue: AmbientCuePresetId;
  activeAmbientProfile: ResolvedAmbientPlayback;
  activeAmbientState: AmbientGameState;
  activeAmbientLoop: AmbientSoundscapeLoopConfig;
}

/**
 * Resolves the active location's Environment Theme + optional per-location ambientConfig
 * and synchronizes both episodic natural cues and continuous AmbientAudioManager loops.
 */
export const useEnvironmentAmbientAudio = ({
  currentLocation,
  environmentThemes,
  isMuted,
  masterVolume = 85,
  sfxVolume = 80,
  ambientVolume = 70,
  isSfxMuted = false,
  isAmbientMuted = false,
  ambientEnvironmentsEnabled = true,
  ambientCadence = 'auto',
  combatDucking = true,
  isCombatOpen = false,
}: UseEnvironmentAmbientAudioParams): EnvironmentAmbientAudioResult => {
  const activeAmbientProfile = useMemo(() => {
    const resolved = resolveLocationAmbientPlayback(currentLocation);
    const knownThemeId = environmentThemes[resolved.themeId]?.id || resolved.themeId;
    return {
      ...resolved,
      themeId: knownThemeId,
    };
  }, [
    currentLocation?.environmentTheme,
    currentLocation?.backgroundImage,
    currentLocation?.name,
    currentLocation?.type,
    currentLocation?.ambientConfig?.cueId,
    currentLocation?.ambientConfig?.cadence,
    currentLocation?.ambientConfig?.volume,
    environmentThemes,
  ]);

  const activeAmbientState = useMemo(
    () =>
      resolveAmbientGameState({
        isCombatOpen,
        environmentTheme: activeAmbientProfile.themeId,
        backgroundImage: currentLocation?.backgroundImage,
        locationName: currentLocation?.name,
        locationType: currentLocation?.type,
      }),
    [
      isCombatOpen,
      activeAmbientProfile.themeId,
      currentLocation?.backgroundImage,
      currentLocation?.name,
      currentLocation?.type,
    ]
  );

  const activeAmbientLoop = useMemo(
    () => getSoundscapeForState(activeAmbientState),
    [activeAmbientState]
  );

  // Sync full sound preferences with AudioService and AmbientAudioManager
  useEffect(() => {
    const effectiveAmbientMuted = isAmbientMuted || !ambientEnvironmentsEnabled;
    audioService.applySoundSettings({
      isMuted,
      masterVolume,
      sfxVolume,
      ambientVolume,
      isSfxMuted,
      isAmbientMuted: effectiveAmbientMuted,
      ambientCadence,
      combatDucking,
    });
    ambientAudioManager.syncAudioSettings({
      ambientEnvironmentsEnabled,
      isMuted,
      isAmbientMuted,
      masterVolume,
      ambientVolume,
      combatDucking,
      isCombatOpen,
    });
  }, [
    isMuted,
    masterVolume,
    sfxVolume,
    ambientVolume,
    isSfxMuted,
    isAmbientMuted,
    ambientEnvironmentsEnabled,
    ambientCadence,
    combatDucking,
    isCombatOpen,
  ]);

  // Trigger natural ambient soundscape playback whenever theme or location sound settings change
  useEffect(() => {
    audioService.setAmbientPlayback({
      themeId: activeAmbientProfile.themeId,
      cueId: activeAmbientProfile.cueId,
      cadence: activeAmbientProfile.cadence,
      volume: activeAmbientProfile.volume,
    });
  }, [
    activeAmbientProfile.themeId,
    activeAmbientProfile.cueId,
    activeAmbientProfile.cadence,
    activeAmbientProfile.volume,
  ]);

  // Map active game state (dungeon, forest, combat, etc.) to AmbientAudioManager soundscape loop
  useEffect(() => {
    ambientAudioManager.setGameState(activeAmbientState);
  }, [activeAmbientState]);

  // Gently duck ambient cue volume during combat so tactical SFX remain crisp
  useEffect(() => {
    audioService.setCombatDucking(isCombatOpen);
  }, [isCombatOpen]);

  // Clean up on unmount
  useEffect(() => {
    return () => {
      audioService.stopAllAmbient();
      ambientAudioManager.stopAll();
    };
  }, []);

  return {
    activeAmbientTheme: activeAmbientProfile.themeId,
    activeAmbientCue: activeAmbientProfile.cueId,
    activeAmbientProfile,
    activeAmbientState,
    activeAmbientLoop,
  };
};
