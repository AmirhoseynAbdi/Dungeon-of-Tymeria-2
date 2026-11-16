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

interface UseEnvironmentAmbientAudioParams {
  currentLocation?: WorldNode | null;
  environmentThemes: Record<EnvironmentThemeId, EnvironmentTheme>;
  isMuted: boolean;
  masterVolume?: number;
  sfxVolume?: number;
  ambientVolume?: number;
  isSfxMuted?: boolean;
  isAmbientMuted?: boolean;
  ambientCadence?: 'auto' | 'sparse' | 'natural' | 'lively';
  combatDucking?: boolean;
  isCombatOpen?: boolean;
}

export interface EnvironmentAmbientAudioResult {
  activeAmbientTheme: EnvironmentThemeId;
  activeAmbientCue: AmbientCuePresetId;
  activeAmbientProfile: ResolvedAmbientPlayback;
}

/**
 * Resolves the active location's Environment Theme + optional per-location ambientConfig
 * and synchronizes episodic natural soundscape cues inside GameContext.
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

  // Sync full sound preferences with AudioService
  useEffect(() => {
    audioService.applySoundSettings({
      isMuted,
      masterVolume,
      sfxVolume,
      ambientVolume,
      isSfxMuted,
      isAmbientMuted,
      ambientCadence,
      combatDucking,
    });
  }, [
    isMuted,
    masterVolume,
    sfxVolume,
    ambientVolume,
    isSfxMuted,
    isAmbientMuted,
    ambientCadence,
    combatDucking,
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

  // Gently duck ambient cue volume during combat so tactical SFX remain crisp
  useEffect(() => {
    audioService.setCombatDucking(isCombatOpen);
  }, [isCombatOpen]);

  // Clean up on unmount
  useEffect(() => {
    return () => {
      audioService.stopAllAmbient();
    };
  }, []);

  return {
    activeAmbientTheme: activeAmbientProfile.themeId,
    activeAmbientCue: activeAmbientProfile.cueId,
    activeAmbientProfile,
  };
};
