import type {
  MealCategory,
  NutritionLog,
  NutritionTarget,
  WaterIntakeLog,
  WorkoutPlan,
} from '../types/fitness';
import { getLocalIsoDate } from './date';

export interface ResolvedDailyTarget {
  baseCalories: number;
  trainingDayBonusCalories: number;
  effectiveCalories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  isTrainingDay: boolean;
  workoutsCount: number;
  workoutTitles: string[];
}

export interface DailyNutritionSummary {
  date: string;
  entriesCount: number;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  remainingCalories: number;
  caloriePercent: number;
  proteinPercent: number;
  carbsPercent: number;
  fatPercent: number;
  macroSplit: {
    proteinPct: number;
    carbsPct: number;
    fatPct: number;
  };
  alignmentStatus: 'empty' | 'under_target' | 'on_track' | 'over_target';
}

export interface NutritionTrendPoint {
  date: string;
  label: string;
  calories: number;
  targetCalories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  isTrainingDay: boolean;
}

export interface QuickMealTemplate {
  id: string;
  mealType: MealCategory;
  foodName: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
}

export const DEFAULT_NUTRITION_TARGET: Omit<
  NutritionTarget,
  'athleteId' | 'updatedBy' | 'createdAt' | 'updatedAt'
> = {
  dailyCalories: 2150,
  trainingDayBonusCalories: 300,
  proteinG: 155,
  carbsG: 235,
  fatG: 65,
};

export const QUICK_MEAL_TEMPLATES: QuickMealTemplate[] = [
  {
    id: 'tpl_oats_whey',
    mealType: 'breakfast',
    foodName: 'Haferflocken mit Whey-Isolat & Beeren',
    calories: 520,
    proteinG: 42,
    carbsG: 64,
    fatG: 10,
  },
  {
    id: 'tpl_chicken_rice',
    mealType: 'lunch',
    foodName: 'Hähnchenbrust-Bowl mit Jasminreis & Brokkoli',
    calories: 640,
    proteinG: 54,
    carbsG: 76,
    fatG: 12,
  },
  {
    id: 'tpl_post_shake',
    mealType: 'pre_post_workout',
    foodName: 'Post-Workout Whey Shake & Banane',
    calories: 285,
    proteinG: 32,
    carbsG: 34,
    fatG: 2,
  },
  {
    id: 'tpl_salmon_potato',
    mealType: 'dinner',
    foodName: 'Lachsfilet mit Süßkartoffel & grünem Spargel',
    calories: 610,
    proteinG: 41,
    carbsG: 52,
    fatG: 26,
  },
  {
    id: 'tpl_skyr_nuts',
    mealType: 'snack',
    foodName: 'Skyr Natur mit Walnüssen & Leinsamen',
    calories: 310,
    proteinG: 30,
    carbsG: 14,
    fatG: 14,
  },
];

export function estimateCaloriesFromMacros(
  proteinG: number,
  carbsG: number,
  fatG: number
): number {
  const p = Math.max(0, Number.isFinite(proteinG) ? proteinG : 0);
  const c = Math.max(0, Number.isFinite(carbsG) ? carbsG : 0);
  const f = Math.max(0, Number.isFinite(fatG) ? fatG : 0);
  return Math.round(p * 4 + c * 4 + f * 9);
}

export function resolveDailyNutritionTarget(
  target: Pick<
    NutritionTarget,
    'dailyCalories' | 'trainingDayBonusCalories' | 'proteinG' | 'carbsG' | 'fatG'
  > | null | undefined,
  workouts: WorkoutPlan[],
  dateIso: string
): ResolvedDailyTarget {
  const base = target ?? DEFAULT_NUTRITION_TARGET;
  const workoutsForDay = workouts.filter((w) => w.scheduledDate === dateIso);
  const isTrainingDay = workoutsForDay.length > 0;
  const bonus = isTrainingDay ? Math.max(0, Math.round(base.trainingDayBonusCalories)) : 0;
  const effectiveCalories = Math.round(base.dailyCalories) + bonus;
  const extraCarbsG = isTrainingDay ? Math.round(bonus / 4) : 0;

  return {
    baseCalories: Math.round(base.dailyCalories),
    trainingDayBonusCalories: Math.round(base.trainingDayBonusCalories),
    effectiveCalories,
    proteinG: Math.round(base.proteinG),
    carbsG: Math.round(base.carbsG) + extraCarbsG,
    fatG: Math.round(base.fatG),
    isTrainingDay,
    workoutsCount: workoutsForDay.length,
    workoutTitles: workoutsForDay.map((w) => w.title),
  };
}

export function summarizeDailyNutrition(
  logs: NutritionLog[],
  dateIso: string,
  resolvedTarget: ResolvedDailyTarget
): DailyNutritionSummary {
  const dayLogs = logs.filter((l) => l.loggedDate === dateIso);

  let calories = 0;
  let proteinG = 0;
  let carbsG = 0;
  let fatG = 0;

  for (const item of dayLogs) {
    calories += item.calories;
    proteinG += item.proteinG;
    carbsG += item.carbsG;
    fatG += item.fatG;
  }

  const roundedCalories = Math.round(calories);
  const roundedProtein = Math.round(proteinG * 10) / 10;
  const roundedCarbs = Math.round(carbsG * 10) / 10;
  const roundedFat = Math.round(fatG * 10) / 10;

  const macroKcal = proteinG * 4 + carbsG * 4 + fatG * 9;
  const proteinPct = macroKcal > 0 ? Math.round(((proteinG * 4) / macroKcal) * 100) : 0;
  const carbsPct = macroKcal > 0 ? Math.round(((carbsG * 4) / macroKcal) * 100) : 0;
  const fatPct = macroKcal > 0 ? Math.max(0, 100 - proteinPct - carbsPct) : 0;

  const pct = (actual: number, goal: number) =>
    goal > 0 ? Math.round((actual / goal) * 100) : 0;

  const caloriePercent = pct(roundedCalories, resolvedTarget.effectiveCalories);
  const remainingCalories = resolvedTarget.effectiveCalories - roundedCalories;

  let alignmentStatus: DailyNutritionSummary['alignmentStatus'] = 'empty';
  if (dayLogs.length > 0) {
    if (caloriePercent < 88) {
      alignmentStatus = 'under_target';
    } else if (caloriePercent > 110) {
      alignmentStatus = 'over_target';
    } else {
      alignmentStatus = 'on_track';
    }
  }

  return {
    date: dateIso,
    entriesCount: dayLogs.length,
    calories: roundedCalories,
    proteinG: roundedProtein,
    carbsG: roundedCarbs,
    fatG: roundedFat,
    remainingCalories,
    caloriePercent,
    proteinPercent: pct(roundedProtein, resolvedTarget.proteinG),
    carbsPercent: pct(roundedCarbs, resolvedTarget.carbsG),
    fatPercent: pct(roundedFat, resolvedTarget.fatG),
    macroSplit: {
      proteinPct,
      carbsPct,
      fatPct,
    },
    alignmentStatus,
  };
}

export function buildNutritionTrendSeries(
  logs: NutritionLog[],
  workouts: WorkoutPlan[],
  target: Pick<
    NutritionTarget,
    'dailyCalories' | 'trainingDayBonusCalories' | 'proteinG' | 'carbsG' | 'fatG'
  > | null | undefined,
  days = 7,
  referenceDate = new Date()
): NutritionTrendPoint[] {
  const byDate = new Map<
    string,
    { calories: number; proteinG: number; carbsG: number; fatG: number }
  >();

  for (const log of logs) {
    const acc = byDate.get(log.loggedDate) ?? {
      calories: 0,
      proteinG: 0,
      carbsG: 0,
      fatG: 0,
    };
    acc.calories += log.calories;
    acc.proteinG += log.proteinG;
    acc.carbsG += log.carbsG;
    acc.fatG += log.fatG;
    byDate.set(log.loggedDate, acc);
  }

  const points: NutritionTrendPoint[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(referenceDate);
    d.setDate(referenceDate.getDate() - i);
    const iso = getLocalIsoDate(d);
    const parts = iso.split('-');
    const shortLabel = parts.length === 3 ? `${parts[2]}.${parts[1]}.` : iso;
    const resolved = resolveDailyNutritionTarget(target, workouts, iso);
    const totals = byDate.get(iso);

    points.push({
      date: iso,
      label: shortLabel,
      calories: Math.round(totals?.calories ?? 0),
      targetCalories: resolved.effectiveCalories,
      proteinG: Math.round(totals?.proteinG ?? 0),
      carbsG: Math.round(totals?.carbsG ?? 0),
      fatG: Math.round(totals?.fatG ?? 0),
      isTrainingDay: resolved.isTrainingDay,
    });
  }

  return points;
}

export const DEFAULT_WATER_TARGET_ML = 2500;
export const TRAINING_DAY_WATER_BONUS_ML = 500;
export const WATER_QUICK_ADD_PRESETS = [250, 500, 750] as const;

export interface ResolvedWaterTarget {
  baseTargetMl: number;
  trainingBonusMl: number;
  effectiveTargetMl: number;
  isTrainingDay: boolean;
}

export interface DailyHydrationSummary {
  date: string;
  entriesCount: number;
  totalMl: number;
  totalLiters: number;
  targetMl: number;
  targetLiters: number;
  remainingMl: number;
  percent: number;
  goalMet: boolean;
  status: 'empty' | 'low' | 'progress' | 'goal_met';
}

export interface WeeklyHydrationDayPoint {
  date: string;
  label: string;
  totalMl: number;
  targetMl: number;
  percent: number;
  goalMet: boolean;
  isTrainingDay: boolean;
  entriesCount: number;
}

export interface WeeklyHydrationSummary {
  points: WeeklyHydrationDayPoint[];
  totalMl: number;
  totalLiters: number;
  averageMl: number;
  averageLiters: number;
  targetMetDays: number;
  totalDays: number;
  adherencePct: number;
}

export function resolveDailyWaterTarget(
  target: Pick<NutritionTarget, 'waterTargetMl'> | null | undefined,
  workouts: WorkoutPlan[],
  dateIso: string
): ResolvedWaterTarget {
  const baseTargetMl =
    typeof target?.waterTargetMl === 'number' && Number.isFinite(target.waterTargetMl)
      ? Math.round(target.waterTargetMl)
      : DEFAULT_WATER_TARGET_ML;
  const isTrainingDay = workouts.some((w) => w.scheduledDate === dateIso);
  const trainingBonusMl = isTrainingDay ? TRAINING_DAY_WATER_BONUS_ML : 0;

  return {
    baseTargetMl,
    trainingBonusMl,
    effectiveTargetMl: baseTargetMl + trainingBonusMl,
    isTrainingDay,
  };
}

export function summarizeDailyHydration(
  logs: WaterIntakeLog[],
  dateIso: string,
  targetMl: number
): DailyHydrationSummary {
  const safeTarget = Math.max(1000, Math.round(targetMl));
  const dayLogs = logs.filter((l) => l.loggedDate === dateIso);
  const totalMl = dayLogs.reduce((sum, item) => sum + Math.max(0, Math.round(item.amountMl)), 0);
  const percent = Math.round((totalMl / safeTarget) * 100);
  const remainingMl = Math.max(0, safeTarget - totalMl);
  const goalMet = totalMl >= safeTarget;

  let status: DailyHydrationSummary['status'] = 'empty';
  if (totalMl > 0) {
    if (goalMet) {
      status = 'goal_met';
    } else if (percent < 50) {
      status = 'low';
    } else {
      status = 'progress';
    }
  }

  return {
    date: dateIso,
    entriesCount: dayLogs.length,
    totalMl,
    totalLiters: Math.round((totalMl / 1000) * 100) / 100,
    targetMl: safeTarget,
    targetLiters: Math.round((safeTarget / 1000) * 100) / 100,
    remainingMl,
    percent,
    goalMet,
    status,
  };
}

export function buildWeeklyHydrationSummary(
  logs: WaterIntakeLog[],
  workouts: WorkoutPlan[],
  target: Pick<NutritionTarget, 'waterTargetMl'> | null | undefined,
  days = 7,
  referenceDate = new Date()
): WeeklyHydrationSummary {
  const byDate = new Map<string, { totalMl: number; entriesCount: number }>();
  for (const log of logs) {
    const prev = byDate.get(log.loggedDate) ?? { totalMl: 0, entriesCount: 0 };
    prev.totalMl += Math.max(0, Math.round(log.amountMl));
    prev.entriesCount += 1;
    byDate.set(log.loggedDate, prev);
  }

  const points: WeeklyHydrationDayPoint[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(referenceDate);
    d.setDate(referenceDate.getDate() - i);
    const iso = getLocalIsoDate(d);
    const parts = iso.split('-');
    const shortLabel = parts.length === 3 ? `${parts[2]}.${parts[1]}.` : iso;
    const resolved = resolveDailyWaterTarget(target, workouts, iso);
    const dayAcc = byDate.get(iso);
    const totalMl = dayAcc?.totalMl ?? 0;
    const percent = Math.round((totalMl / resolved.effectiveTargetMl) * 100);

    points.push({
      date: iso,
      label: shortLabel,
      totalMl,
      targetMl: resolved.effectiveTargetMl,
      percent,
      goalMet: totalMl >= resolved.effectiveTargetMl,
      isTrainingDay: resolved.isTrainingDay,
      entriesCount: dayAcc?.entriesCount ?? 0,
    });
  }

  const totalMl = points.reduce((sum, pt) => sum + pt.totalMl, 0);
  const averageMl = days > 0 ? Math.round(totalMl / days) : 0;
  const targetMetDays = points.filter((pt) => pt.goalMet).length;
  const adherencePct = days > 0 ? Math.round((targetMetDays / days) * 100) : 0;

  return {
    points,
    totalMl,
    totalLiters: Math.round((totalMl / 1000) * 100) / 100,
    averageMl,
    averageLiters: Math.round((averageMl / 1000) * 100) / 100,
    targetMetDays,
    totalDays: days,
    adherencePct,
  };
}

