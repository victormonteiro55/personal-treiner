# Security Specification — FormWerk Fitness Coaching SaaS

## 1. Data Invariants
1. **No Self-Assigned Admin Privileges**: A user creating `/users/{userId}` or `/userDirectory/{userId}` may only assign `role` in `['trainer', 'athlete']` (never `'admin'`), and `status` must equal `'active'`. Only an existing verified Admin (`isAdmin()`) may promote a user or toggle `status: 'blocked'`.
2. **PII Isolation**: Raw `email` resides exclusively in `/users/{userId}` which is readable only by `isOwner(userId) || isAdmin()`. Discovery happens through `/userDirectory/{userId}` which stores `usernameLower` and a 64-char hex SHA-256 `emailHash`, never raw email strings.
3. **Immutable Ownership & Timestamps**: `uid`, `trainerId`, `athleteId`, `senderId`, `createdAt` cannot be reassigned after creation; `createdAt == request.time` on create and `updatedAt == request.time` on update.
4. **Master Gate on Subcollections**: `/conversations/{conversationId}/messages/{messageId}` checks parent `/conversations/{conversationId}` via `get()` on `get`/`create` and requires `senderId == request.auth.uid` and `recipientId` to match the peer participant. List queries validate `resource.data.senderId == request.auth.uid || resource.data.recipientId == request.auth.uid || isAdmin()` without `get()` calls.
5. **Terminal State Locking**: Once a workout reaches `status == 'completed'`, an athlete cannot further mutate it (only the owning `trainerId` or `isAdmin()` may reopen/edit).
6. **Path & Payload Bounding**: All document IDs are checked with `isValidId(id)` (`^[a-zA-Z0-9_\\-]+$`, max 128 chars). Every string and array (`exercises.size() <= 30`) enforces strict `.size()` bounds and exact key allowlists (`hasAll` + `hasOnly` on create; `affectedKeys().hasOnly(...)` on update).

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Role Escalation on Signup**: `POST /users/{uid}` with `{ role: 'admin', status: 'active', ... }` by non-admin -> `PERMISSION_DENIED`.
2. **Self-Unblock Attempt**: Blocked user updates `/users/{uid}` with `{ status: 'active' }` -> `PERMISSION_DENIED`.
3. **Shadow Ghost Field**: Creating `/workouts/{id}` with extra field `{ isVerified: true }` -> `PERMISSION_DENIED`.
4. **Email Spoofing Admin**: Unverified token (`email_verified: false`, `email: 'victormonteiroloster@gmail.com'`) reading `/users` -> `PERMISSION_DENIED`.
5. **PII Blanket Read**: Signed-in user A calling `get` or `list` on `/users/{userB}` -> `PERMISSION_DENIED`.
6. **ID Poisoning**: Creating `/workouts/bad$id..with..1500chars` -> `PERMISSION_DENIED`.
7. **Unbounded Exercise Array**: Creating `/workouts/{id}` with 50 exercises (`> 30`) -> `PERMISSION_DENIED`.
8. **Cross-Trainer Workout Tampering**: Trainer B updating Trainer A's workout -> `PERMISSION_DENIED`.
9. **Athlete Overwriting Trainer Title**: Athlete updating `title` or `trainerId` on `/workouts/{id}` -> `PERMISSION_DENIED`.
10. **Completed Workout Re-Mutation by Athlete**: Athlete updating `/workouts/{id}` after `status == 'completed'` -> `PERMISSION_DENIED`.
11. **Chat Eavesdropping**: User C reading `/conversations/{convAB}/messages/{msgId}` -> `PERMISSION_DENIED`.
12. **Sender Impersonation in Chat**: User A sending message in `convAB` with `senderId: userB` -> `PERMISSION_DENIED`.
