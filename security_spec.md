# Dungeon Agent — Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Strict Ownership & PII Isolation**: A user account document `/users/{userId}` can ONLY be read, created, updated, or deleted by the authenticated owner (`request.auth.uid == userId`). No user may list `/users`.
2. **Master Gate Relational Sync**: A cloud save slot `/users/{userId}/saves/{slotId}` cannot be created or updated unless the parent `/users/{userId}` document exists and `ownerId == request.auth.uid`.
3. **Bounded Slot Identity**: `slotId` must be strictly one of `slot_1`, `slot_2`, `slot_3`, and `incoming().slotId == slotId` must match the path variable.
4. **Immutable Ownership & Timestamps**: `uid`, `ownerId`, `slotId`, and `createdAt` can never be mutated after creation; `createdAt` and `updatedAt` must strictly equal `request.time`.
5. **No Shadow Fields & Strict Size Limits**: Every document write must pass `isValidUserProfile` or `isValidCloudSaveSlot`, enforcing exact key allowlists (`hasOnly`), field types, regex patterns, and bounded string lengths matching `firebase-blueprint.json`.
6. **Verified Google Sign-In Integrity**: When `authProvider == 'google'`, `request.auth.token.email_verified == true` is mandated.
7. **Secure List Queries**: Listing `/users/{userId}/saves` requires `isSignedIn() && request.auth.uid == userId && resource.data.ownerId == request.auth.uid` without any `get()`/`exists()` inside the list rule.

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Be Rejected)
1. **Unauthenticated Read/Write**: Anonymous caller attempts to read `/users/u1` or write `/users/u1/saves/slot_1`.
2. **Cross-User Read (PII Leak)**: User `u2` attempts `get` on `/users/u1` or `list` on `/users/u1/saves`.
3. **Identity Spoofing on Create**: User `u1` creates `/users/u1` with `uid: "u2"`, or creates `/users/u1/saves/slot_1` with `ownerId: "u2"`.
4. **Shadow Field Injection (Ghost Field)**: User `u1` creates or updates `/users/u1` including `isAdmin: true` or `role: "admin"`.
5. **Path ID Poisoning**: User `u1` attempts to write `/users/u1/saves/slot_99` or a 200-char junk document ID.
6. **Orphaned Save Write (Master Gate Bypass)**: User `u1` attempts to create `/users/u1/saves/slot_1` before `/users/u1` exists.
7. **Client-Forged Timestamp**: User `u1` submits a backdated client timestamp for `createdAt` or `updatedAt` (`!= request.time`).
8. **Immutable Field Tampering**: User `u1` updates `/users/u1/saves/slot_1` attempting to modify `createdAt`, `ownerId`, or `slotId`.
9. **Oversized String / Resource Poisoning**: User `u1` writes a 500-character `username` or 100-character `characterName` exceeding `firebase-blueprint.json` limits.
10. **Value Type Poisoning on Allowed Update Field**: User `u1` updates `/users/u1/saves/slot_1` setting `level: "ninety-nine"` (string instead of int) or `savePayload: "raw-json-string"`.
11. **Invalid Auth Provider / Unverified Google Claim Spoof**: User `u1` creates `/users/u1` with `authProvider: "google"` while `request.auth.token.email_verified == false`, or with `authProvider: "superadmin"`.
12. **Blanket Users Collection Enumeration**: User `u1` attempts `list` on `/users`.
