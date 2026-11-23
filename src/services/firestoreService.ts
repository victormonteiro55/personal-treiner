import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { OperationType, db, handleFirestoreError } from '../lib/firebase';
import type {
  AccountStatus,
  ActivityEvent,
  ActivityType,
  AppLanguage,
  AppNotification,
  ChatMessage,
  ClientRosterEntry,
  Conversation,
  ExerciseDifficulty,
  LibraryExercise,
  NotificationTargetView,
  NotificationType,
  UserDirectoryEntry,
  UserProfile,
  UserRole,
  WorkoutExercise,
  WorkoutLog,
  WorkoutPlan,
} from '../types/fitness';
import {
  BLUEPRINT_LIMITS,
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

function mapWorkoutLog(id: string, data: Record<string, unknown>): WorkoutLog {
  return {
    id,
    athleteId: String(data.athleteId ?? ''),
    trainerId: String(data.trainerId ?? ''),
    workoutId: String(data.workoutId ?? ''),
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

function mapMessage(id: string, data: Record<string, unknown>): ChatMessage {
  return {
    id,
    conversationId: String(data.conversationId ?? ''),
    senderId: String(data.senderId ?? ''),
    recipientId: String(data.recipientId ?? ''),
    senderName: String(data.senderName ?? ''),
    text: String(data.text ?? ''),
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
  const ref = doc(collection(db, 'clients'));
  const payload: Record<string, unknown> = {
    trainerId: params.trainerId,
    name: sanitizeText(params.name, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX),
    goal: sanitizeText(params.goal, BLUEPRINT_LIMITS.SPECIALTY_MAX),
    targetSessionsPerWeek: Math.min(14, Math.max(1, Math.round(params.targetSessionsPerWeek))),
    status: 'active',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (params.athleteUid?.trim()) {
    payload.athleteUid = params.athleteUid.trim();
  }
  if (params.notes?.trim()) {
    payload.notes = sanitizeText(params.notes, BLUEPRINT_LIMITS.CLIENT_NOTES_MAX);
  }
  try {
    await setDoc(ref, payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `clients/${ref.id}`);
  }
}

export async function deleteClientRecord(clientId: string): Promise<void> {
  try {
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
    await deleteDoc(doc(db, 'workouts', workoutId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `workouts/${workoutId}`);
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
  trainerId: string;
  workoutId: string;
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
  const payload: Record<string, unknown> = {
    athleteId: params.athleteId,
    trainerId: params.trainerId,
    workoutId: params.workoutId,
    workoutTitle: sanitizeText(params.workoutTitle, BLUEPRINT_LIMITS.WORKOUT_TITLE_MAX),
    exerciseName: sanitizeText(params.exerciseName, BLUEPRINT_LIMITS.EXERCISE_NAME_MAX),
    setsCompleted: Math.max(0, Math.round(params.setsCompleted)),
    repsCompleted: Math.max(0, Math.round(params.repsCompleted)),
    loadKg: Math.max(0, Number(params.loadKg)),
    volumeKg: Math.max(0, Number(params.volumeKg)),
    loggedDate: params.loggedDate,
    createdAt: serverTimestamp(),
  };
  if (params.notes?.trim()) {
    payload.notes = sanitizeText(params.notes, 300);
  }
  try {
    await setDoc(ref, payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `workoutLogs/${ref.id}`);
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
  onUpdate: (messages: ChatMessage[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'conversations', conversationId, 'messages'),
    orderBy('createdAt', 'asc'),
    limit(200)
  );
  return onSnapshot(
    q,
    (snap) => {
      onUpdate(snap.docs.map((d) => mapMessage(d.id, d.data())));
    },
    (error) =>
      handleFirestoreError(error, OperationType.LIST, `conversations/${conversationId}/messages`)
  );
}

export async function ensureConversation(
  me: UserProfile,
  peer: { uid: string; displayName: string; role: UserRole }
): Promise<Conversation> {
  const convId = buildConversationId(me.uid, peer.uid);
  const convRef = doc(db, 'conversations', convId);
  try {
    const snap = await getDoc(convRef);
    if (snap.exists()) {
      return mapConversation(snap.id, snap.data());
    }
    const isMeA = me.uid < peer.uid;
    const payload = {
      userAId: isMeA ? me.uid : peer.uid,
      userBId: isMeA ? peer.uid : me.uid,
      userAName: sanitizeText(isMeA ? me.displayName : peer.displayName, 80),
      userBName: sanitizeText(isMeA ? peer.displayName : me.displayName, 80),
      userARole: isMeA ? me.role : peer.role,
      userBRole: isMeA ? peer.role : me.role,
      unreadForA: 0,
      unreadForB: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(convRef, payload);
    const createdSnap = await getDoc(convRef);
    return mapConversation(convId, createdSnap.data() ?? payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `conversations/${convId}`);
  }
}

export async function sendConversationMessage(
  conversation: Conversation,
  sender: UserProfile,
  text: string
): Promise<void> {
  const cleanText = sanitizeText(text, BLUEPRINT_LIMITS.MESSAGE_MAX);
  if (!cleanText) return;

  const isSenderA = conversation.userAId === sender.uid;
  const recipientId = isSenderA ? conversation.userBId : conversation.userAId;
  const msgRef = doc(collection(db, 'conversations', conversation.id, 'messages'));

  try {
    await setDoc(msgRef, {
      conversationId: conversation.id,
      senderId: sender.uid,
      recipientId,
      senderName: sanitizeText(sender.displayName, 80),
      text: cleanText,
      createdAt: serverTimestamp(),
    });

    await updateDoc(doc(db, 'conversations', conversation.id), {
      lastMessage: cleanText.slice(0, 400),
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

export async function markConversationAsRead(
  conversation: Conversation,
  currentUid: string
): Promise<void> {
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
    await updateDoc(doc(db, 'users', targetUid), payload);
    await updateDoc(doc(db, 'userDirectory', targetUid), dirPayload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${targetUid}`);
  }
}

export async function adminDeleteAccount(targetUid: string): Promise<void> {
  try {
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
    await setDoc(ref, payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `notifications/${ref.id}`);
  }
}

export async function markNotificationAsRead(notificationId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', notificationId), {
      read: true,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `notifications/${notificationId}`);
  }
}

export async function markAllNotificationsAsRead(notifications: AppNotification[]): Promise<void> {
  const unread = notifications.filter((n) => !n.read);
  await Promise.all(unread.map((n) => markNotificationAsRead(n.id)));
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
    await setDoc(ref, payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `exercises/${ref.id}`);
  }
}

export async function deleteCustomLibraryExercise(exerciseId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'exercises', exerciseId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `exercises/${exerciseId}`);
  }
}

