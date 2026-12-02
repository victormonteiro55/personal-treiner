import test from 'node:test';
import assert from 'node:assert/strict';
import type { WorkoutLog, WorkoutPlan } from '../types/fitness';
import {
  buildAthletePerformanceSnapshot,
  parseAiFrequencySuggestion,
  validateFrequencyRequestPayload,
} from './frequencyAnalytics';

const sampleWorkouts: WorkoutPlan[] = [
  {
    id: 'w1',
    trainerId: 't1',
    athleteId: 'a1',
    athleteName: 'Lena Meyer',
    title: 'Upper Pull',
    muscleGroup: 'Rücken & Schultern',
    scheduledDate: '2026-11-24',
    status: 'completed',
    exercises: [],
    createdAt: '2026-11-20T10:00:00Z',
    updatedAt: '2026-11-24T10:00:00Z',
  },
  {
    id: 'w2',
    trainerId: 't1',
    athleteId: 'a1',
    athleteName: 'Lena Meyer',
    title: 'Lower Strength',
    muscleGroup: 'Beine & Gesäß',
    scheduledDate: '2026-11-26',
    status: 'planned',
    exercises: [],
    createdAt: '2026-11-21T10:00:00Z',
    updatedAt: '2026-11-21T10:00:00Z',
  },
  {
    id: 'w3',
    trainerId: 't1',
    athleteId: 'a2',
    athleteName: 'Jonas Becker',
    title: 'Full Body',
    muscleGroup: 'Ganzkörper',
    scheduledDate: '2026-11-23',
    status: 'completed',
    exercises: [],
    createdAt: '2026-11-18T10:00:00Z',
    updatedAt: '2026-11-23T10:00:00Z',
  },
];

const sampleLogs: WorkoutLog[] = [
  {
    id: 'l1',
    athleteId: 'a1',
    trainerId: 't1',
    workoutId: 'w1',
    workoutTitle: 'Upper Pull',
    exerciseName: 'Latzug breit',
    setsCompleted: 4,
    repsCompleted: 10,
    loadKg: 40,
    volumeKg: 1600,
    loggedDate: '2026-11-10',
    createdAt: '2026-11-10T10:00:00Z',
  },
  {
    id: 'l2',
    athleteId: 'a1',
    trainerId: 't1',
    workoutId: 'w2',
    workoutTitle: 'Lower Strength',
    exerciseName: 'Kniebeuge',
    setsCompleted: 4,
    repsCompleted: 6,
    loadKg: 60,
    volumeKg: 1440,
    loggedDate: '2026-11-14',
    createdAt: '2026-11-14T10:00:00Z',
  },
  {
    id: 'l3',
    athleteId: 'a1',
    trainerId: 't1',
    workoutId: 'w1',
    workoutTitle: 'Upper Pull',
    exerciseName: 'Latzug breit',
    setsCompleted: 4,
    repsCompleted: 10,
    loadKg: 45,
    volumeKg: 1800,
    loggedDate: '2026-11-18',
    createdAt: '2026-11-18T10:00:00Z',
  },
  {
    id: 'l4',
    athleteId: 'a1',
    trainerId: 't1',
    workoutId: 'w1',
    workoutTitle: 'Upper Pull',
    exerciseName: 'Latzug breit',
    setsCompleted: 4,
    repsCompleted: 10,
    loadKg: 47.5,
    volumeKg: 1900,
    loggedDate: '2026-11-24',
    createdAt: '2026-11-24T10:00:00Z',
  },
  {
    id: 'l5_other',
    athleteId: 'a2',
    trainerId: 't1',
    workoutId: 'w3',
    workoutTitle: 'Full Body',
    exerciseName: 'Trap-Bar Kreuzheben',
    setsCompleted: 4,
    repsCompleted: 5,
    loadKg: 110,
    volumeKg: 2200,
    loggedDate: '2026-11-23',
    createdAt: '2026-11-23T10:00:00Z',
  },
];

test('buildAthletePerformanceSnapshot aggregates athlete-isolated metrics, spacing, and volume trends', () => {
  const snapshot = buildAthletePerformanceSnapshot({
    athleteId: 'a1',
    athleteName: 'Lena Meyer',
    goal: 'Oberkörperkraft',
    currentTargetSessionsPerWeek: 4,
    workouts: sampleWorkouts,
    workoutLogs: sampleLogs,
    referenceDate: new Date('2026-11-24T12:00:00Z'),
  });

  assert.equal(snapshot.athleteId, 'a1');
  assert.equal(snapshot.totalLogs, 4);
  assert.equal(snapshot.uniqueTrainingDays, 4);
  assert.equal(snapshot.uniqueTrainingDaysLast28d, 4);
  assert.equal(snapshot.observedSessionsPerWeek, 1);
  assert.equal(snapshot.completedWorkoutsCount, 1);
  assert.equal(snapshot.plannedWorkoutsCount, 1);
  assert.equal(snapshot.completionRatePercent, 50);
  assert.equal(snapshot.totalVolumeKg, 6740);
  assert.equal(snapshot.avgVolumePerSessionKg, 1685);
  // First 2 sessions avg: (1600+1440)/2 = 1520; last 2 sessions avg: (1800+1900)/2 = 1850 -> +22%
  assert.equal(snapshot.recentVolumeTrendPercent, 22);
  // Gaps: 4d, 4d, 6d -> avg 14 / 3 = 4.7d
  assert.equal(snapshot.avgDaysBetweenSessions, 4.7);
  assert.equal(snapshot.topExercises[0].name, 'Latzug breit');
  assert.equal(snapshot.topExercises[0].peakLoadKg, 47.5);
  assert.equal(snapshot.muscleGroupsTrained.length, 2);
});

test('buildAthletePerformanceSnapshot handles athletes with zero historical logs cleanly', () => {
  const snapshot = buildAthletePerformanceSnapshot({
    athleteId: 'a_empty',
    athleteName: 'Neuer Athlet',
    workouts: sampleWorkouts,
    workoutLogs: sampleLogs,
  });

  assert.equal(snapshot.totalLogs, 0);
  assert.equal(snapshot.observedSessionsPerWeek, 0);
  assert.equal(snapshot.recentVolumeTrendPercent, null);
  assert.equal(snapshot.avgDaysBetweenSessions, null);
  assert.deepEqual(snapshot.topExercises, []);
});

test('validateFrequencyRequestPayload enforces bounds and rejects malformed payloads', () => {
  const bad = validateFrequencyRequestPayload({ language: 'de' });
  assert.equal(bad.ok, false);

  const snapshot = buildAthletePerformanceSnapshot({
    athleteId: 'a1',
    athleteName: 'Lena Meyer',
    workouts: sampleWorkouts,
    workoutLogs: sampleLogs,
    referenceDate: new Date('2026-11-24T12:00:00Z'),
  });

  const valid = validateFrequencyRequestPayload({
    language: 'en',
    performance: snapshot,
  });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.data.language, 'en');
    assert.equal(valid.data.performance.athleteName, 'Lena Meyer');
  }
});

test('parseAiFrequencySuggestion parses JSON and clamps weekly frequency bounds', () => {
  const suggestion = parseAiFrequencySuggestion(
    '```json\n' +
      JSON.stringify({
        recommendedSessionsPerWeek: 9,
        confidence: 'high',
        recommendedDays: ['Mo', 'Di', 'Do', 'Fr'],
        headline: '4 Einheiten pro Woche für stetige Progression',
        rationale: 'Volumen steigt kontrolliert um 22 % ohne Leistungsabfall.',
        recoveryNotes: 'Mindestens ein Ruhetag nach Unterkörper-Einheiten.',
        focusDistribution: ['Mo: Oberkörper Push', 'Di: Unterkörper'],
      }) +
      '\n```'
  );

  assert.equal(suggestion.recommendedSessionsPerWeek, 7);
  assert.equal(suggestion.confidence, 'high');
  assert.deepEqual(suggestion.recommendedDays, ['Mo', 'Di', 'Do', 'Fr']);
  assert.equal(suggestion.focusDistribution.length, 2);

  assert.throws(() => parseAiFrequencySuggestion(JSON.stringify({ headline: '', rationale: '' })));
});
