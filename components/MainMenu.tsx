import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  BookOpen,
  Cloud,
  LogIn,
  LogOut,
  Music,
  Package,
  Play,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
  User,
  VolumeX,
  Wrench,
} from 'lucide-react';
import {
  SaveProfileId,
  SaveProfileSummary,
  storageService,
} from '../services/storageService';
import { audioService } from '../services/audioService';
import { assetService } from '../services/assetService';
import {
  RETRO_MENU_TRACKS,
  retroMenuMusicEngine,
  RetroMenuMusicSnapshot,
} from '../services/retroMenuMusicEngine';
import { useAuth } from '../context/AuthContext';

import { StoryPackManifest } from '../types';

interface MainMenuProps {
  activeProfileId: SaveProfileId;
  activeStoryPack?: StoryPackManifest | null;
  packVersion?: number;
  isModalOpen?: boolean;
  isMusicMuted?: boolean;
  onToggleMenuMusic?: () => void;
  onBackToLibrary?: () => void;
  onStartNewProfile: (profileId: SaveProfileId) => void;
  onContinueProfile: (profileId: SaveProfileId) => void;
  onDeleteProfile: (profileId: SaveProfileId) => void;
  onOpenAuth: () => void;
  onMods: () => void;
  onTools: () => void;
  onStoryPacks?: () => void;
  onTutorials: () => void;
  onSettings?: () => void;
}

const formatSavedTimestamp = (timestamp?: number): string => {
  if (!timestamp) return '';
  try {
    return new Date(timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
};

export const MainMenu: React.FC<MainMenuProps> = ({
  activeProfileId,
  activeStoryPack,
  packVersion = 0,
  isModalOpen = false,
  isMusicMuted = false,
  onToggleMenuMusic,
  onBackToLibrary,
  onStartNewProfile,
  onContinueProfile,
  onDeleteProfile,
  onOpenAuth,
  onTools,
  onStoryPacks,
  onTutorials,
  onSettings,
}) => {
  const { account, cloudSyncState, profilesVersion, signOutAccount } = useAuth();
  const [musicSnapshot, setMusicSnapshot] = useState<RetroMenuMusicSnapshot>(() =>
    retroMenuMusicEngine.getSnapshot()
  );
  const [profiles, setProfiles] = useState<SaveProfileSummary[]>(() =>
    storageService.getAllProfileSummaries()
  );
  const [pendingConfirm, setPendingConfirm] = useState<{
    profileId: SaveProfileId;
    type: 'overwrite' | 'delete';
  } | null>(null);

  useEffect(() => {
    setMusicSnapshot(retroMenuMusicEngine.getSnapshot());
    return retroMenuMusicEngine.subscribe(setMusicSnapshot);
  }, []);

  const refreshProfiles = () => {
    setProfiles(storageService.getAllProfileSummaries());
  };

  useEffect(() => {
    refreshProfiles();
    setPendingConfirm(null);
  }, [activeProfileId, profilesVersion, activeStoryPack?.id, packVersion]);

  const handleAction = (action: () => void) => {
    audioService.playUiSound('click');
    action();
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isModalOpen) return;
      if (e.key === 'Enter' || e.key === ' ') {
        const tag = (e.target as HTMLElement)?.tagName;
        if (tag === 'BUTTON' || tag === 'INPUT' || tag === 'TEXTAREA') return;
        e.preventDefault();
        const activeSummary = profiles.find((p) => p.profileId === activeProfileId) || profiles[0];
        if (activeSummary && !activeSummary.isEmpty) {
          handleAction(() => onContinueProfile(activeSummary.profileId));
        } else {
          handleAction(() => onStartNewProfile(activeSummary?.profileId || 'slot_1'));
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isModalOpen, profiles, activeProfileId, onContinueProfile, onStartNewProfile]);

  const anySaveExists = profiles.some((p) => !p.isEmpty);
  const quickPlayProfile =
    profiles.find((p) => p.profileId === activeProfileId && !p.isEmpty) ||
    profiles.find((p) => !p.isEmpty) ||
    profiles[0];

  return (
    <div className="h-full w-full bg-[#120f0c] flex flex-col items-center relative overflow-y-auto px-4 sm:px-6 py-7">
      {/* 16-Bit Pixel Art Moonlit Crossroads & Castle Backdrop */}
      <div
        className="fixed inset-0 bg-cover bg-center opacity-48 pointer-events-none"
        style={{ backgroundImage: `url("${assetService.getWorldMapUrl()}")` }}
      />
      <div className="fixed inset-0 pixel-scanlines opacity-40 pointer-events-none" />
      <div className="fixed inset-0 bg-gradient-to-b from-[#0d0a08]/75 via-[#120f0c]/45 to-[#0d0a08]/92 pointer-events-none" />

      {/* Top Bar: Story Library Switcher + Menu Music Toggle + Account Bar */}
      <div
        data-testid="menu-account-bar"
        className="z-20 w-full max-w-4xl flex flex-wrap items-center justify-between gap-3 mb-4"
      >
        <div className="flex flex-wrap items-center gap-2">
          {onBackToLibrary && (
            <button
              type="button"
              data-testid="menu-back-to-library-btn"
              onClick={() => handleAction(onBackToLibrary)}
              className="inline-flex items-center gap-2 text-xs bg-[#1b1612]/94 border border-[#e8ce9e]/18 hover:border-[#dfb563]/60 text-[#f4ead5] rounded-xl px-3.5 py-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft size={13} className="text-[#dfb563] shrink-0" />
              <span className="font-medium">Story Library</span>
            </button>
          )}
          <button
            type="button"
            data-testid="menu-music-toggle-btn"
            aria-pressed={!isMusicMuted && musicSnapshot.status === 'playing'}
            aria-label={
              isMusicMuted
                ? 'Unmute Menu Music'
                : musicSnapshot.waitingForInteraction
                  ? 'Play Menu Music'
                  : 'Mute Menu Music'
            }
            onClick={() => {
              if (!isMusicMuted && musicSnapshot.waitingForInteraction) {
                retroMenuMusicEngine.unlockFromUserGesture();
                return;
              }
              if (onToggleMenuMusic) {
                onToggleMenuMusic();
              }
            }}
            className={`inline-flex items-center gap-2 text-xs bg-[#1b1612]/94 border rounded-xl px-3.5 py-2 transition-colors cursor-pointer whitespace-nowrap ${
              isMusicMuted
                ? 'border-[#e8ce9e]/14 text-[#9d8e77] hover:text-[#ddd0b8]'
                : 'border-[#dfb563]/35 text-[#f4ead5] hover:border-[#dfb563]/65'
            }`}
          >
            {isMusicMuted ? (
              <VolumeX size={13} className="text-[#9d8e77] shrink-0" />
            ) : (
              <Music size={13} className="text-[#dfb563] shrink-0" />
            )}
            <span className="font-medium">
              {isMusicMuted
                ? 'Music Muted'
                : musicSnapshot.waitingForInteraction
                  ? 'Play Music'
                  : RETRO_MENU_TRACKS[musicSnapshot.trackId].shortLabel}
            </span>
          </button>
        </div>

        {account ? (
          <div className="flex items-center gap-3 text-xs text-[#ddd0b8] bg-[#1b1612]/94 border border-[#e8ce9e]/16 rounded-xl px-3.5 py-2">
            <div className="flex items-center gap-2 min-w-0">
              <User size={13} className="text-[#dfb563] shrink-0" />
              <span className="font-medium text-[#f4ead5] truncate max-w-[160px]">
                {account.username}
              </span>
              <span className="text-[#70624f]" aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 text-[11px] text-[#b6a68d] whitespace-nowrap">
                <Cloud size={12} className="text-[#59a976]" />
                {cloudSyncState === 'syncing'
                  ? 'Syncing'
                  : cloudSyncState === 'error'
                    ? 'Local Cache'
                    : 'Cloud Synced'}
              </span>
            </div>
            <button
              type="button"
              data-testid="menu-signout-btn"
              onClick={() => handleAction(() => void signOutAccount())}
              className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#b6a68d] hover:text-[#f4ead5] pl-2 border-l border-[#e8ce9e]/14 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <LogOut size={12} />
              <span>Sign Out</span>
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-3 text-xs text-[#b6a68d] bg-[#1b1612]/94 border border-[#e8ce9e]/16 rounded-xl px-3.5 py-2">
            <span className="whitespace-nowrap">Guest Mode · Local Saves</span>
            <button
              type="button"
              data-testid="menu-signin-btn"
              onClick={() => handleAction(onOpenAuth)}
              className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#dfb563] hover:text-[#ecc981] pl-2.5 border-l border-[#e8ce9e]/14 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <LogIn size={12} />
              <span>Sign In</span>
            </button>
          </div>
        )}
      </div>

      <motion.div
        initial={{ opacity: 0.9, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
        className="z-10 flex flex-col items-center w-full max-w-4xl my-auto"
      >
        {/* 16-Bit Pixel Art Crest (pack-scoped: Gotham Bat-Signal, Mario Super Star, or Tymeria Diamond) */}
        {assetService.getPackAssetTheme() === 'gotham' ? (
          <svg
            width="60"
            height="40"
            viewBox="0 0 24 16"
            fill="none"
            aria-hidden="true"
            shapeRendering="crispEdges"
            data-testid="menu-gotham-crest"
            className="mb-3 drop-shadow-[3px_3px_0_#04060a]"
          >
            {/* Glowing Golden Spotlight Oval */}
            <rect x="6" y="1" width="12" height="1" fill="#dfb563" opacity="0.55" />
            <rect x="3" y="2" width="18" height="1" fill="#f5c46b" opacity="0.85" />
            <rect x="2" y="3" width="20" height="10" fill="#f5c46b" />
            <rect x="1" y="5" width="22" height="6" fill="#f5c46b" />
            <rect x="3" y="13" width="18" height="1" fill="#f5c46b" opacity="0.85" />
            <rect x="6" y="14" width="12" height="1" fill="#dfb563" opacity="0.55" />
            {/* Iconic Pixel Bat Silhouette */}
            {/* Ears & Head */}
            <rect x="10" y="4" width="1" height="2" fill="#080b14" />
            <rect x="13" y="4" width="1" height="2" fill="#080b14" />
            <rect x="10" y="5" width="4" height="3" fill="#080b14" />
            {/* Upper Sweeping Wings */}
            <rect x="2" y="5" width="5" height="2" fill="#080b14" />
            <rect x="17" y="5" width="5" height="2" fill="#080b14" />
            <rect x="3" y="6" width="18" height="3" fill="#080b14" />
            {/* Mid Wing Scallops */}
            <rect x="5" y="9" width="4" height="2" fill="#080b14" />
            <rect x="15" y="9" width="4" height="2" fill="#080b14" />
            <rect x="10" y="8" width="4" height="3" fill="#080b14" />
            {/* Center Pointed Tail */}
            <rect x="11" y="11" width="2" height="2" fill="#080b14" />
          </svg>
        ) : assetService.getPackAssetTheme() === 'mario' ? (
          <svg
            width="44"
            height="44"
            viewBox="0 0 16 16"
            fill="none"
            aria-hidden="true"
            shapeRendering="crispEdges"
            data-testid="menu-mario-crest"
            className="mb-3 drop-shadow-[3px_3px_0_#1a0f04]"
          >
            {/* Outer Dark Pixel Outline */}
            <rect x="7" y="0" width="2" height="1" fill="#1a0f04" />
            <rect x="6" y="1" width="4" height="2" fill="#1a0f04" />
            <rect x="5" y="3" width="6" height="2" fill="#1a0f04" />
            <rect x="0" y="5" width="16" height="3" fill="#1a0f04" />
            <rect x="1" y="8" width="14" height="2" fill="#1a0f04" />
            <rect x="3" y="10" width="10" height="2" fill="#1a0f04" />
            <rect x="2" y="12" width="5" height="3" fill="#1a0f04" />
            <rect x="9" y="12" width="5" height="3" fill="#1a0f04" />
            {/* Golden Super Star Body */}
            <rect x="7" y="1" width="2" height="3" fill="#facc15" />
            <rect x="6" y="3" width="4" height="3" fill="#facc15" />
            <rect x="1" y="6" width="14" height="2" fill="#facc15" />
            <rect x="2" y="8" width="12" height="2" fill="#eab308" />
            <rect x="4" y="10" width="8" height="2" fill="#eab308" />
            <rect x="3" y="12" width="3" height="2" fill="#eab308" />
            <rect x="10" y="12" width="3" height="2" fill="#eab308" />
            {/* Bright SNES Highlight */}
            <rect x="7" y="2" width="1" height="2" fill="#fef08a" />
            <rect x="3" y="6" width="4" height="1" fill="#fef08a" />
            <rect x="6" y="5" width="4" height="5" fill="#fde047" />
            {/* Classic Super Star Vertical Eyes */}
            <rect x="6" y="6" width="1" height="3" fill="#1a0f04" />
            <rect x="9" y="6" width="1" height="3" fill="#1a0f04" />
          </svg>
        ) : (
          <svg
            width="40"
            height="40"
            viewBox="0 0 16 16"
            fill="none"
            aria-hidden="true"
            shapeRendering="crispEdges"
            className="mb-3 drop-shadow-[3px_3px_0_#080605]"
          >
            <rect x="7" y="1" width="2" height="2" fill="#dfb563" />
            <rect x="5" y="3" width="2" height="2" fill="#dfb563" />
            <rect x="9" y="3" width="2" height="2" fill="#dfb563" />
            <rect x="3" y="5" width="2" height="2" fill="#dfb563" />
            <rect x="11" y="5" width="2" height="2" fill="#dfb563" />
            <rect x="1" y="7" width="2" height="2" fill="#f7dc9c" />
            <rect x="13" y="7" width="2" height="2" fill="#f7dc9c" />
            <rect x="3" y="9" width="2" height="2" fill="#b88836" />
            <rect x="11" y="9" width="2" height="2" fill="#b88836" />
            <rect x="5" y="11" width="2" height="2" fill="#b88836" />
            <rect x="9" y="11" width="2" height="2" fill="#b88836" />
            <rect x="7" y="13" width="2" height="2" fill="#8f6722" />
            <rect x="6" y="6" width="4" height="4" fill="#f7dc9c" />
            <rect x="7" y="7" width="2" height="2" fill="#cf564e" />
          </svg>
        )}

        {/* Active Story Pack Title Lockup */}
        <div className="text-center mb-5 max-w-2xl">
          <h1
            data-testid="menu-pack-title"
            className="text-3xl sm:text-5xl font-serif font-bold tracking-tight text-[#f4ead5] leading-tight pixel-title-shadow"
            style={{ textWrap: 'balance' }}
          >
            {activeStoryPack?.name || 'Chronicles of Tymeria'}
          </h1>
          <p className="mt-2.5 text-xs sm:text-sm font-medium tracking-wide text-[#ddd0b8] drop-shadow-[2px_2px_0_#080605]">
            {activeStoryPack?.description ||
              'Chart your fate across the realm — continue your active hero or open a fresh chronicle'}
          </p>
          <p
            data-testid="menu-engine-attribution"
            className="mt-2 text-[11px] font-mono text-[#b6a68d] drop-shadow-[2px_2px_0_#080605]"
          >
            {activeStoryPack?.author ? `by ${activeStoryPack.author}` : 'Built-in Story Pack'}
            {activeStoryPack?.version ? ` · v${activeStoryPack.version}` : ''}
            {' · '}
            <span className="text-[#dfb563]">Powered by Dungeon Agent</span>
          </p>
        </div>

        {/* One-Click Quick Play Bar */}
        {quickPlayProfile && (
          <div className="w-full max-w-md mb-6">
            <button
              type="button"
              data-testid="quick-play-btn"
              onClick={() =>
                handleAction(() =>
                  quickPlayProfile.isEmpty
                    ? onStartNewProfile(quickPlayProfile.profileId)
                    : onContinueProfile(quickPlayProfile.profileId)
                )
              }
              className="w-full min-h-[48px] py-3 px-5 pixel-btn-gold bg-[#dfb563] hover:bg-[#ecc981] text-[#120f0c] font-serif font-bold text-xs sm:text-sm tracking-wide flex items-center justify-center gap-2.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              {quickPlayProfile.isEmpty ? <Plus size={16} /> : <Play size={15} />}
              <span>
                {quickPlayProfile.isEmpty
                  ? 'Begin New Adventure'
                  : `Continue as ${quickPlayProfile.characterName} · Lv.${quickPlayProfile.level}`}
              </span>
            </button>
          </div>
        )}

        {/* 3 Save Profile Cards */}
        <div
          data-testid="save-profiles-grid"
          className="w-full grid grid-cols-1 md:grid-cols-3 gap-4 mb-6"
        >
          {profiles.map((profile, idx) => {
            const isSelected = profile.profileId === activeProfileId;
            const isPrimaryCta =
              (!profile.isEmpty && isSelected) || (!anySaveExists && idx === 0);
            const isConfirmOverwrite =
              pendingConfirm?.profileId === profile.profileId &&
              pendingConfirm.type === 'overwrite';
            const isConfirmDelete =
              pendingConfirm?.profileId === profile.profileId &&
              pendingConfirm.type === 'delete';

            return (
              <div
                key={profile.profileId}
                data-testid={`save-profile-card-${profile.profileId}`}
                className={`bg-[#18130f]/92 p-4 sm:p-5 flex flex-col justify-between gap-4 transition-colors ${
                  isSelected
                    ? 'rpg-card-frame-active'
                    : 'rpg-card-frame hover:border-[#dfb563]/65'
                }`}
              >
                <div>
                  {/* Unboxed Header Row */}
                  <div className="flex items-center justify-between gap-2 text-xs pb-2.5">
                    <span className="font-semibold text-[#f4ead5] whitespace-nowrap">
                      {profile.label}
                    </span>
                    <span className="font-mono text-[11px] text-[#9d8e77] tabular-nums whitespace-nowrap">
                      {profile.isEmpty
                        ? 'Empty'
                        : isSelected
                          ? `Last Active${profile.timestamp ? ` · ${formatSavedTimestamp(profile.timestamp)}` : ''}`
                          : formatSavedTimestamp(profile.timestamp) || 'Saved'}
                    </span>
                  </div>

                  {profile.isEmpty ? (
                    <div className="pt-4 pb-2 space-y-1">
                      <div className="text-base font-serif font-semibold text-[#f4ead5]">
                        Empty Slot
                      </div>
                      <p className="text-xs text-[#b6a68d] leading-relaxed">
                        Start a separate world state, quest log, and hero progression.
                      </p>
                    </div>
                  ) : (
                    <div className="pt-4 pb-1 flex items-center gap-3">
                      <div className="w-12 h-12 overflow-hidden rpg-portrait-frame bg-[#120f0c] shrink-0">
                        <img
                          src={assetService.getAvatarUrl(
                            profile.characterPortrait || 'valerius.png',
                            profile.characterName || 'Hero'
                          )}
                          alt={profile.characterName || 'Hero'}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover object-top"
                        />
                      </div>
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-base font-serif font-semibold text-[#f4ead5] truncate">
                            {profile.characterName}
                          </span>
                          <span className="text-xs font-mono font-semibold text-[#dfb563] tabular-nums shrink-0">
                            Lv.{profile.level}
                          </span>
                        </div>
                        <div className="text-xs text-[#ddd0b8] truncate">
                          {profile.characterClass} · {profile.locationName}
                        </div>
                        <div className="text-[11px] font-mono text-[#9d8e77] tabular-nums">
                          Turn {profile.turnCount} · {profile.gold}g
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Actions */}
                {profile.isEmpty ? (
                  <button
                    type="button"
                    data-testid={`profile-start-${profile.profileId}`}
                    data-start={isPrimaryCta ? 'true' : undefined}
                    onClick={() => handleAction(() => onStartNewProfile(profile.profileId))}
                    className={`w-full min-h-[42px] py-2.5 px-4 font-semibold text-xs tracking-wide flex items-center justify-center gap-2 transition-colors cursor-pointer active:scale-[0.99] whitespace-nowrap ${
                      isPrimaryCta
                        ? 'bg-[#dfb563] hover:bg-[#ecc981] text-[#120f0c]'
                        : 'bg-[#241d17] hover:bg-[#dfb563] text-[#f4ead5] hover:text-[#120f0c]'
                    }`}
                  >
                    <Plus size={14} />
                    <span>Start New Journey</span>
                  </button>
                ) : isConfirmOverwrite ? (
                  <div className="space-y-2">
                    <div className="text-[11px] text-[#dfb563] font-medium">
                      Overwrite {profile.label} progression?
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        data-testid={`profile-confirm-overwrite-${profile.profileId}`}
                        onClick={() => {
                          setPendingConfirm(null);
                          handleAction(() => onStartNewProfile(profile.profileId));
                        }}
                        className="flex-1 min-h-[40px] py-2 px-3 bg-[#dfb563] hover:bg-[#ecc981] text-[#120f0c] font-semibold text-xs cursor-pointer transition-colors whitespace-nowrap"
                      >
                        Start Fresh
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingConfirm(null)}
                        className="min-h-[40px] py-2 px-3 bg-[#241d17] hover:bg-[#2d251d] text-[#ddd0b8] text-xs font-medium cursor-pointer transition-colors whitespace-nowrap"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : isConfirmDelete ? (
                  <div className="space-y-2">
                    <div className="text-[11px] text-[#f2a6a0] font-medium">
                      Delete {profile.label} save?
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        data-testid={`profile-confirm-delete-${profile.profileId}`}
                        onClick={() => {
                          audioService.playUiSound('click');
                          onDeleteProfile(profile.profileId);
                          setPendingConfirm(null);
                          refreshProfiles();
                        }}
                        className="flex-1 min-h-[40px] py-2 px-3 rounded-xl bg-[#2d1716] hover:bg-[#3a1d1c] text-[#f4c0bc] border border-[#cf564e]/45 font-semibold text-xs cursor-pointer transition-colors whitespace-nowrap"
                      >
                        Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingConfirm(null)}
                        className="min-h-[40px] py-2 px-3 rounded-xl bg-[#241d17] hover:bg-[#2d251d] text-[#ddd0b8] border border-[#e8ce9e]/14 text-xs font-medium cursor-pointer transition-colors whitespace-nowrap"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <button
                      type="button"
                      data-testid={`profile-continue-${profile.profileId}`}
                      data-start={isPrimaryCta ? 'true' : undefined}
                      onClick={() => handleAction(() => onContinueProfile(profile.profileId))}
                      className={`w-full min-h-[42px] py-2.5 px-4 rounded-xl font-semibold text-xs tracking-wide flex items-center justify-center gap-2 transition-colors cursor-pointer active:scale-[0.99] whitespace-nowrap ${
                        isPrimaryCta
                          ? 'bg-[#dfb563] hover:bg-[#ecc981] text-[#120f0c]'
                          : 'bg-[#241d17] hover:bg-[#dfb563] text-[#f4ead5] hover:text-[#120f0c] border border-[#dfb563]/35'
                      }`}
                    >
                      <Play size={13} />
                      <span>Continue</span>
                    </button>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        data-testid={`profile-new-${profile.profileId}`}
                        onClick={() => {
                          audioService.playUiSound('click');
                          setPendingConfirm({ profileId: profile.profileId, type: 'overwrite' });
                        }}
                        className="flex-1 min-h-[38px] py-2 px-3 rounded-xl bg-[#241d17] hover:bg-[#2d251d] text-[#ddd0b8] hover:text-[#f4ead5] border border-[#e8ce9e]/14 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <RotateCcw size={12} />
                        <span>New Game</span>
                      </button>
                      <button
                        type="button"
                        data-testid={`profile-delete-${profile.profileId}`}
                        aria-label={`Delete ${profile.label}`}
                        title={`Delete ${profile.label}`}
                        onClick={() => {
                          audioService.playUiSound('click');
                          setPendingConfirm({ profileId: profile.profileId, type: 'delete' });
                        }}
                        className="min-h-[38px] px-3 rounded-xl bg-[#241d17] hover:bg-[#2d1716] text-[#b6a68d] hover:text-[#f4c0bc] border border-[#e8ce9e]/14 hover:border-[#cf564e]/40 transition-colors cursor-pointer flex items-center justify-center"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Bottom Actions */}
        <div className="w-full max-w-2xl grid grid-cols-2 sm:grid-cols-4 gap-3">
          <button
            type="button"
            data-testid="title-tutorials-btn"
            onClick={() => handleAction(onTutorials)}
            className="w-full min-h-[42px] py-2.5 px-3 rounded-xl bg-[#1b1612] hover:bg-[#241d17] text-[#dfb563] hover:text-[#ecc981] border border-[#dfb563]/30 text-xs font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
          >
            <BookOpen size={14} className="shrink-0" />
            <span>Tutorials</span>
          </button>
          <button
            type="button"
            data-testid="title-story-packs-btn"
            onClick={() => handleAction(() => onStoryPacks?.())}
            className="w-full min-h-[42px] py-2.5 px-3 rounded-xl bg-[#1b1612] hover:bg-[#241d17] text-[#f4ead5] border border-[#dfb563]/28 hover:border-[#dfb563]/55 text-xs font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Package size={14} className="text-[#dfb563] shrink-0" />
            <span>Story Packs</span>
          </button>
          <button
            type="button"
            data-testid="title-settings-btn"
            onClick={() => handleAction(() => onSettings?.())}
            className="w-full min-h-[42px] py-2.5 px-3 rounded-xl bg-[#1b1612] hover:bg-[#241d17] text-[#f4ead5] border border-[#e8ce9e]/14 text-xs font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
          >
            <SlidersHorizontal size={14} className="text-[#b6a68d] shrink-0" />
            <span>Sound &amp; Settings</span>
          </button>
          <button
            type="button"
            data-testid="title-editor-studio-btn"
            onClick={() => handleAction(onTools)}
            className="w-full min-h-[42px] py-2.5 px-3 rounded-xl bg-[#1b1612] hover:bg-[#241d17] text-[#ddd0b8] hover:text-[#f4ead5] border border-[#e8ce9e]/14 text-xs font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Wrench size={14} className="text-[#dfb563] shrink-0" />
            <span>Editor Studio</span>
          </button>
        </div>

        <p className="mt-5 text-[11px] text-[#9d8e77] text-center">
          Press Enter for last active profile · Switch profiles anytime from Title
        </p>
      </motion.div>
    </div>
  );
};
