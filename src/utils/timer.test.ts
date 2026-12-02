import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceIntervalTick,
  clampSeconds,
  computeTimerProgressPercent,
  createInitialIntervalState,
  formatDurationClock,
} from './timer';

test('formatDurationClock formats seconds into MM:SS accurately', () => {
  assert.equal(formatDurationClock(0), '00:00');
  assert.equal(formatDurationClock(9), '00:09');
  assert.equal(formatDurationClock(75), '01:15');
  assert.equal(formatDurationClock(150), '02:30');
  assert.equal(formatDurationClock(-5), '00:00');
});

test('clampSeconds and computeTimerProgressPercent enforce safe bounds', () => {
  assert.equal(clampSeconds(2, 5, 900), 5);
  assert.equal(clampSeconds(1200, 5, 900), 900);
  assert.equal(clampSeconds(90, 5, 900), 90);
  assert.equal(computeTimerProgressPercent(45, 90), 50);
  assert.equal(computeTimerProgressPercent(0, 90), 100);
  assert.equal(computeTimerProgressPercent(90, 90), 0);
});

test('advanceIntervalTick transitions through work, rest, rounds, and completion', () => {
  let state = createInitialIntervalState({
    workSec: 5,
    restSec: 5,
    totalRounds: 2,
  });
  // Override small test values cleanly
  state = { ...state, workSec: 2, restSec: 2, remainingSec: 2 };

  // Round 1 Work: 2 -> 1
  let step = advanceIntervalTick(state);
  assert.equal(step.event, 'tick');
  assert.equal(step.next.remainingSec, 1);
  assert.equal(step.next.phase, 'work');

  // Round 1 Work ends -> Round 1 Rest (2s)
  step = advanceIntervalTick(step.next);
  assert.equal(step.event, 'phase_rest');
  assert.equal(step.next.phase, 'rest');
  assert.equal(step.next.currentRound, 1);
  assert.equal(step.next.remainingSec, 2);

  // Round 1 Rest: 2 -> 1 -> Round 2 Work
  step = advanceIntervalTick(step.next);
  assert.equal(step.event, 'tick');
  step = advanceIntervalTick(step.next);
  assert.equal(step.event, 'phase_work');
  assert.equal(step.next.phase, 'work');
  assert.equal(step.next.currentRound, 2);
  assert.equal(step.next.remainingSec, 2);

  // Round 2 Work (final round): 2 -> 1 -> Completed (no trailing rest)
  step = advanceIntervalTick(step.next);
  assert.equal(step.event, 'tick');
  step = advanceIntervalTick(step.next);
  assert.equal(step.event, 'completed');
  assert.equal(step.next.completed, true);
  assert.equal(step.next.remainingSec, 0);
});
