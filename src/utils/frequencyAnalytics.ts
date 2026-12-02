import type { AppLanguage, WorkoutLog, WorkoutPlan } from '../types/fitness.ts';
import { estimateOneRepMaxKg } from './analytics.ts';
import { getLocalIsoDate } from './date.ts';

export type FrequencyConfidence = 'high' | 'medium' | 'low';

export interface TopExercisePerformance {
  name: string;
  sessionsCount: number;
  peakLoadKg: number;
  peakEstimated1RmKg: number;
}

export interface AthletePerformanceSnapshot {
  athleteId: string;
  athleteName: string;
  goal?: string;
  currentTargetSessionsPerWeek?: number;
  totalLogs: number;
  uniqueTrainingDays: number;
  uniqueTrainingDaysLast28d: number;
  observedSessionsPerWeek: number;
  completedWorkoutsCount: number;
  plannedWorkoutsCount: number;
  inProgressWorkoutsCount: number;
  completionRatePercent: number;
  totalVolumeKg: number;
  avgVolumePerSessionKg: number;
  recentVolumeTrendPercent: number | null;
  avgDaysBetweenSessions: number | null;
  topExercises: TopExercisePerformance[];
  muscleGroupsTrained: Array<{ muscleGroup: string; sessions: number }>;
}

export interface AiFrequencySuggestion {
  recommendedSessionsPerWeek: number;
  confidence: FrequencyConfidence;
  recommendedDays: string[];
  headline: string;
  rationale: string;
  recoveryNotes: string;
  focusDistribution: string[];
}

export interface ValidatedFrequencyRequest {
  language: AppLanguage;
  performance: AthletePerformanceSnapshot;
}

function clampInt(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, Math.round(value)));
}

function clampFloat(value: number, min: number, max: number, decimals = 1): number {
  if (!Number.isFinite(value)) return min;
  const clamped = Math.max(min, Math.min(max, value));
  const factor = Math.pow(10, decimals);
  return Math.round(clamped * factor) / factor;
}

function sanitizeShortString(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[\r\n\t]+/g, ' ').trim().slice(0, maxLen);
}

/**
 * Aggregates an athlete's historical workout plans and logged performance sets
 * into a concise, deterministic performance snapshot for AI frequency analysis.
 */
export function buildAthletePerformanceSnapshot(params: {
  athleteId: string;
  athleteName: string;
  goal?: string;
  currentTargetSessionsPerWeek?: number;
  workouts: WorkoutPlan[];
  workoutLogs: WorkoutLog[];
  referenceDate?: Date;
}): AthletePerformanceSnapshot {
  const ref = params.referenceDate ?? new Date();
  const cutoff28d = new Date(ref);
  cutoff28d.setDate(ref.getDate() - 27);
  const cutoff28dIso = getLocalIsoDate(cutoff28d);

  const athleteWorkouts = params.workouts.filter((w) => w.athleteId === params.athleteId);
  const athleteLogs = params.workoutLogs.filter((l) => l.athleteId === params.athleteId);

  const completedWorkoutsCount = athleteWorkouts.filter((w) => w.status === 'completed').length;
  const plannedWorkoutsCount = athleteWorkouts.filter((w) => w.status === 'planned').length;
  const inProgressWorkoutsCount = athleteWorkouts.filter((w) => w.status === 'in_progress').length;
  const totalWorkouts = athleteWorkouts.length;
  const completionRatePercent =
    totalWorkouts > 0 ? Math.round((completedWorkoutsCount / totalWorkouts) * 100) : 0;

  // Group logs by date for session frequency, volume trend, and spacing
  const dailyVolumeMap = new Map<string, number>();
  const exerciseStatsMap = new Map<
    string,
    { dates: Set<string>; peakLoadKg: number; peakEstimated1RmKg: number }
  >();

  let totalVolumeKg = 0;
  for (const log of athleteLogs) {
    const safeVolume = Number.isFinite(log.volumeKg) ? Math.max(0, log.volumeKg) : 0;
    totalVolumeKg += safeVolume;
    dailyVolumeMap.set(log.loggedDate, (dailyVolumeMap.get(log.loggedDate) ?? 0) + safeVolume);

    const exName = log.exerciseName.trim();
    if (exName) {
      const est1Rm = estimateOneRepMaxKg(log.loadKg, log.repsCompleted);
      const prev = exerciseStatsMap.get(exName) ?? {
        dates: new Set<string>(),
        peakLoadKg: 0,
        peakEstimated1RmKg: 0,
      };
      prev.dates.add(log.loggedDate);
      if (log.loadKg > prev.peakLoadKg) prev.peakLoadKg = log.loadKg;
      if (est1Rm > prev.peakEstimated1RmKg) prev.peakEstimated1RmKg = est1Rm;
      exerciseStatsMap.set(exName, prev);
    }
  }

  const sortedDates = Array.from(dailyVolumeMap.keys()).sort((a, b) => a.localeCompare(b));
  const uniqueTrainingDays = sortedDates.length;
  const uniqueTrainingDaysLast28d = sortedDates.filter((d) => d >= cutoff28dIso).length;

  // Observed weekly frequency based on the last 28 days (4 weeks) when logs exist in window,
  // or full span if logs are older.
  let observedSessionsPerWeek = 0;
  if (uniqueTrainingDaysLast28d > 0) {
    observedSessionsPerWeek = Math.round((uniqueTrainingDaysLast28d / 4) * 10) / 10;
  } else if (uniqueTrainingDays > 1) {
    const firstMs = new Date(`${sortedDates[0]}T00:00:00Z`).getTime();
    const lastMs = new Date(`${sortedDates[sortedDates.length - 1]}T00:00:00Z`).getTime();
    const weeks = Math.max(1, (lastMs - firstMs) / (7 * 24 * 60 * 60 * 1000));
    observedSessionsPerWeek = Math.round((uniqueTrainingDays / weeks) * 10) / 10;
  } else if (uniqueTrainingDays === 1) {
    observedSessionsPerWeek = 1;
  }

  // Average days between logged training dates
  let avgDaysBetweenSessions: number | null = null;
  if (sortedDates.length >= 2) {
    let totalGapDays = 0;
    for (let i = 1; i < sortedDates.length; i++) {
      const prevMs = new Date(`${sortedDates[i - 1]}T00:00:00Z`).getTime();
      const currMs = new Date(`${sortedDates[i]}T00:00:00Z`).getTime();
      totalGapDays += Math.max(0, (currMs - prevMs) / (24 * 60 * 60 * 1000));
    }
    avgDaysBetweenSessions = Math.round((totalGapDays / (sortedDates.length - 1)) * 10) / 10;
  }

  // Volume trend: compare second half of chronological sessions against first half
  let recentVolumeTrendPercent: number | null = null;
  if (sortedDates.length >= 2) {
    const mid = Math.floor(sortedDates.length / 2);
    const earlierDates = sortedDates.slice(0, mid);
    const recentDates = sortedDates.slice(mid);
    const avgEarlier =
      earlierDates.reduce((sum, d) => sum + (dailyVolumeMap.get(d) ?? 0), 0) /
      earlierDates.length;
    const avgRecent =
      recentDates.reduce((sum, d) => sum + (dailyVolumeMap.get(d) ?? 0), 0) /
      recentDates.length;
    if (avgEarlier > 0) {
      recentVolumeTrendPercent = Math.round(((avgRecent - avgEarlier) / avgEarlier) * 100);
    }
  }

  const avgVolumePerSessionKg =
    uniqueTrainingDays > 0 ? Math.round(totalVolumeKg / uniqueTrainingDays) : 0;

  const topExercises: TopExercisePerformance[] = Array.from(exerciseStatsMap.entries())
    .map(([name, info]) => ({
      name,
      sessionsCount: info.dates.size,
      peakLoadKg: Math.round(info.peakLoadKg * 10) / 10,
      peakEstimated1RmKg: Math.round(info.peakEstimated1RmKg * 10) / 10,
    }))
    .sort((a, b) => b.sessionsCount - a.sessionsCount || b.peakEstimated1RmKg - a.peakEstimated1RmKg)
    .slice(0, 6);

  const muscleMap = new Map<string, number>();
  for (const w of athleteWorkouts) {
    const mg = w.muscleGroup.trim();
    if (mg) {
      muscleMap.set(mg, (muscleMap.get(mg) ?? 0) + 1);
    }
  }
  const muscleGroupsTrained = Array.from(muscleMap.entries())
    .map(([muscleGroup, sessions]) => ({ muscleGroup, sessions }))
    .sort((a, b) => b.sessions - a.sessions)
    .slice(0, 8);

  return {
    athleteId: params.athleteId,
    athleteName: params.athleteName.trim() || 'Athlet',
    goal: params.goal?.trim() || undefined,
    currentTargetSessionsPerWeek: params.currentTargetSessionsPerWeek,
    totalLogs: athleteLogs.length,
    uniqueTrainingDays,
    uniqueTrainingDaysLast28d,
    observedSessionsPerWeek,
    completedWorkoutsCount,
    plannedWorkoutsCount,
    inProgressWorkoutsCount,
    completionRatePercent,
    totalVolumeKg: Math.round(totalVolumeKg),
    avgVolumePerSessionKg,
    recentVolumeTrendPercent,
    avgDaysBetweenSessions,
    topExercises,
    muscleGroupsTrained,
  };
}

/**
 * Validates and sanitizes incoming request bodies on the server before calling Gemini.
 */
export function validateFrequencyRequestPayload(
  raw: unknown
): { ok: true; data: ValidatedFrequencyRequest } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Invalid request payload.' };
  }
  const body = raw as Record<string, unknown>;
  const lang = body.language;
  const language: AppLanguage =
    lang === 'de' || lang === 'en' || lang === 'pt' ? lang : 'de';

  const perfRaw = body.performance;
  if (!perfRaw || typeof perfRaw !== 'object') {
    return { ok: false, error: 'Missing athlete performance data.' };
  }
  const p = perfRaw as Record<string, unknown>;

  const athleteId = sanitizeShortString(p.athleteId, 128);
  const athleteName = sanitizeShortString(p.athleteName, 100);
  if (!athleteId || !athleteName) {
    return { ok: false, error: 'Valid athleteId and athleteName are required.' };
  }

  const rawTopExercises = Array.isArray(p.topExercises) ? p.topExercises.slice(0, 8) : [];
  const topExercises: TopExercisePerformance[] = rawTopExercises
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => ({
      name: sanitizeShortString(item.name, 80) || 'Exercise',
      sessionsCount: clampInt(Number(item.sessionsCount), 0, 500),
      peakLoadKg: clampFloat(Number(item.peakLoadKg), 0, 1500, 1),
      peakEstimated1RmKg: clampFloat(Number(item.peakEstimated1RmKg), 0, 2000, 1),
    }));

  const rawMuscles = Array.isArray(p.muscleGroupsTrained) ? p.muscleGroupsTrained.slice(0, 8) : [];
  const muscleGroupsTrained = rawMuscles
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => ({
      muscleGroup: sanitizeShortString(item.muscleGroup, 60) || 'General',
      sessions: clampInt(Number(item.sessions), 0, 500),
    }));

  const goal = sanitizeShortString(p.goal, 180) || undefined;
  const currentTarget =
    p.currentTargetSessionsPerWeek !== undefined && p.currentTargetSessionsPerWeek !== null
      ? clampInt(Number(p.currentTargetSessionsPerWeek), 1, 14)
      : undefined;

  const recentVolumeTrendPercent =
    p.recentVolumeTrendPercent !== undefined && p.recentVolumeTrendPercent !== null
      ? clampInt(Number(p.recentVolumeTrendPercent), -100, 500)
      : null;

  const avgDaysBetweenSessions =
    p.avgDaysBetweenSessions !== undefined && p.avgDaysBetweenSessions !== null
      ? clampFloat(Number(p.avgDaysBetweenSessions), 0, 90, 1)
      : null;

  return {
    ok: true,
    data: {
      language,
      performance: {
        athleteId,
        athleteName,
        goal,
        currentTargetSessionsPerWeek: currentTarget,
        totalLogs: clampInt(Number(p.totalLogs), 0, 5000),
        uniqueTrainingDays: clampInt(Number(p.uniqueTrainingDays), 0, 1000),
        uniqueTrainingDaysLast28d: clampInt(Number(p.uniqueTrainingDaysLast28d), 0, 28),
        observedSessionsPerWeek: clampFloat(Number(p.observedSessionsPerWeek), 0, 14, 1),
        completedWorkoutsCount: clampInt(Number(p.completedWorkoutsCount), 0, 1000),
        plannedWorkoutsCount: clampInt(Number(p.plannedWorkoutsCount), 0, 1000),
        inProgressWorkoutsCount: clampInt(Number(p.inProgressWorkoutsCount), 0, 1000),
        completionRatePercent: clampInt(Number(p.completionRatePercent), 0, 100),
        totalVolumeKg: clampInt(Number(p.totalVolumeKg), 0, 5_000_000),
        avgVolumePerSessionKg: clampInt(Number(p.avgVolumePerSessionKg), 0, 200_000),
        recentVolumeTrendPercent,
        avgDaysBetweenSessions,
        topExercises,
        muscleGroupsTrained,
      },
    },
  };
}

/**
 * Safely parses and normalizes the JSON response returned by Gemini.
 */
export function parseAiFrequencySuggestion(rawText: string): AiFrequencySuggestion {
  const cleaned = rawText
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```$/i, '')
    .trim();

  const parsed = JSON.parse(cleaned) as Record<string, unknown>;
  const sessions = clampInt(Number(parsed.recommendedSessionsPerWeek), 1, 7);
  const confRaw = String(parsed.confidence ?? '').toLowerCase();
  const confidence: FrequencyConfidence =
    confRaw === 'high' || confRaw === 'medium' || confRaw === 'low' ? confRaw : 'medium';

  const recommendedDays = Array.isArray(parsed.recommendedDays)
    ? parsed.recommendedDays
        .map((d) => sanitizeShortString(d, 20))
        .filter(Boolean)
        .slice(0, 7)
    : [];

  const focusDistribution = Array.isArray(parsed.focusDistribution)
    ? parsed.focusDistribution
        .map((item) => sanitizeShortString(item, 140))
        .filter(Boolean)
        .slice(0, 7)
    : [];

  const headline = sanitizeShortString(parsed.headline, 180);
  const rationale = sanitizeShortString(parsed.rationale, 800);
  const recoveryNotes = sanitizeShortString(parsed.recoveryNotes, 500);

  if (!headline || !rationale) {
    throw new Error('Incomplete AI frequency recommendation returned.');
  }

  return {
    recommendedSessionsPerWeek: sessions,
    confidence,
    recommendedDays,
    headline,
    rationale,
    recoveryNotes,
    focusDistribution,
  };
}
