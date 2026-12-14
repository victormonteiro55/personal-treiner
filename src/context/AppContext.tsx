import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  getRedirectResult,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User as FirebaseUser,
} from 'firebase/auth';
import { BUILTIN_EXERCISE_LIBRARY } from '../data/exerciseLibrary';
import {
  PREVIEW_ACTIVITIES,
  PREVIEW_BODY_METRICS,
  PREVIEW_CLIENTS,
  PREVIEW_CONVERSATIONS,
  PREVIEW_DIRECTORY,
  PREVIEW_LOGS,
  PREVIEW_MESSAGES,
  PREVIEW_NOTIFICATIONS,
  PREVIEW_NUTRITION_LOGS,
  PREVIEW_NUTRITION_TARGETS,
  PREVIEW_USERS,
  PREVIEW_WATER_LOGS,
  PREVIEW_WORKOUTS,
  PREVIEW_WORKOUT_TEMPLATES,
} from '../data/previewSeed';
import { TRANSLATIONS, type TranslationBundle } from '../i18n/translations';
import {
  auth,
  clearQuotaExceededFlag,
  isQuotaExceededActive,
  markQuotaExceededIfApplicable,
  subscribeQuotaExceeded,
} from '../lib/firebase';
import {
  addClientRecord,
  adminDeleteAccount,
  adminUpdateAccount,
  createActivityEvent,
  createBodyMetricEntry,
  createCustomLibraryExercise,
  createNotificationRecord,
  createNutritionLogEntry,
  createTrainingSessionEntry,
  createUserProfileAndDirectory,
  createWaterLogEntry,
  createWorkoutLogEntry,
  deleteBodyMetricEntry,
  deleteClientRecord,
  deleteConversationMessage,
  deleteCustomLibraryExercise,
  deleteNutritionLogEntry,
  deleteTrainingSessionEntry,
  deleteWaterLogEntry,
  deleteWorkoutLogEntry,
  deleteWorkoutPlan,
  deleteWorkoutTemplate,
  ensureConversation,
  findDirectoryUser,
  getDirectoryUserById,
  getUserProfile,
  markAllNotificationsAsRead,
  markConversationAsRead,
  markNotificationAsRead,
  saveWorkoutPlan,
  saveWorkoutTemplate,
  sendConversationMessage,
  subscribeActiveDirectory,
  subscribeActivities,
  subscribeAllUsersForAdmin,
  subscribeBodyMetrics,
  subscribeClients,
  subscribeConversationMessages,
  subscribeConversations,
  subscribeCustomExercises,
  subscribeNotifications,
  subscribeNutritionLogs,
  subscribeNutritionTargets,
  subscribeTrainingSessions,
  subscribeUserProfile,
  subscribeWaterLogs,
  subscribeWorkoutLogs,
  subscribeWorkoutTemplates,
  subscribeWorkouts,
  updateOwnProfile,
  updateWorkoutProgress,
  uploadChatAttachment,
  upsertNutritionTarget,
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
  AppTheme,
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
import {
  BLUEPRINT_LIMITS,
  BODY_METRIC_LIMITS,
  NUTRITION_LIMITS,
  WATER_LIMITS,
  buildConversationId,
  normalizeExerciseInput,
  sanitizeText,
} from '../utils/validators';
import { templateToWorkoutDraft } from '../utils/templates';
import {
  calculateExerciseVolume,
  computeTrainingSessionVolume,
  deriveWorkoutStatus,
} from '../utils/analytics';
import { getLocalIsoDate } from '../utils/date';
import {
  applyThemeToDocument,
  getNextTheme,
  persistTheme,
  readStoredTheme,
} from '../utils/theme';
import {
  buildSafeGoogleDisplayName,
  buildSafeGoogleUsername,
  detectAuthRuntimeContext,
  extractFirebaseAuthCode,
  resolveInitialLanguage,
  shouldFallbackToRedirect,
} from '../utils/authErrors';

const LANGUAGE_STORAGE_KEY = 'formwerk_language';
const GOOGLE_PENDING_ROLE_KEY = 'formwerk_google_pending_role';
const GOOGLE_PENDING_ROLE_TTL_MS = 15 * 60 * 1000;
const GOOGLE_REDIRECT_PENDING_KEY = 'formwerk_google_redirect_pending';
const GOOGLE_REDIRECT_PENDING_TTL_MS = 3 * 60 * 1000;

function readStoredLanguage(): AppLanguage {
  let stored: string | null = null;
  try {
    stored = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
  } catch {
    stored = null;
  }
  const navLang = typeof navigator !== 'undefined' ? navigator.language : null;
  return resolveInitialLanguage(stored, navLang);
}

function persistStoredLanguage(lang: AppLanguage): void {
  try {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
  } catch {
    // ignore storage errors on restricted mobile browsers
  }
}

function markGoogleRedirectPending(): void {
  const payload = String(Date.now());
  try {
    window.sessionStorage.setItem(GOOGLE_REDIRECT_PENDING_KEY, payload);
  } catch {
    // ignore
  }
  try {
    window.localStorage.setItem(GOOGLE_REDIRECT_PENDING_KEY, payload);
  } catch {
    // ignore
  }
}

function clearGoogleRedirectPending(): void {
  try {
    window.sessionStorage.removeItem(GOOGLE_REDIRECT_PENDING_KEY);
  } catch {
    // ignore
  }
  try {
    window.localStorage.removeItem(GOOGLE_REDIRECT_PENDING_KEY);
  } catch {
    // ignore
  }
}

function hasPendingGoogleRedirect(): boolean {
  const checkRaw = (raw: string | null): boolean => {
    if (!raw) return false;
    const ts = Number(raw);
    return Number.isFinite(ts) && Date.now() - ts <= GOOGLE_REDIRECT_PENDING_TTL_MS;
  };
  try {
    if (checkRaw(window.sessionStorage.getItem(GOOGLE_REDIRECT_PENDING_KEY))) return true;
  } catch {
    // ignore
  }
  try {
    if (checkRaw(window.localStorage.getItem(GOOGLE_REDIRECT_PENDING_KEY))) return true;
  } catch {
    // ignore
  }
  return false;
}

function writePendingGoogleRole(role: 'trainer' | 'athlete'): void {
  const payload = JSON.stringify({ role, ts: Date.now() });
  try {
    window.sessionStorage.setItem(GOOGLE_PENDING_ROLE_KEY, payload);
  } catch {
    // ignore sessionStorage restrictions in private/standalone contexts
  }
  try {
    window.localStorage.setItem(GOOGLE_PENDING_ROLE_KEY, payload);
  } catch {
    // ignore localStorage restrictions
  }
}

function readPendingGoogleRole(consume = true): 'trainer' | 'athlete' {
  const tryParse = (raw: string | null): 'trainer' | 'athlete' | null => {
    if (!raw) return null;
    if (raw === 'trainer' || raw === 'athlete') return raw;
    try {
      const parsed = JSON.parse(raw) as { role?: unknown; ts?: unknown };
      if (
        typeof parsed.ts === 'number' &&
        Date.now() - parsed.ts > GOOGLE_PENDING_ROLE_TTL_MS
      ) {
        return null;
      }
      return parsed.role === 'athlete' ? 'athlete' : parsed.role === 'trainer' ? 'trainer' : null;
    } catch {
      return null;
    }
  };

  let resolved: 'trainer' | 'athlete' | null = null;
  try {
    resolved = tryParse(window.sessionStorage.getItem(GOOGLE_PENDING_ROLE_KEY));
    if (consume) window.sessionStorage.removeItem(GOOGLE_PENDING_ROLE_KEY);
  } catch {
    // ignore
  }
  try {
    if (!resolved) {
      resolved = tryParse(window.localStorage.getItem(GOOGLE_PENDING_ROLE_KEY));
    }
    if (consume) window.localStorage.removeItem(GOOGLE_PENDING_ROLE_KEY);
  } catch {
    // ignore
  }
  return resolved ?? 'trainer';
}

export type ActiveView =
  | 'overview'
  | 'workouts'
  | 'templates'
  | 'library'
  | 'nutrition'
  | 'calendar'
  | 'clients'
  | 'messages'
  | 'admin'
  | 'profile';

interface AppContextValue {
  authReady: boolean;
  isAuthenticating: boolean;
  isRedirectPending: boolean;
  authError: unknown | null;
  clearAuthError: () => void;
  isPreviewMode: boolean;
  quotaExceeded: boolean;
  dismissQuotaWarning: () => void;
  firebaseUser: FirebaseUser | null;
  profile: UserProfile | null;
  language: AppLanguage;
  theme: AppTheme;
  t: TranslationBundle;
  activeView: ActiveView;
  setActiveView: (view: ActiveView) => void;
  setLanguage: (lang: AppLanguage) => Promise<void>;
  setTheme: (theme: AppTheme) => void;
  toggleTheme: () => void;
  clients: ClientRosterEntry[];
  directory: UserDirectoryEntry[];
  workouts: WorkoutPlan[];
  workoutTemplates: WorkoutTemplate[];
  trainingSessions: TrainingSession[];
  workoutLogs: WorkoutLog[];
  nutritionLogs: NutritionLog[];
  nutritionTargets: NutritionTarget[];
  waterLogs: WaterIntakeLog[];
  bodyMetrics: BodyMetricLog[];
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
  pendingTemplateForBuilder: WorkoutTemplate | null;
  setPendingTemplateForBuilder: (tpl: WorkoutTemplate | null) => void;
  sendTemplateToWorkoutBuilder: (tpl: WorkoutTemplate) => void;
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
  createOrUpdateWorkoutTemplate: (params: {
    id?: string;
    title: string;
    description?: string;
    muscleGroup: string;
    targetLevel?: ExerciseDifficulty;
    estimatedDurationMin?: number;
    exercises: WorkoutExercise[];
  }) => Promise<void>;
  removeWorkoutTemplate: (templateId: string) => Promise<void>;
  assignTemplateToAthlete: (params: {
    template: WorkoutTemplate;
    athleteId: string;
    athleteName: string;
    scheduledDate: string;
  }) => Promise<void>;
  logExerciseAndToggle: (params: {
    workout: WorkoutPlan;
    exerciseId: string;
    actualLoadKg: number;
    actualReps: number;
    completed: boolean;
    notes?: string;
  }) => Promise<void>;
  addStandaloneWorkoutLog: (params: {
    athleteId?: string;
    loggedDate: string;
    workoutTitle?: string;
    exerciseName: string;
    setsCompleted: number;
    repsCompleted: number;
    loadKg: number;
    notes?: string;
  }) => Promise<void>;
  removeWorkoutLog: (logId: string) => Promise<void>;
  saveTrainingSession: (params: {
    title: string;
    muscleGroup: string;
    sessionDate: string;
    notes?: string;
    exercises: WorkoutExercise[];
  }) => Promise<TrainingSession | null>;
  removeTrainingSession: (sessionId: string) => Promise<void>;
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
  sendMessage: (
    input:
      | string
      | {
          text?: string;
          file?: File;
          expectedKind?: ChatAttachmentKind;
          onUploadProgress?: (pct: number) => void;
        }
  ) => Promise<void>;
  deleteMessage: (messageId: string, mode: 'everyone' | 'me') => Promise<void>;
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
  addNutritionLog: (params: {
    loggedDate: string;
    mealType: MealCategory;
    foodName: string;
    calories: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
    notes?: string;
  }) => Promise<void>;
  removeNutritionLog: (logId: string) => Promise<void>;
  saveNutritionTarget: (params: {
    athleteId: string;
    trainerId?: string;
    dailyCalories: number;
    trainingDayBonusCalories: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
    waterTargetMl?: number;
  }) => Promise<void>;
  addWaterLog: (params: {
    loggedDate: string;
    amountMl: number;
    note?: string;
  }) => Promise<void>;
  removeWaterLog: (logId: string) => Promise<void>;
  addBodyMetricLog: (params: {
    loggedDate: string;
    weightKg: number;
    bodyFatPct: number;
    note?: string;
  }) => Promise<void>;
  removeBodyMetricLog: (logId: string) => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authReady, setAuthReady] = useState(false);
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [isRedirectPending, setIsRedirectPending] = useState<boolean>(() =>
    hasPendingGoogleRedirect()
  );
  const [authError, setAuthError] = useState<unknown | null>(null);
  const clearAuthError = () => setAuthError(null);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [language, setLanguageState] = useState<AppLanguage>(() => readStoredLanguage());
  const languageRef = useRef<AppLanguage>(language);
  useEffect(() => {
    languageRef.current = language;
    persistStoredLanguage(language);
  }, [language]);
  const [theme, setThemeState] = useState<AppTheme>(() => readStoredTheme());
  const [activeView, setActiveView] = useState<ActiveView>('overview');
  const authFlowInProgressRef = useRef(false);
  const inFlightGoogleSessionsRef = useRef<Map<string, Promise<UserProfile>>>(new Map());

  useEffect(() => {
    applyThemeToDocument(theme);
    persistTheme(theme);
  }, [theme]);

  const setTheme = (nextTheme: AppTheme) => {
    setThemeState(nextTheme);
  };

  const toggleTheme = () => {
    setThemeState((prev) => getNextTheme(prev));
  };

  // Preview state
  const [isPreviewMode, setIsPreviewMode] = useState(false);
  const [quotaExceeded, setQuotaExceeded] = useState<boolean>(() => isQuotaExceededActive());
  useEffect(() => {
    return subscribeQuotaExceeded(setQuotaExceeded);
  }, []);
  const dismissQuotaWarning = () => clearQuotaExceededFlag();
  const isPreviewModeRef = useRef(false);
  useEffect(() => {
    isPreviewModeRef.current = isPreviewMode;
  }, [isPreviewMode]);
  const [previewUsers, setPreviewUsers] = useState<UserProfile[]>(PREVIEW_USERS);
  const [previewDirectory, setPreviewDirectory] = useState<UserDirectoryEntry[]>(PREVIEW_DIRECTORY);
  const [previewClients, setPreviewClients] = useState<ClientRosterEntry[]>(PREVIEW_CLIENTS);
  const [previewWorkouts, setPreviewWorkouts] = useState<WorkoutPlan[]>(PREVIEW_WORKOUTS);
  const [previewTemplates, setPreviewTemplates] =
    useState<WorkoutTemplate[]>(PREVIEW_WORKOUT_TEMPLATES);
  const [previewLogs, setPreviewLogs] = useState<WorkoutLog[]>(PREVIEW_LOGS);
  const [previewActivities, setPreviewActivities] = useState<ActivityEvent[]>(PREVIEW_ACTIVITIES);
  const [previewConversations, setPreviewConversations] =
    useState<Conversation[]>(PREVIEW_CONVERSATIONS);
  const [previewMessages, setPreviewMessages] =
    useState<Record<string, ChatMessage[]>>(PREVIEW_MESSAGES);
  const [previewCustomExercises, setPreviewCustomExercises] = useState<LibraryExercise[]>([]);
  const [previewNotifications, setPreviewNotifications] =
    useState<AppNotification[]>(PREVIEW_NOTIFICATIONS);
  const [previewNutritionLogs, setPreviewNutritionLogs] =
    useState<NutritionLog[]>(PREVIEW_NUTRITION_LOGS);
  const [previewNutritionTargets, setPreviewNutritionTargets] =
    useState<NutritionTarget[]>(PREVIEW_NUTRITION_TARGETS);
  const [previewWaterLogs, setPreviewWaterLogs] =
    useState<WaterIntakeLog[]>(PREVIEW_WATER_LOGS);
  const [previewBodyMetrics, setPreviewBodyMetrics] =
    useState<BodyMetricLog[]>(PREVIEW_BODY_METRICS);
  const [previewTrainingSessions, setPreviewTrainingSessions] =
    useState<TrainingSession[]>([]);

  // Live Firestore state
  const [liveClients, setLiveClients] = useState<ClientRosterEntry[]>([]);
  const [liveDirectory, setLiveDirectory] = useState<UserDirectoryEntry[]>([]);
  const [liveWorkouts, setLiveWorkouts] = useState<WorkoutPlan[]>([]);
  const [liveTemplates, setLiveTemplates] = useState<WorkoutTemplate[]>([]);
  const [liveTrainingSessions, setLiveTrainingSessions] = useState<TrainingSession[]>([]);
  const [liveLogs, setLiveLogs] = useState<WorkoutLog[]>([]);
  const [liveActivities, setLiveActivities] = useState<ActivityEvent[]>([]);
  const [liveConversations, setLiveConversations] = useState<Conversation[]>([]);
  const [liveMessages, setLiveMessages] = useState<ChatMessage[]>([]);
  const [liveAllUsers, setLiveAllUsers] = useState<UserProfile[]>([]);
  const [liveCustomExercises, setLiveCustomExercises] = useState<LibraryExercise[]>([]);
  const [liveNotifications, setLiveNotifications] = useState<AppNotification[]>([]);
  const [liveNutritionLogs, setLiveNutritionLogs] = useState<NutritionLog[]>([]);
  const [liveNutritionTargets, setLiveNutritionTargets] = useState<NutritionTarget[]>([]);
  const [liveWaterLogs, setLiveWaterLogs] = useState<WaterIntakeLog[]>([]);
  const [liveBodyMetrics, setLiveBodyMetrics] = useState<BodyMetricLog[]>([]);
  const [liveConnectedTrainer, setLiveConnectedTrainer] = useState<UserDirectoryEntry | null>(null);

  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [pendingLibraryExercise, setPendingLibraryExercise] = useState<LibraryExercise | null>(null);
  const [pendingTemplateForBuilder, setPendingTemplateForBuilder] = useState<WorkoutTemplate | null>(null);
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

  const completeGoogleUserSession = async (
    fbUser: FirebaseUser,
    defaultRole: 'trainer' | 'athlete'
  ): Promise<UserProfile> => {
    const existingTask = inFlightGoogleSessionsRef.current.get(fbUser.uid);
    if (existingTask) {
      return existingTask;
    }

    const task = (async () => {
      const existing = await getUserProfile(fbUser.uid);
      if (existing) {
        if (existing.status === 'blocked') {
          await signOut(auth);
          throw new Error('Dieses Konto wurde durch einen Administrator gesperrt.');
        }
        setProfile(existing);
        setLanguageState(existing.language ?? languageRef.current);
        setActiveView(existing.role === 'admin' ? 'admin' : 'overview');
        return existing;
      }

      const email = fbUser.email?.trim() || `${fbUser.uid}@google.user`;
      const created = await createUserProfileAndDirectory({
        uid: fbUser.uid,
        email,
        displayName: buildSafeGoogleDisplayName(fbUser.displayName, email),
        username: buildSafeGoogleUsername(fbUser.displayName, email, fbUser.uid),
        role: defaultRole,
        language: languageRef.current,
      });
      setProfile(created);
      setActiveView('overview');
      return created;
    })();

    inFlightGoogleSessionsRef.current.set(fbUser.uid, task);
    try {
      return await task;
    } finally {
      inFlightGoogleSessionsRef.current.delete(fbUser.uid);
    }
  };

  // Firebase Auth listener & Google redirect completion
  useEffect(() => {
    let cancelled = false;
    let settled = false;
    const redirectPendingAtBoot = hasPendingGoogleRedirect();
    const fallbackTimer = window.setTimeout(
      () => {
        if (!settled) {
          clearGoogleRedirectPending();
          setIsRedirectPending(false);
          setAuthReady(true);
        }
      },
      redirectPendingAtBoot ? 8000 : 1200
    );

    const redirectPromise = getRedirectResult(auth)
      .then(async (redirectCred) => {
        if (cancelled || !redirectCred?.user) return;
        setIsAuthenticating(true);
        const pendingRole = readPendingGoogleRole(true);
        setFirebaseUser(redirectCred.user);
        setIsPreviewMode(false);
        await completeGoogleUserSession(redirectCred.user, pendingRole);
      })
      .catch((err) => {
        if (!cancelled) {
          setAuthError(err);
        }
      })
      .finally(() => {
        clearGoogleRedirectPending();
        if (!cancelled) {
          setIsRedirectPending(false);
          setIsAuthenticating(false);
        }
      });

    const unsub = onAuthStateChanged(
      auth,
      async (user) => {
        settled = true;
        window.clearTimeout(fallbackTimer);
        setFirebaseUser(user);
        try {
          if (user) {
            if (!cancelled) setIsAuthenticating(true);
            setIsPreviewMode(false);
            await redirectPromise.catch(() => {});
            const existing = await getUserProfile(user.uid);
            if (existing) {
              if (existing.status === 'blocked') {
                await signOut(auth).catch(() => {});
                setProfile(null);
                return;
              }
              setProfile(existing);
              setLanguageState(existing.language ?? 'de');
              if (existing.role === 'admin') {
                setActiveView('admin');
              }
            } else if (!authFlowInProgressRef.current) {
              // Recover Google redirect sessions on mobile/PWA where getRedirectResult returns null
              // due to partitioned storage even though Firebase Auth already completed sign-in.
              const pendingRole = readPendingGoogleRole(true);
              await completeGoogleUserSession(user, pendingRole);
            }
          } else if (!isPreviewModeRef.current) {
            setProfile(null);
          }
        } catch (err) {
          if (user && !isPreviewModeRef.current && !cancelled) {
            setAuthError(err);
          }
          if (!isPreviewModeRef.current) {
            setProfile(null);
          }
        } finally {
          if (!cancelled) setIsAuthenticating(false);
          setAuthReady(true);
        }
      },
      (err) => {
        settled = true;
        window.clearTimeout(fallbackTimer);
        if (!cancelled) {
          setAuthError(err);
        }
        setAuthReady(true);
      }
    );

    return () => {
      cancelled = true;
      window.clearTimeout(fallbackTimer);
      unsub();
    };
  }, []);

  // Firestore real-time subscriptions when signed into Firebase
  useEffect(() => {
    if (isPreviewMode || !firebaseUser || !profile) return;

    notificationsHydratedRef.current = false;
    seenNotificationIdsRef.current = new Set();

    const unsubs = [
      subscribeUserProfile(profile.uid, (p) => {
        if (p) {
          if (p.status === 'blocked') {
            signOut(auth).catch(() => {});
            setProfile(null);
            return;
          }
          setProfile(p);
          setLanguageState(p.language ?? 'de');
        }
      }),
      subscribeActiveDirectory(setLiveDirectory),
      subscribeClients(profile.uid, profile.role, setLiveClients),
      subscribeWorkouts(profile.uid, profile.role, setLiveWorkouts),
      subscribeWorkoutTemplates(profile.uid, profile.role, setLiveTemplates),
      subscribeTrainingSessions(profile.uid, profile.role, setLiveTrainingSessions),
      subscribeWorkoutLogs(profile.uid, profile.role, setLiveLogs),
      subscribeNutritionLogs(profile.uid, profile.role, setLiveNutritionLogs),
      subscribeNutritionTargets(profile.uid, profile.role, setLiveNutritionTargets),
      subscribeWaterLogs(profile.uid, profile.role, setLiveWaterLogs),
      subscribeBodyMetrics(profile.uid, profile.role, setLiveBodyMetrics),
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

    if (
      profile.role === 'admin' ||
      (firebaseUser.email === 'victormonteiroloster@gmail.com' && firebaseUser.emailVerified)
    ) {
      unsubs.push(subscribeAllUsersForAdmin(setLiveAllUsers));
    }

    return () => {
      for (const u of unsubs) u();
    };
  }, [isPreviewMode, firebaseUser?.uid, profile?.uid, profile?.role]);

  // Resolve connected trainer for athlete (synchronously in preview mode, via Firestore in live mode)
  const previewConnectedTrainer = useMemo(() => {
    if (!isPreviewMode || !profile) return null;
    const trainerId =
      profile.trainerId ||
      previewClients.find((c) => c.athleteUid === profile.uid)?.trainerId;
    if (!trainerId) return null;
    return previewDirectory.find((d) => d.uid === trainerId) ?? null;
  }, [isPreviewMode, profile, previewClients, previewDirectory]);

  useEffect(() => {
    if (isPreviewMode || !profile) {
      setLiveConnectedTrainer(null);
      return;
    }
    const trainerId =
      profile.trainerId ||
      liveClients.find((c) => c.athleteUid === profile.uid)?.trainerId;

    if (!trainerId) {
      setLiveConnectedTrainer(null);
      return;
    }

    let cancelled = false;
    getDirectoryUserById(trainerId)
      .then((entry) => {
        if (!cancelled) setLiveConnectedTrainer(entry);
      })
      .catch(() => {
        if (!cancelled) setLiveConnectedTrainer(null);
      });
    return () => {
      cancelled = true;
    };
  }, [isPreviewMode, profile?.trainerId, profile?.uid, liveClients]);

  const connectedTrainer = isPreviewMode ? previewConnectedTrainer : liveConnectedTrainer;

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

    const unsub = subscribeConversationMessages(
      activeConversationId,
      profile.uid,
      profile.role,
      setLiveMessages
    );
    return unsub;
  }, [activeConversationId, isPreviewMode, profile?.uid, profile?.role]);

  const enterPreviewMode = (role: UserRole) => {
    const baseChosen =
      PREVIEW_USERS.find((u) => u.role === role) ?? PREVIEW_USERS[0];
    const chosen: UserProfile = { ...baseChosen, language };
    const firstUserConv =
      previewConversations.find(
        (c) => c.userAId === chosen.uid || c.userBId === chosen.uid
      )?.id ?? null;

    setIsPreviewMode(true);
    setProfile(chosen);
    setPreviewUsers((prev) =>
      prev.map((u) => (u.uid === chosen.uid ? { ...u, language } : u))
    );
    setPendingLibraryExercise(null);
    setPendingTemplateForBuilder(null);
    setActiveView(role === 'admin' ? 'admin' : 'overview');
    setActiveConversationId(firstUserConv);
    setAuthReady(true);
  };

  const exitPreviewMode = () => {
    setIsPreviewMode(false);
    setProfile(null);
    setActiveConversationId(null);
    setPendingLibraryExercise(null);
    setPendingTemplateForBuilder(null);
    setActiveView('overview');
  };

  const loginWithEmail = async (email: string, password: string) => {
    setAuthError(null);
    setIsAuthenticating(true);
    authFlowInProgressRef.current = true;
    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      const existing = await getUserProfile(cred.user.uid);
      if (!existing) {
        const resolvedEmail = cred.user.email ?? email.trim();
        const created = await createUserProfileAndDirectory({
          uid: cred.user.uid,
          email: resolvedEmail,
          displayName: buildSafeGoogleDisplayName(cred.user.displayName, resolvedEmail),
          username: buildSafeGoogleUsername(cred.user.displayName, resolvedEmail, cred.user.uid),
          role: 'athlete',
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
    } finally {
      authFlowInProgressRef.current = false;
      setIsAuthenticating(false);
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
    setAuthError(null);
    setIsAuthenticating(true);
    authFlowInProgressRef.current = true;
    try {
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
    } finally {
      authFlowInProgressRef.current = false;
      setIsAuthenticating(false);
    }
  };

  const loginWithGoogle = async (defaultRole: 'trainer' | 'athlete' = 'trainer') => {
    setAuthError(null);
    setIsAuthenticating(true);
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    const runtime = detectAuthRuntimeContext();
    authFlowInProgressRef.current = true;
    let redirected = false;
    try {
      let cred;
      try {
        cred = await signInWithPopup(auth, provider);
      } catch (err) {
        const code = extractFirebaseAuthCode(err);
        if (shouldFallbackToRedirect(code, runtime)) {
          writePendingGoogleRole(defaultRole);
          markGoogleRedirectPending();
          setIsRedirectPending(true);
          redirected = true;
          await signInWithRedirect(auth, provider);
          return;
        }
        throw err;
      }
      await completeGoogleUserSession(cred.user, defaultRole);
    } catch (err) {
      if (redirected) {
        clearGoogleRedirectPending();
        setIsRedirectPending(false);
        redirected = false;
      }
      throw err;
    } finally {
      authFlowInProgressRef.current = false;
      if (!redirected) {
        setIsAuthenticating(false);
      }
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
    clearGoogleRedirectPending();
    setIsRedirectPending(false);
    await signOut(auth);
    setProfile(null);
    setActiveConversationId(null);
    setPendingLibraryExercise(null);
    setPendingTemplateForBuilder(null);
    setActiveView('overview');
  };

  const setLanguage = async (lang: AppLanguage) => {
    setLanguageState(lang);
    persistStoredLanguage(lang);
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

    if (isQuotaExceededActive()) return;

    try {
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
    } catch (err) {
      if (markQuotaExceededIfApplicable(err)) {
        return;
      }
      throw err;
    }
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

  const sendTemplateToWorkoutBuilder = (template: WorkoutTemplate) => {
    setPendingTemplateForBuilder(template);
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
      }).catch((err) => {
        if (!markQuotaExceededIfApplicable(err)) throw err;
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

  const createOrUpdateWorkoutTemplate: AppContextValue['createOrUpdateWorkoutTemplate'] = async (
    params
  ) => {
    if (!profile) return;
    const now = new Date().toISOString();
    const cleanExercises = params.exercises
      .slice(0, BLUEPRINT_LIMITS.MAX_EXERCISES)
      .map((ex, i) => normalizeExerciseInput({ ...ex, completed: false }, i));

    if (isPreviewMode) {
      if (params.id) {
        setPreviewTemplates((prev) =>
          prev.map((tpl) =>
            tpl.id === params.id
              ? {
                  ...tpl,
                  title: sanitizeText(params.title, BLUEPRINT_LIMITS.WORKOUT_TITLE_MAX),
                  description: params.description?.trim()
                    ? sanitizeText(params.description, BLUEPRINT_LIMITS.WORKOUT_DESC_MAX)
                    : undefined,
                  muscleGroup: sanitizeText(params.muscleGroup, BLUEPRINT_LIMITS.MUSCLE_GROUP_MAX),
                  targetLevel: params.targetLevel,
                  estimatedDurationMin: params.estimatedDurationMin,
                  exercises: cleanExercises,
                  updatedAt: now,
                }
              : tpl
          )
        );
      } else {
        const created: WorkoutTemplate = {
          id: `tpl_${Date.now().toString(36)}`,
          trainerId: profile.uid,
          title: sanitizeText(params.title, BLUEPRINT_LIMITS.WORKOUT_TITLE_MAX),
          description: params.description?.trim()
            ? sanitizeText(params.description, BLUEPRINT_LIMITS.WORKOUT_DESC_MAX)
            : undefined,
          muscleGroup: sanitizeText(params.muscleGroup, BLUEPRINT_LIMITS.MUSCLE_GROUP_MAX),
          targetLevel: params.targetLevel,
          estimatedDurationMin: params.estimatedDurationMin,
          exercises: cleanExercises,
          createdAt: now,
          updatedAt: now,
        };
        setPreviewTemplates((prev) => [created, ...prev]);
      }
      return;
    }

    await saveWorkoutTemplate({
      id: params.id,
      trainerId: profile.uid,
      title: params.title,
      description: params.description,
      muscleGroup: params.muscleGroup,
      targetLevel: params.targetLevel,
      estimatedDurationMin: params.estimatedDurationMin,
      exercises: cleanExercises,
    });
  };

  const removeWorkoutTemplate = async (templateId: string) => {
    if (isPreviewMode) {
      setPreviewTemplates((prev) => prev.filter((tpl) => tpl.id !== templateId));
      return;
    }
    await deleteWorkoutTemplate(templateId);
  };

  const assignTemplateToAthlete: AppContextValue['assignTemplateToAthlete'] = async ({
    template,
    athleteId,
    athleteName,
    scheduledDate,
  }) => {
    const draft = templateToWorkoutDraft(template, {
      athleteId,
      athleteName,
      scheduledDate,
    });
    await createOrUpdateWorkout(draft);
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
    const todayIso = getLocalIsoDate();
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
      }).catch((err) => {
        if (!markQuotaExceededIfApplicable(err)) throw err;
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

  const addStandaloneWorkoutLog: AppContextValue['addStandaloneWorkoutLog'] = async (params) => {
    if (!profile) return;
    const now = new Date().toISOString();
    const targetAthleteId =
      profile.role === 'athlete' ? profile.uid : (params.athleteId?.trim() || '');
    if (!targetAthleteId) return;

    const resolvedTrainerId =
      profile.role === 'trainer'
        ? profile.uid
        : connectedTrainer?.uid ?? profile.trainerId;

    const cleanExercise = sanitizeText(params.exerciseName, BLUEPRINT_LIMITS.EXERCISE_NAME_MAX);
    const cleanTitle =
      sanitizeText(params.workoutTitle || '', BLUEPRINT_LIMITS.WORKOUT_TITLE_MAX) ||
      cleanExercise;
    const setsCompleted = Math.min(30, Math.max(1, Math.round(params.setsCompleted)));
    const repsCompleted = Math.min(200, Math.max(1, Math.round(params.repsCompleted)));
    const loadKg = Math.min(1000, Math.max(0, Math.round(Number(params.loadKg) * 10) / 10));
    const volumeKg = calculateExerciseVolume(setsCompleted, repsCompleted, loadKg);
    const cleanNotes = params.notes?.trim() ? sanitizeText(params.notes, 300) : undefined;

    if (isPreviewMode) {
      const entry: WorkoutLog = {
        id: `log_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        athleteId: targetAthleteId,
        trainerId: resolvedTrainerId,
        workoutId: 'standalone',
        workoutTitle: cleanTitle,
        exerciseName: cleanExercise,
        setsCompleted,
        repsCompleted,
        loadKg,
        volumeKg,
        loggedDate: params.loggedDate,
        notes: cleanNotes,
        createdAt: now,
      };
      setPreviewLogs((prev) => [entry, ...prev]);
      if (resolvedTrainerId) {
        setPreviewActivities((prev) => [
          {
            id: `act_${Date.now().toString(36)}`,
            actorId: profile.uid,
            trainerId: resolvedTrainerId,
            athleteId: targetAthleteId,
            type: 'exercise_logged',
            summary: `${profile.displayName} hat ${cleanExercise} (${loadKg} kg × ${repsCompleted}) protokolliert.`,
            createdAt: now,
          },
          ...prev,
        ]);
      }
      return;
    }

    await createWorkoutLogEntry({
      athleteId: targetAthleteId,
      trainerId: resolvedTrainerId,
      workoutId: 'standalone',
      workoutTitle: cleanTitle,
      exerciseName: cleanExercise,
      setsCompleted,
      repsCompleted,
      loadKg,
      volumeKg,
      loggedDate: params.loggedDate,
      notes: cleanNotes,
    });
    if (resolvedTrainerId) {
      await createActivityEvent({
        actorId: profile.uid,
        trainerId: resolvedTrainerId,
        athleteId: targetAthleteId,
        type: 'exercise_logged',
        summary: `${profile.displayName} hat ${cleanExercise} (${loadKg} kg × ${repsCompleted}) protokolliert.`,
      }).catch(() => {});
    }
  };

  const removeWorkoutLog = async (logId: string) => {
    if (isPreviewMode) {
      setPreviewLogs((prev) => prev.filter((l) => l.id !== logId));
      return;
    }
    await deleteWorkoutLogEntry(logId);
  };

  const saveTrainingSession: AppContextValue['saveTrainingSession'] = async (params) => {
    if (!profile) return null;
    const now = new Date().toISOString();
    const cleanTitle = sanitizeText(params.title, BLUEPRINT_LIMITS.WORKOUT_TITLE_MAX);
    const cleanMuscle = sanitizeText(params.muscleGroup, BLUEPRINT_LIMITS.MUSCLE_GROUP_MAX);
    const cleanNotes = params.notes?.trim()
      ? sanitizeText(params.notes, BLUEPRINT_LIMITS.WORKOUT_DESC_MAX)
      : undefined;
    const cleanExercises = params.exercises
      .slice(0, BLUEPRINT_LIMITS.MAX_EXERCISES)
      .map((ex, i) =>
        normalizeExerciseInput(
          {
            ...ex,
            completed: true,
            actualLoadKg: ex.actualLoadKg ?? ex.loadKg,
            actualReps: ex.actualReps ?? (parseInt(ex.reps, 10) || 10),
            completedAt: now,
          },
          i
        )
      );
    const totalVolumeKg = Math.min(
      500000,
      Math.max(0, computeTrainingSessionVolume(cleanExercises))
    );
    const resolvedTrainerId =
      profile.role === 'trainer'
        ? profile.uid
        : connectedTrainer?.uid ?? profile.trainerId;

    if (isPreviewMode) {
      const sessionId = `ts_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
      const entry: TrainingSession = {
        id: sessionId,
        userId: profile.uid,
        userName: profile.displayName,
        title: cleanTitle,
        muscleGroup: cleanMuscle,
        sessionDate: params.sessionDate,
        notes: cleanNotes,
        exercises: cleanExercises,
        totalVolumeKg,
        createdAt: now,
        updatedAt: now,
      };
      setPreviewTrainingSessions((prev) => [entry, ...prev]);

      const syncedLogs: WorkoutLog[] = cleanExercises.map((ex, idx) => {
        const setsDone = Math.min(30, Math.max(1, Math.round(ex.sets)));
        const repsDone = Math.min(
          200,
          Math.max(1, Math.round(ex.actualReps ?? (parseInt(ex.reps, 10) || 10)))
        );
        const loadDone = Math.min(1000, Math.max(0, Number(ex.actualLoadKg ?? ex.loadKg ?? 0)));
        return {
          id: `log_${Date.now().toString(36)}_${idx}`,
          athleteId: profile.uid,
          trainerId: resolvedTrainerId,
          workoutId: 'standalone',
          workoutTitle: cleanTitle,
          exerciseName: ex.name,
          setsCompleted: setsDone,
          repsCompleted: repsDone,
          loadKg: loadDone,
          volumeKg: calculateExerciseVolume(setsDone, repsDone, loadDone),
          loggedDate: params.sessionDate,
          notes: cleanNotes ? sanitizeText(cleanNotes, 300) : undefined,
          createdAt: now,
        };
      });
      setPreviewLogs((prev) => [...syncedLogs, ...prev]);

      if (resolvedTrainerId) {
        setPreviewActivities((prev) => [
          {
            id: `act_${Date.now().toString(36)}`,
            actorId: profile.uid,
            trainerId: resolvedTrainerId,
            athleteId: profile.uid,
            type: 'workout_completed',
            summary: `${profile.displayName} hat „${cleanTitle}“ gespeichert.`,
            createdAt: now,
          },
          ...prev,
        ]);
      }
      return entry;
    }

    const sessionId = await createTrainingSessionEntry({
      userId: profile.uid,
      userName: profile.displayName,
      title: cleanTitle,
      muscleGroup: cleanMuscle,
      sessionDate: params.sessionDate,
      notes: cleanNotes,
      exercises: cleanExercises,
    });

    for (const ex of cleanExercises) {
      const setsDone = Math.min(30, Math.max(1, Math.round(ex.sets)));
      const repsDone = Math.min(
        200,
        Math.max(1, Math.round(ex.actualReps ?? (parseInt(ex.reps, 10) || 10)))
      );
      const loadDone = Math.min(1000, Math.max(0, Number(ex.actualLoadKg ?? ex.loadKg ?? 0)));
      await createWorkoutLogEntry({
        athleteId: profile.uid,
        trainerId: resolvedTrainerId,
        workoutId: 'standalone',
        workoutTitle: cleanTitle,
        exerciseName: ex.name,
        setsCompleted: setsDone,
        repsCompleted: repsDone,
        loadKg: loadDone,
        volumeKg: calculateExerciseVolume(setsDone, repsDone, loadDone),
        loggedDate: params.sessionDate,
        notes: cleanNotes ? sanitizeText(cleanNotes, 300) : undefined,
      });
    }

    if (resolvedTrainerId && profile.role === 'athlete') {
      await createActivityEvent({
        actorId: profile.uid,
        trainerId: resolvedTrainerId,
        athleteId: profile.uid,
        type: 'workout_completed',
        summary: `${profile.displayName} hat „${cleanTitle}“ gespeichert.`,
      }).catch(() => {});
    }

    return {
      id: sessionId,
      userId: profile.uid,
      userName: profile.displayName,
      title: cleanTitle,
      muscleGroup: cleanMuscle,
      sessionDate: params.sessionDate,
      notes: cleanNotes,
      exercises: cleanExercises,
      totalVolumeKg,
      createdAt: now,
      updatedAt: now,
    };
  };

  const removeTrainingSession = async (sessionId: string) => {
    if (isPreviewMode) {
      setPreviewTrainingSessions((prev) => prev.filter((s) => s.id !== sessionId));
      return;
    }
    await deleteTrainingSessionEntry(sessionId);
  };

  const markEntireWorkoutCompleted = async (workout: WorkoutPlan) => {
    if (!profile) return;
    const now = new Date().toISOString();
    const todayIso = getLocalIsoDate();
    const newlyCompleted = workout.exercises.filter((ex) => !ex.completed);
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
      if (newlyCompleted.length > 0) {
        const addedLogs: WorkoutLog[] = newlyCompleted.map((ex, idx) => {
          const actualLoad = ex.actualLoadKg ?? ex.loadKg;
          const actualReps = ex.actualReps ?? (parseInt(ex.reps, 10) || 10);
          return {
            id: `log_${Date.now().toString(36)}_${idx}`,
            athleteId: workout.athleteId,
            trainerId: workout.trainerId,
            workoutId: workout.id,
            workoutTitle: workout.title,
            exerciseName: ex.name,
            setsCompleted: ex.sets,
            repsCompleted: actualReps,
            loadKg: actualLoad,
            volumeKg: calculateExerciseVolume(ex.sets, actualReps, actualLoad),
            loggedDate: todayIso,
            createdAt: now,
          };
        });
        setPreviewLogs((prev) => [...addedLogs, ...prev]);
      }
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
    for (const ex of newlyCompleted) {
      const actualLoad = ex.actualLoadKg ?? ex.loadKg;
      const actualReps = ex.actualReps ?? (parseInt(ex.reps, 10) || 10);
      await createWorkoutLogEntry({
        athleteId: workout.athleteId,
        trainerId: workout.trainerId,
        workoutId: workout.id,
        workoutTitle: workout.title,
        exerciseName: ex.name,
        setsCompleted: ex.sets,
        repsCompleted: actualReps,
        loadKg: actualLoad,
        volumeKg: calculateExerciseVolume(ex.sets, actualReps, actualLoad),
        loggedDate: todayIso,
      });
    }
    await createActivityEvent({
      actorId: profile.uid,
      trainerId: workout.trainerId,
      athleteId: workout.athleteId,
      type: 'workout_completed',
      summary: `${profile.displayName} hat „${workout.title}“ abgeschlossen.`,
    }).catch((err) => {
      if (!markQuotaExceededIfApplicable(err)) throw err;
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
      setPreviewDirectory((prev) =>
        prev.map((d) => (d.uid === profile.uid ? { ...d, trainerId: trainer.uid } : d))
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

    const convId = buildConversationId(profile.uid, peer.uid);
    const existingConv = liveConversations.find((c) => c.id === convId);
    if (existingConv) {
      setActiveConversationId(existingConv.id);
      setActiveView('messages');
      return;
    }

    const conv = await ensureConversation(profile, peer);
    setActiveConversationId(conv.id);
    setActiveView('messages');
  };

  const sendMessage: AppContextValue['sendMessage'] = async (input) => {
    if (!profile || !activeConversationId) return;
    const rawText = typeof input === 'string' ? input : (input.text ?? '');
    const file = typeof input === 'string' ? undefined : input.file;
    const expectedKind = typeof input === 'string' ? undefined : input.expectedKind;
    const onUploadProgress = typeof input === 'string' ? undefined : input.onUploadProgress;

    const clean = rawText.trim();
    if (!clean && !file) return;

    const currentConvs = isPreviewMode ? previewConversations : liveConversations;
    const conv = currentConvs.find((c) => c.id === activeConversationId);
    if (!conv) return;

    const isA = conv.userAId === profile.uid;
    const recipientId = isA ? conv.userBId : conv.userAId;

    const { formatAttachmentPreviewLabel, validateChatMediaFile } = await import('../utils/messaging');

    if (isPreviewMode) {
      let attachment: ChatAttachment | undefined;
      if (file) {
        const check = validateChatMediaFile(file, expectedKind);
        if (!check.ok) {
          throw new Error(`Invalid attachment: ${check.errorCode}`);
        }
        onUploadProgress?.(45);
        const objectUrl = URL.createObjectURL(file);
        onUploadProgress?.(100);
        attachment = {
          kind: check.kind,
          url: objectUrl,
          fileName: check.safeFileName,
          mimeType: check.mimeType,
          sizeBytes: check.sizeBytes,
        };
      }

      const now = new Date().toISOString();
      const previewLabel = clean
        ? clean
        : attachment
          ? formatAttachmentPreviewLabel(attachment.kind, attachment.fileName, language)
          : '';
      const msg: ChatMessage = {
        id: `msg_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        conversationId: conv.id,
        senderId: profile.uid,
        recipientId,
        senderName: profile.displayName,
        text: clean,
        ...(attachment ? { attachment } : {}),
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
                lastMessage: previewLabel.slice(0, 400),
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
        body: previewLabel.slice(0, 140),
        targetView: 'messages',
        referenceId: conv.id,
      });
      return;
    }

    let attachment: ChatAttachment | undefined;
    if (file) {
      attachment = await uploadChatAttachment({
        conversationId: conv.id,
        senderId: profile.uid,
        recipientId,
        file,
        expectedKind,
        onProgress: onUploadProgress,
      });
    }

    const notificationBody = clean
      ? clean.slice(0, 140)
      : attachment
        ? formatAttachmentPreviewLabel(attachment.kind, attachment.fileName, language).slice(0, 140)
        : '';

    await sendConversationMessage(conv, profile, clean, attachment);
    try {
      await emitNotification({
        recipientId,
        type: 'message_received',
        title: `Neue Nachricht von ${profile.displayName}`.slice(0, 120),
        body: notificationBody.length >= 2 ? notificationBody : '[Nachricht]',
        targetView: 'messages',
        referenceId: conv.id,
      });
    } catch {
      // Secondary notification failure must not report a successfully sent message as failed
    }
  };

  const deleteMessage: AppContextValue['deleteMessage'] = async (messageId, mode) => {
    if (!profile) return;
    const conv = activeData.conversations.find((c) => c.id === activeConversationId);
    const targetMsg = activeData.activeMessages.find((m) => m.id === messageId);
    if (!conv || !targetMsg) return;

    if (mode === 'everyone' && (targetMsg.senderId !== profile.uid || targetMsg.deletedForEveryone)) {
      throw new Error('Cannot delete this message for everyone.');
    }

    const { formatDeletedMessagePreview } = await import('../utils/messaging');
    const isLatestMessage =
      activeData.activeMessages[activeData.activeMessages.length - 1]?.id === targetMsg.id;

    if (isPreviewMode) {
      const now = new Date().toISOString();
      setPreviewMessages((prev) => ({
        ...prev,
        [conv.id]: (prev[conv.id] ?? []).map((m) => {
          if (m.id !== targetMsg.id) return m;
          if (mode === 'everyone') {
            return {
              ...m,
              text: '',
              attachment: undefined,
              deletedForEveryone: true,
              deletedAt: now,
            };
          }
          const existingDeletedFor = Array.isArray(m.deletedForUsers) ? m.deletedForUsers : [];
          if (existingDeletedFor.includes(profile.uid)) return m;
          return {
            ...m,
            deletedForUsers: [...existingDeletedFor, profile.uid],
          };
        }),
      }));

      if (mode === 'everyone' && isLatestMessage) {
        setPreviewConversations((prev) =>
          prev.map((c) =>
            c.id === conv.id
              ? {
                  ...c,
                  lastMessage: formatDeletedMessagePreview(language),
                  updatedAt: now,
                }
              : c
          )
        );
      }
      return;
    }

    await deleteConversationMessage({
      conversation: conv,
      message: targetMsg,
      currentUid: profile.uid,
      mode,
      language,
      isLatestMessage,
    });
  };

  const updateProfileSettings: AppContextValue['updateProfileSettings'] = async (updates) => {
    if (!profile) return;
    setLanguageState(updates.language);
    if (isPreviewMode) {
      const updatedAt = new Date().toISOString();
      const updated: UserProfile = {
        ...profile,
        displayName: updates.displayName,
        username: updates.username,
        specialtyOrGoal: updates.specialtyOrGoal,
        bio: updates.bio,
        language: updates.language,
        updatedAt,
      };
      setProfile(updated);
      setPreviewUsers((prev) => prev.map((u) => (u.uid === profile.uid ? updated : u)));
      setPreviewDirectory((prev) =>
        prev.map((d) =>
          d.uid === profile.uid
            ? {
                ...d,
                displayName: updates.displayName,
                username: updates.username,
                usernameLower: updates.username.toLowerCase(),
                specialtyOrGoal: updates.specialtyOrGoal,
                updatedAt,
              }
            : d
        )
      );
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

  const addNutritionLog: AppContextValue['addNutritionLog'] = async (params) => {
    if (!profile) return;
    const resolvedTrainerId =
      profile.trainerId || connectedTrainer?.uid || undefined;
    const now = new Date().toISOString();

    if (isPreviewMode) {
      const entry: NutritionLog = {
        id: `nut_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        athleteId: profile.uid,
        trainerId: resolvedTrainerId,
        loggedDate: params.loggedDate,
        mealType: params.mealType,
        foodName: sanitizeText(params.foodName, NUTRITION_LIMITS.FOOD_NAME_MAX),
        calories: Math.min(NUTRITION_LIMITS.MAX_CALORIES, Math.max(0, Math.round(params.calories))),
        proteinG: Math.min(NUTRITION_LIMITS.MAX_PROTEIN_G, Math.max(0, Math.round(params.proteinG * 10) / 10)),
        carbsG: Math.min(NUTRITION_LIMITS.MAX_CARBS_G, Math.max(0, Math.round(params.carbsG * 10) / 10)),
        fatG: Math.min(NUTRITION_LIMITS.MAX_FAT_G, Math.max(0, Math.round(params.fatG * 10) / 10)),
        notes: params.notes?.trim() ? sanitizeText(params.notes, NUTRITION_LIMITS.NOTES_MAX) : undefined,
        createdAt: now,
        updatedAt: now,
      };
      setPreviewNutritionLogs((prev) => [entry, ...prev]);
      return;
    }

    await createNutritionLogEntry({
      athleteId: profile.uid,
      trainerId: resolvedTrainerId,
      ...params,
    });
  };

  const removeNutritionLog = async (logId: string) => {
    if (isPreviewMode) {
      setPreviewNutritionLogs((prev) => prev.filter((l) => l.id !== logId));
      return;
    }
    await deleteNutritionLogEntry(logId);
  };

  const saveNutritionTarget: AppContextValue['saveNutritionTarget'] = async (params) => {
    if (!profile) return;
    const resolvedTrainerId =
      params.trainerId ||
      (profile.role === 'trainer' ? profile.uid : profile.trainerId || connectedTrainer?.uid);
    const now = new Date().toISOString();

    if (isPreviewMode) {
      setPreviewNutritionTargets((prev) => {
        const existingItem = prev.find((item) => item.athleteId === params.athleteId);
        const updated: NutritionTarget = {
          athleteId: params.athleteId,
          trainerId: resolvedTrainerId,
          dailyCalories: Math.round(params.dailyCalories),
          trainingDayBonusCalories: Math.round(params.trainingDayBonusCalories),
          proteinG: Math.round(params.proteinG),
          carbsG: Math.round(params.carbsG),
          fatG: Math.round(params.fatG),
          waterTargetMl:
            params.waterTargetMl !== undefined
              ? Math.round(params.waterTargetMl)
              : existingItem?.waterTargetMl,
          updatedBy: profile.uid,
          createdAt: existingItem ? existingItem.createdAt : now,
          updatedAt: now,
        };
        return existingItem
          ? prev.map((item) => (item.athleteId === params.athleteId ? updated : item))
          : [updated, ...prev];
      });
      return;
    }

    await upsertNutritionTarget({
      athleteId: params.athleteId,
      trainerId: resolvedTrainerId,
      dailyCalories: params.dailyCalories,
      trainingDayBonusCalories: params.trainingDayBonusCalories,
      proteinG: params.proteinG,
      carbsG: params.carbsG,
      fatG: params.fatG,
      waterTargetMl: params.waterTargetMl,
      updatedBy: profile.uid,
    });
  };

  const addWaterLog: AppContextValue['addWaterLog'] = async (params) => {
    if (!profile) return;
    const resolvedTrainerId = profile.trainerId || connectedTrainer?.uid || undefined;
    const now = new Date().toISOString();

    if (isPreviewMode) {
      const entry: WaterIntakeLog = {
        id: `wat_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        athleteId: profile.uid,
        trainerId: resolvedTrainerId,
        loggedDate: params.loggedDate,
        amountMl: Math.min(
          WATER_LIMITS.MAX_ENTRY_ML,
          Math.max(WATER_LIMITS.MIN_ENTRY_ML, Math.round(params.amountMl))
        ),
        note: params.note?.trim() ? sanitizeText(params.note, WATER_LIMITS.NOTE_MAX) : undefined,
        createdAt: now,
        updatedAt: now,
      };
      setPreviewWaterLogs((prev) => [entry, ...prev]);
      return;
    }

    await createWaterLogEntry({
      athleteId: profile.uid,
      trainerId: resolvedTrainerId,
      ...params,
    });
  };

  const removeWaterLog = async (logId: string) => {
    if (isPreviewMode) {
      setPreviewWaterLogs((prev) => prev.filter((l) => l.id !== logId));
      return;
    }
    await deleteWaterLogEntry(logId);
  };

  const addBodyMetricLog: AppContextValue['addBodyMetricLog'] = async (params) => {
    if (!profile) return;
    const resolvedTrainerId = profile.trainerId || connectedTrainer?.uid || undefined;
    const now = new Date().toISOString();

    if (isPreviewMode) {
      const cleanWeight = Math.min(
        BODY_METRIC_LIMITS.MAX_WEIGHT_KG,
        Math.max(BODY_METRIC_LIMITS.MIN_WEIGHT_KG, Math.round(params.weightKg * 10) / 10)
      );
      const cleanBodyFat = Math.min(
        BODY_METRIC_LIMITS.MAX_BODY_FAT_PCT,
        Math.max(BODY_METRIC_LIMITS.MIN_BODY_FAT_PCT, Math.round(params.bodyFatPct * 10) / 10)
      );
      const entry: BodyMetricLog = {
        id: `bm_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        athleteId: profile.uid,
        trainerId: resolvedTrainerId,
        loggedDate: params.loggedDate,
        weightKg: cleanWeight,
        bodyFatPct: cleanBodyFat,
        note: params.note?.trim()
          ? sanitizeText(params.note, BODY_METRIC_LIMITS.NOTE_MAX)
          : undefined,
        createdAt: now,
        updatedAt: now,
      };
      setPreviewBodyMetrics((prev) => [entry, ...prev]);
      return;
    }

    await createBodyMetricEntry({
      athleteId: profile.uid,
      trainerId: resolvedTrainerId,
      ...params,
    });
  };

  const removeBodyMetricLog = async (logId: string) => {
    if (isPreviewMode) {
      setPreviewBodyMetrics((prev) => prev.filter((l) => l.id !== logId));
      return;
    }
    await deleteBodyMetricEntry(logId);
  };

  const activeData = useMemo(() => {
    if (!profile) {
      return {
        clients: [] as ClientRosterEntry[],
        directory: [] as UserDirectoryEntry[],
        workouts: [] as WorkoutPlan[],
        workoutTemplates: [] as WorkoutTemplate[],
        trainingSessions: [] as TrainingSession[],
        workoutLogs: [] as WorkoutLog[],
        nutritionLogs: [] as NutritionLog[],
        nutritionTargets: [] as NutritionTarget[],
        waterLogs: [] as WaterIntakeLog[],
        bodyMetrics: [] as BodyMetricLog[],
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
        workoutTemplates:
          role === 'admin'
            ? previewTemplates
            : role === 'trainer'
            ? previewTemplates.filter((tpl) => tpl.trainerId === uid)
            : [],
        trainingSessions:
          role === 'admin'
            ? previewTrainingSessions
            : previewTrainingSessions.filter((s) => s.userId === uid),
        workoutLogs:
          role === 'admin'
            ? previewLogs
            : previewLogs.filter((l) =>
                role === 'trainer' ? l.trainerId === uid : l.athleteId === uid
              ),
        nutritionLogs:
          role === 'admin'
            ? previewNutritionLogs
            : previewNutritionLogs.filter((l) =>
                role === 'trainer' ? l.trainerId === uid : l.athleteId === uid
              ),
        nutritionTargets:
          role === 'admin'
            ? previewNutritionTargets
            : previewNutritionTargets.filter((item) =>
                role === 'trainer' ? item.trainerId === uid : item.athleteId === uid
              ),
        waterLogs:
          role === 'admin'
            ? previewWaterLogs
            : previewWaterLogs.filter((l) =>
                role === 'trainer' ? l.trainerId === uid : l.athleteId === uid
              ),
        bodyMetrics:
          role === 'admin'
            ? previewBodyMetrics
            : previewBodyMetrics.filter((m) =>
                role === 'trainer' ? m.trainerId === uid : m.athleteId === uid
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
      workoutTemplates: liveTemplates,
      trainingSessions: liveTrainingSessions,
      workoutLogs: liveLogs,
      nutritionLogs: liveNutritionLogs,
      nutritionTargets: liveNutritionTargets,
      waterLogs: liveWaterLogs,
      bodyMetrics: liveBodyMetrics,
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
    previewTemplates,
    previewTrainingSessions,
    previewLogs,
    previewNutritionLogs,
    previewNutritionTargets,
    previewWaterLogs,
    previewBodyMetrics,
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
    liveTemplates,
    liveTrainingSessions,
    liveLogs,
    liveNutritionLogs,
    liveNutritionTargets,
    liveWaterLogs,
    liveBodyMetrics,
    liveActivities,
    liveConversations,
    liveMessages,
    liveAllUsers,
    liveCustomExercises,
    liveNotifications,
  ]);

  const value: AppContextValue = {
    authReady,
    isAuthenticating,
    isRedirectPending,
    authError,
    clearAuthError,
    isPreviewMode,
    quotaExceeded,
    dismissQuotaWarning,
    firebaseUser,
    profile,
    language,
    theme,
    t: TRANSLATIONS[language],
    activeView,
    setActiveView,
    setLanguage,
    setTheme,
    toggleTheme,
    ...activeData,
    activeConversationId,
    setActiveConversationId,
    connectedTrainer,
    pendingLibraryExercise,
    setPendingLibraryExercise,
    sendLibraryExerciseToWorkoutBuilder,
    pendingTemplateForBuilder,
    setPendingTemplateForBuilder,
    sendTemplateToWorkoutBuilder,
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
    createOrUpdateWorkoutTemplate,
    removeWorkoutTemplate,
    assignTemplateToAthlete,
    logExerciseAndToggle,
    addStandaloneWorkoutLog,
    removeWorkoutLog,
    saveTrainingSession,
    removeTrainingSession,
    markEntireWorkoutCompleted,
    createClient,
    removeClient,
    lookupUser,
    connectToTrainer,
    openChatWithUser,
    sendMessage,
    deleteMessage,
    updateProfileSettings,
    adminEditUser,
    adminDeleteUser,
    addNutritionLog,
    removeNutritionLog,
    saveNutritionTarget,
    addWaterLog,
    removeWaterLog,
    addBodyMetricLog,
    removeBodyMetricLog,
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
