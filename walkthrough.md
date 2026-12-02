# Security Summary

**Reviewed Files**: 15
**Issues Resolved**: 9

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Admin Identity Verification | `firestore.rules` | 33 | Bootstrapped admin privilege matched the configured email address without checking `email_verified == true`. | High | Fixed | Added `request.auth.token.email_verified == true` inside `isBootstrappedAdmin()` and mirrored the verification check in `src/context/AppContext.tsx:412`. |
| Unlinked Athlete Plan Assignment | `firestore.rules` | 522 | Trainers could create workouts targeting any athlete UID without verifying an active trainer-athlete relationship. | High | Fixed | Added `isLinkedAthlete(trainerId, athleteId)` on `workouts` creation and enforced deterministic `${trainerId}_${athleteUid}` client link documents without overwriting athletes already linked to another trainer (`firestore.rules:445`, `src/services/firestoreService.ts:472`). |
| Athlete Roster & Builder Filtering | `src/components/WorkoutBuilder.tsx` | 87 | Workout builder populated athlete dropdowns with all active directory athletes regardless of trainer link. | Medium | Fixed | Filtered directory athletes to `d.trainerId === profile?.uid` (plus admin/roster entries) and blocked cross-trainer lookup linking in `src/components/ClientsManager.tsx:36`. |
| Athlete Plan Tampering & Locked Workouts | `firestore.rules` | 548 | Athletes could potentially alter workout array size or update completed workouts. | High | Fixed | Restricted athlete `workouts` updates to uncompleted plans (`existing().status != 'completed'`), preserved `exercises.size()`, and restricted `affectedKeys()` to `['exercises', 'status', 'updatedAt']`. |
| Trainer-Only Plans, Templates, Clients & Exercises | `firestore.rules` | 445 | Client roster, templates, and custom exercises needed strict trainer/admin role checks rather than generic signed-in checks. | High | Fixed | Enforced `(isTrainer() || isAdmin())` across `clients`, `workouts` create/delete, `workoutTemplates`, and `exercises` write operations. |
| Referential Integrity on Logs & Notifications | `firestore.rules` | 624 | `workoutLogs`, `activities`, and `notifications` could be forged with arbitrary `workoutId`/`trainerId`/`referenceId` values. | High | Fixed | Added `get()`/`exists()` verification against parent `workouts` and `conversations` documents so logs, activity events, and notifications match authentic ownership and participant pairs. |
| Conversation Spoofing & Unread Probes | `firestore.rules` | 649 | Unread/message state on conversation creation and arbitrary `conversationId` existence probes on `get` needed tighter boundaries. | Medium | Fixed | Restricted null-doc `get` probes to active users with 2-part underscore IDs containing `request.auth.uid`, required empty initial unread/message state on create, and enforced `lastSenderId == request.auth.uid` on updates. |
| Firebase Storage Protection | `storage.rules` | 1 | `storageBucket` was configured in `firebase-applet-config.json` without full role, coaching-relationship, file-type, size, and path-traversal guards. | High | Fixed | Implemented complete `rules_version = '2'` Storage policy (`storage.rules`) with global default-deny, owner-only profile/private writes, linked-trainer coaching folders, private chat attachments, verified-admin checks, strict MIME/extension/size limits, and synchronized client validation in `src/utils/storageSecurity.ts`. |
| Transitive Node Dependency Advisory | `package.json` | 1 | `bun audit` flagged transitive `@grpc/grpc-js <1.13.6` advisories inside `firebase > @firebase/firestore-compat > @firebase/firestore`. | Low | Needs Follow-Up | Verified `firebase` is already at `^13.4.0` and `@grpc/grpc-js` is only on the unused Node compat path (never bundled into the Vite browser build); monitor upstream `firebase` patch releases. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Unauthenticated Denial & Default Deny | `firestore.rules`, `storage.rules` | Top-level `allow read, write: if false;` catch-alls and `isSignedIn()` gates block all anonymous reads, lists, and writes across Firestore and Firebase Storage. |
| User PII Isolation | `firestore.rules` | Private `/users/{userId}` records (containing `email`) are readable only by the document owner or verified admin; public discovery uses non-PII `/userDirectory/{userId}` with SHA-256 `emailHash`. |
| Private Chat Isolation | `firestore.rules`, `storage.rules` | `/conversations/{conversationId}` messages and `/conversations/{conversationId}/{senderId}/{fileName}` Storage attachments allow reads and creation strictly for verified `userAId`/`userBId` participants with immutable sent records (`allow update, delete: if false;` for chat messages/files). |
| Nutrition Data Isolation | `firestore.rules` | `/nutritionLogs/{logId}` and `/nutritionTargets/{athleteId}` restrict writes to the owning athlete (or linked trainer for targets) with strict calorie and macronutrient range validation. |
| Storage Ownership, Coaching & File Validation | `storage.rules`, `src/utils/storageSecurity.ts` | Profile photos (max 5 MB JPG/PNG/WEBP), private user files, trainer templates, and `/coaching/{trainerId}/{athleteId}/...` folders enforce single-segment filenames (blocking `..` traversal), MIME-to-extension matching, and byte caps (10 MB images, 15 MB PDFs, blocking SVG/HTML/JS/0-byte uploads), verified via `npx eslint storage.rules` and `storage.rules.test.ts` (static rules audit + TypeScript policy evaluator; Java emulator not installed in container). |
| DOM Injection & Client Secrets | `src/lib/firebase.ts` | Client uses React safe JSX bindings (`dangerouslySetInnerHTML`, `innerHTML`, and `eval` are absent across `src/`), and no private server keys or secrets are embedded in client bundles. |

## PoC Verification

### 1. Cross-Trainer Workout & Athlete Link Hijacking
#### Summary
| Field | Value |
|---|---|
| Issue Type | Broken Object-Level Authorization (Missing Relationship Check) |
| Impact | High |
| Affected File | `firestore.rules:522` |
| Test Scenario | `trainerB` attempts to create a `clients` link or assign a `workouts` plan targeting `athlete1` (who is already linked to `trainerA`). |

#### How It Was Fixed
Added `isLinkedAthlete(trainerId, athleteId)` in `firestore.rules:92`, required deterministic `${trainerId}_${athleteUid}` client roster IDs in `firestore.rules:457` and `src/services/firestoreService.ts:473`, and rejected creating links or workouts for athletes already bound to another trainer.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `trainerB` submits a `workouts` create request with `trainerId: "trainerB"` and `athleteId: "athlete1"`. | Enters `match /workouts/{workoutId}` `allow create` rule (`firestore.rules:522`). |
| 2 | Rule calls `isLinkedAthlete("trainerB", "athlete1")` (`firestore.rules:531`). | Reads `users/athlete1` where `trainerId == "trainerA"`. |
| 3 | `trainerId == "trainerB"` fails both branch (a) and branch (b) because `athlete1` already has a non-empty `trainerId`. | **Request Denied** |

#### Conclusion
**Fix Verified** - Personal trainers can no longer assign plans to or hijack athletes who belong to another trainer or have not linked with them.

---

### 2. Athlete Tampering with Training Plans or Completed Workouts
#### Summary
| Field | Value |
|---|---|
| Issue Type | Excessive Client Mutation / Privilege Escalation |
| Impact | High |
| Affected File | `firestore.rules:548` |
| Test Scenario | `athlete1` attempts to delete a workout, create a workout template, modify `title` on an assigned workout, or remove exercises from a completed workout. |

#### How It Was Fixed
Restricted `workouts` create/delete and all `workoutTemplates`/`exercises` writes strictly to `(isTrainer() || isAdmin())`, and constrained athlete updates on `workouts` to execution fields only while the workout is not completed.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `athlete1` sends an `update` changing `title` or shrinking `exercises` on `w_a1_planned`, or updating `w_a1_done` (`status == "completed"`). | Enters `match /workouts/{workoutId}` `allow update` rule (`firestore.rules:533`). |
| 2 | `isTrainer()` evaluates to `false`; the athlete branch checks `existing().status != 'completed'`, `incoming().exercises.size() == existing().exercises.size()`, and `affectedKeys().hasOnly(['exercises', 'status', 'updatedAt'])`. | Condition evaluates to `false`. |
| 3 | Any `create`/`delete` on `workouts` or `workoutTemplates` fails `(isTrainer() || isAdmin())`. | **Request Denied** |

#### Conclusion
**Fix Verified** - Athletes can log completion progress on their own active workouts while training plan creation, structure, and administration remain exclusively under trainer control.

---

### 3. Private Message Eavesdropping & Sender Impersonation
#### Summary
| Field | Value |
|---|---|
| Issue Type | Unauthorized Cross-User Read/Write |
| Impact | High |
| Affected File | `firestore.rules:706` |
| Test Scenario | Third party `athlete2` attempts to read or send a message inside `athlete1_trainerA`, or `athlete1` attempts to send a message with `senderId: "trainerA"`. |

#### How It Was Fixed
Locked `/conversations/{conversationId}/messages/{messageId}` reads and writes to verified `userAId`/`userBId` participants of the parent conversation, enforced `incoming().senderId == request.auth.uid`, and blocked all message edits/deletions (`allow update, delete: if false;`).

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `athlete2` attempts `get` or `create` on `/conversations/athlete1_trainerA/messages/m2`. | Enters `match /messages/{messageId}` (`firestore.rules:706`). |
| 2 | Rule fetches parent `/conversations/athlete1_trainerA` and checks `userAId == request.auth.uid || userBId == request.auth.uid`. | Neither matches `athlete2`. |
| 3 | If `athlete1` tries to spoof `senderId: "trainerA"`, `incoming().senderId == request.auth.uid` rejects the write. | **Request Denied** |

#### Conclusion
**Fix Verified** - Private conversations and messages can only be read and sent by authenticated participants of that specific conversation.

---

### 4. Unverified Bootstrapped Admin Email Spoofing
#### Summary
| Field | Value |
|---|---|
| Issue Type | Weak Identity Claim Verification |
| Impact | High |
| Affected File | `firestore.rules:33` |
| Test Scenario | An account presents an unverified token matching the bootstrapped admin email (`email_verified == false`) to list `/users` or administer accounts. |

#### How It Was Fixed
Added `&& request.auth.token.email_verified == true` inside `isBootstrappedAdmin()` (`firestore.rules:36`) and enforced `firebaseUser.emailVerified` before subscribing to admin user lists in `src/context/AppContext.tsx:412`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Unverified token requests `list` on `/users`. | Enters `match /users/{userId}` `allow list: if isAdmin();` (`firestore.rules:332`). |
| 2 | `isAdmin()` calls `isBootstrappedAdmin()` (`firestore.rules:33`). | `request.auth.token.email_verified == true` evaluates to `false`. |
| 3 | `admins/{uid}` does not exist for the spoofed account. | **Request Denied** |

#### Conclusion
**Fix Verified** - Admin privileges require a verified email token or an explicit `/admins/{uid}` record.

---

### 5. Cross-User Storage Path Traversal & Unlinked File Access
#### Summary
| Field | Value |
|---|---|
| Issue Type | Unauthorized File Access & Path Manipulation |
| Impact | High |
| Affected File | `storage.rules` |
| Test Scenario | `trainerB` or `athlete2` attempts to read `users/athlete1/private/bloodwork.pdf`, access `coaching/trainerA/athlete1/from-trainer/plan.pdf`, or traverse paths using `users/athlete1/private/../athlete2/secret.pdf`. |

#### How It Was Fixed
Locked all paths under explicit namespaces with `isValidId()`, `isValidFileName()` (rejecting `..`, dotfiles, and multi-segment paths), owner/linked-trainer relationship checks, and a global `match /{allPaths=**} { allow read, write: if false; }` fallback (`storage.rules` + `src/utils/storageSecurity.ts`).

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Caller requests `users/athlete1/private/../athlete2/secret.pdf` or `coaching/trainerA/athlete1/from-trainer/plan.pdf` as `trainerB`. | Matches `storage.rules` route and filename validator. |
| 2 | `isValidFileName()` rejects any `..` or nested path, and `trainerCanAccessLinkedAthlete()` / `isLinkedTrainerClaim()` require `athlete1` in the trainer's linked roster. | Condition evaluates to `false`. |
| 3 | Unmatched routes fall through to global `match /{allPaths=**} { allow read, write: if false; }`. | **Request Denied** |

#### Conclusion
**Fix Verified (Static & Policy Evaluator)** - Verified via ESLint security-rules syntax check and `storage.rules.test.ts` (live Firebase Storage Emulator not available without Java in container).

---

### 6. Dangerous MIME Payloads & Oversized Storage Uploads
#### Summary
| Field | Value |
|---|---|
| Issue Type | Unrestricted File Upload (XSS / Storage Abuse) |
| Impact | High |
| Affected File | `storage.rules`, `src/utils/storageSecurity.ts` |
| Test Scenario | An authenticated user attempts to upload `xss.svg` (`image/svg+xml`), `spoof.html` (`image/jpeg`), an empty `0`-byte PDF, or a `20 MB` PDF / `6 MB` profile avatar. |

#### How It Was Fixed
Added `isValidImageUpload()` (`image/jpeg|png|webp` matching `.jpg|.jpeg|.png|.webp`, max 5 MB for profile photos and 10 MB for media) and `isValidDocumentUpload()` (`application/pdf` matching `.pdf`, max 15 MB, non-zero size) in `storage.rules`, mirrored in `validateStorageUpload()` (`src/utils/storageSecurity.ts`).

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Upload arrives with `contentType: "image/svg+xml"` or `fileName: "spoof.html"` or `size > maxBytes`. | Enters `isValidImageUpload()` / `isValidDocumentUpload()`. |
| 2 | MIME allow-list, regex extension match, and `request.resource.size > 0 && request.resource.size <= maxBytes` check all fail. | **Upload Denied** |

#### Conclusion
**Fix Verified (Static & Policy Evaluator)** - Dangerous executables, SVG scripts, mismatched extensions, and oversized files are rejected by both `storage.rules` and client validation helpers.

