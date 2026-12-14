import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
const storageRulesPath = path.resolve(process.cwd(), 'storage.rules');
const blueprintPath = path.resolve(process.cwd(), 'firebase-blueprint.json');

// ---------------------------------------------------------------------------
// 1. Static & Structural Audits of firestore.rules + storage.rules
// ---------------------------------------------------------------------------

test('firestore.rules includes global default deny, no open wildcards, and covers every blueprint collection', () => {
  const rules = fs.readFileSync(rulesPath, 'utf-8');
  const blueprint = JSON.parse(fs.readFileSync(blueprintPath, 'utf-8'));

  assert.match(rules, /rules_version = '2';/);
  assert.match(rules, /match \/\{document=\*\*\} \{\s*allow read, write: if false;\s*\}/);
  assert.equal(
    /allow\s+(?:read|write|get|list|create|update|delete)(?:\s*,\s*(?:read|write|get|list|create|update|delete))*\s*:\s*if\s+true\s*;/.test(
      rules
    ),
    false,
    'firestore.rules must never contain open "if true" rules'
  );

  const collectionMatches = Object.keys(blueprint.firestore).map((p) => p.split('/')[1]);
  for (const col of new Set(collectionMatches)) {
    assert.ok(
      rules.includes(`match /${col}/`),
      `firestore.rules must explicitly define match block for collection /${col}`
    );
  }
});

test('firestore.rules requires authentication on all collections and email_verified on bootstrapped admin', () => {
  const rules = fs.readFileSync(rulesPath, 'utf-8');
  assert.match(rules, /request\.auth\.token\.email_verified == true/);
  assert.match(rules, /match \/users\/\{userId\}[\s\S]*?allow get: if isValidId\(userId\) && \(isOwner\(userId\) \|\| isAdmin\(\)\);/);
  assert.match(rules, /match \/users\/\{userId\}[\s\S]*?allow list: if isAdmin\(\);/);
  assert.match(rules, /match \/userDirectory\/\{userId\}[\s\S]*?allow get: if isSignedIn\(\)/);
  assert.match(rules, /match \/exercises\/\{exerciseId\}[\s\S]*?allow list: if isSignedIn\(\);/);
});

test('firestore.rules restricts training plan creation/administration and clients/templates/exercises strictly to trainers or admins', () => {
  const rules = fs.readFileSync(rulesPath, 'utf-8');
  assert.match(rules, /function isTrainer\(\)/);
  assert.match(rules, /function isLinkedAthlete\(trainerId, athleteId\)/);
  assert.match(rules, /match \/clients\/\{clientId\}[\s\S]*?allow create:[\s\S]*?\(isTrainer\(\) \|\| isAdmin\(\)\)/);
  assert.match(rules, /match \/workouts\/\{workoutId\}[\s\S]*?allow create:[\s\S]*?\(isTrainer\(\) \|\| isAdmin\(\)\)[\s\S]*?isLinkedAthlete\(request\.auth\.uid, incoming\(\)\.athleteId\)/);
  assert.match(rules, /match \/workouts\/\{workoutId\}[\s\S]*?allow delete:[\s\S]*?\(isTrainer\(\) && existing\(\)\.trainerId == request\.auth\.uid\)/);
  assert.match(rules, /match \/workoutTemplates\/\{templateId\}[\s\S]*?allow create:[\s\S]*?\(isTrainer\(\) \|\| isAdmin\(\)\)/);
  assert.match(rules, /match \/exercises\/\{exerciseId\}[\s\S]*?allow create:[\s\S]*?\(isTrainer\(\) \|\| isAdmin\(\)\)/);
});

test('firestore.rules prevents athlete plan tampering, locks completed workouts, and validates relational logs/notifications/activities', () => {
  const rules = fs.readFileSync(rulesPath, 'utf-8');
  assert.match(rules, /incoming\(\)\.role in \['trainer', 'athlete'\]/);
  assert.match(rules, /existing\(\)\.status != 'completed'/);
  assert.match(rules, /incoming\(\)\.exercises\.size\(\) == existing\(\)\.exercises\.size\(\)/);
  assert.match(rules, /match \/workoutLogs\/\{logId\}[\s\S]*?get\(\/databases\/\$\(database\)\/documents\/workouts\/\$\(incoming\(\)\.workoutId\)\)\.data\.athleteId == incoming\(\)\.athleteId/);
  assert.match(rules, /match \/notifications\/\{notificationId\}[\s\S]*?incoming\(\)\.type == 'workout_assigned'/);
  assert.match(rules, /match \/activities\/\{activityId\}[\s\S]*?isLinkedAthlete\(/);
});

test('firestore.rules enforces participant-only access on conversations and messages', () => {
  const rules = fs.readFileSync(rulesPath, 'utf-8');
  assert.match(
    rules,
    /match \/conversations\/\{conversationId\}[\s\S]*?resource == null[\s\S]*?conversationId\.split\('_'\)\.size\(\) == 2[\s\S]*?conversationId\.split\('_'\)\.hasAny\(\[request\.auth\.uid\]\)/
  );
  assert.match(
    rules,
    /match \/messages\/\{messageId\}[\s\S]*?exists\(\/databases\/\$\(database\)\/documents\/conversations\/\$\(conversationId\)\)/
  );
  assert.match(rules, /function isValidChatAttachment\(att\)/);
  assert.match(rules, /att\.kind in \['image', 'pdf', 'video', 'audio'\]/);
  assert.match(rules, /'mediaId' in att/);
  assert.match(rules, /att\.url\.matches\('\^https:\/\/\.\*'\)/);
  assert.match(rules, /att\.url\.matches\('\^\/api\/chat-media\//);
  assert.match(rules, /\(data\.text\.size\(\) >= 1 \|\| 'attachment' in data\)/);
  assert.match(rules, /match \/messages\/\{messageId\}[\s\S]*?allow update:[\s\S]*?deletedForEveryone == true[\s\S]*?deletedForUsers/);
  assert.match(rules, /match \/messages\/\{messageId\}[\s\S]*?allow delete: if false;/);
  assert.match(rules, /function isValidChatMediaChunk\(data, convId, chunkId\)/);
  assert.match(rules, /match \/mediaChunks\/\{chunkId\}[\s\S]*?allow list: if false;/);
  assert.match(rules, /match \/mediaChunks\/\{chunkId\}[\s\S]*?allow update, delete: if false;/);
});

test('storage.rules enforces strict default-deny across all paths', () => {
  const storageRules = fs.readFileSync(storageRulesPath, 'utf-8');
  assert.match(storageRules, /rules_version = '2';/);
  assert.match(storageRules, /service firebase\.storage/);
  assert.match(storageRules, /match \/\{allPaths=\*\*\} \{\s*allow read, write: if false;\s*\}/);
});

// ---------------------------------------------------------------------------
// 2. Behavioral RBAC & Isolation Policy Verification Suite (8 Security Rules)
// ---------------------------------------------------------------------------

type Role = 'trainer' | 'athlete' | 'admin';

interface AuthContext {
  uid: string;
  email: string;
  emailVerified: boolean;
}

interface MockDbState {
  users: Record<string, { uid: string; email: string; role: Role; status: 'active' | 'blocked'; trainerId?: string }>;
  clients: Record<string, { trainerId: string; athleteUid?: string }>;
  workouts: Record<string, { trainerId: string; athleteId: string; status: 'planned' | 'in_progress' | 'completed'; exercisesCount: number }>;
  workoutTemplates: Record<string, { trainerId: string }>;
  conversations: Record<string, { userAId: string; userBId: string }>;
  messages: Record<string, { conversationId: string; senderId: string; recipientId: string; deletedForEveryone?: boolean; deletedForUsers?: string[] }>;
  nutritionLogs: Record<string, { athleteId: string; trainerId?: string; calories: number }>;
  nutritionTargets: Record<string, { athleteId: string; trainerId?: string }>;
  waterLogs: Record<string, { athleteId: string; trainerId?: string; amountMl: number }>;
  bodyMetrics: Record<string, { athleteId: string; trainerId?: string; weightKg: number; bodyFatPct: number }>;
  trainingSessions: Record<string, { userId: string; exercisesCount: number; totalVolumeKg: number }>;
}

const BOOTSTRAP_ADMIN_EMAIL = 'victormonteiroloster@gmail.com';

function createPolicyEvaluator(db: MockDbState) {
  const isSignedIn = (auth: AuthContext | null): auth is AuthContext => auth !== null;
  const isAdmin = (auth: AuthContext | null) =>
    isSignedIn(auth) &&
    ((auth.email === BOOTSTRAP_ADMIN_EMAIL && auth.emailVerified) ||
      db.users[auth.uid]?.role === 'admin');
  const isTrainer = (auth: AuthContext | null) =>
    isSignedIn(auth) &&
    db.users[auth.uid]?.status === 'active' &&
    db.users[auth.uid]?.role === 'trainer';
  const isAthlete = (auth: AuthContext | null) =>
    isSignedIn(auth) &&
    db.users[auth.uid]?.status === 'active' &&
    db.users[auth.uid]?.role === 'athlete';
  const isLinkedAthlete = (trainerId: string, athleteId: string) => {
    const athlete = db.users[athleteId];
    if (!athlete || athlete.role !== 'athlete' || athlete.status !== 'active') return false;
    if (athlete.trainerId === trainerId) return true;
    if (!athlete.trainerId && db.clients[`${trainerId}_${athleteId}`]) return true;
    return false;
  };

  return {
    canReadUserProfile(auth: AuthContext | null, targetUid: string) {
      if (!isSignedIn(auth)) return false;
      return auth.uid === targetUid || isAdmin(auth);
    },
    canListUsers(auth: AuthContext | null) {
      return isAdmin(auth);
    },
    canCreateClientLink(auth: AuthContext | null, trainerId: string, athleteUid?: string) {
      if (!isSignedIn(auth)) return false;
      if (!isTrainer(auth) && !isAdmin(auth)) return false;
      if (trainerId !== auth.uid) return false;
      if (!athleteUid) return true;
      const athlete = db.users[athleteUid];
      if (!athlete || athlete.role !== 'athlete' || athlete.status !== 'active') return false;
      return !athlete.trainerId || athlete.trainerId === auth.uid;
    },
    canReadWorkout(auth: AuthContext | null, workoutId: string) {
      if (!isSignedIn(auth)) return false;
      if (isAdmin(auth)) return true;
      const w = db.workouts[workoutId];
      if (!w) return false;
      return (isTrainer(auth) && w.trainerId === auth.uid) || (isAthlete(auth) && w.athleteId === auth.uid);
    },
    canCreateWorkout(auth: AuthContext | null, trainerId: string, athleteId: string) {
      if (!isSignedIn(auth)) return false;
      if (!isTrainer(auth) && !isAdmin(auth)) return false;
      if (trainerId !== auth.uid) return false;
      return isAdmin(auth) || isLinkedAthlete(auth.uid, athleteId);
    },
    canUpdateWorkout(
      auth: AuthContext | null,
      workoutId: string,
      changedFields: string[],
      nextExercisesCount?: number
    ) {
      if (!isSignedIn(auth)) return false;
      if (isAdmin(auth)) return true;
      const w = db.workouts[workoutId];
      if (!w) return false;
      if (isTrainer(auth) && w.trainerId === auth.uid) {
        const trainerAllowed = new Set(['athleteName', 'title', 'description', 'muscleGroup', 'scheduledDate', 'status', 'exercises', 'updatedAt']);
        return changedFields.every((f) => trainerAllowed.has(f));
      }
      if (isAthlete(auth) && w.athleteId === auth.uid) {
        if (w.status === 'completed') return false;
        const athleteAllowed = new Set(['exercises', 'status', 'updatedAt']);
        if (!changedFields.every((f) => athleteAllowed.has(f))) return false;
        if (nextExercisesCount !== undefined && nextExercisesCount !== w.exercisesCount) return false;
        return true;
      }
      return false;
    },
    canDeleteWorkout(auth: AuthContext | null, workoutId: string) {
      if (!isSignedIn(auth)) return false;
      if (isAdmin(auth)) return true;
      const w = db.workouts[workoutId];
      return Boolean(w && isTrainer(auth) && w.trainerId === auth.uid);
    },
    canCreateWorkoutTemplate(auth: AuthContext | null, trainerId: string) {
      if (!isSignedIn(auth)) return false;
      return (isTrainer(auth) || isAdmin(auth)) && trainerId === auth.uid;
    },
    canReadWorkoutTemplate(auth: AuthContext | null, tplId: string) {
      if (!isSignedIn(auth)) return false;
      if (isAdmin(auth)) return true;
      const tpl = db.workoutTemplates[tplId];
      return Boolean(tpl && isTrainer(auth) && tpl.trainerId === auth.uid);
    },
    canReadConversationMessage(auth: AuthContext | null, convId: string) {
      if (!isSignedIn(auth)) return false;
      if (isAdmin(auth)) return true;
      const conv = db.conversations[convId];
      if (!conv) return false;
      return conv.userAId === auth.uid || conv.userBId === auth.uid;
    },
    canSendConversationMessage(auth: AuthContext | null, convId: string, senderId: string, recipientId: string) {
      if (!isSignedIn(auth)) return false;
      if (senderId !== auth.uid) return false;
      const conv = db.conversations[convId];
      if (!conv) return false;
      return (
        (conv.userAId === auth.uid && recipientId === conv.userBId) ||
        (conv.userBId === auth.uid && recipientId === conv.userAId)
      );
    },
    canDeleteMessageForEveryone(auth: AuthContext | null, messageId: string, nextText = '', hasAttachment = false) {
      if (!isSignedIn(auth)) return false;
      const msg = db.messages[messageId];
      if (!msg) return false;
      const conv = db.conversations[msg.conversationId];
      if (!conv || (conv.userAId !== auth.uid && conv.userBId !== auth.uid)) return false;
      if (msg.senderId !== auth.uid) return false;
      if (msg.deletedForEveryone) return false;
      if (nextText !== '' || hasAttachment) return false;
      return true;
    },
    canDeleteMessageForMe(auth: AuthContext | null, messageId: string, nextDeletedForUsers: string[]) {
      if (!isSignedIn(auth)) return false;
      const msg = db.messages[messageId];
      if (!msg) return false;
      if (msg.senderId !== auth.uid && msg.recipientId !== auth.uid) return false;
      if (nextDeletedForUsers.length < 1 || nextDeletedForUsers.length > 2) return false;
      const prev = msg.deletedForUsers ?? [];
      if (!prev.every((u) => nextDeletedForUsers.includes(u))) return false;
      if (!nextDeletedForUsers.includes(auth.uid)) return false;
      if (nextDeletedForUsers.length !== 1 && prev.length < 1) return false;
      return true;
    },
    canReadNutritionLog(auth: AuthContext | null, logId: string) {
      if (!isSignedIn(auth)) return false;
      if (isAdmin(auth)) return true;
      const log = db.nutritionLogs[logId];
      if (!log) return false;
      return log.athleteId === auth.uid || (isTrainer(auth) && log.trainerId === auth.uid);
    },
    canCreateNutritionLog(auth: AuthContext | null, athleteId: string, trainerId?: string, calories = 500) {
      if (!isSignedIn(auth)) return false;
      if (!isAthlete(auth) && !isAdmin(auth)) return false;
      if (athleteId !== auth.uid) return false;
      if (calories < 0 || calories > 10000) return false;
      if (trainerId && !isLinkedAthlete(trainerId, auth.uid)) return false;
      return true;
    },
    canWriteNutritionTarget(auth: AuthContext | null, targetAthleteId: string, trainerId?: string) {
      if (!isSignedIn(auth)) return false;
      if (isAdmin(auth)) return true;
      if (isAthlete(auth) && targetAthleteId === auth.uid) {
        return !trainerId || isLinkedAthlete(trainerId, auth.uid);
      }
      if (isTrainer(auth) && trainerId === auth.uid) {
        return isLinkedAthlete(auth.uid, targetAthleteId);
      }
      return false;
    },
    canReadWaterLog(auth: AuthContext | null, logId: string) {
      if (!isSignedIn(auth)) return false;
      if (isAdmin(auth)) return true;
      const log = db.waterLogs[logId];
      if (!log) return false;
      return log.athleteId === auth.uid || (isTrainer(auth) && log.trainerId === auth.uid);
    },
    canCreateWaterLog(auth: AuthContext | null, athleteId: string, trainerId?: string, amountMl = 500) {
      if (!isSignedIn(auth)) return false;
      if (!isAthlete(auth) && !isAdmin(auth)) return false;
      if (athleteId !== auth.uid) return false;
      if (amountMl < 50 || amountMl > 5000) return false;
      if (trainerId && !isLinkedAthlete(trainerId, auth.uid)) return false;
      return true;
    },
    canReadBodyMetric(auth: AuthContext | null, logId: string) {
      if (!isSignedIn(auth)) return false;
      if (isAdmin(auth)) return true;
      const log = db.bodyMetrics[logId];
      if (!log) return false;
      return log.athleteId === auth.uid || (isTrainer(auth) && log.trainerId === auth.uid);
    },
    canCreateBodyMetric(
      auth: AuthContext | null,
      athleteId: string,
      trainerId?: string,
      weightKg = 70,
      bodyFatPct = 18
    ) {
      if (!isSignedIn(auth)) return false;
      if (!isAthlete(auth) && !isAdmin(auth)) return false;
      if (athleteId !== auth.uid) return false;
      if (weightKg < 20 || weightKg > 350) return false;
      if (bodyFatPct < 3 || bodyFatPct > 70) return false;
      if (trainerId && !isLinkedAthlete(trainerId, auth.uid)) return false;
      return true;
    },
    canCreateStandaloneWorkoutLog(
      auth: AuthContext | null,
      athleteId: string,
      trainerId?: string
    ) {
      if (!isSignedIn(auth)) return false;
      if (isAdmin(auth)) return true;
      if (isAthlete(auth) && athleteId === auth.uid) {
        return !trainerId || isLinkedAthlete(trainerId, auth.uid);
      }
      if (isTrainer(auth) && trainerId === auth.uid) {
        return athleteId === auth.uid || isLinkedAthlete(auth.uid, athleteId);
      }
      return false;
    },
    canReadTrainingSession(auth: AuthContext | null, sessionId: string) {
      if (!isSignedIn(auth)) return false;
      if (isAdmin(auth)) return true;
      const s = db.trainingSessions[sessionId];
      return Boolean(s && s.userId === auth.uid);
    },
    canCreateTrainingSession(
      auth: AuthContext | null,
      userId: string,
      exercisesCount = 2,
      totalVolumeKg = 2400
    ) {
      if (!isSignedIn(auth)) return false;
      if (!isAthlete(auth) && !isTrainer(auth) && !isAdmin(auth)) return false;
      if (userId !== auth.uid) return false;
      if (exercisesCount < 1 || exercisesCount > 30) return false;
      if (totalVolumeKg < 0 || totalVolumeKg > 500000) return false;
      return true;
    },
    canDeleteTrainingSession(auth: AuthContext | null, sessionId: string) {
      if (!isSignedIn(auth)) return false;
      if (isAdmin(auth)) return true;
      const s = db.trainingSessions[sessionId];
      return Boolean(s && s.userId === auth.uid);
    },
  };
}

const seedState = (): MockDbState => ({
  users: {
    trainerA: { uid: 'trainerA', email: 'ta@fit.de', role: 'trainer', status: 'active' },
    trainerB: { uid: 'trainerB', email: 'tb@fit.de', role: 'trainer', status: 'active' },
    athlete1: { uid: 'athlete1', email: 'a1@fit.de', role: 'athlete', status: 'active', trainerId: 'trainerA' },
    athlete2: { uid: 'athlete2', email: 'a2@fit.de', role: 'athlete', status: 'active', trainerId: 'trainerB' },
    athleteUnlinked: { uid: 'athleteUnlinked', email: 'au@fit.de', role: 'athlete', status: 'active' },
    blockedTrainer: { uid: 'blockedTrainer', email: 'blk@fit.de', role: 'trainer', status: 'blocked' },
  },
  clients: {
    trainerA_athlete1: { trainerId: 'trainerA', athleteUid: 'athlete1' },
    trainerB_athlete2: { trainerId: 'trainerB', athleteUid: 'athlete2' },
  },
  workouts: {
    w_a1_planned: { trainerId: 'trainerA', athleteId: 'athlete1', status: 'planned', exercisesCount: 3 },
    w_a1_done: { trainerId: 'trainerA', athleteId: 'athlete1', status: 'completed', exercisesCount: 2 },
    w_a2_planned: { trainerId: 'trainerB', athleteId: 'athlete2', status: 'planned', exercisesCount: 4 },
  },
  workoutTemplates: {
    tpl_A: { trainerId: 'trainerA' },
    tpl_B: { trainerId: 'trainerB' },
  },
  conversations: {
    athlete1_trainerA: { userAId: 'athlete1', userBId: 'trainerA' },
  },
  messages: {
    m1: { conversationId: 'athlete1_trainerA', senderId: 'athlete1', recipientId: 'trainerA' },
  },
  nutritionLogs: {
    nl1: { athleteId: 'athlete1', trainerId: 'trainerA', calories: 650 },
    nl2: { athleteId: 'athlete2', trainerId: 'trainerB', calories: 800 },
  },
  nutritionTargets: {
    athlete1: { athleteId: 'athlete1', trainerId: 'trainerA' },
    athlete2: { athleteId: 'athlete2', trainerId: 'trainerB' },
  },
  waterLogs: {
    wl1: { athleteId: 'athlete1', trainerId: 'trainerA', amountMl: 500 },
    wl2: { athleteId: 'athlete2', trainerId: 'trainerB', amountMl: 750 },
  },
  bodyMetrics: {
    bm1: { athleteId: 'athlete1', trainerId: 'trainerA', weightKg: 65.2, bodyFatPct: 22.8 },
    bm2: { athleteId: 'athlete2', trainerId: 'trainerB', weightKg: 78.4, bodyFatPct: 16.2 },
  },
  trainingSessions: {
    ts1: { userId: 'athlete1', exercisesCount: 3, totalVolumeKg: 3200 },
    ts2: { userId: 'trainerA', exercisesCount: 2, totalVolumeKg: 4800 },
  },
});

test('Req 1 & 7: Unauthenticated users cannot access private data, and users only read/edit their own profile', () => {
  const policy = createPolicyEvaluator(seedState());
  const athlete1Auth: AuthContext = { uid: 'athlete1', email: 'a1@fit.de', emailVerified: true };
  const fakeAdminAuth: AuthContext = { uid: 'spoof', email: BOOTSTRAP_ADMIN_EMAIL, emailVerified: false };
  const realAdminAuth: AuthContext = { uid: 'root', email: BOOTSTRAP_ADMIN_EMAIL, emailVerified: true };

  // Unauthenticated denied everywhere
  assert.equal(policy.canReadUserProfile(null, 'athlete1'), false);
  assert.equal(policy.canReadWorkout(null, 'w_a1_planned'), false);
  assert.equal(policy.canReadConversationMessage(null, 'athlete1_trainerA'), false);
  assert.equal(policy.canReadNutritionLog(null, 'nl1'), false);

  // Own profile allowed, peer profile denied
  assert.equal(policy.canReadUserProfile(athlete1Auth, 'athlete1'), true);
  assert.equal(policy.canReadUserProfile(athlete1Auth, 'athlete2'), false);
  assert.equal(policy.canListUsers(athlete1Auth), false);

  // Unverified admin email spoof denied; verified admin allowed
  assert.equal(policy.canListUsers(fakeAdminAuth), false);
  assert.equal(policy.canListUsers(realAdminAuth), true);
});

test('Req 2: Personal trainers can only view and manage athletes linked to them', () => {
  const policy = createPolicyEvaluator(seedState());
  const trainerA: AuthContext = { uid: 'trainerA', email: 'ta@fit.de', emailVerified: true };
  const trainerB: AuthContext = { uid: 'trainerB', email: 'tb@fit.de', emailVerified: true };
  const blocked: AuthContext = { uid: 'blockedTrainer', email: 'blk@fit.de', emailVerified: true };

  // Linked athlete allowed
  assert.equal(policy.canCreateWorkout(trainerA, 'trainerA', 'athlete1'), true);
  assert.equal(policy.canReadWorkout(trainerA, 'w_a1_planned'), true);
  assert.equal(policy.canReadNutritionLog(trainerA, 'nl1'), true);
  assert.equal(policy.canWriteNutritionTarget(trainerA, 'athlete1', 'trainerA'), true);

  // Unlinked athlete or another trainer's athlete denied
  assert.equal(policy.canCreateWorkout(trainerA, 'trainerA', 'athlete2'), false);
  assert.equal(policy.canCreateWorkout(trainerA, 'trainerA', 'athleteUnlinked'), false);
  assert.equal(policy.canCreateClientLink(trainerB, 'trainerB', 'athlete1'), false);
  assert.equal(policy.canReadWorkout(trainerB, 'w_a1_planned'), false);
  assert.equal(policy.canUpdateWorkout(trainerB, 'w_a1_planned', ['title']), false);
  assert.equal(policy.canDeleteWorkout(trainerB, 'w_a1_planned'), false);
  assert.equal(policy.canReadNutritionLog(trainerB, 'nl1'), false);
  assert.equal(policy.canWriteNutritionTarget(trainerB, 'athlete1', 'trainerB'), false);

  // Blocked trainer denied
  assert.equal(policy.canCreateWorkout(blocked, 'blockedTrainer', 'athleteUnlinked'), false);
});

test('Req 3, 5 & 6: Athletes only see/log their own workouts & nutrition; only trainers create/manage training plans', () => {
  const policy = createPolicyEvaluator(seedState());
  const athlete1: AuthContext = { uid: 'athlete1', email: 'a1@fit.de', emailVerified: true };
  const trainerA: AuthContext = { uid: 'trainerA', email: 'ta@fit.de', emailVerified: true };
  const trainerB: AuthContext = { uid: 'trainerB', email: 'tb@fit.de', emailVerified: true };

  // Athlete reads own workout & nutrition, denied on others
  assert.equal(policy.canReadWorkout(athlete1, 'w_a1_planned'), true);
  assert.equal(policy.canReadWorkout(athlete1, 'w_a2_planned'), false);
  assert.equal(policy.canReadNutritionLog(athlete1, 'nl1'), true);
  assert.equal(policy.canReadNutritionLog(athlete1, 'nl2'), false);

  // Athlete can log own exercise completion on uncompleted workout, keeping exercise count intact
  assert.equal(policy.canUpdateWorkout(athlete1, 'w_a1_planned', ['exercises', 'status', 'updatedAt'], 3), true);
  // Athlete CANNOT alter title/trainerId, resize exercises, or edit completed workouts
  assert.equal(policy.canUpdateWorkout(athlete1, 'w_a1_planned', ['title', 'updatedAt'], 3), false);
  assert.equal(policy.canUpdateWorkout(athlete1, 'w_a1_planned', ['exercises', 'updatedAt'], 1), false);
  assert.equal(policy.canUpdateWorkout(athlete1, 'w_a1_done', ['exercises', 'status', 'updatedAt'], 2), false);

  // Athlete CANNOT create/delete workouts, templates, or client records
  assert.equal(policy.canCreateWorkout(athlete1, 'athlete1', 'athlete1'), false);
  assert.equal(policy.canCreateWorkout(athlete1, 'athlete1', 'athlete2'), false);
  assert.equal(policy.canDeleteWorkout(athlete1, 'w_a1_planned'), false);
  assert.equal(policy.canCreateWorkoutTemplate(athlete1, 'athlete1'), false);
  assert.equal(policy.canCreateClientLink(athlete1, 'athlete1', 'athlete2'), false);

  // Nutrition bounds & cross-athlete spoofing denied
  assert.equal(policy.canCreateNutritionLog(athlete1, 'athlete1', 'trainerA', 600), true);
  assert.equal(policy.canCreateNutritionLog(athlete1, 'athlete2', 'trainerB', 600), false);
  assert.equal(policy.canCreateNutritionLog(athlete1, 'athlete1', 'trainerA', 99999), false);

  // Trainer templates isolated by trainerId
  assert.equal(policy.canCreateWorkoutTemplate(trainerA, 'trainerA'), true);
  assert.equal(policy.canReadWorkoutTemplate(trainerA, 'tpl_A'), true);
  assert.equal(policy.canReadWorkoutTemplate(trainerB, 'tpl_A'), false);
});

test('Req 4: Private messages can only be read and sent by conversation participants', () => {
  const policy = createPolicyEvaluator(seedState());
  const athlete1: AuthContext = { uid: 'athlete1', email: 'a1@fit.de', emailVerified: true };
  const trainerA: AuthContext = { uid: 'trainerA', email: 'ta@fit.de', emailVerified: true };
  const eavesdropper: AuthContext = { uid: 'athlete2', email: 'a2@fit.de', emailVerified: true };

  assert.equal(policy.canReadConversationMessage(athlete1, 'athlete1_trainerA'), true);
  assert.equal(policy.canReadConversationMessage(trainerA, 'athlete1_trainerA'), true);
  assert.equal(policy.canReadConversationMessage(eavesdropper, 'athlete1_trainerA'), false);

  assert.equal(
    policy.canSendConversationMessage(athlete1, 'athlete1_trainerA', 'athlete1', 'trainerA'),
    true
  );
  // Eavesdropper cannot send into someone else's chat
  assert.equal(
    policy.canSendConversationMessage(eavesdropper, 'athlete1_trainerA', 'athlete2', 'trainerA'),
    false
  );
  // Participant cannot impersonate peer as senderId
  assert.equal(
    policy.canSendConversationMessage(athlete1, 'athlete1_trainerA', 'trainerA', 'athlete1'),
    false
  );

  // WhatsApp-style deletion rules:
  // Sender can delete own message for everyone (clearing text & attachment), peer/outsider cannot
  assert.equal(policy.canDeleteMessageForEveryone(athlete1, 'm1'), true);
  assert.equal(policy.canDeleteMessageForEveryone(athlete1, 'm1', 'edited text', false), false);
  assert.equal(policy.canDeleteMessageForEveryone(trainerA, 'm1'), false);
  assert.equal(policy.canDeleteMessageForEveryone(eavesdropper, 'm1'), false);

  // Either participant can delete for themselves only; outsider cannot; cannot smuggle peer UID
  assert.equal(policy.canDeleteMessageForMe(athlete1, 'm1', ['athlete1']), true);
  assert.equal(policy.canDeleteMessageForMe(trainerA, 'm1', ['trainerA']), true);
  assert.equal(policy.canDeleteMessageForMe(athlete1, 'm1', ['athlete1', 'trainerA']), false);
  assert.equal(policy.canDeleteMessageForMe(eavesdropper, 'm1', ['athlete2']), false);

  const rules = fs.readFileSync(rulesPath, 'utf-8');
  assert.match(rules, /att\.kind in \['image', 'pdf', 'video', 'audio'\]/);
  assert.match(rules, /att\.kind == 'audio' && att\.mimeType in \['audio\/webm', 'audio\/ogg', 'audio\/mp4', 'audio\/mpeg', 'audio\/wav'\]/);
});

test('WaterLogs: Athlete isolation, linked trainer read-only visibility, and amount bounds enforced', () => {
  const rules = fs.readFileSync(rulesPath, 'utf-8');
  assert.match(rules, /function isValidWaterLog\(data\)/);
  assert.match(rules, /match \/waterLogs\/\{logId\}/);

  const policy = createPolicyEvaluator(seedState());
  const athlete1: AuthContext = { uid: 'athlete1', email: 'a1@fit.de', emailVerified: true };
  const trainerA: AuthContext = { uid: 'trainerA', email: 'ta@fit.de', emailVerified: true };
  const trainerB: AuthContext = { uid: 'trainerB', email: 'tb@fit.de', emailVerified: true };

  assert.equal(policy.canReadWaterLog(null, 'wl1'), false);
  assert.equal(policy.canReadWaterLog(athlete1, 'wl1'), true);
  assert.equal(policy.canReadWaterLog(athlete1, 'wl2'), false);
  assert.equal(policy.canReadWaterLog(trainerA, 'wl1'), true);
  assert.equal(policy.canReadWaterLog(trainerB, 'wl1'), false);

  assert.equal(policy.canCreateWaterLog(athlete1, 'athlete1', 'trainerA', 500), true);
  assert.equal(policy.canCreateWaterLog(athlete1, 'athlete2', 'trainerB', 500), false);
  assert.equal(policy.canCreateWaterLog(trainerA, 'athlete1', 'trainerA', 500), false);
  assert.equal(policy.canCreateWaterLog(athlete1, 'athlete1', 'trainerA', 10), false);
  assert.equal(policy.canCreateWaterLog(athlete1, 'athlete1', 'trainerA', 10000), false);
});

test('BodyMetrics: Athlete isolation, linked trainer read-only visibility, and metric bounds enforced', () => {
  const rules = fs.readFileSync(rulesPath, 'utf-8');
  assert.match(rules, /function isValidBodyMetricLog\(data\)/);
  assert.match(rules, /match \/bodyMetrics\/\{logId\}/);

  const policy = createPolicyEvaluator(seedState());
  const athlete1: AuthContext = { uid: 'athlete1', email: 'a1@fit.de', emailVerified: true };
  const trainerA: AuthContext = { uid: 'trainerA', email: 'ta@fit.de', emailVerified: true };
  const trainerB: AuthContext = { uid: 'trainerB', email: 'tb@fit.de', emailVerified: true };

  assert.equal(policy.canReadBodyMetric(null, 'bm1'), false);
  assert.equal(policy.canReadBodyMetric(athlete1, 'bm1'), true);
  assert.equal(policy.canReadBodyMetric(athlete1, 'bm2'), false);
  assert.equal(policy.canReadBodyMetric(trainerA, 'bm1'), true);
  assert.equal(policy.canReadBodyMetric(trainerB, 'bm1'), false);

  assert.equal(policy.canCreateBodyMetric(athlete1, 'athlete1', 'trainerA', 65, 22.5), true);
  assert.equal(policy.canCreateBodyMetric(athlete1, 'athlete2', 'trainerB', 65, 22.5), false);
  assert.equal(policy.canCreateBodyMetric(trainerA, 'athlete1', 'trainerA', 65, 22.5), false);
  assert.equal(policy.canCreateBodyMetric(athlete1, 'athlete1', 'trainerA', 10, 22.5), false);
  assert.equal(policy.canCreateBodyMetric(athlete1, 'athlete1', 'trainerA', 65, 90), false);
});

test('WorkoutLogs: Standalone athlete self-logging and trainer-linked logging enforce isolation', () => {
  const policy = createPolicyEvaluator(seedState());
  const athlete1: AuthContext = { uid: 'athlete1', email: 'a1@fit.de', emailVerified: true };
  const athleteUnlinked: AuthContext = { uid: 'athleteUnlinked', email: 'au@fit.de', emailVerified: true };
  const trainerA: AuthContext = { uid: 'trainerA', email: 'ta@fit.de', emailVerified: true };
  const trainerB: AuthContext = { uid: 'trainerB', email: 'tb@fit.de', emailVerified: true };

  // Unlinked athlete can log standalone workouts without a trainer
  assert.equal(policy.canCreateStandaloneWorkoutLog(athleteUnlinked, 'athleteUnlinked'), true);
  // Linked athlete can log standalone workouts with their linked trainer, but not another trainer
  assert.equal(policy.canCreateStandaloneWorkoutLog(athlete1, 'athlete1', 'trainerA'), true);
  assert.equal(policy.canCreateStandaloneWorkoutLog(athlete1, 'athlete1', 'trainerB'), false);
  assert.equal(policy.canCreateStandaloneWorkoutLog(athlete1, 'athlete2', 'trainerB'), false);

  // Linked trainer can log for linked athlete or self, but not another trainer's athlete
  assert.equal(policy.canCreateStandaloneWorkoutLog(trainerA, 'athlete1', 'trainerA'), true);
  assert.equal(policy.canCreateStandaloneWorkoutLog(trainerA, 'trainerA', 'trainerA'), true);
  assert.equal(policy.canCreateStandaloneWorkoutLog(trainerB, 'athlete1', 'trainerB'), false);
});

test('TrainingSessions: Owner-only read/create/delete and strict payload bounds enforced', () => {
  const rules = fs.readFileSync(rulesPath, 'utf-8');
  assert.match(rules, /function isValidTrainingSession\(data\)/);
  assert.match(rules, /match \/trainingSessions\/\{sessionId\}/);

  const policy = createPolicyEvaluator(seedState());
  const athlete1: AuthContext = { uid: 'athlete1', email: 'a1@fit.de', emailVerified: true };
  const athlete2: AuthContext = { uid: 'athlete2', email: 'a2@fit.de', emailVerified: true };
  const trainerA: AuthContext = { uid: 'trainerA', email: 'ta@fit.de', emailVerified: true };
  const blocked: AuthContext = { uid: 'blockedTrainer', email: 'blk@fit.de', emailVerified: true };

  assert.equal(policy.canReadTrainingSession(null, 'ts1'), false);
  assert.equal(policy.canReadTrainingSession(athlete1, 'ts1'), true);
  assert.equal(policy.canReadTrainingSession(athlete2, 'ts1'), false);
  assert.equal(policy.canReadTrainingSession(trainerA, 'ts2'), true);
  assert.equal(policy.canReadTrainingSession(trainerA, 'ts1'), false);

  assert.equal(policy.canCreateTrainingSession(athlete1, 'athlete1', 3, 3500), true);
  assert.equal(policy.canCreateTrainingSession(trainerA, 'trainerA', 2, 4200), true);
  assert.equal(policy.canCreateTrainingSession(athlete1, 'athlete2', 2, 2000), false);
  assert.equal(policy.canCreateTrainingSession(blocked, 'blockedTrainer', 2, 2000), false);
  assert.equal(policy.canCreateTrainingSession(athlete1, 'athlete1', 0, 0), false);
  assert.equal(policy.canCreateTrainingSession(athlete1, 'athlete1', 2, 9999999), false);

  assert.equal(policy.canDeleteTrainingSession(athlete1, 'ts1'), true);
  assert.equal(policy.canDeleteTrainingSession(athlete2, 'ts1'), false);
  assert.equal(policy.canDeleteTrainingSession(trainerA, 'ts2'), true);
});

