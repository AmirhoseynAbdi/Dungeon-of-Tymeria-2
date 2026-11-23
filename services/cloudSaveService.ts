import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { isValidSaveDataV7, SAVE_SCHEMA_VERSION, SaveData, SaveProfileId } from './storageService';

// Synchronized verbatim with firebase-blueprint.json UserProfile schema
export const USERNAME_MIN_LENGTH = 2;
export const USERNAME_MAX_LENGTH = 32;
export const USERNAME_PATTERN = /^[a-zA-Z0-9_\-\. ]+$/;

export const CHARACTER_NAME_MAX_LENGTH = 32;
export const CHARACTER_CLASS_MAX_LENGTH = 32;
export const CHARACTER_ORIGIN_MAX_LENGTH = 40;
export const CHARACTER_PORTRAIT_MAX_LENGTH = 200;
export const LOCATION_NAME_MAX_LENGTH = 80;

export function validateUsernameInput(raw: string): { ok: boolean; value: string; error?: string } {
  const value = raw.trim();
  if (value.length < USERNAME_MIN_LENGTH) {
    return { ok: false, value, error: `Username must be at least ${USERNAME_MIN_LENGTH} characters.` };
  }
  if (value.length > USERNAME_MAX_LENGTH) {
    return { ok: false, value, error: `Username must be ${USERNAME_MAX_LENGTH} characters or fewer.` };
  }
  if (!USERNAME_PATTERN.test(value)) {
    return {
      ok: false,
      value,
      error: 'Username may only contain letters, numbers, spaces, dots, hyphens, and underscores.',
    };
  }
  return { ok: true, value };
}

/**
 * Converts a username (or email) into a deterministic Firebase Auth email identifier.
 * If the user enters an email containing "@", uses it directly; otherwise maps
 * "shadow_blade" -> "shadow_blade@dungeonagent.local".
 */
export function identifierToAuthEmail(rawIdentifier: string): {
  email: string;
  displayUsername: string;
} {
  const trimmed = rawIdentifier.trim();
  if (trimmed.includes('@')) {
    const localPart = trimmed.split('@')[0] || 'adventurer';
    const sanitizedDisplay =
      localPart.replace(/[^a-zA-Z0-9_\-\. ]/g, '').slice(0, USERNAME_MAX_LENGTH) || 'Adventurer';
    return {
      email: trimmed.toLowerCase(),
      displayUsername: sanitizedDisplay.length >= 2 ? sanitizedDisplay : 'Adventurer',
    };
  }
  const normalizedSlug = trimmed
    .toLowerCase()
    .replace(/\s+/g, '_')
    .replace(/[^a-z0-9_\-\.]/g, '');
  const safeDisplay =
    trimmed.replace(/[^a-zA-Z0-9_\-\. ]/g, '').slice(0, USERNAME_MAX_LENGTH) || 'Adventurer';
  return {
    email: `${normalizedSlug}@dungeonagent.local`,
    displayUsername: safeDisplay.length >= 2 ? safeDisplay : 'Adventurer',
  };
}

/**
 * Recursively strips undefined keys and converts non-finite numbers to 0
 * so Firestore accepts native Maps and Lists cleanly.
 */
export function sanitizeForFirestore<T>(value: T): T {
  if (value === null || value === undefined) return null as unknown as T;
  if (typeof value === 'number') {
    return (Number.isFinite(value) ? value : 0) as unknown as T;
  }
  if (typeof value !== 'object') return value;
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => sanitizeForFirestore(item)) as unknown as T;
  }
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (v === undefined) continue;
    out[k] = sanitizeForFirestore(v);
  }
  return out as T;
}

const clampString = (value: string | undefined, fallback: string, maxLen: number): string => {
  const clean = (value || '').trim();
  const base = clean.length > 0 ? clean : fallback;
  return base.slice(0, maxLen);
};

export async function ensureUserProfileDoc(
  uid: string,
  username: string,
  authProvider: 'google' | 'password'
): Promise<string> {
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  const safeName = clampString(
    username.replace(/[^a-zA-Z0-9_\-\. ]/g, ''),
    'Adventurer',
    USERNAME_MAX_LENGTH
  );
  const finalUsername = safeName.length >= USERNAME_MIN_LENGTH ? safeName : 'Adventurer';

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid,
        username: finalUsername,
        authProvider,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return finalUsername;
    }
    const existingData = snap.data();
    return typeof existingData?.username === 'string' && existingData.username.length >= 2
      ? existingData.username
      : finalUsername;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function syncSaveSlotToCloud(
  uid: string,
  slotId: SaveProfileId,
  saveData: SaveData
): Promise<void> {
  const path = `users/${uid}/saves/${slotId}`;
  const ref = doc(db, 'users', uid, 'saves', slotId);
  const player = saveData.agents?.[saveData.playerAgentId];
  const location = player?.locationId ? saveData.worldNodes?.[player.locationId] : undefined;
  const originVar = player?.variables?.origin;

  const mutableFields = {
    version: SAVE_SCHEMA_VERSION,
    characterName: clampString(player?.name, 'Valerius', CHARACTER_NAME_MAX_LENGTH),
    characterClass: clampString(player?.stats?.class, 'Spellblade', CHARACTER_CLASS_MAX_LENGTH),
    characterOrigin: clampString(
      typeof originVar === 'string' ? originVar : undefined,
      'Crossroads Wayfarer',
      CHARACTER_ORIGIN_MAX_LENGTH
    ),
    characterPortrait: clampString(player?.icon, 'valerius.png', CHARACTER_PORTRAIT_MAX_LENGTH),
    level: Math.max(1, Math.min(99, Math.floor(Number(player?.level || player?.stats?.level || 1)))),
    turnCount: Math.max(0, Math.min(1000000, Math.floor(Number(saveData.turnCount || 0)))),
    gold: Math.max(0, Math.min(100000000, Math.floor(Number(player?.gold || 0)))),
    locationName: clampString(location?.name, 'The Crossroads', LOCATION_NAME_MAX_LENGTH),
    savePayload: sanitizeForFirestore(saveData),
    updatedAt: serverTimestamp(),
  };

  try {
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      await updateDoc(ref, mutableFields);
    } else {
      await setDoc(ref, {
        ownerId: uid,
        slotId,
        ...mutableFields,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadAllCloudSaves(uid: string): Promise<Partial<Record<SaveProfileId, SaveData>>> {
  const path = `users/${uid}/saves`;
  try {
    const q = query(collection(db, 'users', uid, 'saves'), where('ownerId', '==', uid));
    const snap = await getDocs(q);
    const results: Partial<Record<SaveProfileId, SaveData>> = {};
    snap.forEach((docSnap) => {
      const data = docSnap.data();
      const slotId = data?.slotId as SaveProfileId;
      if (
        (slotId === 'slot_1' || slotId === 'slot_2' || slotId === 'slot_3') &&
        isValidSaveDataV7(data?.savePayload)
      ) {
        results[slotId] = {
          ...(data.savePayload as SaveData),
          profileId: slotId,
        };
      }
    });
    return results;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function deleteCloudSaveSlot(uid: string, slotId: SaveProfileId): Promise<void> {
  const path = `users/${uid}/saves/${slotId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'saves', slotId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
