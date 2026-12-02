import type {
  AppLanguage,
  AppNotification,
  Conversation,
  LibraryExercise,
  UserProfile,
  WorkoutExercise,
  WorkoutLog,
  WorkoutPlan,
} from '../types/fitness.ts';
import { getIntlLocale, getLocalIsoDate } from './date.ts';

export interface WeeklyVolumePoint {
  label: string;
  date: string;
  volumeKg: number;
  sessionsCount: number;
}

export interface AthleteProgressionPoint {
  date: string;
  label: string;
  volumeKg: number;
  maxLoadKg: number;
  estimated1RmKg: number;
  setsCount: number;
  exercisesCount: number;
  exerciseSummary: string;
}

export interface ProgressionSummary {
  totalVolumeKg: number;
  peakLoadKg: number;
  peakEstimated1RmKg: number;
  volumeDeltaPercent: number | null;
  loadDeltaKg: number | null;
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

export function computeTrainingSessionVolume(exercises: WorkoutExercise[]): number {
  const total = exercises.reduce((sum, ex) => {
    const sets = Number(ex.sets) || 0;
    const reps = ex.actualReps ?? ex.reps;
    const load = ex.actualLoadKg ?? ex.loadKg ?? 0;
    return sum + calculateExerciseVolume(sets, reps, load);
  }, 0);
  return Math.round(total * 10) / 10;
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

export function buildDailyVolumeSeries(
  logs: WorkoutLog[],
  days = 7,
  referenceDate = new Date(),
  language: AppLanguage = 'de'
): WeeklyVolumePoint[] {
  const points: WeeklyVolumePoint[] = [];
  const map = new Map<string, { volumeKg: number; sessions: Set<string> }>();
  const locale = getIntlLocale(language);

  for (const log of logs) {
    const entry = map.get(log.loggedDate) ?? { volumeKg: 0, sessions: new Set<string>() };
    entry.volumeKg += log.volumeKg;
    entry.sessions.add(log.workoutId);
    map.set(log.loggedDate, entry);
  }

  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(referenceDate);
    d.setDate(referenceDate.getDate() - i);
    const iso = getLocalIsoDate(d);
    const dayLabel = d.toLocaleDateString(locale, { weekday: 'short' });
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

export function estimateOneRepMaxKg(loadKg: number, reps: number): number {
  if (!Number.isFinite(loadKg) || !Number.isFinite(reps) || loadKg <= 0 || reps <= 0) {
    return 0;
  }
  if (reps === 1) {
    return Math.round(loadKg * 10) / 10;
  }
  // Epley 1RM formula
  return Math.round(loadKg * (1 + reps / 30) * 10) / 10;
}

export function extractLoggedExerciseNames(logs: WorkoutLog[]): string[] {
  const seen = new Set<string>();
  const names: string[] = [];
  for (const log of logs) {
    const clean = log.exerciseName.trim();
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      names.push(clean);
    }
  }
  return names;
}

function formatShortDateLabel(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}.${parts[1]}.`;
}

export function buildAthleteProgressionSeries(
  logs: WorkoutLog[],
  options?: {
    days?: number | 'all';
    exerciseName?: string;
    referenceDate?: Date;
  }
): AthleteProgressionPoint[] {
  const days = options?.days ?? 30;
  const exerciseFilter = options?.exerciseName?.trim() || 'all';
  const ref = options?.referenceDate ?? new Date();

  let cutoffIso: string | null = null;
  if (days !== 'all') {
    const d = new Date(ref);
    d.setDate(ref.getDate() - Math.max(0, days - 1));
    cutoffIso = getLocalIsoDate(d);
  }

  const grouped = new Map<
    string,
    {
      volumeKg: number;
      maxLoadKg: number;
      estimated1RmKg: number;
      setsCount: number;
      exercisesCount: number;
      topExercise: string;
    }
  >();

  for (const log of logs) {
    if (exerciseFilter !== 'all' && log.exerciseName !== exerciseFilter) continue;
    if (cutoffIso && log.loggedDate < cutoffIso) continue;

    const est1Rm = estimateOneRepMaxKg(log.loadKg, log.repsCompleted);
    const existing = grouped.get(log.loggedDate);

    if (!existing) {
      grouped.set(log.loggedDate, {
        volumeKg: log.volumeKg,
        maxLoadKg: log.loadKg,
        estimated1RmKg: est1Rm,
        setsCount: log.setsCompleted,
        exercisesCount: 1,
        topExercise: log.exerciseName,
      });
    } else {
      existing.volumeKg += log.volumeKg;
      existing.setsCount += log.setsCompleted;
      existing.exercisesCount += 1;
      if (log.loadKg >= existing.maxLoadKg) {
        existing.maxLoadKg = log.loadKg;
        existing.topExercise = log.exerciseName;
      }
      if (est1Rm > existing.estimated1RmKg) {
        existing.estimated1RmKg = est1Rm;
      }
    }
  }

  return Array.from(grouped.entries())
    .sort(([dateA], [dateB]) => dateA.localeCompare(dateB))
    .map(([date, agg]) => ({
      date,
      label: formatShortDateLabel(date),
      volumeKg: Math.round(agg.volumeKg),
      maxLoadKg: Math.round(agg.maxLoadKg * 10) / 10,
      estimated1RmKg: Math.round(agg.estimated1RmKg * 10) / 10,
      setsCount: agg.setsCount,
      exercisesCount: agg.exercisesCount,
      exerciseSummary:
        agg.exercisesCount > 1
          ? `${agg.topExercise} (+${agg.exercisesCount - 1})`
          : agg.topExercise,
    }));
}

export function computeProgressionSummary(
  series: AthleteProgressionPoint[]
): ProgressionSummary {
  if (series.length === 0) {
    return {
      totalVolumeKg: 0,
      peakLoadKg: 0,
      peakEstimated1RmKg: 0,
      volumeDeltaPercent: null,
      loadDeltaKg: null,
      sessionsCount: 0,
    };
  }

  let totalVolumeKg = 0;
  let peakLoadKg = 0;
  let peakEstimated1RmKg = 0;

  for (const pt of series) {
    totalVolumeKg += pt.volumeKg;
    if (pt.maxLoadKg > peakLoadKg) peakLoadKg = pt.maxLoadKg;
    if (pt.estimated1RmKg > peakEstimated1RmKg) peakEstimated1RmKg = pt.estimated1RmKg;
  }

  const first = series[0];
  const last = series[series.length - 1];

  const volumeDeltaPercent =
    series.length >= 2 && first.volumeKg > 0
      ? Math.round(((last.volumeKg - first.volumeKg) / first.volumeKg) * 100)
      : null;

  const loadDeltaKg =
    series.length >= 2
      ? Math.round((last.maxLoadKg - first.maxLoadKg) * 10) / 10
      : null;

  return {
    totalVolumeKg: Math.round(totalVolumeKg),
    peakLoadKg: Math.round(peakLoadKg * 10) / 10,
    peakEstimated1RmKg: Math.round(peakEstimated1RmKg * 10) / 10,
    volumeDeltaPercent,
    loadDeltaKg,
    sessionsCount: series.length,
  };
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
