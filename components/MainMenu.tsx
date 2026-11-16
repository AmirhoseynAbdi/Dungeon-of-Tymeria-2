import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Play, Plus, RotateCcw, Trash2 } from 'lucide-react';
import {
  SaveProfileId,
  SaveProfileSummary,
  storageService,
} from '../services/storageService';
import { audioService } from '../services/audioService';
import { assetService } from '../services/assetService';

interface MainMenuProps {
  activeProfileId: SaveProfileId;
  isModalOpen?: boolean;
  onStartNewProfile: (profileId: SaveProfileId) => void;
  onContinueProfile: (profileId: SaveProfileId) => void;
  onDeleteProfile: (profileId: SaveProfileId) => void;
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
  onTools,
  onTutorials,
  onSettings,
}) => {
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
  }, [activeProfileId]);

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

  return (
    <div className="h-full w-full bg-[#0b0d0e] flex flex-col items-center relative overflow-y-auto px-4 sm:px-6 py-8">
      {/* Subtle Monochromatic Realm Backdrop */}
      <div
        className="fixed inset-0 bg-cover bg-center opacity-15 grayscale-[45%] pointer-events-none"
        style={{ backgroundImage: `url("${assetService.getWorldMapUrl()}")` }}
      />
      <div className="fixed inset-0 bg-radial from-transparent via-[#0b0d0e]/85 to-[#0b0d0e] pointer-events-none" />
      <div className="fixed inset-0 bg-gradient-to-b from-[#0b0d0e]/80 via-transparent to-[#0b0d0e] pointer-events-none" />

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
          className="mb-4 text-[#d9b664]"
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
        <div className="text-center mb-7">
          <h1
            className="text-4xl sm:text-5xl font-serif font-semibold tracking-tight text-stone-100 leading-none"
            style={{ textWrap: 'balance' }}
          >
            Dungeon Agent
          </h1>
          <p className="mt-2.5 text-xs font-medium tracking-wide text-stone-400">
            Select a save profile to begin or continue an independent progression
          </p>
        </div>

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
                className={`rounded-2xl bg-[#111316]/95 border p-4 sm:p-5 flex flex-col justify-between gap-4 transition-colors ${
                  isSelected
                    ? 'border-[#d9b664]/55'
                    : 'border-white/10 hover:border-white/20'
                }`}
              >
                <div>
                  {/* Unboxed Header Row */}
                  <div className="flex items-center justify-between gap-2 text-xs pb-3 border-b border-white/[0.07]">
                    <span className="font-semibold text-stone-200 whitespace-nowrap">
                      {profile.label}
                    </span>
                    <span className="font-mono text-[11px] text-stone-400 tabular-nums whitespace-nowrap">
                      {profile.isEmpty
                        ? 'Empty'
                        : isSelected
                          ? `Last Active${profile.timestamp ? ` · ${formatSavedTimestamp(profile.timestamp)}` : ''}`
                          : formatSavedTimestamp(profile.timestamp) || 'Saved'}
                    </span>
                  </div>

                  {profile.isEmpty ? (
                    <div className="pt-4 pb-2 space-y-1">
                      <div className="text-base font-serif font-semibold text-stone-200">
                        Empty Slot
                      </div>
                      <p className="text-xs text-stone-400 leading-relaxed">
                        Start a separate world state, quest log, and hero progression.
                      </p>
                    </div>
                  ) : (
                    <div className="pt-4 pb-1 space-y-1.5">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-lg font-serif font-semibold text-[#f3efe7] truncate">
                          {profile.characterName}
                        </span>
                        <span className="text-xs font-mono font-semibold text-[#d9b664] tabular-nums shrink-0">
                          Lv.{profile.level}
                        </span>
                      </div>
                      <div className="text-xs text-stone-300 truncate">
                        {profile.characterClass} · {profile.locationName}
                      </div>
                      <div className="text-[11px] font-mono text-stone-400 tabular-nums">
                        Turn {profile.turnCount} · {profile.gold}g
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
                        ? 'bg-[#d9b664] hover:bg-[#e5c67a] text-[#0b0d0e]'
                        : 'bg-[#171b21] hover:bg-[#d9b664] text-stone-100 hover:text-[#0b0d0e] border border-white/12'
                    }`}
                  >
                    <Plus size={14} />
                    <span>Start New Journey</span>
                  </button>
                ) : isConfirmOverwrite ? (
                  <div className="space-y-2">
                    <div className="text-[11px] text-amber-300 font-medium">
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
                        className="flex-1 min-h-[40px] py-2 px-3 rounded-xl bg-[#d9b664] hover:bg-[#e5c67a] text-[#0b0d0e] font-semibold text-xs cursor-pointer transition-colors whitespace-nowrap"
                      >
                        Start Fresh
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingConfirm(null)}
                        className="min-h-[40px] py-2 px-3 rounded-xl bg-[#171b21] hover:bg-[#1f242c] text-stone-300 border border-white/10 text-xs font-medium cursor-pointer transition-colors whitespace-nowrap"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : isConfirmDelete ? (
                  <div className="space-y-2">
                    <div className="text-[11px] text-rose-300 font-medium">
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
                        className="flex-1 min-h-[40px] py-2 px-3 rounded-xl bg-rose-950/70 hover:bg-rose-900/80 text-rose-100 border border-rose-500/40 font-semibold text-xs cursor-pointer transition-colors whitespace-nowrap"
                      >
                        Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingConfirm(null)}
                        className="min-h-[40px] py-2 px-3 rounded-xl bg-[#171b21] hover:bg-[#1f242c] text-stone-300 border border-white/10 text-xs font-medium cursor-pointer transition-colors whitespace-nowrap"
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
                          ? 'bg-[#d9b664] hover:bg-[#e5c67a] text-[#0b0d0e]'
                          : 'bg-[#1a1f26] hover:bg-[#d9b664] text-stone-100 hover:text-[#0b0d0e] border border-[#d9b664]/35'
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
                        className="flex-1 min-h-[38px] py-2 px-3 rounded-xl bg-[#16191e] hover:bg-[#1e232a] text-stone-300 hover:text-white border border-white/10 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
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
                        className="min-h-[38px] px-3 rounded-xl bg-[#16191e] hover:bg-rose-950/50 text-stone-400 hover:text-rose-200 border border-white/10 hover:border-rose-500/35 transition-colors cursor-pointer flex items-center justify-center"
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
            className="w-full min-h-[40px] py-2.5 px-3 rounded-xl bg-[#15181c] hover:bg-[#1c2026] text-[#d9b664] hover:text-[#e5c67a] border border-[#d9b664]/30 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
          >
            Tutorials
          </button>
          <button
            type="button"
            data-testid="title-settings-btn"
            onClick={() => handleAction(() => onSettings?.())}
            className="w-full min-h-[40px] py-2.5 px-3 rounded-xl bg-[#15181c] hover:bg-[#1c2026] text-stone-200 hover:text-white border border-white/10 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
          >
            Sound &amp; Settings
          </button>
          <button
            type="button"
            onClick={() => handleAction(onTools)}
            className="w-full min-h-[40px] py-2.5 px-3 rounded-xl bg-[#15181c] hover:bg-[#1c2026] text-stone-300 hover:text-white border border-white/10 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
          >
            Editor &amp; Mods
          </button>
        </div>

        <p className="mt-6 text-[11px] text-stone-500 text-center">
          Press Enter for last active profile · Switch profiles anytime from Title
        </p>
      </motion.div>
    </div>
  );
};
