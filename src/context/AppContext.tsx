import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User as FirebaseUser,
} from 'firebase/auth';
import { BUILTIN_EXERCISE_LIBRARY } from '../data/exerciseLibrary';
import {
  PREVIEW_ACTIVITIES,
  PREVIEW_CLIENTS,
  PREVIEW_CONVERSATIONS,
  PREVIEW_DIRECTORY,
  PREVIEW_LOGS,
  PREVIEW_MESSAGES,
  PREVIEW_NOTIFICATIONS,
  PREVIEW_USERS,
  PREVIEW_WORKOUTS,
} from '../data/previewSeed';
import { TRANSLATIONS, type TranslationBundle } from '../i18n/translations';
import { auth } from '../lib/firebase';
import {
  addClientRecord,
  adminDeleteAccount,
  adminUpdateAccount,
  createActivityEvent,
  createCustomLibraryExercise,
  createNotificationRecord,
  createUserProfileAndDirectory,
  createWorkoutLogEntry,
  deleteClientRecord,
  deleteCustomLibraryExercise,
  deleteWorkoutPlan,
  ensureConversation,
  findDirectoryUser,
  getDirectoryUserById,
  getUserProfile,
  markAllNotificationsAsRead,
  markConversationAsRead,
  markNotificationAsRead,
  saveWorkoutPlan,
  sendConversationMessage,
  subscribeActiveDirectory,
  subscribeActivities,
  subscribeAllUsersForAdmin,
  subscribeClients,
  subscribeConversationMessages,
  subscribeConversations,
  subscribeCustomExercises,
  subscribeNotifications,
  subscribeUserProfile,
  subscribeWorkoutLogs,
  subscribeWorkouts,
  updateOwnProfile,
  updateWorkoutProgress,
} from '../services/firestoreService';
import {
  dispatchBrowserPushNotification,
  getBrowserNotificationPermission,
  registerNotificationServiceWorker,
  requestBrowserNotificationPermission,
  type BrowserNotificationPermission,
} from '../services/notificationService';
import type {
  AccountStatus,
  ActivityEvent,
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
  buildConversationId,
  normalizeExerciseInput,
  sanitizeText,
} from '../utils/validators';
import { calculateExerciseVolume, deriveWorkoutStatus } from '../utils/analytics';

export type ActiveView =
  | 'overview'
  | 'workouts'
  | 'library'
  | 'calendar'
  | 'clients'
  | 'messages'
  | 'admin'
  | 'profile';

interface AppContextValue {
  authReady: boolean;
  isPreviewMode: boolean;
  firebaseUser: FirebaseUser | null;
  profile: UserProfile | null;
  language: AppLanguage;
  t: TranslationBundle;
  activeView: ActiveView;
  setActiveView: (view: ActiveView) => void;
  setLanguage: (lang: AppLanguage) => Promise<void>;
  clients: ClientRosterEntry[];
  directory: UserDirectoryEntry[];
  workouts: WorkoutPlan[];
  workoutLogs: WorkoutLog[];
  activities: ActivityEvent[];
  conversations: Conversation[];
  activeConversationId: string | null;
  setActiveConversationId: (id: string | null) => void;
  activeMessages: ChatMessage[];
  allUsers: UserProfile[];
  connectedTrainer: UserDirectoryEntry | null;
  exerciseLibrary: LibraryExercise[];
  pendingLibraryExercise: LibraryExercise | null;
  setPendingLibraryExercise: (ex: LibraryExercise | null) => void;
  sendLibraryExerciseToWorkoutBuilder: (ex: LibraryExercise) => void;
  addCustomExercise: (params: {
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
  }) => Promise<void>;
  removeCustomExercise: (exerciseId: string) => Promise<void>;
  notifications: AppNotification[];
  notificationPermission: BrowserNotificationPermission;
  enableBrowserNotifications: () => Promise<BrowserNotificationPermission>;
  markNotificationRead: (notificationId: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  openNotificationTarget: (notification: AppNotification) => Promise<void>;
  // Auth actions
  loginWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (params: {
    email: string;
    password: string;
    displayName: string;
    username: string;
    role: 'trainer' | 'athlete';
    specialtyOrGoal?: string;
  }) => Promise<void>;
  loginWithGoogle: (defaultRole?: 'trainer' | 'athlete') => Promise<void>;
  requestPasswordReset: (email: string) => Promise<void>;
  logout: () => Promise<void>;
  enterPreviewMode: (role: UserRole) => void;
  exitPreviewMode: () => void;
  // Domain actions
  createOrUpdateWorkout: (params: {
    id?: string;
    athleteId: string;
    athleteName: string;
    title: string;
    description?: string;
    muscleGroup: string;
    scheduledDate: string;
    status: WorkoutPlan['status'];
    exercises: WorkoutExercise[];
  }) => Promise<void>;
  removeWorkout: (workoutId: string) => Promise<void>;
  logExerciseAndToggle: (params: {
    workout: WorkoutPlan;
    exerciseId: string;
    actualLoadKg: number;
    actualReps: number;
    completed: boolean;
    notes?: string;
  }) => Promise<void>;
  markEntireWorkoutCompleted: (workout: WorkoutPlan) => Promise<void>;
  createClient: (params: {
    name: string;
    goal: string;
    notes?: string;
    targetSessionsPerWeek: number;
    athleteUid?: string;
  }) => Promise<void>;
  removeClient: (clientId: string) => Promise<void>;
  lookupUser: (term: string) => Promise<UserDirectoryEntry | null>;
  connectToTrainer: (trainer: UserDirectoryEntry) => Promise<void>;
  openChatWithUser: (peer: { uid: string; displayName: string; role: UserRole }) => Promise<void>;
  sendMessage: (text: string) => Promise<void>;
  updateProfileSettings: (updates: {
    displayName: string;
    username: string;
    specialtyOrGoal: string;
    bio: string;
    language: AppLanguage;
  }) => Promise<void>;
  adminEditUser: (
    targetUid: string,
    updates: { role?: UserRole; status?: AccountStatus; displayName?: string }
  ) => Promise<void>;
  adminDeleteUser: (targetUid: string) => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [language, setLanguageState] = useState<AppLanguage>('de');
  const [activeView, setActiveView] = useState<ActiveView>('overview');

  // Preview state
  const [isPreviewMode, setIsPreviewMode] = useState(false);
  const [previewUsers, setPreviewUsers] = useState<UserProfile[]>(PREVIEW_USERS);
  const [previewDirectory, setPreviewDirectory] = useState<UserDirectoryEntry[]>(PREVIEW_DIRECTORY);
  const [previewClients, setPreviewClients] = useState<ClientRosterEntry[]>(PREVIEW_CLIENTS);
  const [previewWorkouts, setPreviewWorkouts] = useState<WorkoutPlan[]>(PREVIEW_WORKOUTS);
  const [previewLogs, setPreviewLogs] = useState<WorkoutLog[]>(PREVIEW_LOGS);
  const [previewActivities, setPreviewActivities] = useState<ActivityEvent[]>(PREVIEW_ACTIVITIES);
  const [previewConversations, setPreviewConversations] =
    useState<Conversation[]>(PREVIEW_CONVERSATIONS);
  const [previewMessages, setPreviewMessages] =
    useState<Record<string, ChatMessage[]>>(PREVIEW_MESSAGES);
  const [previewCustomExercises, setPreviewCustomExercises] = useState<LibraryExercise[]>([]);
  const [previewNotifications, setPreviewNotifications] =
    useState<AppNotification[]>(PREVIEW_NOTIFICATIONS);

  // Live Firestore state
  const [liveClients, setLiveClients] = useState<ClientRosterEntry[]>([]);
  const [liveDirectory, setLiveDirectory] = useState<UserDirectoryEntry[]>([]);
  const [liveWorkouts, setLiveWorkouts] = useState<WorkoutPlan[]>([]);
  const [liveLogs, setLiveLogs] = useState<WorkoutLog[]>([]);
  const [liveActivities, setLiveActivities] = useState<ActivityEvent[]>([]);
  const [liveConversations, setLiveConversations] = useState<Conversation[]>([]);
  const [liveMessages, setLiveMessages] = useState<ChatMessage[]>([]);
  const [liveAllUsers, setLiveAllUsers] = useState<UserProfile[]>([]);
  const [liveCustomExercises, setLiveCustomExercises] = useState<LibraryExercise[]>([]);
  const [liveNotifications, setLiveNotifications] = useState<AppNotification[]>([]);
  const [connectedTrainer, setConnectedTrainer] = useState<UserDirectoryEntry | null>(null);

  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [pendingLibraryExercise, setPendingLibraryExercise] = useState<LibraryExercise | null>(null);
  const [notificationPermission, setNotificationPermission] = useState<BrowserNotificationPermission>(
    () => getBrowserNotificationPermission()
  );
  const seenNotificationIdsRef = useRef<Set<string>>(new Set());
  const notificationsHydratedRef = useRef(false);

  // Register Service Worker on mount
  useEffect(() => {
    registerNotificationServiceWorker().catch(() => {});
  }, []);

  // Support ?autostart=trainer|athlete|admin|1 for automated checks and direct preview entry
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const autostart = params.get('autostart');
    if (autostart) {
      const targetRole: UserRole =
        autostart === 'athlete' ? 'athlete' : autostart === 'admin' ? 'admin' : 'trainer';
      enterPreviewMode(targetRole);
    }
  }, []);

  // Firebase Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        setIsPreviewMode(false);
        const existing = await getUserProfile(user.uid);
        if (existing) {
          setProfile(existing);
          setLanguageState(existing.language ?? 'de');
          if (existing.role === 'admin') {
            setActiveView('admin');
          }
        }
      } else if (!isPreviewMode) {
        setProfile(null);
      }
      setAuthReady(true);
    });
    return unsub;
  }, [isPreviewMode]);

  // Firestore real-time subscriptions when signed into Firebase
  useEffect(() => {
    if (isPreviewMode || !firebaseUser || !profile) return;

    notificationsHydratedRef.current = false;
    seenNotificationIdsRef.current = new Set();

    const unsubs = [
      subscribeUserProfile(profile.uid, (p) => {
        if (p) {
          setProfile(p);
          setLanguageState(p.language ?? 'de');
        }
      }),
      subscribeActiveDirectory(setLiveDirectory),
      subscribeClients(profile.uid, profile.role, setLiveClients),
      subscribeWorkouts(profile.uid, profile.role, setLiveWorkouts),
      subscribeWorkoutLogs(profile.uid, profile.role, setLiveLogs),
      subscribeActivities(profile.uid, profile.role, setLiveActivities),
      subscribeConversations(profile.uid, setLiveConversations),
      subscribeCustomExercises(setLiveCustomExercises),
      subscribeNotifications(profile.uid, (items) => {
        setLiveNotifications(items);
        if (!notificationsHydratedRef.current) {
          for (const item of items) {
            seenNotificationIdsRef.current.add(item.id);
          }
          notificationsHydratedRef.current = true;
          return;
        }
        for (const item of items) {
          if (!seenNotificationIdsRef.current.has(item.id)) {
            seenNotificationIdsRef.current.add(item.id);
            if (!item.read) {
              dispatchBrowserPushNotification({
                title: item.title,
                body: item.body,
                tag: item.id,
              }).catch(() => {});
            }
          }
        }
      }),
    ];

    if (profile.role === 'admin' || firebaseUser.email === 'victormonteiroloster@gmail.com') {
      unsubs.push(subscribeAllUsersForAdmin(setLiveAllUsers));
    }

    return () => {
      for (const u of unsubs) u();
    };
  }, [isPreviewMode, firebaseUser?.uid, profile?.uid, profile?.role]);

  // Resolve connected trainer for athlete
  useEffect(() => {
    if (!profile) {
      setConnectedTrainer(null);
      return;
    }
    const trainerId =
      profile.trainerId ||
      (isPreviewMode
        ? previewClients.find((c) => c.athleteUid === profile.uid)?.trainerId
        : liveClients.find((c) => c.athleteUid === profile.uid)?.trainerId);

    if (!trainerId) {
      setConnectedTrainer(null);
      return;
    }

    if (isPreviewMode) {
      setConnectedTrainer(previewDirectory.find((d) => d.uid === trainerId) ?? null);
    } else {
      getDirectoryUserById(trainerId).then(setConnectedTrainer).catch(() => setConnectedTrainer(null));
    }
  }, [isPreviewMode, profile?.trainerId, profile?.uid, previewClients, liveClients, previewDirectory]);

  // Active conversation messages listener + mark as read
  useEffect(() => {
    if (!activeConversationId || !profile) {
      setLiveMessages([]);
      return;
    }
    if (isPreviewMode) {
      setPreviewConversations((prev) =>
        prev.map((c) => {
          if (c.id !== activeConversationId) return c;
          const isA = c.userAId === profile.uid;
          return {
            ...c,
            unreadForA: isA ? 0 : c.unreadForA,
            unreadForB: isA ? c.unreadForB : 0,
          };
        })
      );
      return;
    }

    const activeConv = liveConversations.find((c) => c.id === activeConversationId);
    if (activeConv) {
      markConversationAsRead(activeConv, profile.uid).catch(() => {});
    }

    const unsub = subscribeConversationMessages(activeConversationId, setLiveMessages);
    return unsub;
  }, [activeConversationId, isPreviewMode, profile?.uid]);

  const enterPreviewMode = (role: UserRole) => {
    const chosen =
      PREVIEW_USERS.find((u) => u.role === role) ?? PREVIEW_USERS[0];
    setIsPreviewMode(true);
    setProfile(chosen);
    setLanguageState(chosen.language);
    setActiveView(role === 'admin' ? 'admin' : 'overview');
    setActiveConversationId(PREVIEW_CONVERSATIONS[0]?.id ?? null);
    setAuthReady(true);
  };

  const exitPreviewMode = () => {
    setIsPreviewMode(false);
    setProfile(null);
    setActiveConversationId(null);
    setActiveView('overview');
  };

  const loginWithEmail = async (email: string, password: string) => {
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    const existing = await getUserProfile(cred.user.uid);
    if (!existing) {
      const fallbackRole: UserRole = 'athlete';
      const created = await createUserProfileAndDirectory({
        uid: cred.user.uid,
        email: cred.user.email ?? email.trim(),
        displayName: cred.user.displayName || email.split('@')[0],
        username: email.split('@')[0].replace(/[^a-zA-Z0-9_.-]/g, ''),
        role: fallbackRole,
        language,
      });
      setProfile(created);
    } else {
      if (existing.status === 'blocked') {
        await signOut(auth);
        throw new Error('Dieses Konto wurde durch einen Administrator gesperrt.');
      }
      setProfile(existing);
    }
  };

  const registerWithEmail = async (params: {
    email: string;
    password: string;
    displayName: string;
    username: string;
    role: 'trainer' | 'athlete';
    specialtyOrGoal?: string;
  }) => {
    const cred = await createUserWithEmailAndPassword(auth, params.email.trim(), params.password);
    const created = await createUserProfileAndDirectory({
      uid: cred.user.uid,
      email: params.email.trim(),
      displayName: params.displayName,
      username: params.username,
      role: params.role,
      specialtyOrGoal: params.specialtyOrGoal,
      language,
    });
    setProfile(created);
    setActiveView('overview');
  };

  const loginWithGoogle = async (defaultRole: 'trainer' | 'athlete' = 'trainer') => {
    const provider = new GoogleAuthProvider();
    const cred = await signInWithPopup(auth, provider);
    const existing = await getUserProfile(cred.user.uid);
    if (existing) {
      if (existing.status === 'blocked') {
        await signOut(auth);
        throw new Error('Dieses Konto wurde durch einen Administrator gesperrt.');
      }
      setProfile(existing);
      setActiveView(existing.role === 'admin' ? 'admin' : 'overview');
    } else {
      const email = cred.user.email ?? `${cred.user.uid}@google.user`;
      const created = await createUserProfileAndDirectory({
        uid: cred.user.uid,
        email,
        displayName: cred.user.displayName || email.split('@')[0],
        username: `${(cred.user.displayName || email.split('@')[0]).toLowerCase().replace(/[^a-z0-9]/g, '')}_${cred.user.uid.slice(0, 4)}`,
        role: defaultRole,
        language,
      });
      setProfile(created);
      setActiveView('overview');
    }
  };

  const requestPasswordReset = async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  };

  const logout = async () => {
    if (isPreviewMode) {
      exitPreviewMode();
      return;
    }
    await signOut(auth);
    setProfile(null);
    setActiveConversationId(null);
    setActiveView('overview');
  };

  const setLanguage = async (lang: AppLanguage) => {
    setLanguageState(lang);
    if (!profile) return;
    if (isPreviewMode) {
      setProfile({ ...profile, language: lang });
      return;
    }
    await updateOwnProfile(profile.uid, { language: lang });
  };

  const emitNotification = async (params: {
    recipientId: string;
    type: NotificationType;
    title: string;
    body: string;
    targetView: NotificationTargetView;
    referenceId?: string;
  }) => {
    if (!profile || !params.recipientId || params.recipientId === profile.uid) return;
    const now = new Date().toISOString();
    if (isPreviewMode) {
      const entry: AppNotification = {
        id: `notif_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        recipientId: params.recipientId,
        senderId: profile.uid,
        senderName: profile.displayName,
        type: params.type,
        title: params.title,
        body: params.body,
        targetView: params.targetView,
        referenceId: params.referenceId,
        read: false,
        createdAt: now,
        updatedAt: now,
      };
      setPreviewNotifications((prev) => [entry, ...prev]);
      dispatchBrowserPushNotification({
        title: params.title,
        body: params.body,
        tag: entry.id,
      }).catch(() => {});
      return;
    }

    await createNotificationRecord({
      recipientId: params.recipientId,
      senderId: profile.uid,
      senderName: profile.displayName,
      type: params.type,
      title: params.title,
      body: params.body,
      targetView: params.targetView,
      referenceId: params.referenceId,
    });
  };

  const enableBrowserNotifications = async (): Promise<BrowserNotificationPermission> => {
    const result = await requestBrowserNotificationPermission();
    setNotificationPermission(result);
    if (result === 'granted') {
      dispatchBrowserPushNotification({
        title: 'FormWerk Benachrichtigungen aktiv',
        body: 'Sie erhalten ab sofort Push-Meldungen zu Trainingsplänen, Protokollen und Nachrichten.',
        tag: 'formwerk-push-enabled',
      }).catch(() => {});
    }
    return result;
  };

  const markNotificationRead = async (notificationId: string) => {
    if (isPreviewMode) {
      const now = new Date().toISOString();
      setPreviewNotifications((prev) =>
        prev.map((n) => (n.id === notificationId ? { ...n, read: true, updatedAt: now } : n))
      );
      return;
    }
    await markNotificationAsRead(notificationId);
  };

  const markAllNotificationsRead = async () => {
    if (!profile) return;
    if (isPreviewMode) {
      const now = new Date().toISOString();
      setPreviewNotifications((prev) =>
        prev.map((n) => (n.recipientId === profile.uid ? { ...n, read: true, updatedAt: now } : n))
      );
      return;
    }
    await markAllNotificationsAsRead(liveNotifications);
  };

  const openNotificationTarget = async (notification: AppNotification) => {
    if (!notification.read) {
      await markNotificationRead(notification.id);
    }
    if (notification.targetView === 'messages' && notification.referenceId) {
      setActiveConversationId(notification.referenceId);
    }
    setActiveView(notification.targetView);
  };

  const sendLibraryExerciseToWorkoutBuilder = (exercise: LibraryExercise) => {
    setPendingLibraryExercise(exercise);
    setActiveView('workouts');
  };

  const addCustomExercise: AppContextValue['addCustomExercise'] = async (params) => {
    if (!profile) return;
    const now = new Date().toISOString();
    if (isPreviewMode) {
      const item: LibraryExercise = {
        id: `custom_ex_${Date.now().toString(36)}`,
        name: sanitizeText(params.name, 100),
        muscleGroup: sanitizeText(params.muscleGroup, 60),
        equipment: sanitizeText(params.equipment, 60),
        difficulty: params.difficulty,
        description: sanitizeText(params.description, 600),
        instructions: params.instructions.filter((s) => s.trim().length > 0),
        videoUrl: params.videoUrl.trim(),
        defaultSets: params.defaultSets,
        defaultReps: params.defaultReps,
        defaultRestSec: params.defaultRestSec,
        isCustom: true,
        createdBy: profile.uid,
        createdAt: now,
        updatedAt: now,
      };
      setPreviewCustomExercises((prev) => [item, ...prev]);
      return;
    }
    await createCustomLibraryExercise({
      ...params,
      createdBy: profile.uid,
    });
  };

  const removeCustomExercise = async (exerciseId: string) => {
    if (isPreviewMode) {
      setPreviewCustomExercises((prev) => prev.filter((e) => e.id !== exerciseId));
      return;
    }
    await deleteCustomLibraryExercise(exerciseId);
  };

  const createOrUpdateWorkout: AppContextValue['createOrUpdateWorkout'] = async (params) => {
    if (!profile) return;
    if (isPreviewMode) {
      const now = new Date().toISOString();
      const normalizedEx = params.exercises.map((ex, i) => normalizeExerciseInput(ex, i));
      if (params.id) {
        setPreviewWorkouts((prev) =>
          prev.map((w) =>
            w.id === params.id
              ? {
                  ...w,
                  athleteId: params.athleteId,
                  athleteName: params.athleteName,
                  title: params.title,
                  description: params.description,
                  muscleGroup: params.muscleGroup,
                  scheduledDate: params.scheduledDate,
                  status: params.status,
                  exercises: normalizedEx,
                  updatedAt: now,
                }
              : w
          )
        );
      } else {
        const newWorkoutId = `w_${Date.now().toString(36)}`;
        const newWorkout: WorkoutPlan = {
          id: newWorkoutId,
          trainerId: profile.uid,
          athleteId: params.athleteId,
          athleteName: params.athleteName,
          title: params.title,
          description: params.description,
          muscleGroup: params.muscleGroup,
          scheduledDate: params.scheduledDate,
          status: params.status,
          exercises: normalizedEx,
          createdAt: now,
          updatedAt: now,
        };
        setPreviewWorkouts((prev) => [newWorkout, ...prev]);
        setPreviewActivities((prev) => [
          {
            id: `act_${Date.now().toString(36)}`,
            actorId: profile.uid,
            trainerId: profile.uid,
            athleteId: params.athleteId,
            type: 'workout_created',
            summary: `${profile.displayName} hat „${params.title}“ für ${params.athleteName} erstellt.`,
            createdAt: now,
          },
          ...prev,
        ]);
        await emitNotification({
          recipientId: params.athleteId,
          type: 'workout_assigned',
          title: 'Neuer Trainingsplan zugewiesen',
          body: `${profile.displayName} hat „${params.title}“ (${params.scheduledDate}) für dich erstellt.`,
          targetView: 'workouts',
          referenceId: newWorkoutId,
        });
      }
      return;
    }

    const workoutId = await saveWorkoutPlan({
      id: params.id,
      trainerId: profile.uid,
      athleteId: params.athleteId,
      athleteName: params.athleteName,
      title: params.title,
      description: params.description,
      muscleGroup: params.muscleGroup,
      scheduledDate: params.scheduledDate,
      status: params.status,
      exercises: params.exercises,
    });
    if (!params.id) {
      await createActivityEvent({
        actorId: profile.uid,
        trainerId: profile.uid,
        athleteId: params.athleteId,
        type: 'workout_created',
        summary: `${profile.displayName} hat „${params.title}“ (${workoutId.slice(0, 6)}) geplant.`,
      });
      await emitNotification({
        recipientId: params.athleteId,
        type: 'workout_assigned',
        title: 'Neuer Trainingsplan zugewiesen',
        body: `${profile.displayName} hat „${params.title}“ (${params.scheduledDate}) zugewiesen.`,
        targetView: 'workouts',
        referenceId: workoutId,
      });
    }
  };

  const removeWorkout = async (workoutId: string) => {
    if (isPreviewMode) {
      setPreviewWorkouts((prev) => prev.filter((w) => w.id !== workoutId));
      return;
    }
    await deleteWorkoutPlan(workoutId);
  };

  const logExerciseAndToggle: AppContextValue['logExerciseAndToggle'] = async ({
    workout,
    exerciseId,
    actualLoadKg,
    actualReps,
    completed,
    notes,
  }) => {
    if (!profile) return;
    const now = new Date().toISOString();
    const todayIso = now.slice(0, 10);
    let targetExercise: WorkoutExercise | undefined;

    const updatedExercises = workout.exercises.map((ex) => {
      if (ex.id !== exerciseId) return ex;
      targetExercise = {
        ...ex,
        completed,
        actualLoadKg,
        actualReps,
        completedAt: completed ? now : undefined,
      };
      return targetExercise;
    });

    if (!targetExercise) return;
    const nextStatus = deriveWorkoutStatus(updatedExercises);
    const volumeKg = calculateExerciseVolume(targetExercise.sets, actualReps, actualLoadKg);

    if (isPreviewMode) {
      setPreviewWorkouts((prev) =>
        prev.map((w) =>
          w.id === workout.id ? { ...w, exercises: updatedExercises, status: nextStatus, updatedAt: now } : w
        )
      );
      if (completed) {
        setPreviewLogs((prev) => [
          {
            id: `log_${Date.now().toString(36)}`,
            athleteId: workout.athleteId,
            trainerId: workout.trainerId,
            workoutId: workout.id,
            workoutTitle: workout.title,
            exerciseName: targetExercise!.name,
            setsCompleted: targetExercise!.sets,
            repsCompleted: actualReps,
            loadKg: actualLoadKg,
            volumeKg,
            loggedDate: todayIso,
            notes,
            createdAt: now,
          },
          ...prev,
        ]);
        setPreviewActivities((prev) => [
          {
            id: `act_${Date.now().toString(36)}`,
            actorId: profile.uid,
            trainerId: workout.trainerId,
            athleteId: workout.athleteId,
            type: nextStatus === 'completed' ? 'workout_completed' : 'exercise_logged',
            summary: `${profile.displayName} hat ${targetExercise!.name} (${actualLoadKg} kg × ${actualReps}) protokolliert.`,
            createdAt: now,
          },
          ...prev,
        ]);
        await emitNotification({
          recipientId: workout.trainerId,
          type: nextStatus === 'completed' ? 'workout_completed' : 'workout_logged',
          title:
            nextStatus === 'completed'
              ? 'Trainingseinheit abgeschlossen'
              : 'Übung protokolliert',
          body: `${profile.displayName} hat ${targetExercise!.name} (${actualLoadKg} kg × ${actualReps}) in „${workout.title}“ erfasst.`,
          targetView: 'overview',
          referenceId: workout.id,
        });
      }
      return;
    }

    await updateWorkoutProgress(workout.id, updatedExercises, nextStatus);
    if (completed) {
      await createWorkoutLogEntry({
        athleteId: workout.athleteId,
        trainerId: workout.trainerId,
        workoutId: workout.id,
        workoutTitle: workout.title,
        exerciseName: targetExercise.name,
        setsCompleted: targetExercise.sets,
        repsCompleted: actualReps,
        loadKg: actualLoadKg,
        volumeKg,
        loggedDate: todayIso,
        notes,
      });
      await createActivityEvent({
        actorId: profile.uid,
        trainerId: workout.trainerId,
        athleteId: workout.athleteId,
        type: nextStatus === 'completed' ? 'workout_completed' : 'exercise_logged',
        summary: `${profile.displayName} hat ${targetExercise.name} (${actualLoadKg} kg × ${actualReps}) abgeschlossen.`,
      });
      await emitNotification({
        recipientId: workout.trainerId,
        type: nextStatus === 'completed' ? 'workout_completed' : 'workout_logged',
        title:
          nextStatus === 'completed'
            ? 'Trainingseinheit abgeschlossen'
            : 'Übung protokolliert',
        body: `${profile.displayName} hat ${targetExercise.name} (${actualLoadKg} kg × ${actualReps}) in „${workout.title}“ erfasst.`,
        targetView: 'overview',
        referenceId: workout.id,
      });
    }
  };

  const markEntireWorkoutCompleted = async (workout: WorkoutPlan) => {
    if (!profile) return;
    const now = new Date().toISOString();
    const updatedExercises = workout.exercises.map((ex) => ({
      ...ex,
      completed: true,
      actualLoadKg: ex.actualLoadKg ?? ex.loadKg,
      actualReps: ex.actualReps ?? (parseInt(ex.reps, 10) || 10),
      completedAt: ex.completedAt ?? now,
    }));

    if (isPreviewMode) {
      setPreviewWorkouts((prev) =>
        prev.map((w) =>
          w.id === workout.id ? { ...w, exercises: updatedExercises, status: 'completed', updatedAt: now } : w
        )
      );
      setPreviewActivities((prev) => [
        {
          id: `act_${Date.now().toString(36)}`,
          actorId: profile.uid,
          trainerId: workout.trainerId,
          athleteId: workout.athleteId,
          type: 'workout_completed',
          summary: `${profile.displayName} hat „${workout.title}“ vollständig abgeschlossen.`,
          createdAt: now,
        },
        ...prev,
      ]);
      await emitNotification({
        recipientId: workout.trainerId,
        type: 'workout_completed',
        title: 'Trainingseinheit abgeschlossen',
        body: `${profile.displayName} hat „${workout.title}“ vollständig abgeschlossen.`,
        targetView: 'overview',
        referenceId: workout.id,
      });
      return;
    }

    await updateWorkoutProgress(workout.id, updatedExercises, 'completed');
    await createActivityEvent({
      actorId: profile.uid,
      trainerId: workout.trainerId,
      athleteId: workout.athleteId,
      type: 'workout_completed',
      summary: `${profile.displayName} hat „${workout.title}“ abgeschlossen.`,
    });
    await emitNotification({
      recipientId: workout.trainerId,
      type: 'workout_completed',
      title: 'Trainingseinheit abgeschlossen',
      body: `${profile.displayName} hat „${workout.title}“ vollständig abgeschlossen.`,
      targetView: 'overview',
      referenceId: workout.id,
    });
  };

  const createClient: AppContextValue['createClient'] = async (params) => {
    if (!profile) return;
    const now = new Date().toISOString();
    if (isPreviewMode) {
      const entry: ClientRosterEntry = {
        id: `client_${Date.now().toString(36)}`,
        trainerId: profile.uid,
        athleteUid: params.athleteUid,
        name: sanitizeText(params.name, 80),
        goal: sanitizeText(params.goal, 160),
        notes: params.notes,
        targetSessionsPerWeek: params.targetSessionsPerWeek,
        status: 'active',
        createdAt: now,
        updatedAt: now,
      };
      setPreviewClients((prev) => [entry, ...prev]);
      return;
    }

    await addClientRecord({
      trainerId: profile.uid,
      athleteUid: params.athleteUid,
      name: params.name,
      goal: params.goal,
      notes: params.notes,
      targetSessionsPerWeek: params.targetSessionsPerWeek,
    });
  };

  const removeClient = async (clientId: string) => {
    if (isPreviewMode) {
      setPreviewClients((prev) => prev.filter((c) => c.id !== clientId));
      return;
    }
    await deleteClientRecord(clientId);
  };

  const lookupUser = async (term: string): Promise<UserDirectoryEntry | null> => {
    const clean = term.trim().toLowerCase();
    if (!clean) return null;
    if (isPreviewMode) {
      const userMatch = previewUsers.find(
        (u) =>
          u.status === 'active' &&
          (u.username.toLowerCase() === clean || u.email.toLowerCase() === clean)
      );
      if (!userMatch) return null;
      return previewDirectory.find((d) => d.uid === userMatch.uid) ?? null;
    }
    return findDirectoryUser(clean);
  };

  const connectToTrainer = async (trainer: UserDirectoryEntry) => {
    if (!profile) return;
    if (isPreviewMode) {
      setProfile({ ...profile, trainerId: trainer.uid });
      setPreviewUsers((prev) =>
        prev.map((u) => (u.uid === profile.uid ? { ...u, trainerId: trainer.uid } : u))
      );
      return;
    }
    await updateOwnProfile(profile.uid, { trainerId: trainer.uid });
  };

  const openChatWithUser = async (peer: { uid: string; displayName: string; role: UserRole }) => {
    if (!profile || peer.uid === profile.uid) return;
    if (isPreviewMode) {
      const convId = buildConversationId(profile.uid, peer.uid);
      const exists = previewConversations.find((c) => c.id === convId);
      if (!exists) {
        const isMeA = profile.uid < peer.uid;
        const now = new Date().toISOString();
        const created: Conversation = {
          id: convId,
          userAId: isMeA ? profile.uid : peer.uid,
          userBId: isMeA ? peer.uid : profile.uid,
          userAName: isMeA ? profile.displayName : peer.displayName,
          userBName: isMeA ? peer.displayName : profile.displayName,
          userARole: isMeA ? profile.role : peer.role,
          userBRole: isMeA ? peer.role : profile.role,
          unreadForA: 0,
          unreadForB: 0,
          createdAt: now,
          updatedAt: now,
        };
        setPreviewConversations((prev) => [created, ...prev]);
      }
      setActiveConversationId(convId);
      setActiveView('messages');
      return;
    }

    const conv = await ensureConversation(profile, peer);
    setActiveConversationId(conv.id);
    setActiveView('messages');
  };

  const sendMessage = async (text: string) => {
    if (!profile || !activeConversationId) return;
    const clean = text.trim();
    if (!clean) return;

    const currentConvs = isPreviewMode ? previewConversations : liveConversations;
    const conv = currentConvs.find((c) => c.id === activeConversationId);
    if (!conv) return;

    const isA = conv.userAId === profile.uid;
    const recipientId = isA ? conv.userBId : conv.userAId;

    if (isPreviewMode) {
      const now = new Date().toISOString();
      const msg: ChatMessage = {
        id: `msg_${Date.now().toString(36)}`,
        conversationId: conv.id,
        senderId: profile.uid,
        recipientId,
        senderName: profile.displayName,
        text: clean,
        createdAt: now,
      };
      setPreviewMessages((prev) => ({
        ...prev,
        [conv.id]: [...(prev[conv.id] ?? []), msg],
      }));
      setPreviewConversations((prev) =>
        prev.map((c) =>
          c.id === conv.id
            ? {
                ...c,
                lastMessage: clean,
                lastSenderId: profile.uid,
                unreadForA: isA ? c.unreadForA : c.unreadForA + 1,
                unreadForB: isA ? c.unreadForB + 1 : c.unreadForB,
                updatedAt: now,
              }
            : c
        )
      );
      await emitNotification({
        recipientId,
        type: 'message_received',
        title: `Neue Nachricht von ${profile.displayName}`,
        body: clean.slice(0, 140),
        targetView: 'messages',
        referenceId: conv.id,
      });
      return;
    }

    await sendConversationMessage(conv, profile, clean);
    await emitNotification({
      recipientId,
      type: 'message_received',
      title: `Neue Nachricht von ${profile.displayName}`,
      body: clean.slice(0, 140),
      targetView: 'messages',
      referenceId: conv.id,
    });
  };

  const updateProfileSettings: AppContextValue['updateProfileSettings'] = async (updates) => {
    if (!profile) return;
    setLanguageState(updates.language);
    if (isPreviewMode) {
      const updated: UserProfile = {
        ...profile,
        displayName: updates.displayName,
        username: updates.username,
        specialtyOrGoal: updates.specialtyOrGoal,
        bio: updates.bio,
        language: updates.language,
        updatedAt: new Date().toISOString(),
      };
      setProfile(updated);
      setPreviewUsers((prev) => prev.map((u) => (u.uid === profile.uid ? updated : u)));
      return;
    }

    await updateOwnProfile(profile.uid, updates);
  };

  const adminEditUser: AppContextValue['adminEditUser'] = async (targetUid, updates) => {
    if (isPreviewMode) {
      setPreviewUsers((prev) =>
        prev.map((u) =>
          u.uid === targetUid
            ? {
                ...u,
                ...updates,
                updatedAt: new Date().toISOString(),
              }
            : u
        )
      );
      setPreviewDirectory((prev) =>
        prev.map((d) =>
          d.uid === targetUid
            ? {
                ...d,
                role: updates.role ?? d.role,
                status: updates.status ?? d.status,
                displayName: updates.displayName ?? d.displayName,
              }
            : d
        )
      );
      return;
    }
    await adminUpdateAccount(targetUid, updates);
  };

  const adminDeleteUser = async (targetUid: string) => {
    if (isPreviewMode) {
      setPreviewUsers((prev) => prev.filter((u) => u.uid !== targetUid));
      setPreviewDirectory((prev) => prev.filter((d) => d.uid !== targetUid));
      return;
    }
    await adminDeleteAccount(targetUid);
  };

  const activeData = useMemo(() => {
    if (!profile) {
      return {
        clients: [] as ClientRosterEntry[],
        directory: [] as UserDirectoryEntry[],
        workouts: [] as WorkoutPlan[],
        workoutLogs: [] as WorkoutLog[],
        activities: [] as ActivityEvent[],
        conversations: [] as Conversation[],
        activeMessages: [] as ChatMessage[],
        allUsers: [] as UserProfile[],
        exerciseLibrary: BUILTIN_EXERCISE_LIBRARY,
        notifications: [] as AppNotification[],
      };
    }

    if (isPreviewMode) {
      const uid = profile.uid;
      const role = profile.role;
      return {
        clients:
          role === 'admin'
            ? previewClients
            : previewClients.filter((c) => c.trainerId === uid || c.athleteUid === uid),
        directory: previewDirectory,
        workouts:
          role === 'admin'
            ? previewWorkouts
            : previewWorkouts.filter((w) =>
                role === 'trainer' ? w.trainerId === uid : w.athleteId === uid
              ),
        workoutLogs:
          role === 'admin'
            ? previewLogs
            : previewLogs.filter((l) =>
                role === 'trainer' ? l.trainerId === uid : l.athleteId === uid
              ),
        activities:
          role === 'admin'
            ? previewActivities
            : previewActivities.filter((a) =>
                role === 'trainer' ? a.trainerId === uid : a.athleteId === uid
              ),
        conversations: previewConversations.filter(
          (c) => c.userAId === uid || c.userBId === uid
        ),
        activeMessages: activeConversationId ? previewMessages[activeConversationId] ?? [] : [],
        allUsers: previewUsers,
        exerciseLibrary: [...previewCustomExercises, ...BUILTIN_EXERCISE_LIBRARY],
        notifications: previewNotifications
          .filter((n) => n.recipientId === uid)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      };
    }

    return {
      clients: liveClients,
      directory: liveDirectory,
      workouts: liveWorkouts,
      workoutLogs: liveLogs,
      activities: liveActivities,
      conversations: liveConversations,
      activeMessages: liveMessages,
      allUsers: liveAllUsers,
      exerciseLibrary: [...liveCustomExercises, ...BUILTIN_EXERCISE_LIBRARY],
      notifications: liveNotifications,
    };
  }, [
    profile,
    isPreviewMode,
    previewClients,
    previewDirectory,
    previewWorkouts,
    previewLogs,
    previewActivities,
    previewConversations,
    previewMessages,
    previewUsers,
    previewCustomExercises,
    previewNotifications,
    activeConversationId,
    liveClients,
    liveDirectory,
    liveWorkouts,
    liveLogs,
    liveActivities,
    liveConversations,
    liveMessages,
    liveAllUsers,
    liveCustomExercises,
    liveNotifications,
  ]);

  const value: AppContextValue = {
    authReady,
    isPreviewMode,
    firebaseUser,
    profile,
    language,
    t: TRANSLATIONS[language],
    activeView,
    setActiveView,
    setLanguage,
    ...activeData,
    activeConversationId,
    setActiveConversationId,
    connectedTrainer,
    pendingLibraryExercise,
    setPendingLibraryExercise,
    sendLibraryExerciseToWorkoutBuilder,
    addCustomExercise,
    removeCustomExercise,
    notificationPermission,
    enableBrowserNotifications,
    markNotificationRead,
    markAllNotificationsRead,
    openNotificationTarget,
    loginWithEmail,
    registerWithEmail,
    loginWithGoogle,
    requestPasswordReset,
    logout,
    enterPreviewMode,
    exitPreviewMode,
    createOrUpdateWorkout,
    removeWorkout,
    logExerciseAndToggle,
    markEntireWorkoutCompleted,
    createClient,
    removeClient,
    lookupUser,
    connectToTrainer,
    openChatWithUser,
    sendMessage,
    updateProfileSettings,
    adminEditUser,
    adminDeleteUser,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside AppProvider');
  }
  return ctx;
}
