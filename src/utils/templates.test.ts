import test from 'node:test';
import assert from 'node:assert/strict';
import type { WorkoutPlan, WorkoutTemplate } from '../types/fitness';
import {
  buildTrainerAthleteOptions,
  cloneExercisesForAssignment,
  computeTemplateCatalogStats,
  filterWorkoutTemplates,
  summarizeTemplateVolume,
  templateToWorkoutDraft,
  workoutToTemplateDraft,
} from './templates';
import { validateTemplatePayload } from './validators';

const sampleTemplate: WorkoutTemplate = {
  id: 'tpl_upper_push',
  trainerId: 'trainer_lukas',
  title: 'Oberkörper Push Hypertrophie',
  description: 'Kontrollierte Negative und saubere Schulterposition.',
  muscleGroup: 'Brust & Schultern',
  targetLevel: 'Fortgeschritten',
  estimatedDurationMin: 55,
  exercises: [
    {
      id: 'old_ex_1',
      name: 'Bankdrücken',
      sets: 4,
      reps: '8-10',
      loadKg: 80,
      restSec: 120,
      completed: true,
      actualLoadKg: 85,
      actualReps: 8,
      completedAt: '2026-11-20T10:00:00.000Z',
    },
    {
      id: 'old_ex_2',
      name: 'Seitheben Kurzhantel',
      sets: 3,
      reps: '12',
      loadKg: 12,
      restSec: 60,
      completed: false,
    },
  ],
  createdAt: '2026-11-01T08:00:00.000Z',
  updatedAt: '2026-11-15T08:00:00.000Z',
};

test('cloneExercisesForAssignment resets completion state and assigns fresh IDs', () => {
  const cloned = cloneExercisesForAssignment(sampleTemplate.exercises, 'seed1');
  assert.equal(cloned.length, 2);
  assert.equal(cloned[0].id, 'ex_seed1_0');
  assert.equal(cloned[0].completed, false);
  assert.equal(cloned[0].actualLoadKg, undefined);
  assert.equal(cloned[0].actualReps, undefined);
  assert.equal(cloned[0].completedAt, undefined);
  assert.equal(cloned[0].name, 'Bankdrücken');
});

test('templateToWorkoutDraft maps template cleanly into planned workout for target athlete', () => {
  const draft = templateToWorkoutDraft(sampleTemplate, {
    athleteId: 'athlete_lena',
    athleteName: 'Lena Meyer',
    scheduledDate: '2026-11-25',
  });

  assert.equal(draft.athleteId, 'athlete_lena');
  assert.equal(draft.athleteName, 'Lena Meyer');
  assert.equal(draft.scheduledDate, '2026-11-25');
  assert.equal(draft.status, 'planned');
  assert.equal(draft.title, 'Oberkörper Push Hypertrophie');
  assert.equal(draft.exercises.length, 2);
  assert.equal(draft.exercises[0].completed, false);
});

test('workoutToTemplateDraft strips athlete completion metrics and estimates duration', () => {
  const workout: WorkoutPlan = {
    id: 'w_1',
    trainerId: 'trainer_lukas',
    athleteId: 'athlete_lena',
    athleteName: 'Lena Meyer',
    title: 'Unterkörper Basis',
    description: 'Tiefe Kniebeuge fokussieren',
    muscleGroup: 'Beine & Gesäß',
    scheduledDate: '2026-11-24',
    status: 'completed',
    exercises: sampleTemplate.exercises,
    createdAt: '2026-11-01T08:00:00.000Z',
    updatedAt: '2026-11-02T08:00:00.000Z',
  };

  const tplDraft = workoutToTemplateDraft(workout);
  assert.equal(tplDraft.title, 'Unterkörper Basis');
  assert.equal(tplDraft.muscleGroup, 'Beine & Gesäß');
  assert.equal(tplDraft.estimatedDurationMin >= 20, true);
  assert.equal(tplDraft.exercises[0].completed, false);
  assert.equal(tplDraft.exercises[0].actualLoadKg, undefined);
});

test('filterWorkoutTemplates matches title, muscle group, exercise names, equipment type, and difficulty', () => {
  const list: WorkoutTemplate[] = [
    {
      ...sampleTemplate,
      exercises: [
        {
          ...sampleTemplate.exercises[0],
          muscleGroup: 'Brust',
          equipment: 'Langhantel',
        },
        {
          ...sampleTemplate.exercises[1],
          muscleGroup: 'Schultern',
          equipment: 'Kurzhantel',
        },
      ],
    },
    {
      ...sampleTemplate,
      id: 'tpl_core',
      title: 'Rumpf & Mobilität',
      muscleGroup: 'Core',
      targetLevel: 'Anfänger',
      exercises: [
        {
          id: 'ex_plank',
          name: 'Unterarmstütz (Plank)',
          muscleGroup: 'Bauch & Rumpf',
          equipment: 'Körpergewicht',
          sets: 3,
          reps: '45',
          loadKg: 0,
          restSec: 45,
          completed: false,
        },
      ],
    },
  ];

  assert.equal(filterWorkoutTemplates(list, { query: 'Bankdrücken' }).length, 1);
  assert.equal(filterWorkoutTemplates(list, { query: 'Körpergewicht' }).length, 1);
  assert.equal(filterWorkoutTemplates(list, { query: 'Bauch' }).length, 1);
  assert.equal(filterWorkoutTemplates(list, { query: 'Oberkörper Kurzhantel' }).length, 1);
  assert.equal(filterWorkoutTemplates(list, { level: 'Anfänger' }).length, 1);
  assert.equal(filterWorkoutTemplates(list, { query: 'Core', level: 'Anfänger' }).length, 1);
  assert.equal(filterWorkoutTemplates(list, { query: 'Core', level: 'Profi' }).length, 0);
});

test('summarizeTemplateVolume computes exercise count, total sets, and planned volume', () => {
  const summary = summarizeTemplateVolume(sampleTemplate.exercises);
  assert.equal(summary.exerciseCount, 2);
  assert.equal(summary.totalSets, 7);
  // Bankdrücken: 4 * 8 * 80 = 2560; Seitheben: 3 * 12 * 12 = 432 -> 2992
  assert.equal(summary.plannedVolumeKg, 2992);
});

test('validateTemplatePayload rejects invalid inputs and accepts valid templates', () => {
  assert.ok(
    validateTemplatePayload({
      title: 'A',
      muscleGroup: 'Brust',
      exercises: sampleTemplate.exercises,
    })
  );
  assert.ok(
    validateTemplatePayload({
      title: 'Push Fokus',
      muscleGroup: 'Brust',
      estimatedDurationMin: 5,
      exercises: sampleTemplate.exercises,
    })
  );
  assert.ok(
    validateTemplatePayload({
      title: 'Push Fokus',
      muscleGroup: 'Brust',
      exercises: [],
    })
  );
  assert.equal(
    validateTemplatePayload({
      title: 'Push Fokus',
      muscleGroup: 'Brust',
      estimatedDurationMin: 50,
      exercises: sampleTemplate.exercises,
    }),
    null
  );
});

test('buildTrainerAthleteOptions isolates linked athletes for trainers and includes all active athletes for admins', () => {
  const directory = [
    { uid: 'a1', displayName: 'Lena', role: 'athlete', status: 'active', trainerId: 't1' },
    { uid: 'a2', displayName: 'Max', role: 'athlete', status: 'active', trainerId: 't2' },
    { uid: 'a3', displayName: 'Unlinked', role: 'athlete', status: 'active' },
    { uid: 'a4', displayName: 'Blocked', role: 'athlete', status: 'blocked', trainerId: 't1' },
  ];
  const clients = [{ athleteUid: 'a_roster', name: 'Roster Athlete' }];

  const trainerOptions = buildTrainerAthleteOptions(directory, clients, { uid: 't1', role: 'trainer' });
  assert.deepEqual(
    trainerOptions.map((o) => o.uid),
    ['a1', 'a_roster']
  );

  const adminOptions = buildTrainerAthleteOptions(directory, clients, { uid: 'adm', role: 'admin' });
  assert.deepEqual(
    adminOptions.map((o) => o.uid),
    ['a1', 'a2', 'a3', 'a_roster']
  );
});

test('computeTemplateCatalogStats aggregates template count, exercises, and average duration', () => {
  assert.deepEqual(computeTemplateCatalogStats([]), {
    totalTemplates: 0,
    totalExercises: 0,
    avgDurationMin: 0,
  });

  const stats = computeTemplateCatalogStats([
    sampleTemplate,
    { ...sampleTemplate, id: 'tpl_2', estimatedDurationMin: 35, exercises: [sampleTemplate.exercises[0]] },
  ]);
  assert.deepEqual(stats, {
    totalTemplates: 2,
    totalExercises: 3,
    avgDurationMin: 45,
  });
});

