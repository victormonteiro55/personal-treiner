# Security Specification — FormWerk Fitness Coaching SaaS

## 1. Data Invariants & Access Control Matrix
1. **Unauthenticated Default-Deny**: Global `match /{document=**} { allow read, write: if false; }` and mandatory `isSignedIn()` on every collection ensure zero unauthenticated access to any private or operational document.
2. **Role-Backed Privileges (`isTrainer()` / `isAthlete()` / `isAdmin()`)**:
   - Creating or deleting `/workouts/{workoutId}`, `/workoutTemplates/{templateId}`, `/clients/{clientId}`, and `/exercises/{exerciseId}` is restricted strictly to active verified trainers (`isTrainer()`) or admins (`isAdmin()`).
   - No user may self-assign `role: 'admin'` or self-unblock (`status: 'active'`) in `/users/{userId}` or `/userDirectory/{userId}`.
   - Only a verified-email bootstrapped admin (`request.auth.token.email_verified == true`) or an entry in `/admins/{uid}` grants admin access.
3. **PII Isolation & Own-Data Ownership**:
   - Raw `email` exists exclusively in `/users/{userId}`, readable (`get`) only by `isOwner(userId) || isAdmin()` and listable only by `isAdmin()`.
   - Non-PII discovery happens via `/userDirectory/{userId}` (using `usernameLower` and SHA-256 `emailHash`).
   - Users can only update safe profile fields on their own `/users/{userId}` and `/userDirectory/{userId}`, and linking `trainerId` requires targeting an active verified trainer account.
4. **Linked Trainer–Athlete Isolation**:
   - Trainers can only create, view, and manage `/clients`, `/workouts`, `/workoutLogs`, `/activities`, `/nutritionLogs`, and `/nutritionTargets` for athletes linked to them (`isLinkedAthlete(trainerId, athleteId)`), and cannot hijack an athlete already linked to a different trainer.
   - Athletes can only view their own assigned workouts, logs, activities, nutrition logs, and nutrition targets.
5. **Immutable Plans & Terminal State Locking for Athletes**:
   - Athletes cannot create or delete workouts, cannot modify `title`, `trainerId`, `athleteId`, `scheduledDate`, or add/remove exercises (`exercises.size() == existing().exercises.size()`).
   - Once a workout reaches `status == 'completed'`, athletes cannot further modify it (only the owning `trainerId` or `isAdmin()` may edit/reopen).
6. **Private 1-on-1 Messaging Master Gate**:
   - `/conversations/{conversationId}` requires both participants to exist in `/userDirectory` and enforces canonical participant IDs (`userA_userB` or `userB_userA`) and caller participation. Non-existent `get` probes are restricted strictly to 2-part participant IDs containing `request.auth.uid`.
   - `/conversations/{conversationId}/messages/{messageId}` enforces a parent `get()` on `/conversations/{conversationId}` verifying `senderId == request.auth.uid` and `recipientId` equals the peer participant. Messages are immutable (`update, delete: if false`).
7. **Relational Integrity on Logs, Feeds & Notifications**:
   - `/workoutLogs/{logId}` validates via `get()` on `/workouts/$(workoutId)` that `athleteId` and `trainerId` match the referenced workout.
   - `/activities/{activityId}` enforces that `actorId == request.auth.uid` matches either the owning trainer or the linked athlete.
   - `/notifications/{notificationId}` validates `type` against the referenced workout or conversation via `get()` so users cannot spoof arbitrary notifications to unrelated recipients.
8. **Firebase Storage Security (`storage.rules`)**:
   - Global default-deny (`match /{allPaths=**} { allow read, write: if false; }`) with single-segment filename whitelisting (`isValidFileName`), strict MIME + extension matching (`image/jpeg|png|webp` and `application/pdf` only — blocking `image/svg+xml`, HTML, JS, and executables), and per-area byte caps (5 MB profile photos, 10 MB images/chat files, 15 MB PDFs).
   - Unauthenticated users have zero access (`isSignedIn()` + `isNotBlocked()` required on every path including profile photos).
   - `/users/{userId}/profile/{fileName}` enforces owner-only upload/edit/delete and owner-selected visibility (`private` by default, `connections`, or authenticated-only `directory`).
   - `/users/{userId}/private/{fileName}` allows access strictly to the owner, verified admin, or server-claimed linked trainer.
   - `/coaching/{trainerId}/{athleteId}/from-trainer/{fileName}` and `/coaching/{trainerId}/{athleteId}/from-athlete/{fileName}` segregate trainer-shared and athlete-shared coaching materials, verifying path IDs and optional Custom Claims (`role`, `trainerId`, `linkedAthletes`).
   - `/trainers/{trainerId}/templates/{fileName}` restricts reads and writes to the owning trainer or verified admin.
   - `/conversations/{conversationId}/{senderId}/{fileName}` restricts reads to the two canonical conversation participants and writes strictly to `senderId == request.auth.uid` (immutable updates).

## 2. Adversarial Verification Scenarios
1. **Unauthenticated Access**: Anonymous client reading/writing `/users`, `/workouts`, `/workoutLogs`, `/conversations`, `/nutritionLogs`, `/clients`, `/workoutTemplates`, or any Storage path (`profile`, `private`, `coaching`, `templates`, `conversations`) -> `PERMISSION_DENIED`.
2. **Role Escalation on Signup**: User creates `/users/{uid}` with `role: 'admin'` -> `PERMISSION_DENIED`.
3. **Self-Unblock Attempt**: Blocked user updates `/users/{uid}` with `status: 'active'` or reads/writes Storage files -> `PERMISSION_DENIED`.
4. **Email Spoofing Admin**: Unverified token (`email_verified: false`) with admin email reading `/users` or Storage files -> `PERMISSION_DENIED`.
5. **PII Cross-User Read**: Signed-in user A reading `/users/{userB}` -> `PERMISSION_DENIED`.
6. **Athlete Creating Workout / Template / Custom Exercise**: Authenticated `athlete` attempting `create` on `/workouts/{id}`, `/workoutTemplates/{id}`, `/clients/{id}`, or `/exercises/{id}` -> `PERMISSION_DENIED`.
7. **Athlete Modifying/Deleting Another User's Workout**: Athlete A updating or deleting Athlete B's `/workouts/{id}` -> `PERMISSION_DENIED`.
8. **Athlete Overwriting Workout Structure / Re-mutating Completed Plan**: Athlete updating `title`, `trainerId`, array length of `exercises`, or mutating after `status == 'completed'` -> `PERMISSION_DENIED`.
9. **Cross-Trainer Data Access & Hijacking**: Trainer B reading, updating, deleting Trainer A's `/clients`, `/workouts`, `/workoutTemplates`, `/nutritionTargets`, `/coaching/{trainerA}/...`, or assigning a workout to an unlinked/other-trainer athlete -> `PERMISSION_DENIED`.
10. **Chat Eavesdropping & Impersonation**: User C reading or writing `/conversations/{convAB}/messages/{msgId}` or Storage attachments, or User A spoofing `senderId: userB` -> `PERMISSION_DENIED`.
11. **Fake WorkoutLog / Activity / Notification Injection**: User forging `/workoutLogs` referencing another user's `workoutId`, injecting `/activities` into another trainer's feed, or sending fake `workout_assigned` notifications -> `PERMISSION_DENIED`.
12. **Cross-Athlete Nutrition Spoofing & Bounds Overflow**: User B creating `/nutritionLogs` with `athleteId: userA` or `calories: 99999` -> `PERMISSION_DENIED`.
13. **Schema & ID Poisoning**: Extra ghost fields (`isVerified: true`), invalid document IDs (`../bad$id`), or unbounded `exercises` (`> 30`) -> `PERMISSION_DENIED`.
14. **Storage Path Manipulation, Traversal & Dangerous Uploads**: Accessing `/users/victimUid/private/doc.pdf`, uploading `../escape.pdf`, `xss.svg`, `shell.html`, 0-byte files, >5 MB profile photos, or >15 MB PDFs -> `PERMISSION_DENIED`.
