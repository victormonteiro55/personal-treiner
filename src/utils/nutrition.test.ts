import test from 'node:test';
import assert from 'node:assert/strict';
import type { NutritionLog, NutritionTarget, WaterIntakeLog, WorkoutPlan } from '../types/fitness';
import {
  buildNutritionTrendSeries,
  buildWeeklyHydrationSummary,
  estimateCaloriesFromMacros,
  resolveDailyNutritionTarget,
  resolveDailyWaterTarget,
  summarizeDailyHydration,
  summarizeDailyNutrition,
} from './nutrition';
import { validateWaterIntakePayload } from './validators';

const baseTarget: NutritionTarget = {
  athleteId: 'athlete_1',
  trainerId: 'trainer_1',
  dailyCalories: 2000,
  trainingDayBonusCalories: 400,
  proteinG: 160,
  carbsG: 200,
  fatG: 60,
  updatedBy: 'athlete_1',
  createdAt: '2026-11-01T08:00:00.000Z',
  updatedAt: '2026-11-01T08:00:00.000Z',
};

const sampleWorkout: WorkoutPlan = {
  id: 'w_1',
  trainerId: 'trainer_1',
  athleteId: 'athlete_1',
  athleteName: 'Lena',
  title: 'Oberkörper Zug',
  muscleGroup: 'Rücken',
  scheduledDate: '2026-11-23',
  status: 'planned',
  exercises: [],
  createdAt: '2026-11-20T08:00:00.000Z',
  updatedAt: '2026-11-20T08:00:00.000Z',
};

const sampleLogs: NutritionLog[] = [
  {
    id: 'n_1',
    athleteId: 'athlete_1',
    trainerId: 'trainer_1',
    loggedDate: '2026-11-23',
    mealType: 'breakfast',
    foodName: 'Haferflocken & Whey',
    calories: 550,
    proteinG: 45,
    carbsG: 70,
    fatG: 10,
    createdAt: '2026-11-23T07:30:00.000Z',
    updatedAt: '2026-11-23T07:30:00.000Z',
  },
  {
    id: 'n_2',
    athleteId: 'athlete_1',
    trainerId: 'trainer_1',
    loggedDate: '2026-11-23',
    mealType: 'lunch',
    foodName: 'Hähnchen & Reis',
    calories: 1750,
    proteinG: 115,
    carbsG: 220,
    fatG: 45,
    createdAt: '2026-11-23T12:30:00.000Z',
    updatedAt: '2026-11-23T12:30:00.000Z',
  },
  {
    id: 'n_3',
    athleteId: 'athlete_1',
    trainerId: 'trainer_1',
    loggedDate: '2026-11-22',
    mealType: 'dinner',
    foodName: 'Lachs & Kartoffeln',
    calories: 1950,
    proteinG: 150,
    carbsG: 190,
    fatG: 62,
    createdAt: '2026-11-22T19:00:00.000Z',
    updatedAt: '2026-11-22T19:00:00.000Z',
  },
];

test('estimateCaloriesFromMacros applies 4-4-9 kcal factors', () => {
  assert.equal(estimateCaloriesFromMacros(150, 200, 60), 150 * 4 + 200 * 4 + 60 * 9);
  assert.equal(estimateCaloriesFromMacros(-10, 0, 10), 90);
});

test('resolveDailyNutritionTarget adds training-day calorie and carb bonus only on workout dates', () => {
  const trainingTarget = resolveDailyNutritionTarget(baseTarget, [sampleWorkout], '2026-11-23');
  assert.equal(trainingTarget.isTrainingDay, true);
  assert.equal(trainingTarget.effectiveCalories, 2400);
  assert.equal(trainingTarget.carbsG, 300); // 200 base + 400/4
  assert.deepEqual(trainingTarget.workoutTitles, ['Oberkörper Zug']);

  const restTarget = resolveDailyNutritionTarget(baseTarget, [sampleWorkout], '2026-11-22');
  assert.equal(restTarget.isTrainingDay, false);
  assert.equal(restTarget.effectiveCalories, 2000);
  assert.equal(restTarget.carbsG, 200);
});

test('summarizeDailyNutrition aggregates daily intake and computes alignment status', () => {
  const resolved = resolveDailyNutritionTarget(baseTarget, [sampleWorkout], '2026-11-23');
  const summary = summarizeDailyNutrition(sampleLogs, '2026-11-23', resolved);

  assert.equal(summary.entriesCount, 2);
  assert.equal(summary.calories, 2300);
  assert.equal(summary.proteinG, 160);
  assert.equal(summary.carbsG, 290);
  assert.equal(summary.fatG, 55);
  assert.equal(summary.remainingCalories, 100);
  assert.equal(summary.caloriePercent, 96);
  assert.equal(summary.alignmentStatus, 'on_track');

  const emptySummary = summarizeDailyNutrition(sampleLogs, '2026-11-20', resolved);
  assert.equal(emptySummary.alignmentStatus, 'empty');
  assert.equal(emptySummary.calories, 0);
});

test('buildNutritionTrendSeries generates chronological 7-day timeline with training-day targets', () => {
  const ref = new Date('2026-11-23T12:00:00.000Z');
  const series = buildNutritionTrendSeries(sampleLogs, [sampleWorkout], baseTarget, 7, ref);

  assert.equal(series.length, 7);
  assert.equal(series[0].date, '2026-11-17');
  assert.equal(series[5].date, '2026-11-22');
  assert.equal(series[5].calories, 1950);
  assert.equal(series[5].targetCalories, 2000);
  assert.equal(series[5].isTrainingDay, false);
  assert.equal(series[6].date, '2026-11-23');
  assert.equal(series[6].calories, 2300);
  assert.equal(series[6].targetCalories, 2400);
  assert.equal(series[6].isTrainingDay, true);
});

const sampleWaterLogs: WaterIntakeLog[] = [
  {
    id: 'wat_1',
    athleteId: 'athlete_1',
    trainerId: 'trainer_1',
    loggedDate: '2026-11-23',
    amountMl: 750,
    note: 'Nach dem Aufstehen',
    createdAt: '2026-11-23T07:00:00.000Z',
    updatedAt: '2026-11-23T07:00:00.000Z',
  },
  {
    id: 'wat_2',
    athleteId: 'athlete_1',
    trainerId: 'trainer_1',
    loggedDate: '2026-11-23',
    amountMl: 1000,
    createdAt: '2026-11-23T12:00:00.000Z',
    updatedAt: '2026-11-23T12:00:00.000Z',
  },
  {
    id: 'wat_3',
    athleteId: 'athlete_1',
    trainerId: 'trainer_1',
    loggedDate: '2026-11-22',
    amountMl: 2600,
    createdAt: '2026-11-22T18:00:00.000Z',
    updatedAt: '2026-11-22T18:00:00.000Z',
  },
];

test('resolveDailyWaterTarget applies training-day hydration bonus and custom target', () => {
  const customTarget = { ...baseTarget, waterTargetMl: 2800 };
  const training = resolveDailyWaterTarget(customTarget, [sampleWorkout], '2026-11-23');
  assert.equal(training.isTrainingDay, true);
  assert.equal(training.baseTargetMl, 2800);
  assert.equal(training.trainingBonusMl, 500);
  assert.equal(training.effectiveTargetMl, 3300);

  const restDefault = resolveDailyWaterTarget(null, [sampleWorkout], '2026-11-22');
  assert.equal(restDefault.isTrainingDay, false);
  assert.equal(restDefault.baseTargetMl, 2500);
  assert.equal(restDefault.effectiveTargetMl, 2500);
});

test('summarizeDailyHydration computes ml, liters, remaining, percent, and status', () => {
  const partial = summarizeDailyHydration(sampleWaterLogs, '2026-11-23', 3000);
  assert.equal(partial.entriesCount, 2);
  assert.equal(partial.totalMl, 1750);
  assert.equal(partial.totalLiters, 1.75);
  assert.equal(partial.remainingMl, 1250);
  assert.equal(partial.percent, 58);
  assert.equal(partial.goalMet, false);
  assert.equal(partial.status, 'progress');

  const met = summarizeDailyHydration(sampleWaterLogs, '2026-11-22', 2500);
  assert.equal(met.totalMl, 2600);
  assert.equal(met.remainingMl, 0);
  assert.equal(met.percent, 104);
  assert.equal(met.goalMet, true);
  assert.equal(met.status, 'goal_met');

  const empty = summarizeDailyHydration(sampleWaterLogs, '2026-11-20', 2500);
  assert.equal(empty.status, 'empty');
  assert.equal(empty.totalMl, 0);
});

test('buildWeeklyHydrationSummary aggregates 7-day hydration adherence and averages', () => {
  const ref = new Date('2026-11-23T12:00:00.000Z');
  const weekly = buildWeeklyHydrationSummary(sampleWaterLogs, [sampleWorkout], baseTarget, 7, ref);

  assert.equal(weekly.points.length, 7);
  assert.equal(weekly.points[5].date, '2026-11-22');
  assert.equal(weekly.points[5].goalMet, true);
  assert.equal(weekly.points[6].date, '2026-11-23');
  assert.equal(weekly.points[6].totalMl, 1750);
  assert.equal(weekly.points[6].targetMl, 3000);
  assert.equal(weekly.points[6].goalMet, false);
  assert.equal(weekly.totalMl, 4350);
  assert.equal(weekly.totalLiters, 4.35);
  assert.equal(weekly.averageMl, Math.round(4350 / 7));
  assert.equal(weekly.targetMetDays, 1);
  assert.equal(weekly.adherencePct, Math.round((1 / 7) * 100));
});

test('validateWaterIntakePayload rejects out-of-range amounts and invalid dates', () => {
  assert.equal(validateWaterIntakePayload({ amountMl: 500, loggedDate: '2026-11-23' }), null);
  assert.ok(validateWaterIntakePayload({ amountMl: 10, loggedDate: '2026-11-23' }));
  assert.ok(validateWaterIntakePayload({ amountMl: 6000, loggedDate: '2026-11-23' }));
  assert.ok(validateWaterIntakePayload({ amountMl: 250, loggedDate: 'invalid' }));
});

