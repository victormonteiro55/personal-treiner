export type UserRole = 'trainer' | 'athlete' | 'admin';
export type AccountStatus = 'active' | 'blocked';
export type AppLanguage = 'de' | 'en' | 'pt';
export type AppTheme = 'light' | 'dark';
export type WorkoutStatus = 'planned' | 'in_progress' | 'completed';
export type ActivityType =
  | 'workout_created'
  | 'workout_completed'
  | 'exercise_logged'
  | 'client_connected';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  username: string;
  role: UserRole;
  status: AccountStatus;
  trainerId?: string;
  specialtyOrGoal?: string;
  bio?: string;
  language: AppLanguage;
  createdAt: string;
  updatedAt: string;
}

export interface UserDirectoryEntry {
  uid: string;
  displayName: string;
  username: string;
  usernameLower: string;
  emailHash: string;
  role: UserRole;
  status: AccountStatus;
  trainerId?: string;
  specialtyOrGoal?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ClientRosterEntry {
  id: string;
  trainerId: string;
  athleteUid?: string;
  name: string;
  goal: string;
  notes?: string;
  targetSessionsPerWeek: number;
  status: 'active' | 'paused';
  createdAt: string;
  updatedAt: string;
}

export type ExerciseDifficulty = 'Anfänger' | 'Fortgeschritten' | 'Profi';

export interface WorkoutExercise {
  id: string;
  libraryExerciseId?: string;
  name: string;
  muscleGroup?: string;
  equipment?: string;
  description?: string;
  instructions?: string[];
  videoUrl?: string;
  sets: number;
  reps: string;
  loadKg: number;
  restSec: number;
  notes?: string;
  completed: boolean;
  actualLoadKg?: number;
  actualReps?: number;
  completedAt?: string;
}

export interface LibraryExercise {
  id: string;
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
  isCustom?: boolean;
  createdBy?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface WorkoutPlan {
  id: string;
  trainerId: string;
  athleteId: string;
  athleteName: string;
  title: string;
  description?: string;
  muscleGroup: string;
  scheduledDate: string; // YYYY-MM-DD
  status: WorkoutStatus;
  exercises: WorkoutExercise[];
  createdAt: string;
  updatedAt: string;
}

export interface WorkoutTemplate {
  id: string;
  trainerId: string;
  title: string;
  description?: string;
  muscleGroup: string;
  targetLevel?: ExerciseDifficulty;
  estimatedDurationMin?: number;
  exercises: WorkoutExercise[];
  createdAt: string;
  updatedAt: string;
}

export interface TrainingSession {
  id: string;
  userId: string;
  userName?: string;
  title: string;
  muscleGroup: string;
  sessionDate: string; // YYYY-MM-DD
  notes?: string;
  exercises: WorkoutExercise[];
  totalVolumeKg: number;
  createdAt: string;
  updatedAt: string;
}

export interface WorkoutLog {
  id: string;
  athleteId: string;
  trainerId?: string;
  workoutId: string;
  workoutTitle: string;
  exerciseName: string;
  setsCompleted: number;
  repsCompleted: number;
  loadKg: number;
  volumeKg: number;
  loggedDate: string; // YYYY-MM-DD
  notes?: string;
  createdAt: string;
}

export interface Conversation {
  id: string;
  userAId: string;
  userBId: string;
  userAName: string;
  userBName: string;
  userARole: UserRole;
  userBRole: UserRole;
  lastMessage?: string;
  lastSenderId?: string;
  unreadForA: number;
  unreadForB: number;
  createdAt: string;
  updatedAt: string;
}

export type ChatAttachmentKind = 'image' | 'pdf' | 'video' | 'audio';

export interface ChatAttachment {
  kind: ChatAttachmentKind;
  url?: string;
  mediaId?: string;
  chunkCount?: number;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  storagePath?: string;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  senderId: string;
  recipientId: string;
  senderName: string;
  text: string;
  attachment?: ChatAttachment;
  deletedForEveryone?: boolean;
  deletedAt?: string;
  deletedForUsers?: string[];
  createdAt: string;
}

export interface ActivityEvent {
  id: string;
  actorId: string;
  trainerId: string;
  athleteId?: string;
  type: ActivityType;
  summary: string;
  createdAt: string;
}

export type NotificationType =
  | 'workout_assigned'
  | 'message_received'
  | 'workout_logged'
  | 'workout_completed';

export type NotificationTargetView =
  | 'overview'
  | 'workouts'
  | 'calendar'
  | 'messages'
  | 'library';

export interface AppNotification {
  id: string;
  recipientId: string;
  senderId: string;
  senderName: string;
  type: NotificationType;
  title: string;
  body: string;
  targetView: NotificationTargetView;
  referenceId?: string;
  read: boolean;
  createdAt: string;
  updatedAt: string;
}

export type MealCategory =
  | 'breakfast'
  | 'lunch'
  | 'dinner'
  | 'snack'
  | 'pre_post_workout';

export interface NutritionLog {
  id: string;
  athleteId: string;
  trainerId?: string;
  loggedDate: string; // YYYY-MM-DD
  mealType: MealCategory;
  foodName: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface NutritionTarget {
  athleteId: string;
  trainerId?: string;
  dailyCalories: number;
  trainingDayBonusCalories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  waterTargetMl?: number;
  updatedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface WaterIntakeLog {
  id: string;
  athleteId: string;
  trainerId?: string;
  loggedDate: string; // YYYY-MM-DD
  amountMl: number;
  note?: string;
  createdAt: string;
  updatedAt: string;
}

export interface BodyMetricLog {
  id: string;
  athleteId: string;
  trainerId?: string;
  loggedDate: string; // YYYY-MM-DD
  weightKg: number;
  bodyFatPct: number;
  note?: string;
  createdAt: string;
  updatedAt: string;
}
