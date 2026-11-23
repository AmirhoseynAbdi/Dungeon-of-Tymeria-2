import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Cloud, LogIn, LogOut, Play, Plus, RotateCcw, Trash2, User } from 'lucide-react';
import {
  SaveProfileId,
  SaveProfileSummary,
  storageService,
} from '../services/storageService';
import { audioService } from '../services/audioService';
import { assetService } from '../services/assetService';
import { useAuth } from '../context/AuthContext';

interface MainMenuProps {
  activeProfileId: SaveProfileId;
  isModalOpen?: boolean;
  onStartNewProfile: (profileId: SaveProfileId) => void;
  onContinueProfile: (profileId: SaveProfileId) => void;
  onDeleteProfile: (profileId: SaveProfileId) => void;
  onOpenAuth: () => void;
  onMods: () => void;
  onTools: () => void;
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
  isModalOpen = false,
  onStartNewProfile,
  onContinueProfile,
  onDeleteProfile,
  onOpenAuth,
  onTools,
  onTutorials,
  onSettings,
}) => {
  const { account, cloudSyncState, profilesVersion, signOutAccount } = useAuth();
  const [profiles, setProfiles] = useState<SaveProfileSummary[]>(() =>
    storageService.getAllProfileSummaries()
  );
  const [pendingConfirm, setPendingConfirm] = useState<{
    profileId: SaveProfileId;
    type: 'overwrite' | 'delete';
  } | null>(null);

  const refreshProfiles = () => {
    setProfiles(storageService.getAllProfileSummaries());
  };

  useEffect(() => {
    refreshProfiles();
  }, [activeProfileId, profilesVersion]);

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
      {/* Subtle Warm Realm Backdrop */}
      <div
        className="fixed inset-0 bg-cover bg-center opacity-18 sepia-[30%] pointer-events-none"
        style={{ backgroundImage: `url("${assetService.getWorldMapUrl()}")` }}
      />
      <div className="fixed inset-0 bg-radial from-transparent via-[#120f0c]/85 to-[#120f0c] pointer-events-none" />
      <div className="fixed inset-0 bg-gradient-to-b from-[#120f0c]/80 via-transparent to-[#120f0c] pointer-events-none" />

      {/* Top-Right Account Bar */}
      <div
        data-testid="menu-account-bar"
        className="z-20 w-full max-w-4xl flex items-center justify-end mb-4"
      >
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
        {/* Minimal Geometric Crest */}
        <svg
          width="34"
          height="34"
          viewBox="0 0 36 36"
          fill="none"
          aria-hidden="true"
          className="mb-3.5 text-[#dfb563]"
        >
          <path
            d="M18 3L31 18L18 33L5 18L18 3Z"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <circle cx="18" cy="18" r="3.5" fill="currentColor" />
        </svg>

        {/* Clean Title Lockup */}
        <div className="text-center mb-5">
          <h1
            className="text-4xl sm:text-5xl font-serif font-semibold tracking-tight text-[#f4ead5] leading-none"
            style={{ textWrap: 'balance' }}
          >
            Dungeon Agent
          </h1>
          <p className="mt-2 text-xs font-medium tracking-wide text-[#b6a68d]">
            Chart your fate across the realm — continue your active hero or open a fresh chronicle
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
              className="w-full min-h-[48px] py-3 px-5 rounded-2xl bg-[#dfb563] hover:bg-[#ecc981] text-[#120f0c] font-semibold text-xs sm:text-sm tracking-wide flex items-center justify-center gap-2.5 shadow-[0_12px_32px_rgba(223,181,99,0.22)] transition-colors cursor-pointer active:scale-[0.99] whitespace-nowrap"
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
                className={`rounded-2xl bg-[#1b1612]/95 border p-4 sm:p-5 flex flex-col justify-between gap-4 transition-colors ${
                  isSelected
                    ? 'border-[#dfb563]/60'
                    : 'border-[#e8ce9e]/14 hover:border-[#e8ce9e]/26'
                }`}
              >
                <div>
                  {/* Unboxed Header Row */}
                  <div className="flex items-center justify-between gap-2 text-xs pb-3 border-b border-[#e8ce9e]/10">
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
                      <div className="w-12 h-12 rounded-xl overflow-hidden border border-[#e8ce9e]/18 bg-[#120f0c] shrink-0">
                        <img
                          src={assetService.getAvatarUrl(profile.characterPortrait || 'valerius.png')}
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
                    className={`w-full min-h-[42px] py-2.5 px-4 rounded-xl font-semibold text-xs tracking-wide flex items-center justify-center gap-2 transition-colors cursor-pointer active:scale-[0.99] whitespace-nowrap ${
                      isPrimaryCta
                        ? 'bg-[#dfb563] hover:bg-[#ecc981] text-[#120f0c]'
                        : 'bg-[#241d17] hover:bg-[#dfb563] text-[#f4ead5] hover:text-[#120f0c] border border-[#e8ce9e]/16'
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
                        className="flex-1 min-h-[40px] py-2 px-3 rounded-xl bg-[#dfb563] hover:bg-[#ecc981] text-[#120f0c] font-semibold text-xs cursor-pointer transition-colors whitespace-nowrap"
                      >
                        Start Fresh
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
        <div className="w-full max-w-lg grid grid-cols-3 gap-3">
          <button
            type="button"
            data-testid="title-tutorials-btn"
            onClick={() => handleAction(onTutorials)}
            className="w-full min-h-[40px] py-2.5 px-3 rounded-xl bg-[#1b1612] hover:bg-[#241d17] text-[#dfb563] hover:text-[#ecc981] border border-[#dfb563]/30 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
          >
            Tutorials
          </button>
          <button
            type="button"
            data-testid="title-settings-btn"
            onClick={() => handleAction(() => onSettings?.())}
            className="w-full min-h-[40px] py-2.5 px-3 rounded-xl bg-[#1b1612] hover:bg-[#241d17] text-[#f4ead5] border border-[#e8ce9e]/14 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
          >
            Sound &amp; Settings
          </button>
          <button
            type="button"
            onClick={() => handleAction(onTools)}
            className="w-full min-h-[40px] py-2.5 px-3 rounded-xl bg-[#1b1612] hover:bg-[#241d17] text-[#ddd0b8] hover:text-[#f4ead5] border border-[#e8ce9e]/14 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
          >
            Editor &amp; Mods
          </button>
        </div>

        <p className="mt-5 text-[11px] text-[#9d8e77] text-center">
          Press Enter for last active profile · Switch profiles anytime from Title
        </p>
      </motion.div>
    </div>
  );
};
