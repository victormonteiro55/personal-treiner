import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDailyVolumeSeries,
  calculateExerciseVolume,
  calculateWorkoutCompletion,
  computePlatformStats,
  computeTrainingSessionVolume,
  countUnreadMessages,
  countUnreadNotifications,
  deriveWorkoutStatus,
  filterExerciseLibrary,
  libraryExerciseToWorkoutExercise,
} from './analytics';
import {
  buildConversationId,
  isValidEmail,
  isValidHttpsUrl,
  isValidUsername,
  validateStandaloneWorkoutLogPayload,
  validateTrainingSessionPayload,
  validateWorkoutPayload,
} from './validators';
import { BUILTIN_EXERCISE_LIBRARY } from '../data/exerciseLibrary';
import type {
  AppNotification,
  Conversation,
  UserProfile,
  WorkoutExercise,
  WorkoutLog,
  WorkoutPlan,
} from '../types/fitness';

test('calculateExerciseVolume computes sets * reps * loadKg accurately', () => {
  assert.equal(calculateExerciseVolume(4, '10', 80), 3200);
  assert.equal(calculateExerciseVolume(3, 12, 22.5), 810);
  assert.equal(calculateExerciseVolume(3, 'invalid', 50), 0);
});

test('calculateWorkoutCompletion and deriveWorkoutStatus reflect exercise completion', () => {
  const exercises: WorkoutExercise[] = [
    { id: '1', name: 'Kniebeugen', sets: 4, reps: '8', loadKg: 100, restSec: 120, completed: true },
    { id: '2', name: 'Bankdrücken', sets: 4, reps: '8', loadKg: 80, restSec: 90, completed: false },
  ];

  assert.deepEqual(calculateWorkoutCompletion(exercises), {
    completedCount: 1,
    totalCount: 2,
    percent: 50,
  });
  assert.equal(deriveWorkoutStatus(exercises), 'in_progress');
  assert.equal(deriveWorkoutStatus(exercises.map((e) => ({ ...e, completed: true }))), 'completed');
  assert.equal(deriveWorkoutStatus(exercises.map((e) => ({ ...e, completed: false }))), 'planned');
});

test('buildDailyVolumeSeries aggregates volume across dates', () => {
  const ref = new Date('2026-11-22T12:00:00Z');
  const logs: WorkoutLog[] = [
    {
      id: 'l1',
      athleteId: 'a1',
      trainerId: 't1',
      workoutId: 'w1',
      workoutTitle: 'Push A',
      exerciseName: 'Bankdrücken',
      setsCompleted: 4,
      repsCompleted: 8,
      loadKg: 80,
      volumeKg: 2560,
      loggedDate: '2026-11-22',
      createdAt: '2026-11-22T10:00:00Z',
    },
    {
      id: 'l2',
      athleteId: 'a1',
      trainerId: 't1',
      workoutId: 'w1',
      workoutTitle: 'Push A',
      exerciseName: 'Schulterdrücken',
      setsCompleted: 3,
      repsCompleted: 10,
      loadKg: 40,
      volumeKg: 1200,
      loggedDate: '2026-11-22',
      createdAt: '2026-11-22T10:20:00Z',
    },
  ];

  const series = buildDailyVolumeSeries(logs, 7, ref);
  assert.equal(series.length, 7);
  assert.equal(series[6].date, '2026-11-22');
  assert.equal(series[6].volumeKg, 3760);
  assert.equal(series[6].sessionsCount, 1);
});

test('countUnreadMessages sums unread messages for active participant', () => {
  const convs: Conversation[] = [
    {
      id: 'a_b',
      userAId: 'a',
      userBId: 'b',
      userAName: 'A',
      userBName: 'B',
      userARole: 'trainer',
      userBRole: 'athlete',
      unreadForA: 3,
      unreadForB: 1,
      createdAt: '2026-11-20T00:00:00Z',
      updatedAt: '2026-11-20T00:00:00Z',
    },
    {
      id: 'a_c',
      userAId: 'c',
      userBId: 'a',
      userAName: 'C',
      userBName: 'A',
      userARole: 'athlete',
      userBRole: 'trainer',
      unreadForA: 5,
      unreadForB: 2,
      createdAt: '2026-11-20T00:00:00Z',
      updatedAt: '2026-11-20T00:00:00Z',
    },
  ];

  assert.equal(countUnreadMessages(convs, 'a'), 5);
  assert.equal(countUnreadMessages(convs, 'b'), 1);
});

test('validators enforce blueprint constraints and deterministic conversation IDs', () => {
  assert.equal(buildConversationId('user_b', 'user_a'), 'user_a_user_b');
  assert.equal(isValidEmail('trainer@formwerk.de'), true);
  assert.equal(isValidEmail('invalid-email'), false);
  assert.equal(isValidUsername('lukas.weber'), true);
  assert.equal(isValidUsername('a'), false);
  assert.equal(isValidHttpsUrl('https://www.youtube.com/watch?v=123'), true);
  assert.equal(isValidHttpsUrl('http://insecure.example.com'), false);

  const err = validateWorkoutPayload({
    title: 'A',
    athleteId: 'ath1',
    muscleGroup: 'Brust',
    scheduledDate: '2026-11-22',
    exercises: [],
  });
  assert.ok(err !== null);

  const validErr = validateWorkoutPayload({
    title: 'Oberkörper Kraft',
    athleteId: 'ath1',
    muscleGroup: 'Oberkörper',
    scheduledDate: '2026-11-22',
    exercises: [
      { id: 'e1', name: 'Klimmzüge', sets: 4, reps: '8', loadKg: 10, restSec: 90, completed: false },
    ],
  });
  assert.equal(validErr, null);
});

test('computePlatformStats calculates role and workout totals', () => {
  const users: UserProfile[] = [
    {
      uid: 'u1',
      email: 't@f.de',
      displayName: 'T',
      username: 't1',
      role: 'trainer',
      status: 'active',
      language: 'de',
      createdAt: '',
      updatedAt: '',
    },
    {
      uid: 'u2',
      email: 'a@f.de',
      displayName: 'A',
      username: 'a1',
      role: 'athlete',
      status: 'blocked',
      language: 'de',
      createdAt: '',
      updatedAt: '',
    },
  ];
  const workouts: WorkoutPlan[] = [
    {
      id: 'w1',
      trainerId: 'u1',
      athleteId: 'u2',
      athleteName: 'A',
      title: 'Leg Day',
      muscleGroup: 'Beine',
      scheduledDate: '2026-11-22',
      status: 'completed',
      exercises: [],
      createdAt: '',
      updatedAt: '',
    },
  ];
  const stats = computePlatformStats(users, workouts, []);
  assert.equal(stats.totalUsers, 2);
  assert.equal(stats.trainersCount, 1);
  assert.equal(stats.athletesCount, 1);
  assert.equal(stats.blockedCount, 1);
  assert.equal(stats.completedWorkouts, 1);
});

test('exercise library catalog has rich instructions, video links, filtering, and workout conversion', () => {
  assert.ok(BUILTIN_EXERCISE_LIBRARY.length >= 24);
  for (const item of BUILTIN_EXERCISE_LIBRARY) {
    assert.ok(item.instructions.length >= 3, `${item.name} must have >= 3 execution instructions`);
    assert.ok(isValidHttpsUrl(item.videoUrl), `${item.name} must have a valid https videoUrl`);
  }

  const backKabel = filterExerciseLibrary(BUILTIN_EXERCISE_LIBRARY, {
    muscleGroup: 'Rücken',
    equipment: 'Kabelzug',
  });
  assert.ok(backKabel.length >= 2);
  assert.ok(backKabel.every((e) => e.muscleGroup === 'Rücken' && e.equipment === 'Kabelzug'));

  const converted = libraryExerciseToWorkoutExercise(backKabel[0], 0);
  assert.equal(converted.name, backKabel[0].name);
  assert.equal(converted.videoUrl, backKabel[0].videoUrl);
  assert.ok((converted.instructions?.length ?? 0) >= 3);
});

test('countUnreadNotifications counts only unread notifications', () => {
  const list: AppNotification[] = [
    {
      id: 'n1',
      recipientId: 'u1',
      senderId: 'u2',
      senderName: 'Lukas',
      type: 'workout_assigned',
      title: 'Neuer Plan',
      body: 'Oberkörper',
      targetView: 'workouts',
      read: false,
      createdAt: '',
      updatedAt: '',
    },
    {
      id: 'n2',
      recipientId: 'u1',
      senderId: 'u2',
      senderName: 'Lukas',
      type: 'message_received',
      title: 'Nachricht',
      body: 'Hallo',
      targetView: 'messages',
      read: true,
      createdAt: '',
      updatedAt: '',
    },
  ];
  assert.equal(countUnreadNotifications(list), 1);
});

test('estimateOneRepMaxKg and buildAthleteProgressionSeries track volume and strength over time', async () => {
  const {
    estimateOneRepMaxKg,
    buildAthleteProgressionSeries,
    computeProgressionSummary,
    extractLoggedExerciseNames,
  } = await import('./analytics');

  assert.equal(estimateOneRepMaxKg(100, 1), 100);
  assert.equal(estimateOneRepMaxKg(100, 10), 133.3);
  assert.equal(estimateOneRepMaxKg(0, 10), 0);

  const ref = new Date('2026-11-22T12:00:00Z');
  const logs: WorkoutLog[] = [
    {
      id: 'l1',
      athleteId: 'a1',
      trainerId: 't1',
      workoutId: 'w1',
      workoutTitle: 'Leg Day',
      exerciseName: 'Kniebeuge',
      setsCompleted: 4,
      repsCompleted: 6,
      loadKg: 60,
      volumeKg: 1440,
      loggedDate: '2026-11-05',
      createdAt: '2026-11-05T10:00:00Z',
    },
    {
      id: 'l2',
      athleteId: 'a1',
      trainerId: 't1',
      workoutId: 'w2',
      workoutTitle: 'Leg Day',
      exerciseName: 'Kniebeuge',
      setsCompleted: 4,
      repsCompleted: 6,
      loadKg: 65,
      volumeKg: 1560,
      loggedDate: '2026-11-15',
      createdAt: '2026-11-15T10:00:00Z',
    },
    {
      id: 'l3',
      athleteId: 'a1',
      trainerId: 't1',
      workoutId: 'w3',
      workoutTitle: 'Pull Day',
      exerciseName: 'Latzug',
      setsCompleted: 4,
      repsCompleted: 10,
      loadKg: 45,
      volumeKg: 1800,
      loggedDate: '2026-11-20',
      createdAt: '2026-11-20T10:00:00Z',
    },
  ];

  assert.deepEqual(extractLoggedExerciseNames(logs), ['Kniebeuge', 'Latzug']);

  const allSeries = buildAthleteProgressionSeries(logs, { days: 'all', referenceDate: ref });
  assert.equal(allSeries.length, 3);
  assert.equal(allSeries[0].date, '2026-11-05');
  assert.equal(allSeries[2].date, '2026-11-20');

  const squatSeries = buildAthleteProgressionSeries(logs, {
    days: 30,
    exerciseName: 'Kniebeuge',
    referenceDate: ref,
  });
  assert.equal(squatSeries.length, 2);
  assert.equal(squatSeries[0].maxLoadKg, 60);
  assert.equal(squatSeries[1].maxLoadKg, 65);
  assert.equal(squatSeries[1].estimated1RmKg, 78);

  const summary = computeProgressionSummary(squatSeries);
  assert.equal(summary.totalVolumeKg, 3000);
  assert.equal(summary.peakLoadKg, 65);
  assert.equal(summary.peakEstimated1RmKg, 78);
  assert.equal(summary.loadDeltaKg, 5);
  assert.equal(summary.volumeDeltaPercent, 8);
  assert.equal(summary.sessionsCount, 2);

  const window14 = buildAthleteProgressionSeries(logs, { days: 14, referenceDate: ref });
  assert.equal(window14.length, 2);
});

test('validateStandaloneWorkoutLogPayload enforces date, exercise, sets, reps, load, and note limits', () => {
  assert.equal(
    validateStandaloneWorkoutLogPayload(
      {
        loggedDate: '2026-11-27',
        workoutTitle: 'Upper Push',
        exerciseName: 'Supino Reto',
        setsCompleted: 4,
        repsCompleted: 10,
        loadKg: 80,
        notes: 'RPE 8',
      },
      'pt'
    ),
    null
  );

  assert.ok(
    validateStandaloneWorkoutLogPayload(
      {
        loggedDate: '27-11-2026',
        exerciseName: 'Supino Reto',
        setsCompleted: 4,
        repsCompleted: 10,
        loadKg: 80,
      },
      'pt'
    ) !== null
  );

  assert.ok(
    validateStandaloneWorkoutLogPayload(
      {
        loggedDate: '2026-11-27',
        exerciseName: '   ',
        setsCompleted: 4,
        repsCompleted: 10,
        loadKg: 80,
      },
      'en'
    ) !== null
  );

  assert.ok(
    validateStandaloneWorkoutLogPayload(
      {
        loggedDate: '2026-11-27',
        exerciseName: 'Squat',
        setsCompleted: 0,
        repsCompleted: 10,
        loadKg: 80,
      },
      'de'
    ) !== null
  );

  assert.ok(
    validateStandaloneWorkoutLogPayload(
      {
        loggedDate: '2026-11-27',
        exerciseName: 'Squat',
        setsCompleted: 4,
        repsCompleted: 250,
        loadKg: 80,
      },
      'en'
    ) !== null
  );

  assert.ok(
    validateStandaloneWorkoutLogPayload(
      {
        loggedDate: '2026-11-27',
        exerciseName: 'Squat',
        setsCompleted: 4,
        repsCompleted: 10,
        loadKg: 1200,
      },
      'en'
    ) !== null
  );

  assert.ok(
    validateStandaloneWorkoutLogPayload(
      {
        loggedDate: '2026-11-27',
        exerciseName: 'Squat',
        setsCompleted: 4,
        repsCompleted: 10,
        loadKg: 80,
        notes: 'x'.repeat(305),
      },
      'en'
    ) !== null
  );
});

test('computeTrainingSessionVolume and validateTrainingSessionPayload validate personal sessions without athleteId', () => {
  const exercises: WorkoutExercise[] = [
    { id: 'e1', name: 'Bench Press', sets: 4, reps: '8', loadKg: 85, restSec: 90, completed: true },
    { id: 'e2', name: 'Barbell Row', sets: 3, reps: '10-12', loadKg: 70, restSec: 90, completed: true },
  ];

  assert.equal(computeTrainingSessionVolume(exercises), 4820);

  assert.equal(
    validateTrainingSessionPayload(
      {
        title: 'Upper Power Session',
        muscleGroup: 'Chest & Back',
        sessionDate: '2026-11-27',
        notes: 'Strong control on eccentrics',
        exercises,
      },
      'en'
    ),
    null
  );

  assert.ok(
    validateTrainingSessionPayload(
      {
        title: 'A',
        muscleGroup: 'Chest',
        sessionDate: '2026-11-27',
        exercises,
      },
      'en'
    ) !== null
  );

  assert.ok(
    validateTrainingSessionPayload(
      {
        title: 'Upper Power Session',
        muscleGroup: 'Chest & Back',
        sessionDate: '27-11-2026',
        exercises,
      },
      'en'
    ) !== null
  );

  assert.ok(
    validateTrainingSessionPayload(
      {
        title: 'Upper Power Session',
        muscleGroup: 'Chest & Back',
        sessionDate: '2026-11-27',
        exercises: [{ id: 'e1', name: '   ', sets: 3, reps: '10', loadKg: 20, restSec: 60, completed: false }],
      },
      'en'
    ) !== null
  );
});


