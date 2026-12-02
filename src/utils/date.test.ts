import test from 'node:test';
import assert from 'node:assert/strict';
import { getIntlLocale, getLocalIsoDate, shiftLocalIsoDate } from './date';
import { buildDailyVolumeSeries } from './analytics';
import { buildNutritionTrendSeries } from './nutrition';
import type { NutritionLog, NutritionTarget, WorkoutLog } from '../types/fitness';

test('getLocalIsoDate formats local calendar date with zero-padding and avoids UTC drift', () => {
  const jan5 = new Date(2026, 0, 5, 23, 55, 0);
  assert.equal(getLocalIsoDate(jan5), '2026-01-05');

  const lateNight = new Date(2026, 10, 25, 23, 59, 59);
  assert.equal(getLocalIsoDate(lateNight), '2026-11-25');

  const earlyMorning = new Date(2026, 10, 25, 0, 1, 0);
  assert.equal(getLocalIsoDate(earlyMorning), '2026-11-25');
});

test('shiftLocalIsoDate shifts across month, year, and leap-year boundaries accurately', () => {
  assert.equal(shiftLocalIsoDate('2026-01-31', 1), '2026-02-01');
  assert.equal(shiftLocalIsoDate('2026-03-01', -1), '2026-02-28');
  assert.equal(shiftLocalIsoDate('2024-02-28', 1), '2024-02-29');
  assert.equal(shiftLocalIsoDate('2024-03-01', -1), '2024-02-29');
  assert.equal(shiftLocalIsoDate('2025-12-31', 1), '2026-01-01');
  assert.equal(shiftLocalIsoDate('2026-01-01', -1), '2025-12-31');

  const fallback = shiftLocalIsoDate('not-a-date', 0);
  assert.match(fallback, /^\d{4}-\d{2}-\d{2}$/);
});

test('getIntlLocale maps supported languages to BCP-47 locales', () => {
  assert.equal(getIntlLocale('de'), 'de-DE');
  assert.equal(getIntlLocale('en'), 'en-US');
  assert.equal(getIntlLocale('pt'), 'pt-PT');
});

test('buildDailyVolumeSeries and buildNutritionTrendSeries anchor to local calendar day even late at night', () => {
  const lateLocalRef = new Date(2026, 10, 25, 23, 45, 0);
  const localToday = getLocalIsoDate(lateLocalRef);

  const logs: WorkoutLog[] = [
    {
      id: 'log-1',
      athleteId: 'a1',
      trainerId: 't1',
      workoutId: 'w1',
      workoutTitle: 'Upper A',
      exerciseName: 'Bench Press',
      setsCompleted: 4,
      repsCompleted: 8,
      loadKg: 80,
      volumeKg: 2560,
      loggedDate: localToday,
      createdAt: lateLocalRef.toISOString(),
    },
  ];

  const volumeSeries = buildDailyVolumeSeries(logs, 7, lateLocalRef, 'en');
  assert.equal(volumeSeries[6].date, localToday);
  assert.equal(volumeSeries[6].volumeKg, 2560);

  const entries: NutritionLog[] = [
    {
      id: 'n1',
      athleteId: 'a1',
      loggedDate: localToday,
      mealType: 'dinner',
      foodName: 'Salmon & Rice',
      calories: 700,
      proteinG: 45,
      carbsG: 75,
      fatG: 20,
      createdAt: lateLocalRef.toISOString(),
      updatedAt: lateLocalRef.toISOString(),
    },
  ];
  const target: NutritionTarget = {
    athleteId: 'a1',
    dailyCalories: 2400,
    trainingDayBonusCalories: 300,
    proteinG: 160,
    carbsG: 260,
    fatG: 70,
    waterTargetMl: 2500,
    updatedBy: 't1',
    createdAt: lateLocalRef.toISOString(),
    updatedAt: lateLocalRef.toISOString(),
  };

  const nutritionSeries = buildNutritionTrendSeries(entries, [], target, 7, lateLocalRef);
  assert.equal(nutritionSeries[6].date, localToday);
  assert.equal(nutritionSeries[6].calories, 700);
});
