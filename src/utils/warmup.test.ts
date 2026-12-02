import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generateWarmupExercises,
  isWarmupExercise,
  prependWarmupToExercises,
  resolveWarmupFocus,
} from './warmup';
import type { WorkoutExercise } from '../types/fitness';

test('resolveWarmupFocus maps DE/EN/PT training focuses accurately', () => {
  assert.equal(resolveWarmupFocus('Brust, Schultern & Trizeps'), 'upper_push');
  assert.equal(resolveWarmupFocus('Rücken & Bizeps'), 'upper_pull');
  assert.equal(resolveWarmupFocus('Beine & Gesäß'), 'lower_body');
  assert.equal(resolveWarmupFocus('Oberkörper'), 'upper_body');
  assert.equal(resolveWarmupFocus('Rumpf & Core'), 'core');
  assert.equal(resolveWarmupFocus('Ganzkörper Athletik'), 'full_body');
  assert.equal(resolveWarmupFocus('Legs & Glutes'), 'lower_body');
  assert.equal(resolveWarmupFocus('Peito e Ombros'), 'upper_push');
});

test('generateWarmupExercises produces 3 dynamic stretching and mobility exercises per focus', () => {
  const lowerDe = generateWarmupExercises('Beine & Gesäß', 'de');
  assert.equal(lowerDe.focus, 'lower_body');
  assert.equal(lowerDe.exercises.length, 3);
  for (const ex of lowerDe.exercises) {
    assert.equal(ex.loadKg, 0);
    assert.equal(ex.completed, false);
    assert.equal(ex.muscleGroup, 'Warm-up & Mobility');
    assert.ok(ex.sets >= 1);
    assert.ok(ex.instructions && ex.instructions.length >= 1);
    assert.equal(isWarmupExercise(ex), true);
  }

  const pushEn = generateWarmupExercises('upper_push', 'en');
  assert.equal(pushEn.focus, 'upper_push');
  assert.equal(pushEn.exercises.length, 3);
  assert.ok(pushEn.exercises[0].name.includes('Thoracic'));
});

test('prependWarmupToExercises places warm-ups at the start, drops empty placeholders, and avoids duplicates', () => {
  const placeholder: WorkoutExercise[] = [
    { id: 'blank', name: '', sets: 3, reps: '10', loadKg: 20, restSec: 90, completed: false },
  ];
  const { exercises: warmups } = generateWarmupExercises('lower_body', 'de');
  const fromBlank = prependWarmupToExercises(placeholder, warmups);
  assert.equal(fromBlank.length, 3);
  assert.equal(fromBlank[0].name, warmups[0].name);

  const mainWorkout: WorkoutExercise[] = [
    { id: 'sq1', name: 'Langhantel-Kniebeuge', sets: 4, reps: '6', loadKg: 80, restSec: 150, completed: false },
  ];
  const combined = prependWarmupToExercises(mainWorkout, warmups);
  assert.equal(combined.length, 4);
  assert.equal(isWarmupExercise(combined[0]), true);
  assert.equal(isWarmupExercise(combined[1]), true);
  assert.equal(isWarmupExercise(combined[2]), true);
  assert.equal(combined[3].name, 'Langhantel-Kniebeuge');

  // Calling again with identical warm-ups does not duplicate them
  const noDupes = prependWarmupToExercises(combined, warmups);
  assert.equal(noDupes.length, 4);
  assert.equal(noDupes[3].name, 'Langhantel-Kniebeuge');
});
