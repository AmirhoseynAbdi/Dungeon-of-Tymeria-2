import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import { auth, firebaseProjectId, googleProvider } from '../services/firebase';
import {
  deleteCloudSaveSlot,
  ensureUserProfileDoc,
  identifierToAuthEmail,
  loadAllCloudSaves,
  syncSaveSlotToCloud,
  validateUsernameInput,
} from '../services/cloudSaveService';
import { SAVE_PROFILE_IDS, SaveData, SaveProfileId, storageService } from '../services/storageService';

export interface AuthAccount {
  uid: string;
  username: string;
  email: string | null;
  authProvider: 'google' | 'password';
}

export type CloudSyncState = 'idle' | 'syncing' | 'synced' | 'error';

interface AuthContextValue {
  account: AuthAccount | null;
  isGuest: boolean;
  isAuthReady: boolean;
  isBusy: boolean;
  cloudSyncState: CloudSyncState;
  profilesVersion: number;
  authError: string | null;
  clearAuthError: () => void;
  signInWithGoogle: () => Promise<boolean>;
  signInWithPassword: (identifier: string, password: string) => Promise<boolean>;
  registerWithPassword: (username: string, password: string) => Promise<boolean>;
  continueAsGuest: () => void;
  signOutAccount: () => Promise<void>;
}

const GUEST_STORAGE_KEY = 'dungeon_agent_guest_mode_v1';

const safeReadGuestFlag = (): boolean => {
  try {
    return typeof window !== 'undefined' && window.localStorage.getItem(GUEST_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
};

const safeWriteGuestFlag = (enabled: boolean): void => {
  try {
    if (typeof window === 'undefined') return;
    if (enabled) window.localStorage.setItem(GUEST_STORAGE_KEY, '1');
    else window.localStorage.removeItem(GUEST_STORAGE_KEY);
  } catch {
    // Restricted iframe storage: fall back to in-memory session state
  }
};

const AuthContext = createContext<AuthContextValue | null>(null);

function formatFirebaseAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';

  if (code === 'auth/operation-not-allowed') {
    return `Email/Password sign-in is not enabled yet in Firebase project "${firebaseProjectId}". Enable Authentication -> Sign-in method -> Email/Password in the Firebase Console, or sign in with Google.`;
  }
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
    return 'Invalid username or password. Please check your credentials and try again.';
  }
  if (code === 'auth/email-already-in-use') {
    return 'That username is already registered. Switch to Sign In or choose another username.';
  }
  if (code === 'auth/weak-password') {
    return 'Password must be at least 6 characters long.';
  }
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return 'Google sign-in popup was closed before completing.';
  }
  if (code === 'auth/popup-blocked') {
    return 'Sign-in popup was blocked by your browser. Please allow popups for this site and try again.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Too many login attempts. Please wait a moment before trying again.';
  }
  if (code === 'auth/network-request-failed') {
    return 'Network error while contacting authentication servers. Please try again.';
  }
  return error instanceof Error ? error.message : 'Authentication failed. Please try again.';
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [account, setAccount] = useState<AuthAccount | null>(null);
  const [isGuest, setIsGuest] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') return true;
    } catch {
      // ignore URL parse issues
    }
    return safeReadGuestFlag();
  });
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [cloudSyncState, setCloudSyncState] = useState<CloudSyncState>('idle');
  const [profilesVersion, setProfilesVersion] = useState(0);
  const [authError, setAuthError] = useState<string | null>(null);
  const syncQueueRef = useRef<Promise<void>>(Promise.resolve());

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const hydrateUserSession = useCallback(async (user: User) => {
    const providerId = user.providerData?.[0]?.providerId || 'password';
    const authProvider: 'google' | 'password' =
      providerId === 'google.com' ? 'google' : 'password';
    const rawUsername =
      user.displayName ||
      (user.email ? user.email.split('@')[0] : '') ||
      'Adventurer';

    storageService.setNamespace(user.uid);
    const prevPackId = storageService.getStoryPackId();
    storageService.setStoryPackId(null);
    setCloudSyncState('syncing');

    let resolvedUsername = rawUsername;
    try {
      resolvedUsername = await ensureUserProfileDoc(user.uid, rawUsername, authProvider);
      const cloudSaves = await loadAllCloudSaves(user.uid);
      for (const slotId of SAVE_PROFILE_IDS) {
        const cloudSave = cloudSaves[slotId];
        const localSave = storageService.loadGame(slotId);
        if (cloudSave && (!localSave || (cloudSave.timestamp || 0) >= (localSave.timestamp || 0))) {
          storageService.saveGame(cloudSave, slotId, { skipCloudSync: true });
        } else if (localSave && !cloudSave) {
          await syncSaveSlotToCloud(user.uid, slotId, localSave);
        }
      }
      setCloudSyncState('synced');
    } catch (err) {
      console.error('Cloud save hydration failed:', err);
      setCloudSyncState('error');
    } finally {
      storageService.setStoryPackId(prevPackId);
    }

    storageService.setCloudSyncHooks({
      onSave: (slotId: SaveProfileId, payload: SaveData) => {
        setCloudSyncState('syncing');
        syncQueueRef.current = syncQueueRef.current
          .then(() => syncSaveSlotToCloud(user.uid, slotId, payload))
          .then(() => setCloudSyncState('synced'))
          .catch((e) => {
            console.error('Cloud save upload failed:', e);
            setCloudSyncState('error');
          });
      },
      onDelete: (slotId: SaveProfileId) => {
        setCloudSyncState('syncing');
        syncQueueRef.current = syncQueueRef.current
          .then(() => deleteCloudSaveSlot(user.uid, slotId))
          .then(() => setCloudSyncState('synced'))
          .catch((e) => {
            console.error('Cloud save delete failed:', e);
            setCloudSyncState('error');
          });
      },
    });

    safeWriteGuestFlag(false);

    setAccount({
      uid: user.uid,
      username: resolvedUsername,
      email: user.email,
      authProvider,
    });
    setIsGuest(false);
    setProfilesVersion((v) => v + 1);
  }, []);

  useEffect(() => {
    let settled = false;
    const markReady = () => {
      if (!settled) {
        settled = true;
        setIsAuthReady(true);
      }
    };
    const fallbackTimer = window.setTimeout(markReady, 4000);

    let unsubscribe = () => {};
    try {
      unsubscribe = onAuthStateChanged(
        auth,
        async (user) => {
          try {
            if (user) {
              await hydrateUserSession(user);
            } else {
              storageService.setCloudSyncHooks({});
              storageService.setNamespace(null);
              setAccount(null);
              setCloudSyncState('idle');
              setProfilesVersion((v) => v + 1);
            }
          } catch (err) {
            console.error('Auth session hydration failed:', err);
          } finally {
            markReady();
          }
        },
        (err) => {
          console.error('Firebase auth listener error:', err);
          markReady();
        }
      );
    } catch (err) {
      console.error('Failed to attach Firebase auth listener:', err);
      markReady();
    }

    return () => {
      window.clearTimeout(fallbackTimer);
      unsubscribe();
    };
  }, [hydrateUserSession]);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    setIsBusy(true);
    try {
      await signInWithPopup(auth, googleProvider);
      return true;
    } catch (error) {
      setAuthError(formatFirebaseAuthError(error));
      return false;
    } finally {
      setIsBusy(false);
    }
  }, []);

  const signInWithPassword = useCallback(async (identifier: string, password: string) => {
    setAuthError(null);
    const trimmed = identifier.trim();
    if (!trimmed) {
      setAuthError('Please enter your username or email.');
      return false;
    }
    if (!password || password.length < 6) {
      setAuthError('Password must be at least 6 characters.');
      return false;
    }
    setIsBusy(true);
    try {
      const { email } = identifierToAuthEmail(trimmed);
      await signInWithEmailAndPassword(auth, email, password);
      return true;
    } catch (error) {
      setAuthError(formatFirebaseAuthError(error));
      return false;
    } finally {
      setIsBusy(false);
    }
  }, []);

  const registerWithPassword = useCallback(async (usernameInput: string, password: string) => {
    setAuthError(null);
    const trimmed = usernameInput.trim();
    if (!trimmed.includes('@')) {
      const valid = validateUsernameInput(trimmed);
      if (!valid.ok) {
        setAuthError(valid.error || 'Invalid username.');
        return false;
      }
    }
    if (!password || password.length < 6) {
      setAuthError('Password must be at least 6 characters.');
      return false;
    }
    setIsBusy(true);
    try {
      const { email, displayUsername } = identifierToAuthEmail(trimmed);
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      if (cred.user) {
        await updateProfile(cred.user, { displayName: displayUsername });
      }
      return true;
    } catch (error) {
      setAuthError(formatFirebaseAuthError(error));
      return false;
    } finally {
      setIsBusy(false);
    }
  }, []);

  const continueAsGuest = useCallback(() => {
    setAuthError(null);
    storageService.setCloudSyncHooks({});
    storageService.setNamespace(null);
    safeWriteGuestFlag(true);
    setIsGuest(true);
    setProfilesVersion((v) => v + 1);
  }, []);

  const signOutAccount = useCallback(async () => {
    setAuthError(null);
    setIsBusy(true);
    try {
      storageService.setCloudSyncHooks({});
      storageService.setNamespace(null);
      safeWriteGuestFlag(false);
      if (auth.currentUser) {
        await signOut(auth);
      }
      setAccount(null);
      setIsGuest(false);
      setCloudSyncState('idle');
      setProfilesVersion((v) => v + 1);
    } catch (error) {
      setAuthError(formatFirebaseAuthError(error));
    } finally {
      setIsBusy(false);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        account,
        isGuest,
        isAuthReady,
        isBusy,
        cloudSyncState,
        profilesVersion,
        authError,
        clearAuthError,
        signInWithGoogle,
        signInWithPassword,
        registerWithPassword,
        continueAsGuest,
        signOutAccount,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextValue => {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
};
