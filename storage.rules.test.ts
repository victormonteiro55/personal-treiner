import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  ALLOWED_AUDIO_MIME_TYPES,
  ALLOWED_IMAGE_MIME_TYPES,
  ALLOWED_VIDEO_MIME_TYPES,
  buildStorageObjectPath,
  sanitizeStorageFileName,
  STORAGE_LIMITS,
  validateStorageUpload,
} from './src/utils/storageSecurity';

const storageRulesPath = path.resolve(process.cwd(), 'storage.rules');
const firebaseConfigPath = path.resolve(process.cwd(), 'firebase-applet-config.json');

// ---------------------------------------------------------------------------
// 1. Static & Structural Security Audit of storage.rules
// ---------------------------------------------------------------------------

test('storage.rules uses v2, global default-deny, zero open rules, and avoids unsupported default-DB calls', () => {
  const rules = fs.readFileSync(storageRulesPath, 'utf-8');
  const config = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf-8'));

  assert.match(rules, /rules_version = '2';/);
  assert.match(rules, /service firebase\.storage/);
  assert.match(rules, /match \/\{allPaths=\*\*\} \{\s*allow read, write: if false;\s*\}/);

  // Never allow open wildcard rules (`if true`)
  assert.equal(
    /allow\s+(?:read|write|get|list|create|update|delete)(?:\s*,\s*(?:read|write|get|list|create|update|delete))*\s*:\s*if\s+true\s*;/.test(
      rules
    ),
    false,
    'storage.rules must never contain open "if true" rules'
  );

  // Never query `(default)` Firestore database when the project uses a named database
  assert.notEqual(config.firestoreDatabaseId, '(default)');
  assert.equal(
    /firestore\.(?:get|exists)\(\/databases\/\(default\)/.test(rules),
    false,
    'storage.rules must not query (default) Firestore DB when project uses a named DB'
  );
});

test('storage.rules enforces authentication, admin verification, anti-traversal, and strict MIME/size bounds', () => {
  const rules = fs.readFileSync(storageRulesPath, 'utf-8');

  assert.match(rules, /function isSignedIn\(\)\s*\{\s*return request\.auth != null;\s*\}/);
  assert.match(rules, /request\.auth\.token\.email_verified == true/);
  assert.match(rules, /function isValidFileName\(fileName\)/);
  assert.match(rules, /!fileName\.matches\('\.\*\\\\\.\\\\\.\.\*'\)/);
  assert.match(rules, /request\.resource\.contentType in \['image\/jpeg', 'image\/png', 'image\/webp'\]/);
  assert.match(rules, /request\.resource\.contentType == 'application\/pdf'/);
  assert.match(rules, /request\.resource\.contentType in \['video\/mp4', 'video\/webm', 'video\/quicktime'\]/);
  assert.match(rules, /request\.resource\.contentType in \['audio\/webm', 'audio\/ogg', 'audio\/mp4', 'audio\/mpeg', 'audio\/wav'\]/);
  assert.match(rules, /5 \* 1024 \* 1024/);
  assert.match(rules, /10 \* 1024 \* 1024/);
  assert.match(rules, /15 \* 1024 \* 1024/);
  assert.match(rules, /50 \* 1024 \* 1024/);

  // Ensure every explicit match block exists
  for (const route of [
    '/users/{userId}/profile/{fileName}',
    '/users/{userId}/private/{fileName}',
    '/coaching/{trainerId}/{athleteId}/from-trainer/{fileName}',
    '/coaching/{trainerId}/{athleteId}/from-athlete/{fileName}',
    '/trainers/{trainerId}/templates/{fileName}',
    '/conversations/{conversationId}/{senderId}/{fileName}',
  ]) {
    assert.ok(rules.includes(`match ${route}`), `Missing Storage rule block for ${route}`);
  }
});

// ---------------------------------------------------------------------------
// 2. Behavioral Storage Policy Evaluator (Mirrors storage.rules Exact Logic)
// ---------------------------------------------------------------------------

type TokenRole = 'trainer' | 'athlete' | 'admin';

interface StorageAuthContext {
  uid: string;
  email: string;
  emailVerified: boolean;
  role?: TokenRole;
  status?: 'active' | 'blocked';
  trainerId?: string;
  linkedAthletes?: string[];
}

interface StorageObjectRecord {
  path: string;
  contentType: string;
  size: number;
  metadata?: Record<string, string>;
}

interface StoragePolicyRequest {
  auth: StorageAuthContext | null;
  op: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  upload?: {
    contentType: string;
    size: number;
    metadata?: Record<string, string>;
  };
}

const BOOTSTRAP_ADMIN_EMAIL = 'victormonteiroloster@gmail.com';

function createStoragePolicyEvaluator(existingObjects: Record<string, StorageObjectRecord>) {
  const isSignedIn = (auth: StorageAuthContext | null): auth is StorageAuthContext => auth !== null;
  const isNotBlocked = (auth: StorageAuthContext | null) =>
    isSignedIn(auth) && auth.status !== 'blocked';
  const isAdmin = (auth: StorageAuthContext | null) =>
    isSignedIn(auth) &&
    ((auth.email === BOOTSTRAP_ADMIN_EMAIL && auth.emailVerified) || auth.role === 'admin');
  const isOwner = (auth: StorageAuthContext | null, uid: string) =>
    isSignedIn(auth) && auth.uid === uid;
  const isValidId = (id: string) => /^[a-zA-Z0-9_-]{1,128}$/.test(id);
  const isValidFileName = (fileName: string) =>
    fileName.length >= 3 &&
    fileName.length <= 128 &&
    /^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(fileName) &&
    !fileName.includes('..');

  const isLinkedTrainerClaim = (auth: StorageAuthContext | null, athleteId: string) =>
    isSignedIn(auth) &&
    isNotBlocked(auth) &&
    auth.role === 'trainer' &&
    Array.isArray(auth.linkedAthletes) &&
    auth.linkedAthletes.includes(athleteId);

  const isTrainerRoleEligible = (auth: StorageAuthContext) =>
    !auth.role || auth.role === 'trainer' || auth.role === 'admin';
  const isAthleteRoleEligible = (auth: StorageAuthContext) =>
    !auth.role || auth.role === 'athlete' || auth.role === 'admin';
  const trainerCanAccessLinkedAthlete = (auth: StorageAuthContext, athleteId: string) =>
    !Array.isArray(auth.linkedAthletes) || auth.linkedAthletes.includes(athleteId);
  const athleteMatchesTrainerClaim = (auth: StorageAuthContext, trainerId: string) =>
    !auth.trainerId || auth.trainerId === trainerId;

  const isValidImageUpload = (
    fileName: string,
    upload: StoragePolicyRequest['upload'],
    maxBytes: number
  ) =>
    Boolean(
      upload &&
        isValidFileName(fileName) &&
        /\.(jpg|jpeg|png|webp)$/i.test(fileName) &&
        upload.size > 0 &&
        upload.size <= maxBytes &&
        (ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(upload.contentType)
    );

  const isValidDocumentUpload = (
    fileName: string,
    upload: StoragePolicyRequest['upload'],
    maxBytes: number
  ) =>
    Boolean(
      upload &&
        isValidFileName(fileName) &&
        /\.pdf$/i.test(fileName) &&
        upload.size > 0 &&
        upload.size <= maxBytes &&
        upload.contentType === 'application/pdf'
    );

  const isValidVideoUpload = (
    fileName: string,
    upload: StoragePolicyRequest['upload'],
    maxBytes: number
  ) =>
    Boolean(
      upload &&
        isValidFileName(fileName) &&
        /\.(mp4|m4v|webm|mov)$/i.test(fileName) &&
        upload.size > 0 &&
        upload.size <= maxBytes &&
        (ALLOWED_VIDEO_MIME_TYPES as readonly string[]).includes(upload.contentType)
    );

  const isValidAudioUpload = (
    fileName: string,
    upload: StoragePolicyRequest['upload'],
    maxBytes: number
  ) =>
    Boolean(
      upload &&
        isValidFileName(fileName) &&
        /\.(weba|webm|ogg|oga|m4a|mp3|wav)$/i.test(fileName) &&
        upload.size > 0 &&
        upload.size <= maxBytes &&
        (ALLOWED_AUDIO_MIME_TYPES as readonly string[]).includes(upload.contentType)
    );

  const hasValidMetadata = (
    expectedUid: string,
    metadata?: Record<string, string>
  ) => {
    if (!metadata) return true;
    const keys = Object.keys(metadata);
    if (keys.length > 8) return false;
    if ('uploadedBy' in metadata && metadata.uploadedBy !== expectedUid) return false;
    return true;
  };

  return {
    evaluate(req: StoragePolicyRequest): boolean {
      const cleanPath = req.path.replace(/^\/+/, '');
      const segments = cleanPath.split('/');
      const { auth, op, upload } = req;

      // Reject raw traversal or empty segments immediately (global default-deny)
      if (segments.some((s) => s === '' || s === '.' || s === '..')) {
        return false;
      }

      // 1. /users/{userId}/profile/{fileName?}
      if (segments[0] === 'users' && segments[2] === 'profile') {
        const userId = segments[1];
        if (!isValidId(userId)) return false;

        if (op === 'list' && segments.length === 3) {
          return isSignedIn(auth) && isNotBlocked(auth) && (isOwner(auth, userId) || isAdmin(auth));
        }
        if (segments.length !== 4) return false;
        const fileName = segments[3];
        if (!isValidFileName(fileName)) return false;

        if (op === 'get') {
          if (!isSignedIn(auth) || !isNotBlocked(auth)) return false;
          const existing = existingObjects[cleanPath];
          return (
            isOwner(auth, userId) ||
            isAdmin(auth) ||
            isLinkedTrainerClaim(auth, userId) ||
            existing?.metadata?.visibility === 'directory'
          );
        }
        if (op === 'create' || op === 'update') {
          if (!isOwner(auth, userId) || !isNotBlocked(auth)) return false;
          if (!isValidImageUpload(fileName, upload, STORAGE_LIMITS.PROFILE_PHOTO_MAX_BYTES)) {
            return false;
          }
          if (!hasValidMetadata(userId, upload?.metadata)) return false;
          const vis = upload?.metadata?.visibility;
          return !vis || vis === 'private' || vis === 'connections' || vis === 'directory';
        }
        if (op === 'delete') {
          return (isOwner(auth, userId) && isNotBlocked(auth)) || isAdmin(auth);
        }
        return false;
      }

      // 2. /users/{userId}/private/{fileName?}
      if (segments[0] === 'users' && segments[2] === 'private') {
        const userId = segments[1];
        if (!isValidId(userId)) return false;

        if (op === 'list' && segments.length === 3) {
          return (
            isSignedIn(auth) &&
            isNotBlocked(auth) &&
            (isOwner(auth, userId) || isAdmin(auth) || isLinkedTrainerClaim(auth, userId))
          );
        }
        if (segments.length !== 4) return false;
        const fileName = segments[3];
        if (!isValidFileName(fileName)) return false;

        if (op === 'get') {
          return (
            isSignedIn(auth) &&
            isNotBlocked(auth) &&
            (isOwner(auth, userId) || isAdmin(auth) || isLinkedTrainerClaim(auth, userId))
          );
        }
        if (op === 'create' || op === 'update') {
          if (!isOwner(auth, userId) || !isNotBlocked(auth)) return false;
          const okMedia =
            isValidImageUpload(fileName, upload, STORAGE_LIMITS.IMAGE_MAX_BYTES) ||
            isValidDocumentUpload(fileName, upload, STORAGE_LIMITS.PDF_MAX_BYTES);
          return okMedia && hasValidMetadata(userId, upload?.metadata);
        }
        if (op === 'delete') {
          return (isOwner(auth, userId) && isNotBlocked(auth)) || isAdmin(auth);
        }
        return false;
      }

      // 3. /coaching/{trainerId}/{athleteId}/{from-trainer|from-athlete}/{fileName?}
      if (segments[0] === 'coaching' && (segments[3] === 'from-trainer' || segments[3] === 'from-athlete')) {
        const trainerId = segments[1];
        const athleteId = segments[2];
        const direction = segments[3];
        if (!isValidId(trainerId) || !isValidId(athleteId) || trainerId === athleteId) {
          return false;
        }

        if (op === 'list' && segments.length === 4) {
          if (!isSignedIn(auth) || !isNotBlocked(auth)) return false;
          return (
            isAdmin(auth) ||
            (isOwner(auth, trainerId) &&
              isTrainerRoleEligible(auth) &&
              trainerCanAccessLinkedAthlete(auth, athleteId)) ||
            (isOwner(auth, athleteId) &&
              isAthleteRoleEligible(auth) &&
              athleteMatchesTrainerClaim(auth, trainerId))
          );
        }
        if (segments.length !== 5) return false;
        const fileName = segments[4];
        if (!isValidFileName(fileName)) return false;

        if (op === 'get') {
          if (!isSignedIn(auth) || !isNotBlocked(auth)) return false;
          return (
            isAdmin(auth) ||
            (isOwner(auth, trainerId) &&
              isTrainerRoleEligible(auth) &&
              trainerCanAccessLinkedAthlete(auth, athleteId)) ||
            (isOwner(auth, athleteId) &&
              isAthleteRoleEligible(auth) &&
              athleteMatchesTrainerClaim(auth, trainerId))
          );
        }

        if (direction === 'from-trainer') {
          if (op === 'create' || op === 'update') {
            if (!isSignedIn(auth) || !isOwner(auth, trainerId) || !isNotBlocked(auth)) return false;
            if (!isTrainerRoleEligible(auth) || !trainerCanAccessLinkedAthlete(auth, athleteId)) {
              return false;
            }
            const okMedia =
              isValidImageUpload(fileName, upload, STORAGE_LIMITS.IMAGE_MAX_BYTES) ||
              isValidDocumentUpload(fileName, upload, STORAGE_LIMITS.PDF_MAX_BYTES);
            return okMedia && hasValidMetadata(trainerId, upload?.metadata);
          }
          if (op === 'delete') {
            return (
              isAdmin(auth) ||
              (isSignedIn(auth) && isOwner(auth, trainerId) && isNotBlocked(auth) && isTrainerRoleEligible(auth))
            );
          }
        } else {
          if (op === 'create' || op === 'update') {
            if (!isSignedIn(auth) || !isOwner(auth, athleteId) || !isNotBlocked(auth)) return false;
            if (!isAthleteRoleEligible(auth) || !athleteMatchesTrainerClaim(auth, trainerId)) {
              return false;
            }
            const okMedia =
              isValidImageUpload(fileName, upload, STORAGE_LIMITS.IMAGE_MAX_BYTES) ||
              isValidDocumentUpload(fileName, upload, STORAGE_LIMITS.PDF_MAX_BYTES);
            return okMedia && hasValidMetadata(athleteId, upload?.metadata);
          }
          if (op === 'delete') {
            return (
              isAdmin(auth) ||
              (isSignedIn(auth) && isOwner(auth, athleteId) && isNotBlocked(auth) && isAthleteRoleEligible(auth))
            );
          }
        }
        return false;
      }

      // 4. /trainers/{trainerId}/templates/{fileName?}
      if (segments[0] === 'trainers' && segments[2] === 'templates') {
        const trainerId = segments[1];
        if (!isValidId(trainerId)) return false;

        if (op === 'list' && segments.length === 3) {
          return (
            isSignedIn(auth) &&
            isNotBlocked(auth) &&
            ((isOwner(auth, trainerId) && isTrainerRoleEligible(auth)) || isAdmin(auth))
          );
        }
        if (segments.length !== 4) return false;
        const fileName = segments[3];
        if (!isValidFileName(fileName)) return false;

        if (op === 'get') {
          return (
            isSignedIn(auth) &&
            isNotBlocked(auth) &&
            ((isOwner(auth, trainerId) && isTrainerRoleEligible(auth)) || isAdmin(auth))
          );
        }
        if (op === 'create' || op === 'update') {
          if (!isSignedIn(auth) || !isOwner(auth, trainerId) || !isNotBlocked(auth) || !isTrainerRoleEligible(auth)) {
            return false;
          }
          const okMedia =
            isValidImageUpload(fileName, upload, STORAGE_LIMITS.IMAGE_MAX_BYTES) ||
            isValidDocumentUpload(fileName, upload, STORAGE_LIMITS.PDF_MAX_BYTES);
          return okMedia && hasValidMetadata(trainerId, upload?.metadata);
        }
        if (op === 'delete') {
          return (
            isAdmin(auth) ||
            (isSignedIn(auth) && isOwner(auth, trainerId) && isNotBlocked(auth) && isTrainerRoleEligible(auth))
          );
        }
        return false;
      }

      // 5. /conversations/{conversationId}/{senderId}/{fileName?}
      if (segments[0] === 'conversations') {
        const conversationId = segments[1];
        const senderId = segments[2];
        if (!isValidId(conversationId) || !isValidId(senderId)) return false;
        const participants = conversationId.split('_');
        const isParticipant =
          isSignedIn(auth) &&
          isNotBlocked(auth) &&
          participants.length === 2 &&
          participants.includes(auth.uid);

        if (op === 'list' && segments.length === 3) {
          return isParticipant || isAdmin(auth);
        }
        if (segments.length !== 4) return false;
        const fileName = segments[3];
        if (!isValidFileName(fileName)) return false;

        if (op === 'get') {
          return isParticipant || isAdmin(auth);
        }
        if (op === 'create') {
          if (!isOwner(auth, senderId) || !isParticipant) return false;
          const okMedia =
            isValidImageUpload(fileName, upload, STORAGE_LIMITS.CHAT_FILE_MAX_BYTES) ||
            isValidDocumentUpload(fileName, upload, STORAGE_LIMITS.CHAT_FILE_MAX_BYTES) ||
            isValidVideoUpload(fileName, upload, STORAGE_LIMITS.CHAT_VIDEO_MAX_BYTES) ||
            isValidAudioUpload(fileName, upload, STORAGE_LIMITS.CHAT_AUDIO_MAX_BYTES);
          return okMedia && hasValidMetadata(senderId, upload?.metadata);
        }
        if (op === 'update') {
          return false;
        }
        if (op === 'delete') {
          return isAdmin(auth) || (isOwner(auth, senderId) && isParticipant);
        }
        return false;
      }

      // Default deny for everything else
      return false;
    },
  };
}

// Seed actors & existing files
const trainerA: StorageAuthContext = {
  uid: 'trainerA',
  email: 'ta@fit.de',
  emailVerified: true,
  role: 'trainer',
  status: 'active',
  linkedAthletes: ['athlete1'],
};
const trainerB: StorageAuthContext = {
  uid: 'trainerB',
  email: 'tb@fit.de',
  emailVerified: true,
  role: 'trainer',
  status: 'active',
  linkedAthletes: ['athlete2'],
};
const athlete1: StorageAuthContext = {
  uid: 'athlete1',
  email: 'a1@fit.de',
  emailVerified: true,
  role: 'athlete',
  status: 'active',
  trainerId: 'trainerA',
};
const athlete2: StorageAuthContext = {
  uid: 'athlete2',
  email: 'a2@fit.de',
  emailVerified: true,
  role: 'athlete',
  status: 'active',
  trainerId: 'trainerB',
};
const blockedUser: StorageAuthContext = {
  uid: 'athlete1',
  email: 'a1@fit.de',
  emailVerified: true,
  role: 'athlete',
  status: 'blocked',
};
const spoofAdmin: StorageAuthContext = {
  uid: 'evil',
  email: BOOTSTRAP_ADMIN_EMAIL,
  emailVerified: false,
};
const realAdmin: StorageAuthContext = {
  uid: 'root',
  email: BOOTSTRAP_ADMIN_EMAIL,
  emailVerified: true,
};

const seededStorage: Record<string, StorageObjectRecord> = {
  'users/athlete1/profile/avatar.jpg': {
    path: 'users/athlete1/profile/avatar.jpg',
    contentType: 'image/jpeg',
    size: 250_000,
    metadata: { uploadedBy: 'athlete1', visibility: 'private' },
  },
  'users/trainerA/profile/coach.png': {
    path: 'users/trainerA/profile/coach.png',
    contentType: 'image/png',
    size: 320_000,
    metadata: { uploadedBy: 'trainerA', visibility: 'directory' },
  },
  'users/athlete1/private/bloodwork.pdf': {
    path: 'users/athlete1/private/bloodwork.pdf',
    contentType: 'application/pdf',
    size: 1_200_000,
    metadata: { uploadedBy: 'athlete1' },
  },
  'coaching/trainerA/athlete1/from-trainer/plan.pdf': {
    path: 'coaching/trainerA/athlete1/from-trainer/plan.pdf',
    contentType: 'application/pdf',
    size: 900_000,
    metadata: { uploadedBy: 'trainerA' },
  },
  'coaching/trainerA/athlete1/from-athlete/checkin.webp': {
    path: 'coaching/trainerA/athlete1/from-athlete/checkin.webp',
    contentType: 'image/webp',
    size: 640_000,
    metadata: { uploadedBy: 'athlete1' },
  },
  'trainers/trainerA/templates/hypertrophy.pdf': {
    path: 'trainers/trainerA/templates/hypertrophy.pdf',
    contentType: 'application/pdf',
    size: 750_000,
    metadata: { uploadedBy: 'trainerA' },
  },
  'conversations/athlete1_trainerA/athlete1/form.jpg': {
    path: 'conversations/athlete1_trainerA/athlete1/form.jpg',
    contentType: 'image/jpeg',
    size: 400_000,
    metadata: { uploadedBy: 'athlete1' },
  },
};

test('Req 5 & 7: Unauthenticated users cannot read, list, or write any private PDFs, images, or profile photos', () => {
  const storage = createStoragePolicyEvaluator(seededStorage);
  const pathsToTest = [
    'users/athlete1/profile/avatar.jpg',
    'users/trainerA/profile/coach.png',
    'users/athlete1/private/bloodwork.pdf',
    'coaching/trainerA/athlete1/from-trainer/plan.pdf',
    'coaching/trainerA/athlete1/from-athlete/checkin.webp',
    'trainers/trainerA/templates/hypertrophy.pdf',
    'conversations/athlete1_trainerA/athlete1/form.jpg',
  ];

  for (const p of pathsToTest) {
    assert.equal(storage.evaluate({ auth: null, op: 'get', path: p }), false, `Anon get denied: ${p}`);
    assert.equal(storage.evaluate({ auth: null, op: 'delete', path: p }), false, `Anon delete denied: ${p}`);
  }
  assert.equal(
    storage.evaluate({ auth: null, op: 'list', path: 'coaching/trainerA/athlete1/from-trainer' }),
    false
  );
  assert.equal(
    storage.evaluate({
      auth: null,
      op: 'create',
      path: 'users/anon/private/doc.pdf',
      upload: { contentType: 'application/pdf', size: 1024 },
    }),
    false
  );
});

test('Req 1 & 2: Profile photos enforce owner-only administration and per-user visibility permissions', () => {
  const storage = createStoragePolicyEvaluator(seededStorage);

  // Owner can upload, read, and delete own profile photo
  assert.equal(
    storage.evaluate({
      auth: athlete1,
      op: 'create',
      path: 'users/athlete1/profile/new_avatar.webp',
      upload: { contentType: 'image/webp', size: 500_000, metadata: { visibility: 'private' } },
    }),
    true
  );
  assert.equal(
    storage.evaluate({ auth: athlete1, op: 'get', path: 'users/athlete1/profile/avatar.jpg' }),
    true
  );

  // Private profile photo cannot be read by unrelated athlete2 or unlinked trainerB
  assert.equal(
    storage.evaluate({ auth: athlete2, op: 'get', path: 'users/athlete1/profile/avatar.jpg' }),
    false
  );
  assert.equal(
    storage.evaluate({ auth: trainerB, op: 'get', path: 'users/athlete1/profile/avatar.jpg' }),
    false
  );

  // Linked trainerA can read linked athlete1's avatar; signed-in user can read directory-visible trainer avatar
  assert.equal(
    storage.evaluate({ auth: trainerA, op: 'get', path: 'users/athlete1/profile/avatar.jpg' }),
    true
  );
  assert.equal(
    storage.evaluate({ auth: athlete2, op: 'get', path: 'users/trainerA/profile/coach.png' }),
    true
  );

  // Nobody else can overwrite, delete, or list another user's profile folder
  assert.equal(
    storage.evaluate({
      auth: athlete2,
      op: 'update',
      path: 'users/athlete1/profile/avatar.jpg',
      upload: { contentType: 'image/jpeg', size: 1000 },
    }),
    false
  );
  assert.equal(
    storage.evaluate({ auth: trainerA, op: 'delete', path: 'users/athlete1/profile/avatar.jpg' }),
    false
  );
  assert.equal(
    storage.evaluate({ auth: athlete2, op: 'list', path: 'users/athlete1/profile' }),
    false
  );
});

test('Req 3 & 4: Trainers access linked athletes files; athletes access only own or trainer-shared files', () => {
  const storage = createStoragePolicyEvaluator(seededStorage);

  // Linked trainer accesses athlete private & shared files, and manages from-trainer plans
  assert.equal(
    storage.evaluate({ auth: trainerA, op: 'get', path: 'users/athlete1/private/bloodwork.pdf' }),
    true
  );
  assert.equal(
    storage.evaluate({
      auth: trainerA,
      op: 'get',
      path: 'coaching/trainerA/athlete1/from-athlete/checkin.webp',
    }),
    true
  );
  assert.equal(
    storage.evaluate({
      auth: trainerA,
      op: 'create',
      path: 'coaching/trainerA/athlete1/from-trainer/week2.pdf',
      upload: { contentType: 'application/pdf', size: 2_000_000, metadata: { uploadedBy: 'trainerA' } },
    }),
    true
  );

  // Unlinked trainerB CANNOT read athlete1 private/shared files or inject into trainerA coaching space
  assert.equal(
    storage.evaluate({ auth: trainerB, op: 'get', path: 'users/athlete1/private/bloodwork.pdf' }),
    false
  );
  assert.equal(
    storage.evaluate({
      auth: trainerB,
      op: 'get',
      path: 'coaching/trainerA/athlete1/from-trainer/plan.pdf',
    }),
    false
  );
  assert.equal(
    storage.evaluate({
      auth: trainerB,
      op: 'create',
      path: 'coaching/trainerB/athlete1/from-trainer/hijack.pdf',
      upload: { contentType: 'application/pdf', size: 100_000 },
    }),
    false
  );

  // Athlete1 reads trainer-shared plan, uploads to from-athlete, but CANNOT tamper with from-trainer or trainer templates
  assert.equal(
    storage.evaluate({
      auth: athlete1,
      op: 'get',
      path: 'coaching/trainerA/athlete1/from-trainer/plan.pdf',
    }),
    true
  );
  assert.equal(
    storage.evaluate({
      auth: athlete1,
      op: 'create',
      path: 'coaching/trainerA/athlete1/from-athlete/progress.png',
      upload: { contentType: 'image/png', size: 800_000 },
    }),
    true
  );
  assert.equal(
    storage.evaluate({
      auth: athlete1,
      op: 'delete',
      path: 'coaching/trainerA/athlete1/from-trainer/plan.pdf',
    }),
    false
  );
  assert.equal(
    storage.evaluate({
      auth: athlete1,
      op: 'get',
      path: 'trainers/trainerA/templates/hypertrophy.pdf',
    }),
    false
  );
  // Athlete2 cannot read athlete1's files or coaching files
  assert.equal(
    storage.evaluate({
      auth: athlete2,
      op: 'get',
      path: 'coaching/trainerA/athlete1/from-trainer/plan.pdf',
    }),
    false
  );
});

test('Req 6: File type, extension match, and byte-size limits block dangerous or oversized uploads', () => {
  const storage = createStoragePolicyEvaluator(seededStorage);

  // Oversized profile photo (> 5 MB) denied
  assert.equal(
    storage.evaluate({
      auth: athlete1,
      op: 'create',
      path: 'users/athlete1/profile/huge.jpg',
      upload: { contentType: 'image/jpeg', size: 6 * 1024 * 1024 },
    }),
    false
  );
  // PDF uploaded into profile photo folder denied
  assert.equal(
    storage.evaluate({
      auth: athlete1,
      op: 'create',
      path: 'users/athlete1/profile/doc.pdf',
      upload: { contentType: 'application/pdf', size: 50_000 },
    }),
    false
  );
  // SVG / HTML / JS XSS payloads denied everywhere
  for (const evil of [
    { file: 'xss.svg', mime: 'image/svg+xml' },
    { file: 'shell.html', mime: 'text/html' },
    { file: 'payload.js', mime: 'application/javascript' },
    { file: 'spoof.html', mime: 'image/jpeg' },
  ]) {
    assert.equal(
      storage.evaluate({
        auth: athlete1,
        op: 'create',
        path: `users/athlete1/private/${evil.file}`,
        upload: { contentType: evil.mime, size: 1024 },
      }),
      false,
      `Must block ${evil.file} (${evil.mime})`
    );
  }
  // 0-byte and >15 MB PDF denied
  assert.equal(
    storage.evaluate({
      auth: athlete1,
      op: 'create',
      path: 'users/athlete1/private/empty.pdf',
      upload: { contentType: 'application/pdf', size: 0 },
    }),
    false
  );
  assert.equal(
    storage.evaluate({
      auth: athlete1,
      op: 'create',
      path: 'users/athlete1/private/massive.pdf',
      upload: { contentType: 'application/pdf', size: 20 * 1024 * 1024 },
    }),
    false
  );

  // Client-side validator matches exact rules
  assert.equal(
    validateStorageUpload({
      area: 'profile_photo',
      fileName: 'avatar.svg',
      contentType: 'image/svg+xml',
      sizeBytes: 1024,
    }).valid,
    false
  );
  assert.equal(
    validateStorageUpload({
      area: 'coaching_from_trainer',
      fileName: 'plan.pdf',
      contentType: 'application/pdf',
      sizeBytes: 4 * 1024 * 1024,
    }).valid,
    true
  );
});

test('Req 8 & Admin/Chat Boundaries: Blocks path manipulation/traversal, blocked users, chat eavesdroppers, and spoofed admins', () => {
  const storage = createStoragePolicyEvaluator(seededStorage);

  // Path traversal & unlisted root files denied
  for (const badPath of [
    'users/athlete1/private/../athlete2/secret.pdf',
    'users/athlete1/private/..hidden.pdf',
    'public/leak.pdf',
    'avatar.jpg',
    'users/athlete1/private/nested/deep/file.pdf',
  ]) {
    assert.equal(storage.evaluate({ auth: athlete1, op: 'get', path: badPath }), false, badPath);
    assert.equal(
      storage.evaluate({
        auth: athlete1,
        op: 'create',
        path: badPath,
        upload: { contentType: 'application/pdf', size: 1024 },
      }),
      false,
      badPath
    );
  }

  // Client path sanitizer strips/rejects traversal
  assert.equal(sanitizeStorageFileName('../secret.pdf'), null);
  assert.equal(sanitizeStorageFileName('sub/dir/file.pdf'), null);
  assert.throws(() =>
    buildStorageObjectPath({ area: 'user_private', uid: '../evil', fileName: 'doc.pdf' })
  );

  // Blocked account cannot read or write even its own files
  assert.equal(
    storage.evaluate({ auth: blockedUser, op: 'get', path: 'users/athlete1/private/bloodwork.pdf' }),
    false
  );

  // Chat attachments strictly isolated to conversation participants
  assert.equal(
    storage.evaluate({
      auth: trainerA,
      op: 'get',
      path: 'conversations/athlete1_trainerA/athlete1/form.jpg',
    }),
    true
  );
  assert.equal(
    storage.evaluate({
      auth: athlete2,
      op: 'get',
      path: 'conversations/athlete1_trainerA/athlete1/form.jpg',
    }),
    false
  );
  // Cannot spoof peer senderId inside conversation
  assert.equal(
    storage.evaluate({
      auth: athlete1,
      op: 'create',
      path: 'conversations/athlete1_trainerA/trainerA/spoof.jpg',
      upload: { contentType: 'image/jpeg', size: 1024 },
    }),
    false
  );

  // Unverified admin email spoof denied; verified admin allowed
  assert.equal(
    storage.evaluate({ auth: spoofAdmin, op: 'get', path: 'users/athlete1/private/bloodwork.pdf' }),
    false
  );
  assert.equal(
    storage.evaluate({ auth: realAdmin, op: 'get', path: 'users/athlete1/private/bloodwork.pdf' }),
    true
  );

  // Chat participants can upload photos, PDFs, and videos up to 50 MB each
  assert.equal(
    storage.evaluate({
      auth: athlete1,
      op: 'create',
      path: 'conversations/athlete1_trainerA/athlete1/squat_check.mp4',
      upload: { contentType: 'video/mp4', size: 40 * 1024 * 1024 },
    }),
    true
  );
  assert.equal(
    storage.evaluate({
      auth: trainerA,
      op: 'create',
      path: 'conversations/athlete1_trainerA/trainerA/highres_scan.png',
      upload: { contentType: 'image/png', size: 40 * 1024 * 1024 },
    }),
    true
  );
  assert.equal(
    storage.evaluate({
      auth: trainerA,
      op: 'create',
      path: 'conversations/athlete1_trainerA/trainerA/periodization.pdf',
      upload: { contentType: 'application/pdf', size: 40 * 1024 * 1024 },
    }),
    true
  );
  // Reject oversized chat files (>50 MB) and videos outside chat folders
  assert.equal(
    storage.evaluate({
      auth: athlete1,
      op: 'create',
      path: 'conversations/athlete1_trainerA/athlete1/too_big.mp4',
      upload: { contentType: 'video/mp4', size: 55 * 1024 * 1024 },
    }),
    false
  );
  assert.equal(
    storage.evaluate({
      auth: athlete1,
      op: 'create',
      path: 'users/athlete1/private/video_disallowed.mp4',
      upload: { contentType: 'video/mp4', size: 5 * 1024 * 1024 },
    }),
    false
  );
  // Voice notes allowed in conversation folders, disallowed in private user folders
  assert.equal(
    storage.evaluate({
      auth: athlete1,
      op: 'create',
      path: 'conversations/athlete1_trainerA/athlete1/audio_note.weba',
      upload: { contentType: 'audio/webm', size: 95_000 },
    }),
    true
  );
  assert.equal(
    storage.evaluate({
      auth: athlete1,
      op: 'create',
      path: 'users/athlete1/private/audio_disallowed.weba',
      upload: { contentType: 'audio/webm', size: 95_000 },
    }),
    false
  );
});
