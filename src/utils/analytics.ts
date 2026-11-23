import type {
  AppNotification,
  Conversation,
  LibraryExercise,
  UserProfile,
  WorkoutExercise,
  WorkoutLog,
  WorkoutPlan,
} from '../types/fitness';

export interface WeeklyVolumePoint {
  label: string;
  date: string;
  volumeKg: number;
  sessionsCount: number;
}

export interface PlatformStats {
  totalUsers: number;
  trainersCount: number;
  athletesCount: number;
  blockedCount: number;
  totalWorkouts: number;
  completedWorkouts: number;
  totalLogs: number;
  totalVolumeKg: number;
}

export function calculateExerciseVolume(sets: number, repsInput: number | string, loadKg: number): number {
  const parsedReps = typeof repsInput === 'number' ? repsInput : parseInt(String(repsInput), 10);
  const safeSets = Math.max(0, sets);
  const safeReps = Number.isFinite(parsedReps) && parsedReps > 0 ? parsedReps : 0;
  const safeLoad = Math.max(0, loadKg);
  return Math.round(safeSets * safeReps * safeLoad * 10) / 10;
}

export function calculateWorkoutCompletion(exercises: WorkoutExercise[]): {
  completedCount: number;
  totalCount: number;
  percent: number;
} {
  const totalCount = exercises.length;
  if (totalCount === 0) {
    return { completedCount: 0, totalCount: 0, percent: 0 };
  }
  const completedCount = exercises.filter((e) => e.completed).length;
  const percent = Math.round((completedCount / totalCount) * 100);
  return { completedCount, totalCount, percent };
}

export function deriveWorkoutStatus(exercises: WorkoutExercise[]): 'planned' | 'in_progress' | 'completed' {
  if (exercises.length === 0) return 'planned';
  const done = exercises.filter((e) => e.completed).length;
  if (done === 0) return 'planned';
  if (done === exercises.length) return 'completed';
  return 'in_progress';
}

export function buildDailyVolumeSeries(logs: WorkoutLog[], days = 7, referenceDate = new Date()): WeeklyVolumePoint[] {
  const points: WeeklyVolumePoint[] = [];
  const map = new Map<string, { volumeKg: number; sessions: Set<string> }>();

  for (const log of logs) {
    const entry = map.get(log.loggedDate) ?? { volumeKg: 0, sessions: new Set<string>() };
    entry.volumeKg += log.volumeKg;
    entry.sessions.add(log.workoutId);
    map.set(log.loggedDate, entry);
  }

  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(referenceDate);
    d.setDate(referenceDate.getDate() - i);
    const iso = d.toISOString().slice(0, 10);
    const dayLabel = d.toLocaleDateString('de-DE', { weekday: 'short' });
    const entry = map.get(iso);
    points.push({
      label: dayLabel,
      date: iso,
      volumeKg: Math.round(entry?.volumeKg ?? 0),
      sessionsCount: entry?.sessions.size ?? 0,
    });
  }

  return points;
}

export function countUnreadMessages(conversations: Conversation[], currentUid: string): number {
  return conversations.reduce((total, conv) => {
    if (conv.userAId === currentUid) return total + (conv.unreadForA || 0);
    if (conv.userBId === currentUid) return total + (conv.unreadForB || 0);
    return total;
  }, 0);
}

export function countUnreadNotifications(notifications: AppNotification[]): number {
  return notifications.reduce((total, n) => total + (n.read ? 0 : 1), 0);
}

export function filterExerciseLibrary(
  exercises: LibraryExercise[],
  filters: { query?: string; muscleGroup?: string; equipment?: string; difficulty?: string }
): LibraryExercise[] {
  const q = (filters.query ?? '').trim().toLowerCase();
  const mg = (filters.muscleGroup ?? 'all').trim();
  const eq = (filters.equipment ?? 'all').trim();
  const diff = (filters.difficulty ?? 'all').trim();

  return exercises.filter((item) => {
    if (mg !== 'all' && item.muscleGroup !== mg) return false;
    if (eq !== 'all' && item.equipment !== eq) return false;
    if (diff !== 'all' && item.difficulty !== diff) return false;
    if (!q) return true;
    return (
      item.name.toLowerCase().includes(q) ||
      item.muscleGroup.toLowerCase().includes(q) ||
      item.equipment.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q)
    );
  });
}

export function libraryExerciseToWorkoutExercise(
  item: LibraryExercise,
  indexOffset = 0
): WorkoutExercise {
  return {
    id: `ex_${Date.now().toString(36)}_${indexOffset}`,
    libraryExerciseId: item.id,
    name: item.name,
    muscleGroup: item.muscleGroup,
    equipment: item.equipment,
    description: item.description,
    instructions: [...item.instructions],
    videoUrl: item.videoUrl,
    sets: item.defaultSets,
    reps: item.defaultReps,
    loadKg: item.equipment === 'Körpergewicht' ? 0 : 20,
    restSec: item.defaultRestSec,
    notes: item.instructions[0] ?? '',
    completed: false,
  };
}

export function computePlatformStats(
  users: UserProfile[],
  workouts: WorkoutPlan[],
  logs: WorkoutLog[]
): PlatformStats {
  return {
    totalUsers: users.length,
    trainersCount: users.filter((u) => u.role === 'trainer').length,
    athletesCount: users.filter((u) => u.role === 'athlete').length,
    blockedCount: users.filter((u) => u.status === 'blocked').length,
    totalWorkouts: workouts.length,
    completedWorkouts: workouts.filter((w) => w.status === 'completed').length,
    totalLogs: logs.length,
    totalVolumeKg: Math.round(logs.reduce((acc, l) => acc + l.volumeKg, 0)),
  };
}

export function groupWorkoutsByDate(workouts: WorkoutPlan[]): Record<string, WorkoutPlan[]> {
  const grouped: Record<string, WorkoutPlan[]> = {};
  for (const w of workouts) {
    if (!grouped[w.scheduledDate]) {
      grouped[w.scheduledDate] = [];
    }
    grouped[w.scheduledDate].push(w);
  }
  return grouped;
}
