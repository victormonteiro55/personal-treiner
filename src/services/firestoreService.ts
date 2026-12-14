import {
  Timestamp,
  arrayUnion,
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  OperationType,
  auth,
  db,
  handleFirestoreError,
  isQuotaExceededActive,
  markQuotaExceededIfApplicable,
} from '../lib/firebase';

function assertQuotaAvailable(operationType: OperationType, path: string): void {
  if (isQuotaExceededActive()) {
    handleFirestoreError(
      new Error('resource-exhausted: Quota limit exceeded for free tier database.'),
      operationType,
      path
    );
  }
}
import type {
  AccountStatus,
  ActivityEvent,
  ActivityType,
  AppLanguage,
  AppNotification,
  BodyMetricLog,
  ChatAttachment,
  ChatAttachmentKind,
  ChatMessage,
  ClientRosterEntry,
  Conversation,
  ExerciseDifficulty,
  LibraryExercise,
  MealCategory,
  NotificationTargetView,
  NotificationType,
  NutritionLog,
  NutritionTarget,
  TrainingSession,
  UserDirectoryEntry,
  UserProfile,
  UserRole,
  WaterIntakeLog,
  WorkoutExercise,
  WorkoutLog,
  WorkoutPlan,
  WorkoutTemplate,
} from '../types/fitness';
import { computeTrainingSessionVolume } from '../utils/analytics';
import {
  CHAT_MEDIA_CHUNK_BYTES,
  buildChatMediaId,
  formatAttachmentPreviewLabel,
  formatDeletedMessagePreview,
  isDirectAttachmentUrl,
  isSafeAttachmentUrl,
  isValidChatMediaApiUrl,
  reassembleBase64Chunks,
  shouldFallbackToFirestoreMediaChunks,
  splitBytesIntoBase64Chunks,
  validateChatMediaFile,
} from '../utils/messaging';
import {
  BLUEPRINT_LIMITS,
  BODY_METRIC_LIMITS,
  NUTRITION_LIMITS,
  WATER_LIMITS,
  buildConversationId,
  isValidHttpsUrl,
  normalizeExerciseInput,
  sanitizeText,
  sha256Hex,
} from '../utils/validators';

function tsToIso(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'string') {
    return value;
  }
  return new Date().toISOString();
}

function mapUserProfile(id: string, data: Record<string, unknown>): UserProfile {
  return {
    uid: String(data.uid ?? id),
    email: String(data.email ?? ''),
    displayName: String(data.displayName ?? ''),
    username: String(data.username ?? ''),
    role: (data.role as UserRole) ?? 'athlete',
    status: (data.status as AccountStatus) ?? 'active',
    trainerId: typeof data.trainerId === 'string' ? data.trainerId : undefined,
    specialtyOrGoal: typeof data.specialtyOrGoal === 'string' ? data.specialtyOrGoal : undefined,
    bio: typeof data.bio === 'string' ? data.bio : undefined,
    language: (data.language as AppLanguage) ?? 'de',
    createdAt: tsToIso(data.createdAt),
    updatedAt: tsToIso(data.updatedAt),
  };
}

function mapDirectoryEntry(id: string, data: Record<string, unknown>): UserDirectoryEntry {
  return {
    uid: String(data.uid ?? id),
    displayName: String(data.displayName ?? ''),
    username: String(data.username ?? ''),
    usernameLower: String(data.usernameLower ?? ''),
    emailHash: String(data.emailHash ?? ''),
    role: (data.role as UserRole) ?? 'athlete',
    status: (data.status as AccountStatus) ?? 'active',
    trainerId: typeof data.trainerId === 'string' ? data.trainerId : undefined,
    specialtyOrGoal: typeof data.specialtyOrGoal === 'string' ? data.specialtyOrGoal : undefined,
    createdAt: tsToIso(data.createdAt),
    updatedAt: tsToIso(data.updatedAt),
  };
}

function mapClientEntry(id: string, data: Record<string, unknown>): ClientRosterEntry {
  return {
    id,
    trainerId: String(data.trainerId ?? ''),
    athleteUid: typeof data.athleteUid === 'string' ? data.athleteUid : undefined,
    name: String(data.name ?? ''),
    goal: String(data.goal ?? ''),
    notes: typeof data.notes === 'string' ? data.notes : undefined,
    targetSessionsPerWeek: Number(data.targetSessionsPerWeek ?? 3),
    status: data.status === 'paused' ? 'paused' : 'active',
    createdAt: tsToIso(data.createdAt),
    updatedAt: tsToIso(data.updatedAt),
  };
}

function mapWorkout(id: string, data: Record<string, unknown>): WorkoutPlan {
  const rawExercises = Array.isArray(data.exercises) ? data.exercises : [];
  return {
    id,
    trainerId: String(data.trainerId ?? ''),
    athleteId: String(data.athleteId ?? ''),
    athleteName: String(data.athleteName ?? ''),
    title: String(data.title ?? ''),
    description: typeof data.description === 'string' ? data.description : undefined,
    muscleGroup: String(data.muscleGroup ?? ''),
    scheduledDate: String(data.scheduledDate ?? ''),
    status: (data.status as WorkoutPlan['status']) ?? 'planned',
    exercises: rawExercises.map((ex, idx) => normalizeExerciseInput(ex as Partial<WorkoutExercise>, idx)),
    createdAt: tsToIso(data.createdAt),
    updatedAt: tsToIso(data.updatedAt),
  };
}

function mapWorkoutTemplate(id: string, data: Record<string, unknown>): WorkoutTemplate {
  const rawExercises = Array.isArray(data.exercises) ? data.exercises : [];
  return {
    id,
    trainerId: String(data.trainerId ?? ''),
    title: String(data.title ?? ''),
    description: typeof data.description === 'string' ? data.description : undefined,
    muscleGroup: String(data.muscleGroup ?? ''),
    targetLevel:
      data.targetLevel === 'Anfänger' ||
      data.targetLevel === 'Fortgeschritten' ||
      data.targetLevel === 'Profi'
        ? data.targetLevel
        : undefined,
    estimatedDurationMin:
      typeof data.estimatedDurationMin === 'number' ? data.estimatedDurationMin : undefined,
    exercises: rawExercises.map((ex, idx) => normalizeExerciseInput(ex as Partial<WorkoutExercise>, idx)),
    createdAt: tsToIso(data.createdAt),
    updatedAt: tsToIso(data.updatedAt),
  };
}

function mapTrainingSession(id: string, data: Record<string, unknown>): TrainingSession {
  const rawExercises = Array.isArray(data.exercises) ? data.exercises : [];
  return {
    id,
    userId: String(data.userId ?? ''),
    userName: typeof data.userName === 'string' && data.userName.trim() ? data.userName : undefined,
    title: String(data.title ?? ''),
    muscleGroup: String(data.muscleGroup ?? ''),
    sessionDate: String(data.sessionDate ?? ''),
    notes: typeof data.notes === 'string' && data.notes.trim() ? data.notes : undefined,
    exercises: rawExercises.map((ex, idx) => normalizeExerciseInput(ex as Partial<WorkoutExercise>, idx)),
    totalVolumeKg: Number(data.totalVolumeKg ?? 0),
    createdAt: tsToIso(data.createdAt),
    updatedAt: tsToIso(data.updatedAt),
  };
}

function mapWorkoutLog(id: string, data: Record<string, unknown>): WorkoutLog {
  return {
    id,
    athleteId: String(data.athleteId ?? ''),
    trainerId: typeof data.trainerId === 'string' && data.trainerId.trim() ? data.trainerId : undefined,
    workoutId: typeof data.workoutId === 'string' && data.workoutId.trim() ? data.workoutId : 'standalone',
    workoutTitle: String(data.workoutTitle ?? ''),
    exerciseName: String(data.exerciseName ?? ''),
    setsCompleted: Number(data.setsCompleted ?? 0),
    repsCompleted: Number(data.repsCompleted ?? 0),
    loadKg: Number(data.loadKg ?? 0),
    volumeKg: Number(data.volumeKg ?? 0),
    loggedDate: String(data.loggedDate ?? ''),
    notes: typeof data.notes === 'string' ? data.notes : undefined,
    createdAt: tsToIso(data.createdAt),
  };
}

function mapConversation(id: string, data: Record<string, unknown>): Conversation {
  return {
    id,
    userAId: String(data.userAId ?? ''),
    userBId: String(data.userBId ?? ''),
    userAName: String(data.userAName ?? ''),
    userBName: String(data.userBName ?? ''),
    userARole: (data.userARole as UserRole) ?? 'trainer',
    userBRole: (data.userBRole as UserRole) ?? 'athlete',
    lastMessage: typeof data.lastMessage === 'string' ? data.lastMessage : undefined,
    lastSenderId: typeof data.lastSenderId === 'string' ? data.lastSenderId : undefined,
    unreadForA: Number(data.unreadForA ?? 0),
    unreadForB: Number(data.unreadForB ?? 0),
    createdAt: tsToIso(data.createdAt),
    updatedAt: tsToIso(data.updatedAt),
  };
}

function mapChatAttachment(raw: unknown): ChatAttachment | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  const kind = obj.kind;
  const url = typeof obj.url === 'string' && isSafeAttachmentUrl(obj.url) ? obj.url : undefined;
  const mediaId =
    typeof obj.mediaId === 'string' && /^[a-zA-Z0-9_-]{4,128}$/.test(obj.mediaId)
      ? obj.mediaId
      : undefined;
  const rawChunkCount = obj.chunkCount !== undefined ? Number(obj.chunkCount) : undefined;
  const chunkCount =
    rawChunkCount !== undefined && Number.isInteger(rawChunkCount) && rawChunkCount >= 1 && rawChunkCount <= 100
      ? rawChunkCount
      : undefined;
  const fileName = typeof obj.fileName === 'string' ? obj.fileName : '';
  const mimeType = typeof obj.mimeType === 'string' ? obj.mimeType : '';
  const sizeBytes = Number(obj.sizeBytes ?? 0);
  const hasValidChunkSource = Boolean(mediaId && chunkCount);
  if (
    (kind !== 'image' && kind !== 'pdf' && kind !== 'video' && kind !== 'audio') ||
    (!url && !hasValidChunkSource) ||
    !fileName ||
    !mimeType ||
    !Number.isFinite(sizeBytes) ||
    sizeBytes <= 0
  ) {
    return undefined;
  }
  return {
    kind,
    ...(url ? { url } : {}),
    ...(mediaId && chunkCount ? { mediaId, chunkCount } : {}),
    fileName,
    mimeType,
    sizeBytes,
    storagePath: typeof obj.storagePath === 'string' ? obj.storagePath : undefined,
  };
}

function mapMessage(id: string, data: Record<string, unknown>): ChatMessage {
  const attachment = mapChatAttachment(data.attachment);
  const deletedForEveryone = data.deletedForEveryone === true;
  const deletedAt = data.deletedAt ? tsToIso(data.deletedAt) : undefined;
  const deletedForUsers = Array.isArray(data.deletedForUsers)
    ? data.deletedForUsers.filter((u): u is string => typeof u === 'string' && u.length > 0)
    : undefined;
  return {
    id,
    conversationId: String(data.conversationId ?? ''),
    senderId: String(data.senderId ?? ''),
    recipientId: String(data.recipientId ?? ''),
    senderName: String(data.senderName ?? ''),
    text: String(data.text ?? ''),
    ...(attachment ? { attachment } : {}),
    ...(deletedForEveryone ? { deletedForEveryone } : {}),
    ...(deletedAt ? { deletedAt } : {}),
    ...(deletedForUsers && deletedForUsers.length > 0 ? { deletedForUsers } : {}),
    createdAt: tsToIso(data.createdAt),
  };
}

function mapActivity(id: string, data: Record<string, unknown>): ActivityEvent {
  return {
    id,
    actorId: String(data.actorId ?? ''),
    trainerId: String(data.trainerId ?? ''),
    athleteId: typeof data.athleteId === 'string' ? data.athleteId : undefined,
    type: (data.type as ActivityType) ?? 'workout_created',
    summary: String(data.summary ?? ''),
    createdAt: tsToIso(data.createdAt),
  };
}

function mapNotification(id: string, data: Record<string, unknown>): AppNotification {
  return {
    id,
    recipientId: String(data.recipientId ?? ''),
    senderId: String(data.senderId ?? ''),
    senderName: String(data.senderName ?? ''),
    type: (data.type as NotificationType) ?? 'message_received',
    title: String(data.title ?? ''),
    body: String(data.body ?? ''),
    targetView: (data.targetView as NotificationTargetView) ?? 'overview',
    referenceId: typeof data.referenceId === 'string' ? data.referenceId : undefined,
    read: Boolean(data.read),
    createdAt: tsToIso(data.createdAt),
    updatedAt: tsToIso(data.updatedAt),
  };
}

function mapLibraryExercise(id: string, data: Record<string, unknown>): LibraryExercise {
  const instructions = Array.isArray(data.instructions)
    ? data.instructions.filter((s): s is string => typeof s === 'string')
    : [];
  return {
    id,
    name: String(data.name ?? ''),
    muscleGroup: String(data.muscleGroup ?? 'Ganzkörper'),
    equipment: String(data.equipment ?? 'Kurzhantel'),
    difficulty: (data.difficulty as ExerciseDifficulty) ?? 'Fortgeschritten',
    description: String(data.description ?? ''),
    instructions,
    videoUrl: String(data.videoUrl ?? ''),
    defaultSets: Number(data.defaultSets ?? 3),
    defaultReps: String(data.defaultReps ?? '10'),
    defaultRestSec: Number(data.defaultRestSec ?? 90),
    isCustom: true,
    createdBy: typeof data.createdBy === 'string' ? data.createdBy : undefined,
    createdAt: tsToIso(data.createdAt),
    updatedAt: tsToIso(data.updatedAt),
  };
}

export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    return mapUserProfile(snap.id, snap.data());
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function createUserProfileAndDirectory(params: {
  uid: string;
  email: string;
  displayName: string;
  username: string;
  role: 'trainer' | 'athlete';
  specialtyOrGoal?: string;
  language?: AppLanguage;
}): Promise<UserProfile> {
  const path = `users/${params.uid}`;
  const cleanName = sanitizeText(params.displayName, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX);
  const cleanUsername = sanitizeText(params.username.replace(/[^a-zA-Z0-9_.-]/g, ''), BLUEPRINT_LIMITS.USERNAME_MAX) || `user_${params.uid.slice(0, 6)}`;
  const emailHash = await sha256Hex(params.email);
  const lang: AppLanguage = params.language ?? 'de';

  const userPayload: Record<string, unknown> = {
    uid: params.uid,
    email: sanitizeText(params.email, BLUEPRINT_LIMITS.EMAIL_MAX),
    displayName: cleanName,
    username: cleanUsername,
    role: params.role,
    status: 'active',
    language: lang,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const dirPayload: Record<string, unknown> = {
    uid: params.uid,
    displayName: cleanName,
    username: cleanUsername,
    usernameLower: cleanUsername.toLowerCase(),
    emailHash,
    role: params.role,
    status: 'active',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (params.specialtyOrGoal?.trim()) {
    const cleanSpec = sanitizeText(params.specialtyOrGoal, BLUEPRINT_LIMITS.SPECIALTY_MAX);
    userPayload.specialtyOrGoal = cleanSpec;
    dirPayload.specialtyOrGoal = cleanSpec;
  }

  try {
    assertQuotaAvailable(OperationType.CREATE, path);
    await setDoc(doc(db, 'users', params.uid), userPayload);
    await setDoc(doc(db, 'userDirectory', params.uid), dirPayload);
    const created = await getUserProfile(params.uid);
    if (!created) {
      throw new Error('Profil konnte nach dem Speichern nicht geladen werden.');
    }
    return created;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateOwnProfile(
  uid: string,
  updates: {
    displayName?: string;
    username?: string;
    specialtyOrGoal?: string;
    bio?: string;
    language?: AppLanguage;
    trainerId?: string;
  }
): Promise<void> {
  const userPath = `users/${uid}`;
  const userUpdates: Record<string, unknown> = { updatedAt: serverTimestamp() };
  const dirUpdates: Record<string, unknown> = { updatedAt: serverTimestamp() };

  if (updates.displayName !== undefined) {
    const clean = sanitizeText(updates.displayName, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX);
    userUpdates.displayName = clean;
    dirUpdates.displayName = clean;
  }
  if (updates.username !== undefined) {
    const clean = sanitizeText(updates.username, BLUEPRINT_LIMITS.USERNAME_MAX);
    userUpdates.username = clean;
    dirUpdates.username = clean;
    dirUpdates.usernameLower = clean.toLowerCase();
  }
  if (updates.specialtyOrGoal !== undefined) {
    const clean = sanitizeText(updates.specialtyOrGoal, BLUEPRINT_LIMITS.SPECIALTY_MAX);
    userUpdates.specialtyOrGoal = clean;
    dirUpdates.specialtyOrGoal = clean;
  }
  if (updates.bio !== undefined) {
    userUpdates.bio = sanitizeText(updates.bio, BLUEPRINT_LIMITS.BIO_MAX);
  }
  if (updates.language !== undefined) {
    userUpdates.language = updates.language;
  }
  if (updates.trainerId !== undefined) {
    userUpdates.trainerId = updates.trainerId;
    dirUpdates.trainerId = updates.trainerId;
  }

  try {
    assertQuotaAvailable(OperationType.UPDATE, userPath);
    await updateDoc(doc(db, 'users', uid), userUpdates);
    await updateDoc(doc(db, 'userDirectory', uid), dirUpdates);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, userPath);
  }
}

export async function findDirectoryUser(searchTerm: string): Promise<UserDirectoryEntry | null> {
  const normalized = searchTerm.trim().toLowerCase();
  if (!normalized) return null;

  try {
    if (normalized.includes('@')) {
      const hash = await sha256Hex(normalized);
      const q = query(
        collection(db, 'userDirectory'),
        where('emailHash', '==', hash),
        where('status', '==', 'active'),
        limit(1)
      );
      const snap = await getDocs(q);
      if (!snap.empty) {
        return mapDirectoryEntry(snap.docs[0].id, snap.docs[0].data());
      }
    }

    const qUser = query(
      collection(db, 'userDirectory'),
      where('usernameLower', '==', normalized),
      where('status', '==', 'active'),
      limit(1)
    );
    const userSnap = await getDocs(qUser);
    if (!userSnap.empty) {
      return mapDirectoryEntry(userSnap.docs[0].id, userSnap.docs[0].data());
    }
    return null;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'userDirectory');
  }
}

export async function getDirectoryUserById(uid: string): Promise<UserDirectoryEntry | null> {
  try {
    const snap = await getDoc(doc(db, 'userDirectory', uid));
    if (!snap.exists()) return null;
    return mapDirectoryEntry(snap.id, snap.data());
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `userDirectory/${uid}`);
  }
}

export function subscribeUserProfile(
  uid: string,
  onUpdate: (profile: UserProfile | null) => void
): Unsubscribe {
  return onSnapshot(
    doc(db, 'users', uid),
    (snap) => {
      if (!snap.exists()) {
        onUpdate(null);
      } else {
        onUpdate(mapUserProfile(snap.id, snap.data()));
      }
    },
    (error) => handleFirestoreError(error, OperationType.GET, `users/${uid}`)
  );
}

export function subscribeActiveDirectory(
  onUpdate: (entries: UserDirectoryEntry[]) => void
): Unsubscribe {
  const q = query(collection(db, 'userDirectory'), where('status', '==', 'active'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      onUpdate(snap.docs.map((d) => mapDirectoryEntry(d.id, d.data())));
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'userDirectory')
  );
}

export function subscribeClients(
  uid: string,
  role: UserRole,
  onUpdate: (clients: ClientRosterEntry[]) => void
): Unsubscribe {
  const field = role === 'trainer' ? 'trainerId' : 'athleteUid';
  const q = role === 'admin'
    ? query(collection(db, 'clients'), limit(100))
    : query(collection(db, 'clients'), where(field, '==', uid), limit(100));

  return onSnapshot(
    q,
    (snap) => {
      onUpdate(snap.docs.map((d) => mapClientEntry(d.id, d.data())));
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'clients')
  );
}

export async function addClientRecord(params: {
  trainerId: string;
  athleteUid?: string;
  name: string;
  goal: string;
  notes?: string;
  targetSessionsPerWeek: number;
}): Promise<void> {
  const cleanAthleteUid = params.athleteUid?.trim();
  const ref = cleanAthleteUid
    ? doc(db, 'clients', `${params.trainerId}_${cleanAthleteUid}`)
    : doc(collection(db, 'clients'));
  const payload: Record<string, unknown> = {
    trainerId: params.trainerId,
    name: sanitizeText(params.name, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX),
    goal: sanitizeText(params.goal, BLUEPRINT_LIMITS.SPECIALTY_MAX),
    targetSessionsPerWeek: Math.min(14, Math.max(1, Math.round(params.targetSessionsPerWeek))),
    status: 'active',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (cleanAthleteUid) {
    payload.athleteUid = cleanAthleteUid;
  }
  if (params.notes?.trim()) {
    payload.notes = sanitizeText(params.notes, BLUEPRINT_LIMITS.CLIENT_NOTES_MAX);
  }
  try {
    assertQuotaAvailable(OperationType.CREATE, `clients/${ref.id}`);
    await setDoc(ref, payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `clients/${ref.id}`);
  }
}

export async function deleteClientRecord(clientId: string): Promise<void> {
  try {
    assertQuotaAvailable(OperationType.DELETE, `clients/${clientId}`);
    await deleteDoc(doc(db, 'clients', clientId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `clients/${clientId}`);
  }
}

export function subscribeWorkouts(
  uid: string,
  role: UserRole,
  onUpdate: (workouts: WorkoutPlan[]) => void
): Unsubscribe {
  const q = role === 'admin'
    ? query(collection(db, 'workouts'), limit(200))
    : query(
        collection(db, 'workouts'),
        where(role === 'trainer' ? 'trainerId' : 'athleteId', '==', uid),
        limit(200)
      );

  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => mapWorkout(d.id, d.data()));
      items.sort((a, b) => b.scheduledDate.localeCompare(a.scheduledDate));
      onUpdate(items);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'workouts')
  );
}

export async function saveWorkoutPlan(params: {
  id?: string;
  trainerId: string;
  athleteId: string;
  athleteName: string;
  title: string;
  description?: string;
  muscleGroup: string;
  scheduledDate: string;
  status: WorkoutPlan['status'];
  exercises: WorkoutExercise[];
}): Promise<string> {
  const isNew = !params.id;
  const ref = isNew ? doc(collection(db, 'workouts')) : doc(db, 'workouts', params.id!);
  const cleanExercises = params.exercises.slice(0, BLUEPRINT_LIMITS.MAX_EXERCISES).map((ex, i) => normalizeExerciseInput(ex, i));

  try {
    assertQuotaAvailable(isNew ? OperationType.CREATE : OperationType.UPDATE, `workouts/${ref.id}`);
    if (isNew) {
      const payload: Record<string, unknown> = {
        trainerId: params.trainerId,
        athleteId: params.athleteId,
        athleteName: sanitizeText(params.athleteName, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX),
        title: sanitizeText(params.title, BLUEPRINT_LIMITS.WORKOUT_TITLE_MAX),
        muscleGroup: sanitizeText(params.muscleGroup, BLUEPRINT_LIMITS.MUSCLE_GROUP_MAX),
        scheduledDate: params.scheduledDate,
        status: params.status,
        exercises: cleanExercises,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (params.description?.trim()) {
        payload.description = sanitizeText(params.description, BLUEPRINT_LIMITS.WORKOUT_DESC_MAX);
      }
      await setDoc(ref, payload);
    } else {
      const payload: Record<string, unknown> = {
        athleteName: sanitizeText(params.athleteName, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX),
        title: sanitizeText(params.title, BLUEPRINT_LIMITS.WORKOUT_TITLE_MAX),
        muscleGroup: sanitizeText(params.muscleGroup, BLUEPRINT_LIMITS.MUSCLE_GROUP_MAX),
        scheduledDate: params.scheduledDate,
        status: params.status,
        exercises: cleanExercises,
        updatedAt: serverTimestamp(),
      };
      if (params.description !== undefined) {
        payload.description = sanitizeText(params.description, BLUEPRINT_LIMITS.WORKOUT_DESC_MAX);
      }
      await updateDoc(ref, payload);
    }
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, `workouts/${ref.id}`);
  }
}

export async function updateWorkoutProgress(
  workoutId: string,
  exercises: WorkoutExercise[],
  status: WorkoutPlan['status']
): Promise<void> {
  const cleanExercises = exercises.slice(0, BLUEPRINT_LIMITS.MAX_EXERCISES).map((ex, i) => normalizeExerciseInput(ex, i));
  try {
    assertQuotaAvailable(OperationType.UPDATE, `workouts/${workoutId}`);
    await updateDoc(doc(db, 'workouts', workoutId), {
      exercises: cleanExercises,
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `workouts/${workoutId}`);
  }
}

export async function deleteWorkoutPlan(workoutId: string): Promise<void> {
  try {
    assertQuotaAvailable(OperationType.DELETE, `workouts/${workoutId}`);
    await deleteDoc(doc(db, 'workouts', workoutId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `workouts/${workoutId}`);
  }
}

export function subscribeWorkoutTemplates(
  uid: string,
  role: UserRole,
  onUpdate: (templates: WorkoutTemplate[]) => void
): Unsubscribe {
  if (role === 'athlete') {
    onUpdate([]);
    return () => {};
  }
  const q =
    role === 'admin'
      ? query(collection(db, 'workoutTemplates'), limit(150))
      : query(
          collection(db, 'workoutTemplates'),
          where('trainerId', '==', uid),
          limit(150)
        );

  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => mapWorkoutTemplate(d.id, d.data()));
      items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      onUpdate(items);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'workoutTemplates')
  );
}

export async function saveWorkoutTemplate(params: {
  id?: string;
  trainerId: string;
  title: string;
  description?: string;
  muscleGroup: string;
  targetLevel?: ExerciseDifficulty;
  estimatedDurationMin?: number;
  exercises: WorkoutExercise[];
}): Promise<string> {
  const isNew = !params.id;
  const ref = isNew
    ? doc(collection(db, 'workoutTemplates'))
    : doc(db, 'workoutTemplates', params.id!);
  const cleanExercises = params.exercises
    .slice(0, BLUEPRINT_LIMITS.MAX_EXERCISES)
    .map((ex, i) => normalizeExerciseInput({ ...ex, completed: false }, i));

  const cleanDuration =
    params.estimatedDurationMin !== undefined && Number.isFinite(params.estimatedDurationMin)
      ? Math.min(240, Math.max(10, Math.round(params.estimatedDurationMin)))
      : undefined;

  try {
    assertQuotaAvailable(
      isNew ? OperationType.CREATE : OperationType.UPDATE,
      `workoutTemplates/${ref.id}`
    );
    if (isNew) {
      const payload: Record<string, unknown> = {
        trainerId: params.trainerId,
        title: sanitizeText(params.title, BLUEPRINT_LIMITS.WORKOUT_TITLE_MAX),
        muscleGroup: sanitizeText(params.muscleGroup, BLUEPRINT_LIMITS.MUSCLE_GROUP_MAX),
        exercises: cleanExercises,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (params.description?.trim()) {
        payload.description = sanitizeText(params.description, BLUEPRINT_LIMITS.WORKOUT_DESC_MAX);
      }
      if (params.targetLevel) {
        payload.targetLevel = params.targetLevel;
      }
      if (cleanDuration !== undefined) {
        payload.estimatedDurationMin = cleanDuration;
      }
      await setDoc(ref, payload);
    } else {
      const payload: Record<string, unknown> = {
        title: sanitizeText(params.title, BLUEPRINT_LIMITS.WORKOUT_TITLE_MAX),
        muscleGroup: sanitizeText(params.muscleGroup, BLUEPRINT_LIMITS.MUSCLE_GROUP_MAX),
        exercises: cleanExercises,
        updatedAt: serverTimestamp(),
      };
      if (params.description !== undefined) {
        payload.description = sanitizeText(params.description, BLUEPRINT_LIMITS.WORKOUT_DESC_MAX);
      }
      if (params.targetLevel) {
        payload.targetLevel = params.targetLevel;
      }
      if (cleanDuration !== undefined) {
        payload.estimatedDurationMin = cleanDuration;
      }
      await updateDoc(ref, payload);
    }
    return ref.id;
  } catch (err) {
    handleFirestoreError(
      err,
      isNew ? OperationType.CREATE : OperationType.UPDATE,
      `workoutTemplates/${ref.id}`
    );
  }
}

export async function deleteWorkoutTemplate(templateId: string): Promise<void> {
  try {
    assertQuotaAvailable(OperationType.DELETE, `workoutTemplates/${templateId}`);
    await deleteDoc(doc(db, 'workoutTemplates', templateId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `workoutTemplates/${templateId}`);
  }
}

export function subscribeWorkoutLogs(
  uid: string,
  role: UserRole,
  onUpdate: (logs: WorkoutLog[]) => void
): Unsubscribe {
  const q = role === 'admin'
    ? query(collection(db, 'workoutLogs'), limit(250))
    : query(
        collection(db, 'workoutLogs'),
        where(role === 'trainer' ? 'trainerId' : 'athleteId', '==', uid),
        limit(250)
      );

  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => mapWorkoutLog(d.id, d.data()));
      items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      onUpdate(items);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'workoutLogs')
  );
}

export async function createWorkoutLogEntry(params: {
  athleteId: string;
  trainerId?: string;
  workoutId?: string;
  workoutTitle: string;
  exerciseName: string;
  setsCompleted: number;
  repsCompleted: number;
  loadKg: number;
  volumeKg: number;
  loggedDate: string;
  notes?: string;
}): Promise<void> {
  const ref = doc(collection(db, 'workoutLogs'));
  const cleanWorkoutId = params.workoutId?.trim() || 'standalone';
  const payload: Record<string, unknown> = {
    athleteId: params.athleteId,
    workoutId: cleanWorkoutId,
    workoutTitle: sanitizeText(params.workoutTitle, BLUEPRINT_LIMITS.WORKOUT_TITLE_MAX) || 'Workout',
    exerciseName: sanitizeText(params.exerciseName, BLUEPRINT_LIMITS.EXERCISE_NAME_MAX),
    setsCompleted: Math.min(30, Math.max(0, Math.round(params.setsCompleted))),
    repsCompleted: Math.min(200, Math.max(0, Math.round(params.repsCompleted))),
    loadKg: Math.min(1000, Math.max(0, Math.round(Number(params.loadKg) * 10) / 10)),
    volumeKg: Math.min(100000, Math.max(0, Math.round(Number(params.volumeKg) * 10) / 10)),
    loggedDate: params.loggedDate,
    createdAt: serverTimestamp(),
  };
  if (params.trainerId?.trim()) {
    payload.trainerId = params.trainerId.trim();
  }
  if (params.notes?.trim()) {
    payload.notes = sanitizeText(params.notes, 300);
  }
  try {
    assertQuotaAvailable(OperationType.CREATE, `workoutLogs/${ref.id}`);
    await setDoc(ref, payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `workoutLogs/${ref.id}`);
  }
}

export async function deleteWorkoutLogEntry(logId: string): Promise<void> {
  try {
    assertQuotaAvailable(OperationType.DELETE, `workoutLogs/${logId}`);
    await deleteDoc(doc(db, 'workoutLogs', logId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `workoutLogs/${logId}`);
  }
}

export function subscribeActivities(
  uid: string,
  role: UserRole,
  onUpdate: (activities: ActivityEvent[]) => void
): Unsubscribe {
  const q = role === 'admin'
    ? query(collection(db, 'activities'), limit(100))
    : query(
        collection(db, 'activities'),
        where(role === 'trainer' ? 'trainerId' : 'athleteId', '==', uid),
        limit(100)
      );

  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => mapActivity(d.id, d.data()));
      items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      onUpdate(items);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'activities')
  );
}

export async function createActivityEvent(params: {
  actorId: string;
  trainerId: string;
  athleteId?: string;
  type: ActivityType;
  summary: string;
}): Promise<void> {
  const ref = doc(collection(db, 'activities'));
  const payload: Record<string, unknown> = {
    actorId: params.actorId,
    trainerId: params.trainerId,
    type: params.type,
    summary: sanitizeText(params.summary, 240),
    createdAt: serverTimestamp(),
  };
  if (params.athleteId?.trim()) {
    payload.athleteId = params.athleteId.trim();
  }
  try {
    assertQuotaAvailable(OperationType.CREATE, `activities/${ref.id}`);
    await setDoc(ref, payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `activities/${ref.id}`);
  }
}

export function subscribeConversations(
  uid: string,
  onUpdate: (conversations: Conversation[]) => void
): Unsubscribe {
  let listA: Conversation[] = [];
  let listB: Conversation[] = [];

  const emit = () => {
    const merged = new Map<string, Conversation>();
    for (const c of listA) merged.set(c.id, c);
    for (const c of listB) merged.set(c.id, c);
    const sorted = Array.from(merged.values()).sort((x, y) =>
      y.updatedAt.localeCompare(x.updatedAt)
    );
    onUpdate(sorted);
  };

  const unsubA = onSnapshot(
    query(collection(db, 'conversations'), where('userAId', '==', uid), limit(100)),
    (snap) => {
      listA = snap.docs.map((d) => mapConversation(d.id, d.data()));
      emit();
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'conversations')
  );

  const unsubB = onSnapshot(
    query(collection(db, 'conversations'), where('userBId', '==', uid), limit(100)),
    (snap) => {
      listB = snap.docs.map((d) => mapConversation(d.id, d.data()));
      emit();
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'conversations')
  );

  return () => {
    unsubA();
    unsubB();
  };
}

export function subscribeConversationMessages(
  conversationId: string,
  uid: string,
  role: UserRole,
  onUpdate: (messages: ChatMessage[]) => void
): Unsubscribe {
  if (role === 'admin') {
    const qAdmin = query(
      collection(db, 'conversations', conversationId, 'messages'),
      limit(200)
    );
    return onSnapshot(
      qAdmin,
      (snap) => {
        const items = snap.docs.map((d) => mapMessage(d.id, d.data()));
        items.sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
        onUpdate(items);
      },
      (error) =>
        handleFirestoreError(error, OperationType.LIST, `conversations/${conversationId}/messages`)
    );
  }

  let sent: ChatMessage[] = [];
  let received: ChatMessage[] = [];

  const emit = () => {
    const merged = new Map<string, ChatMessage>();
    for (const m of sent) merged.set(m.id, m);
    for (const m of received) merged.set(m.id, m);
    const sorted = Array.from(merged.values()).sort(
      (a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id)
    );
    onUpdate(sorted);
  };

  const unsubSent = onSnapshot(
    query(
      collection(db, 'conversations', conversationId, 'messages'),
      where('senderId', '==', uid),
      limit(200)
    ),
    (snap) => {
      sent = snap.docs.map((d) => mapMessage(d.id, d.data()));
      emit();
    },
    (error) =>
      handleFirestoreError(error, OperationType.LIST, `conversations/${conversationId}/messages`)
  );

  const unsubReceived = onSnapshot(
    query(
      collection(db, 'conversations', conversationId, 'messages'),
      where('recipientId', '==', uid),
      limit(200)
    ),
    (snap) => {
      received = snap.docs.map((d) => mapMessage(d.id, d.data()));
      emit();
    },
    (error) =>
      handleFirestoreError(error, OperationType.LIST, `conversations/${conversationId}/messages`)
  );

  return () => {
    unsubSent();
    unsubReceived();
  };
}

export async function ensureConversation(
  me: UserProfile,
  peer: { uid: string; displayName: string; role: UserRole }
): Promise<Conversation> {
  const convId = buildConversationId(me.uid, peer.uid);
  const convRef = doc(db, 'conversations', convId);

  let existingSnap;
  try {
    existingSnap = await getDoc(convRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `conversations/${convId}`);
  }

  if (existingSnap.exists()) {
    return mapConversation(existingSnap.id, existingSnap.data());
  }

  const isMeA = me.uid < peer.uid;
  const myName =
    sanitizeText(me.displayName || me.username || 'FormWerk Nutzer', 80) || 'FormWerk Nutzer';
  const peerName = sanitizeText(peer.displayName || 'FormWerk Nutzer', 80) || 'FormWerk Nutzer';
  const payload = {
    userAId: isMeA ? me.uid : peer.uid,
    userBId: isMeA ? peer.uid : me.uid,
    userAName: isMeA ? myName : peerName,
    userBName: isMeA ? peerName : myName,
    userARole: isMeA ? me.role : peer.role,
    userBRole: isMeA ? peer.role : me.role,
    unreadForA: 0,
    unreadForB: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    assertQuotaAvailable(OperationType.CREATE, `conversations/${convId}`);
    await setDoc(convRef, payload);
    const createdSnap = await getDoc(convRef);
    return mapConversation(convId, createdSnap.data() ?? payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `conversations/${convId}`);
  }
}

const MAX_FIRESTORE_MEDIA_CHUNKS = 100;
const IMAGE_COMPRESSION_THRESHOLD_BYTES = 350 * 1024;
const IMAGE_MAX_DIMENSION_PX = 1600;
const chatAttachmentUrlCache = new Map<string, Promise<string>>();

async function optimizeImageFileForQuota(
  file: File,
  safeFileName: string,
  mimeType: string
): Promise<{ file: File; safeFileName: string; mimeType: string; sizeBytes: number }> {
  if (
    file.size <= IMAGE_COMPRESSION_THRESHOLD_BYTES ||
    typeof document === 'undefined' ||
    typeof createImageBitmap !== 'function'
  ) {
    return { file, safeFileName, mimeType, sizeBytes: file.size };
  }

  let bitmap: ImageBitmap | null = null;
  try {
    bitmap = await createImageBitmap(file);
    const scale = Math.min(1, IMAGE_MAX_DIMENSION_PX / Math.max(bitmap.width, bitmap.height));
    const targetW = Math.max(1, Math.round(bitmap.width * scale));
    const targetH = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return { file, safeFileName, mimeType, sizeBytes: file.size };
    }
    ctx.drawImage(bitmap, 0, 0, targetW, targetH);

    const outputMime = mimeType === 'image/png' ? 'image/webp' : mimeType;
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, outputMime, 0.82)
    );
    if (!blob || blob.size <= 0 || blob.size >= file.size) {
      return { file, safeFileName, mimeType, sizeBytes: file.size };
    }

    const nextExt = outputMime === 'image/webp' ? '.webp' : '.jpg';
    const dotIdx = safeFileName.lastIndexOf('.');
    const baseName = dotIdx > 0 ? safeFileName.slice(0, dotIdx) : safeFileName;
    const optimizedName = `${baseName}${nextExt}`.slice(0, 140);
    const optimizedFile = new File([blob], optimizedName, { type: outputMime });
    return {
      file: optimizedFile,
      safeFileName: optimizedName,
      mimeType: outputMime,
      sizeBytes: optimizedFile.size,
    };
  } catch {
    return { file, safeFileName, mimeType, sizeBytes: file.size };
  } finally {
    bitmap?.close();
  }
}

let apiChatMediaEndpointAvailable: boolean | null = null;

async function uploadChatAttachmentToFirestoreChunks(params: {
  conversationId: string;
  senderId: string;
  recipientId: string;
  kind: ChatAttachmentKind;
  fileName: string;
  mimeType: string;
  bytes: Uint8Array;
  onProgress?: (pct: number) => void;
}): Promise<ChatAttachment> {
  const chunks = splitBytesIntoBase64Chunks(params.bytes, CHAT_MEDIA_CHUNK_BYTES);
  if (chunks.length === 0) {
    throw new Error('Invalid chat attachment (empty).');
  }
  if (chunks.length > MAX_FIRESTORE_MEDIA_CHUNKS) {
    throw new Error('Invalid chat attachment (too_large).');
  }

  const mediaId = buildChatMediaId();
  const totalChunks = chunks.length;
  const cleanFileName = params.fileName.slice(0, 140);
  const batchSize = 4;

  params.onProgress?.(10);

  try {
    for (let start = 0; start < totalChunks; start += batchSize) {
      const end = Math.min(totalChunks, start + batchSize);
      const writes: Promise<void>[] = [];
      for (let idx = start; idx < end; idx += 1) {
        const chunkId = `${mediaId}_${idx}`;
        const chunkRef = doc(db, 'conversations', params.conversationId, 'mediaChunks', chunkId);
        assertQuotaAvailable(
          OperationType.CREATE,
          `conversations/${params.conversationId}/mediaChunks/${chunkId}`
        );
        writes.push(
          setDoc(chunkRef, {
            mediaId,
            conversationId: params.conversationId,
            senderId: params.senderId,
            recipientId: params.recipientId,
            chunkIndex: idx,
            totalChunks,
            mimeType: params.mimeType,
            data: chunks[idx],
            createdAt: serverTimestamp(),
          })
        );
      }
      await Promise.all(writes);
      const pct = Math.min(99, Math.max(15, Math.round((end / totalChunks) * 99)));
      params.onProgress?.(pct);
    }
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.CREATE,
      `conversations/${params.conversationId}/mediaChunks/${mediaId}_0`
    );
  }

  params.onProgress?.(100);
  return {
    kind: params.kind,
    mediaId,
    chunkCount: totalChunks,
    fileName: cleanFileName,
    mimeType: params.mimeType,
    sizeBytes: params.bytes.byteLength,
  };
}

export async function uploadChatAttachment(params: {
  conversationId: string;
  senderId: string;
  recipientId: string;
  file: File;
  expectedKind?: ChatAttachmentKind;
  onProgress?: (pct: number) => void;
}): Promise<ChatAttachment> {
  const validation = validateChatMediaFile(params.file, params.expectedKind);
  if (!validation.ok) {
    throw new Error(`Invalid chat attachment (${validation.errorCode}).`);
  }

  const currentUser = auth.currentUser;
  const idToken = currentUser ? await currentUser.getIdToken() : '';
  if (!idToken) {
    throw new Error('Authentication required to upload chat attachments.');
  }

  let effectiveFile = params.file;
  let effectiveName = validation.safeFileName;
  let effectiveMime = validation.mimeType;

  if (validation.kind === 'image') {
    const optimized = await optimizeImageFileForQuota(
      params.file,
      validation.safeFileName,
      validation.mimeType
    );
    effectiveFile = optimized.file;
    effectiveName = optimized.safeFileName;
    effectiveMime = optimized.mimeType;
  }

  const payloadBuffer = await effectiveFile.arrayBuffer();
  const payloadBytes = new Uint8Array(payloadBuffer);

  if (apiChatMediaEndpointAvailable === false) {
    return uploadChatAttachmentToFirestoreChunks({
      conversationId: params.conversationId,
      senderId: params.senderId,
      recipientId: params.recipientId,
      kind: validation.kind,
      fileName: effectiveName,
      mimeType: effectiveMime,
      bytes: payloadBytes,
      onProgress: params.onProgress,
    });
  }

  const fallbackToChunks = () => {
    apiChatMediaEndpointAvailable = false;
    return uploadChatAttachmentToFirestoreChunks({
      conversationId: params.conversationId,
      senderId: params.senderId,
      recipientId: params.recipientId,
      kind: validation.kind,
      fileName: effectiveName,
      mimeType: effectiveMime,
      bytes: payloadBytes,
      onProgress: params.onProgress,
    });
  };

  return await new Promise<ChatAttachment>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `/api/chat-media/${encodeURIComponent(params.conversationId)}`, true);
    xhr.setRequestHeader('Authorization', `Bearer ${idToken}`);
    xhr.setRequestHeader('Content-Type', effectiveMime);
    xhr.setRequestHeader('X-File-Name', encodeURIComponent(effectiveName));
    xhr.setRequestHeader('X-Attachment-Kind', validation.kind);

    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable && evt.total > 0 && params.onProgress) {
        const pct = Math.min(99, Math.max(5, Math.round((evt.loaded / evt.total) * 99)));
        params.onProgress(pct);
      }
    };

    xhr.onload = () => {
      const responseText = xhr.responseText || '';
      const contentTypeHeader = xhr.getResponseHeader('content-type') || '';

      if (shouldFallbackToFirestoreMediaChunks(xhr.status, contentTypeHeader, responseText)) {
        void fallbackToChunks().then(resolve, reject);
        return;
      }

      let parsed: { attachment?: ChatAttachment; code?: string; error?: string } | null = null;
      try {
        parsed = JSON.parse(responseText || '{}') as {
          attachment?: ChatAttachment;
          code?: string;
          error?: string;
        };
      } catch {
        parsed = null;
      }

      if (xhr.status >= 200 && xhr.status < 300 && parsed?.attachment) {
        apiChatMediaEndpointAvailable = true;
        params.onProgress?.(100);
        resolve(parsed.attachment);
        return;
      }

      if (xhr.status === 413 || parsed?.code === 'TOO_LARGE') {
        reject(new Error('Invalid chat attachment (too_large).'));
        return;
      }
      if (parsed?.code === 'INVALID_TYPE' || parsed?.code === 'UNSAFE_FILE_NAME') {
        reject(new Error('Invalid chat attachment (invalid_type).'));
        return;
      }

      reject(new Error(parsed?.error || `Chat attachment upload failed (${xhr.status}).`));
    };

    xhr.onerror = () => {
      void fallbackToChunks().then(resolve, reject);
    };

    xhr.onabort = () => {
      reject(new Error('Chat attachment upload was canceled.'));
    };

    xhr.send(payloadBuffer);
  });
}

export async function loadChatAttachmentUrl(
  conversationId: string,
  attachment: ChatAttachment
): Promise<string> {
  if (attachment.url && isDirectAttachmentUrl(attachment.url)) {
    return attachment.url;
  }

  if (attachment.url && isValidChatMediaApiUrl(attachment.url)) {
    const mediaUrl = attachment.url;
    const cacheKey = `${conversationId}:${mediaUrl}`;
    const cached = chatAttachmentUrlCache.get(cacheKey);
    if (cached) {
      return cached;
    }

    const loaderPromise = (async () => {
      const idToken = auth.currentUser ? await auth.currentUser.getIdToken() : '';
      if (!idToken) {
        throw new Error('Authentication required to load attachment.');
      }
      const res = await fetch(mediaUrl, {
        headers: {
          Authorization: `Bearer ${idToken}`,
        },
      });
      if (!res.ok) {
        throw new Error(`Failed to load attachment (${res.status}).`);
      }
      const blob = await res.blob();
      return URL.createObjectURL(blob);
    })();

    chatAttachmentUrlCache.set(cacheKey, loaderPromise);
    try {
      return await loaderPromise;
    } catch (err) {
      chatAttachmentUrlCache.delete(cacheKey);
      throw err;
    }
  }

  const mediaId = attachment.mediaId;
  const chunkCount = attachment.chunkCount ?? 0;
  if (!mediaId || !Number.isInteger(chunkCount) || chunkCount < 1 || chunkCount > MAX_FIRESTORE_MEDIA_CHUNKS) {
    throw new Error('Missing attachment source.');
  }

  const cacheKey = `${conversationId}:${mediaId}`;
  const cached = chatAttachmentUrlCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  const loaderPromise = (async () => {
    const base64Parts: string[] = new Array(chunkCount);
    const batchSize = 6;
    for (let start = 0; start < chunkCount; start += batchSize) {
      const end = Math.min(chunkCount, start + batchSize);
      const reads: Promise<void>[] = [];
      for (let idx = start; idx < end; idx += 1) {
        const chunkId = `${mediaId}_${idx}`;
        reads.push(
          getDoc(doc(db, 'conversations', conversationId, 'mediaChunks', chunkId)).then((snap) => {
            if (!snap.exists()) {
              throw new Error(`Missing media chunk ${chunkId}`);
            }
            const chunkData = snap.data()?.data;
            if (typeof chunkData !== 'string' || !chunkData) {
              throw new Error(`Invalid media chunk ${chunkId}`);
            }
            base64Parts[idx] = chunkData;
          })
        );
      }
      await Promise.all(reads);
    }

    const bytes = reassembleBase64Chunks(base64Parts);
    const blob = new Blob([bytes as BlobPart], { type: attachment.mimeType });
    return URL.createObjectURL(blob);
  })();

  chatAttachmentUrlCache.set(cacheKey, loaderPromise);
  try {
    return await loaderPromise;
  } catch (err) {
    chatAttachmentUrlCache.delete(cacheKey);
    throw err;
  }
}

export async function sendConversationMessage(
  conversation: Conversation,
  sender: UserProfile,
  text: string,
  attachment?: ChatAttachment
): Promise<void> {
  const cleanText = sanitizeText(text, BLUEPRINT_LIMITS.MESSAGE_MAX);
  if (!cleanText && !attachment) return;

  const isSenderA = conversation.userAId === sender.uid;
  const recipientId = isSenderA ? conversation.userBId : conversation.userAId;
  const msgRef = doc(collection(db, 'conversations', conversation.id, 'messages'));
  const senderName =
    sanitizeText(sender.displayName || sender.username || 'FormWerk Nutzer', 80) ||
    'FormWerk Nutzer';

  const lastMessagePreview = cleanText
    ? cleanText.slice(0, 400)
    : attachment
      ? formatAttachmentPreviewLabel(attachment.kind, attachment.fileName, sender.language)
      : '';

  const payload: Record<string, unknown> = {
    conversationId: conversation.id,
    senderId: sender.uid,
    recipientId,
    senderName,
    text: cleanText,
    createdAt: serverTimestamp(),
  };
  if (attachment) {
    payload.attachment = {
      kind: attachment.kind,
      fileName: attachment.fileName.slice(0, 140),
      mimeType: attachment.mimeType,
      sizeBytes: Math.round(attachment.sizeBytes),
      ...(attachment.mediaId ? { mediaId: attachment.mediaId } : {}),
      ...(attachment.chunkCount ? { chunkCount: attachment.chunkCount } : {}),
      ...(attachment.url ? { url: attachment.url } : {}),
      ...(attachment.storagePath ? { storagePath: attachment.storagePath } : {}),
    };
  }

  try {
    assertQuotaAvailable(OperationType.CREATE, `conversations/${conversation.id}/messages/${msgRef.id}`);
    await setDoc(msgRef, payload);

    await updateDoc(doc(db, 'conversations', conversation.id), {
      lastMessage: lastMessagePreview,
      lastSenderId: sender.uid,
      unreadForA: isSenderA ? conversation.unreadForA : conversation.unreadForA + 1,
      unreadForB: isSenderA ? conversation.unreadForB + 1 : conversation.unreadForB,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.CREATE,
      `conversations/${conversation.id}/messages/${msgRef.id}`
    );
  }
}

export async function deleteConversationMessage(params: {
  conversation: Conversation;
  message: ChatMessage;
  currentUid: string;
  mode: 'everyone' | 'me';
  language: AppLanguage;
  isLatestMessage: boolean;
}): Promise<void> {
  const { conversation, message, currentUid, mode, language, isLatestMessage } = params;
  const msgRef = doc(db, 'conversations', conversation.id, 'messages', message.id);

  try {
    assertQuotaAvailable(
      OperationType.UPDATE,
      `conversations/${conversation.id}/messages/${message.id}`
    );
    if (mode === 'everyone') {
      if (message.senderId !== currentUid || message.deletedForEveryone) {
        throw new Error('Cannot delete this message for everyone.');
      }
      await updateDoc(msgRef, {
        text: '',
        attachment: deleteField(),
        deletedForEveryone: true,
        deletedAt: serverTimestamp(),
      });
      if (message.attachment?.url && isValidChatMediaApiUrl(message.attachment.url)) {
        const targetUrl = message.attachment.url;
        void auth.currentUser
          ?.getIdToken()
          .then((token) =>
            token
              ? fetch(targetUrl, {
                  method: 'DELETE',
                  headers: { Authorization: `Bearer ${token}` },
                })
              : undefined
          )
          .catch(() => {});
      }
      if (isLatestMessage) {
        await updateDoc(doc(db, 'conversations', conversation.id), {
          lastMessage: formatDeletedMessagePreview(language),
          updatedAt: serverTimestamp(),
        });
      }
      return;
    }

    await updateDoc(msgRef, {
      deletedForUsers: arrayUnion(currentUid),
    });
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.UPDATE,
      `conversations/${conversation.id}/messages/${message.id}`
    );
  }
}

export async function markConversationAsRead(
  conversation: Conversation,
  currentUid: string
): Promise<void> {
  if (isQuotaExceededActive()) return;
  const isA = conversation.userAId === currentUid;
  if ((isA && conversation.unreadForA === 0) || (!isA && conversation.unreadForB === 0)) {
    return;
  }
  try {
    await updateDoc(doc(db, 'conversations', conversation.id), {
      unreadForA: isA ? 0 : conversation.unreadForA,
      unreadForB: isA ? conversation.unreadForB : 0,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    if (markQuotaExceededIfApplicable(err)) {
      return;
    }
    handleFirestoreError(err, OperationType.UPDATE, `conversations/${conversation.id}`);
  }
}

export function subscribeAllUsersForAdmin(
  onUpdate: (users: UserProfile[]) => void
): Unsubscribe {
  return onSnapshot(
    query(collection(db, 'users'), limit(250)),
    (snap) => {
      onUpdate(snap.docs.map((d) => mapUserProfile(d.id, d.data())));
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'users')
  );
}

export async function adminUpdateAccount(
  targetUid: string,
  updates: { role?: UserRole; status?: AccountStatus; displayName?: string }
): Promise<void> {
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  const dirPayload: Record<string, unknown> = { updatedAt: serverTimestamp() };

  if (updates.role) {
    payload.role = updates.role;
    dirPayload.role = updates.role;
  }
  if (updates.status) {
    payload.status = updates.status;
    dirPayload.status = updates.status;
  }
  if (updates.displayName) {
    const clean = sanitizeText(updates.displayName, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX);
    payload.displayName = clean;
    dirPayload.displayName = clean;
  }

  try {
    assertQuotaAvailable(OperationType.UPDATE, `users/${targetUid}`);
    await updateDoc(doc(db, 'users', targetUid), payload);
    await updateDoc(doc(db, 'userDirectory', targetUid), dirPayload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${targetUid}`);
  }
}

export async function adminDeleteAccount(targetUid: string): Promise<void> {
  try {
    assertQuotaAvailable(OperationType.DELETE, `users/${targetUid}`);
    await deleteDoc(doc(db, 'users', targetUid));
    await deleteDoc(doc(db, 'userDirectory', targetUid));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `users/${targetUid}`);
  }
}

export function subscribeNotifications(
  uid: string,
  onUpdate: (notifications: AppNotification[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'notifications'),
    where('recipientId', '==', uid),
    limit(100)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => mapNotification(d.id, d.data()));
      items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      onUpdate(items);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'notifications')
  );
}

export async function createNotificationRecord(params: {
  recipientId: string;
  senderId: string;
  senderName: string;
  type: NotificationType;
  title: string;
  body: string;
  targetView: NotificationTargetView;
  referenceId?: string;
}): Promise<void> {
  if (!params.recipientId.trim() || params.recipientId === params.senderId) {
    return;
  }
  const ref = doc(collection(db, 'notifications'));
  const payload: Record<string, unknown> = {
    recipientId: params.recipientId.trim(),
    senderId: params.senderId.trim(),
    senderName: sanitizeText(params.senderName, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX) || 'FormWerk',
    type: params.type,
    title: sanitizeText(params.title, 120),
    body: sanitizeText(params.body, 300),
    targetView: params.targetView,
    read: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (params.referenceId?.trim()) {
    payload.referenceId = sanitizeText(params.referenceId, 128);
  }
  try {
    assertQuotaAvailable(OperationType.CREATE, `notifications/${ref.id}`);
    await setDoc(ref, payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `notifications/${ref.id}`);
  }
}

export async function markNotificationAsRead(notificationId: string): Promise<void> {
  if (isQuotaExceededActive()) return;
  try {
    await updateDoc(doc(db, 'notifications', notificationId), {
      read: true,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    if (markQuotaExceededIfApplicable(err)) return;
    handleFirestoreError(err, OperationType.UPDATE, `notifications/${notificationId}`);
  }
}

export async function markAllNotificationsAsRead(notifications: AppNotification[]): Promise<void> {
  const unread = notifications.filter((n) => !n.read);
  for (const n of unread) {
    if (isQuotaExceededActive()) break;
    await markNotificationAsRead(n.id);
  }
}

export function subscribeCustomExercises(
  onUpdate: (exercises: LibraryExercise[]) => void
): Unsubscribe {
  const q = query(collection(db, 'exercises'), limit(200));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => mapLibraryExercise(d.id, d.data()));
      items.sort((a, b) => a.name.localeCompare(b.name, 'de'));
      onUpdate(items);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'exercises')
  );
}

export async function createCustomLibraryExercise(params: {
  name: string;
  muscleGroup: string;
  equipment: string;
  difficulty: ExerciseDifficulty;
  description: string;
  instructions: string[];
  videoUrl: string;
  defaultSets: number;
  defaultReps: string;
  defaultRestSec: number;
  createdBy: string;
}): Promise<void> {
  const ref = doc(collection(db, 'exercises'));
  const cleanSteps = params.instructions
    .map((s) => sanitizeText(s, 240))
    .filter((s) => s.length > 0)
    .slice(0, 10);

  const safeVideo = isValidHttpsUrl(params.videoUrl)
    ? params.videoUrl.trim()
    : `https://www.youtube.com/results?search_query=${encodeURIComponent(params.name + ' Technik Tutorial')}`;

  const payload = {
    name: sanitizeText(params.name, BLUEPRINT_LIMITS.EXERCISE_NAME_MAX),
    muscleGroup: sanitizeText(params.muscleGroup, BLUEPRINT_LIMITS.MUSCLE_GROUP_MAX),
    equipment: sanitizeText(params.equipment, 60),
    difficulty: params.difficulty,
    description: sanitizeText(params.description, 600),
    instructions: cleanSteps.length > 0 ? cleanSteps : ['Kontrolliert über vollen Bewegungsradius ausführen.'],
    videoUrl: safeVideo.slice(0, 300),
    defaultSets: Math.min(20, Math.max(1, Math.round(params.defaultSets || 3))),
    defaultReps: sanitizeText(params.defaultReps, 20) || '10',
    defaultRestSec: Math.min(600, Math.max(10, Math.round(params.defaultRestSec || 90))),
    createdBy: params.createdBy,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    assertQuotaAvailable(OperationType.CREATE, `exercises/${ref.id}`);
    await setDoc(ref, payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `exercises/${ref.id}`);
  }
}

export async function deleteCustomLibraryExercise(exerciseId: string): Promise<void> {
  try {
    assertQuotaAvailable(OperationType.DELETE, `exercises/${exerciseId}`);
    await deleteDoc(doc(db, 'exercises', exerciseId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `exercises/${exerciseId}`);
  }
}

function mapNutritionLog(id: string, data: Record<string, unknown>): NutritionLog {
  return {
    id,
    athleteId: String(data.athleteId ?? ''),
    trainerId: typeof data.trainerId === 'string' ? data.trainerId : undefined,
    loggedDate: String(data.loggedDate ?? ''),
    mealType: (data.mealType as MealCategory) ?? 'lunch',
    foodName: String(data.foodName ?? ''),
    calories: Number(data.calories ?? 0),
    proteinG: Number(data.proteinG ?? 0),
    carbsG: Number(data.carbsG ?? 0),
    fatG: Number(data.fatG ?? 0),
    notes: typeof data.notes === 'string' ? data.notes : undefined,
    createdAt: tsToIso(data.createdAt),
    updatedAt: tsToIso(data.updatedAt),
  };
}

function mapNutritionTarget(id: string, data: Record<string, unknown>): NutritionTarget {
  return {
    athleteId: String(data.athleteId ?? id),
    trainerId: typeof data.trainerId === 'string' ? data.trainerId : undefined,
    dailyCalories: Number(data.dailyCalories ?? 2150),
    trainingDayBonusCalories: Number(data.trainingDayBonusCalories ?? 300),
    proteinG: Number(data.proteinG ?? 155),
    carbsG: Number(data.carbsG ?? 235),
    fatG: Number(data.fatG ?? 65),
    waterTargetMl:
      typeof data.waterTargetMl === 'number' ? Number(data.waterTargetMl) : undefined,
    updatedBy: String(data.updatedBy ?? id),
    createdAt: tsToIso(data.createdAt),
    updatedAt: tsToIso(data.updatedAt),
  };
}

export function subscribeNutritionLogs(
  uid: string,
  role: UserRole,
  onUpdate: (logs: NutritionLog[]) => void
): Unsubscribe {
  const q =
    role === 'admin'
      ? query(collection(db, 'nutritionLogs'), limit(300))
      : query(
          collection(db, 'nutritionLogs'),
          where(role === 'trainer' ? 'trainerId' : 'athleteId', '==', uid),
          limit(300)
        );

  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => mapNutritionLog(d.id, d.data()));
      items.sort((a, b) => {
        const dateDiff = b.loggedDate.localeCompare(a.loggedDate);
        return dateDiff !== 0 ? dateDiff : b.createdAt.localeCompare(a.createdAt);
      });
      onUpdate(items);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'nutritionLogs')
  );
}

export async function createNutritionLogEntry(params: {
  athleteId: string;
  trainerId?: string;
  loggedDate: string;
  mealType: MealCategory;
  foodName: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  notes?: string;
}): Promise<void> {
  const ref = doc(collection(db, 'nutritionLogs'));
  const payload: Record<string, unknown> = {
    athleteId: params.athleteId,
    loggedDate: params.loggedDate,
    mealType: params.mealType,
    foodName: sanitizeText(params.foodName, NUTRITION_LIMITS.FOOD_NAME_MAX),
    calories: Math.min(NUTRITION_LIMITS.MAX_CALORIES, Math.max(0, Math.round(params.calories))),
    proteinG: Math.min(NUTRITION_LIMITS.MAX_PROTEIN_G, Math.max(0, Math.round(params.proteinG * 10) / 10)),
    carbsG: Math.min(NUTRITION_LIMITS.MAX_CARBS_G, Math.max(0, Math.round(params.carbsG * 10) / 10)),
    fatG: Math.min(NUTRITION_LIMITS.MAX_FAT_G, Math.max(0, Math.round(params.fatG * 10) / 10)),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (params.trainerId?.trim()) {
    payload.trainerId = params.trainerId.trim();
  }
  if (params.notes?.trim()) {
    payload.notes = sanitizeText(params.notes, NUTRITION_LIMITS.NOTES_MAX);
  }
  try {
    assertQuotaAvailable(OperationType.CREATE, `nutritionLogs/${ref.id}`);
    await setDoc(ref, payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `nutritionLogs/${ref.id}`);
  }
}

export async function deleteNutritionLogEntry(logId: string): Promise<void> {
  try {
    assertQuotaAvailable(OperationType.DELETE, `nutritionLogs/${logId}`);
    await deleteDoc(doc(db, 'nutritionLogs', logId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `nutritionLogs/${logId}`);
  }
}

export function subscribeNutritionTargets(
  uid: string,
  role: UserRole,
  onUpdate: (targets: NutritionTarget[]) => void
): Unsubscribe {
  const q =
    role === 'admin'
      ? query(collection(db, 'nutritionTargets'), limit(150))
      : query(
          collection(db, 'nutritionTargets'),
          where(role === 'trainer' ? 'trainerId' : 'athleteId', '==', uid),
          limit(150)
        );

  return onSnapshot(
    q,
    (snap) => {
      onUpdate(snap.docs.map((d) => mapNutritionTarget(d.id, d.data())));
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'nutritionTargets')
  );
}

export async function upsertNutritionTarget(params: {
  athleteId: string;
  trainerId?: string;
  dailyCalories: number;
  trainingDayBonusCalories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  waterTargetMl?: number;
  updatedBy: string;
}): Promise<void> {
  const targetRef = doc(db, 'nutritionTargets', params.athleteId);
  const path = `nutritionTargets/${params.athleteId}`;
  const cleanCalories = Math.min(
    NUTRITION_LIMITS.TARGET_CALORIES_MAX,
    Math.max(NUTRITION_LIMITS.TARGET_CALORIES_MIN, Math.round(params.dailyCalories))
  );
  const cleanBonus = Math.min(
    NUTRITION_LIMITS.TRAINING_BONUS_MAX,
    Math.max(0, Math.round(params.trainingDayBonusCalories))
  );
  const cleanProtein = Math.min(NUTRITION_LIMITS.MAX_PROTEIN_G, Math.max(0, Math.round(params.proteinG)));
  const cleanCarbs = Math.min(NUTRITION_LIMITS.MAX_CARBS_G, Math.max(0, Math.round(params.carbsG)));
  const cleanFat = Math.min(NUTRITION_LIMITS.MAX_FAT_G, Math.max(0, Math.round(params.fatG)));
  const cleanWaterTargetMl =
    params.waterTargetMl !== undefined && Number.isFinite(params.waterTargetMl)
      ? Math.min(WATER_LIMITS.TARGET_MAX_ML, Math.max(WATER_LIMITS.TARGET_MIN_ML, Math.round(params.waterTargetMl)))
      : undefined;

  try {
    assertQuotaAvailable(OperationType.WRITE, path);
    const snap = await getDoc(targetRef);
    if (!snap.exists()) {
      const payload: Record<string, unknown> = {
        athleteId: params.athleteId,
        dailyCalories: cleanCalories,
        trainingDayBonusCalories: cleanBonus,
        proteinG: cleanProtein,
        carbsG: cleanCarbs,
        fatG: cleanFat,
        updatedBy: params.updatedBy,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (cleanWaterTargetMl !== undefined) {
        payload.waterTargetMl = cleanWaterTargetMl;
      }
      if (params.trainerId?.trim()) {
        payload.trainerId = params.trainerId.trim();
      }
      await setDoc(targetRef, payload);
    } else {
      const updatePayload: Record<string, unknown> = {
        dailyCalories: cleanCalories,
        trainingDayBonusCalories: cleanBonus,
        proteinG: cleanProtein,
        carbsG: cleanCarbs,
        fatG: cleanFat,
        updatedBy: params.updatedBy,
        updatedAt: serverTimestamp(),
      };
      if (cleanWaterTargetMl !== undefined) {
        updatePayload.waterTargetMl = cleanWaterTargetMl;
      }
      if (params.trainerId?.trim() && !snap.data()?.trainerId) {
        updatePayload.trainerId = params.trainerId.trim();
      }
      await updateDoc(targetRef, updatePayload);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

function mapWaterLog(id: string, data: Record<string, unknown>): WaterIntakeLog {
  return {
    id,
    athleteId: String(data.athleteId ?? ''),
    trainerId: typeof data.trainerId === 'string' ? data.trainerId : undefined,
    loggedDate: String(data.loggedDate ?? ''),
    amountMl: Number(data.amountMl ?? 0),
    note: typeof data.note === 'string' ? data.note : undefined,
    createdAt: tsToIso(data.createdAt),
    updatedAt: tsToIso(data.updatedAt),
  };
}

export function subscribeWaterLogs(
  uid: string,
  role: UserRole,
  onUpdate: (logs: WaterIntakeLog[]) => void
): Unsubscribe {
  const q =
    role === 'admin'
      ? query(collection(db, 'waterLogs'), limit(350))
      : query(
          collection(db, 'waterLogs'),
          where(role === 'trainer' ? 'trainerId' : 'athleteId', '==', uid),
          limit(350)
        );

  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => mapWaterLog(d.id, d.data()));
      items.sort((a, b) => {
        const dateDiff = b.loggedDate.localeCompare(a.loggedDate);
        return dateDiff !== 0 ? dateDiff : b.createdAt.localeCompare(a.createdAt);
      });
      onUpdate(items);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'waterLogs')
  );
}

export async function createWaterLogEntry(params: {
  athleteId: string;
  trainerId?: string;
  loggedDate: string;
  amountMl: number;
  note?: string;
}): Promise<void> {
  const ref = doc(collection(db, 'waterLogs'));
  const payload: Record<string, unknown> = {
    athleteId: params.athleteId,
    loggedDate: params.loggedDate,
    amountMl: Math.min(
      WATER_LIMITS.MAX_ENTRY_ML,
      Math.max(WATER_LIMITS.MIN_ENTRY_ML, Math.round(params.amountMl))
    ),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (params.trainerId?.trim()) {
    payload.trainerId = params.trainerId.trim();
  }
  if (params.note?.trim()) {
    payload.note = sanitizeText(params.note, WATER_LIMITS.NOTE_MAX);
  }
  try {
    assertQuotaAvailable(OperationType.CREATE, `waterLogs/${ref.id}`);
    await setDoc(ref, payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `waterLogs/${ref.id}`);
  }
}

export async function deleteWaterLogEntry(logId: string): Promise<void> {
  try {
    assertQuotaAvailable(OperationType.DELETE, `waterLogs/${logId}`);
    await deleteDoc(doc(db, 'waterLogs', logId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `waterLogs/${logId}`);
  }
}

function mapBodyMetricLog(id: string, data: Record<string, unknown>): BodyMetricLog {
  return {
    id,
    athleteId: String(data.athleteId ?? ''),
    trainerId: typeof data.trainerId === 'string' ? data.trainerId : undefined,
    loggedDate: String(data.loggedDate ?? ''),
    weightKg: Number(data.weightKg ?? 0),
    bodyFatPct: Number(data.bodyFatPct ?? 0),
    note: typeof data.note === 'string' ? data.note : undefined,
    createdAt: tsToIso(data.createdAt),
    updatedAt: tsToIso(data.updatedAt),
  };
}

export function subscribeBodyMetrics(
  uid: string,
  role: UserRole,
  onUpdate: (logs: BodyMetricLog[]) => void
): Unsubscribe {
  const q =
    role === 'admin'
      ? query(collection(db, 'bodyMetrics'), limit(350))
      : query(
          collection(db, 'bodyMetrics'),
          where(role === 'trainer' ? 'trainerId' : 'athleteId', '==', uid),
          limit(350)
        );

  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => mapBodyMetricLog(d.id, d.data()));
      items.sort((a, b) => {
        const dateDiff = b.loggedDate.localeCompare(a.loggedDate);
        return dateDiff !== 0 ? dateDiff : b.createdAt.localeCompare(a.createdAt);
      });
      onUpdate(items);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'bodyMetrics')
  );
}

export async function createBodyMetricEntry(params: {
  athleteId: string;
  trainerId?: string;
  loggedDate: string;
  weightKg: number;
  bodyFatPct: number;
  note?: string;
}): Promise<void> {
  const ref = doc(collection(db, 'bodyMetrics'));
  const cleanWeight = Math.min(
    BODY_METRIC_LIMITS.MAX_WEIGHT_KG,
    Math.max(BODY_METRIC_LIMITS.MIN_WEIGHT_KG, Math.round(params.weightKg * 10) / 10)
  );
  const cleanBodyFat = Math.min(
    BODY_METRIC_LIMITS.MAX_BODY_FAT_PCT,
    Math.max(BODY_METRIC_LIMITS.MIN_BODY_FAT_PCT, Math.round(params.bodyFatPct * 10) / 10)
  );
  const payload: Record<string, unknown> = {
    athleteId: params.athleteId,
    loggedDate: params.loggedDate,
    weightKg: cleanWeight,
    bodyFatPct: cleanBodyFat,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (params.trainerId?.trim()) {
    payload.trainerId = params.trainerId.trim();
  }
  if (params.note?.trim()) {
    payload.note = sanitizeText(params.note, BODY_METRIC_LIMITS.NOTE_MAX);
  }
  try {
    assertQuotaAvailable(OperationType.CREATE, `bodyMetrics/${ref.id}`);
    await setDoc(ref, payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `bodyMetrics/${ref.id}`);
  }
}

export async function deleteBodyMetricEntry(logId: string): Promise<void> {
  try {
    assertQuotaAvailable(OperationType.DELETE, `bodyMetrics/${logId}`);
    await deleteDoc(doc(db, 'bodyMetrics', logId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `bodyMetrics/${logId}`);
  }
}

export function subscribeTrainingSessions(
  uid: string,
  role: UserRole,
  onUpdate: (sessions: TrainingSession[]) => void
): Unsubscribe {
  const q =
    role === 'admin'
      ? query(collection(db, 'trainingSessions'), limit(200))
      : query(collection(db, 'trainingSessions'), where('userId', '==', uid), limit(200));

  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => mapTrainingSession(d.id, d.data()));
      items.sort((a, b) => {
        const dateDiff = b.sessionDate.localeCompare(a.sessionDate);
        return dateDiff !== 0 ? dateDiff : b.createdAt.localeCompare(a.createdAt);
      });
      onUpdate(items);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'trainingSessions')
  );
}

export async function createTrainingSessionEntry(params: {
  userId: string;
  userName?: string;
  title: string;
  muscleGroup: string;
  sessionDate: string;
  notes?: string;
  exercises: WorkoutExercise[];
}): Promise<string> {
  const ref = doc(collection(db, 'trainingSessions'));
  const cleanExercises = params.exercises
    .slice(0, BLUEPRINT_LIMITS.MAX_EXERCISES)
    .map((ex, i) =>
      normalizeExerciseInput(
        {
          ...ex,
          completed: true,
          actualLoadKg: ex.actualLoadKg ?? ex.loadKg,
          actualReps: ex.actualReps ?? (parseInt(ex.reps, 10) || 10),
        },
        i
      )
    );
  const totalVolumeKg = Math.min(500000, Math.max(0, computeTrainingSessionVolume(cleanExercises)));

  const payload: Record<string, unknown> = {
    userId: params.userId,
    title: sanitizeText(params.title, BLUEPRINT_LIMITS.WORKOUT_TITLE_MAX),
    muscleGroup: sanitizeText(params.muscleGroup, BLUEPRINT_LIMITS.MUSCLE_GROUP_MAX),
    sessionDate: params.sessionDate,
    exercises: cleanExercises,
    totalVolumeKg,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (params.userName?.trim()) {
    payload.userName = sanitizeText(params.userName, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX);
  }
  if (params.notes?.trim()) {
    payload.notes = sanitizeText(params.notes, BLUEPRINT_LIMITS.WORKOUT_DESC_MAX);
  }

  try {
    assertQuotaAvailable(OperationType.CREATE, `trainingSessions/${ref.id}`);
    await setDoc(ref, payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `trainingSessions/${ref.id}`);
  }
  return ref.id;
}

export async function deleteTrainingSessionEntry(sessionId: string): Promise<void> {
  try {
    assertQuotaAvailable(OperationType.DELETE, `trainingSessions/${sessionId}`);
    await deleteDoc(doc(db, 'trainingSessions', sessionId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `trainingSessions/${sessionId}`);
  }
}



