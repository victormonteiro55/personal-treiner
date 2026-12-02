import test from 'node:test';
import assert from 'node:assert/strict';
import type { BodyMetricLog } from '../types/fitness';
import {
  buildBodyMetricSeries,
  computeBodyMetricSummary,
  computeLeanAndFatMassKg,
} from './bodyMetrics';
import { validateBodyMetricPayload } from './validators';

const SAMPLE_LOGS: BodyMetricLog[] = [
  {
    id: 'bm_3',
    athleteId: 'athlete_1',
    loggedDate: '2026-11-26',
    weightKg: 64.9,
    bodyFatPct: 22.9,
    note: 'Morning weigh-in',
    createdAt: '2026-11-26T07:30:00.000Z',
    updatedAt: '2026-11-26T07:30:00.000Z',
  },
  {
    id: 'bm_1',
    athleteId: 'athlete_1',
    loggedDate: '2026-11-01',
    weightKg: 66.8,
    bodyFatPct: 24.8,
    createdAt: '2026-11-01T07:30:00.000Z',
    updatedAt: '2026-11-01T07:30:00.000Z',
  },
  {
    id: 'bm_2_old',
    athleteId: 'athlete_1',
    loggedDate: '2026-11-15',
    weightKg: 66.0,
    bodyFatPct: 24.0,
    createdAt: '2026-11-15T07:00:00.000Z',
    updatedAt: '2026-11-15T07:00:00.000Z',
  },
  {
    id: 'bm_2_latest',
    athleteId: 'athlete_1',
    loggedDate: '2026-11-15',
    weightKg: 65.6,
    bodyFatPct: 23.6,
    createdAt: '2026-11-15T08:15:00.000Z',
    updatedAt: '2026-11-15T08:15:00.000Z',
  },
  {
    id: 'bm_old_90',
    athleteId: 'athlete_1',
    loggedDate: '2026-09-15',
    weightKg: 68.2,
    bodyFatPct: 26.1,
    createdAt: '2026-09-15T07:30:00.000Z',
    updatedAt: '2026-09-15T07:30:00.000Z',
  },
];

test('computeLeanAndFatMassKg accurately decomposes total body weight', () => {
  const { leanMassKg, fatMassKg } = computeLeanAndFatMassKg(80, 20);
  assert.equal(fatMassKg, 16);
  assert.equal(leanMassKg, 64);
});

test('buildBodyMetricSeries sorts chronologically, deduplicates same-day entries, and respects timeframe cutoff', () => {
  const ref = new Date(2026, 10, 26, 12, 0, 0);

  const series30 = buildBodyMetricSeries(SAMPLE_LOGS, { days: 30, referenceDate: ref });
  assert.equal(series30.length, 3);
  assert.deepEqual(
    series30.map((p) => p.date),
    ['2026-11-01', '2026-11-15', '2026-11-26']
  );
  // Uses latest check-in on 2026-11-15
  assert.equal(series30[1].weightKg, 65.6);
  assert.equal(series30[1].bodyFatPct, 23.6);
  assert.equal(series30[2].label, '26.11.');

  const seriesAll = buildBodyMetricSeries(SAMPLE_LOGS, { days: 'all', referenceDate: ref });
  assert.equal(seriesAll.length, 4);
  assert.equal(seriesAll[0].date, '2026-09-15');
});

test('computeBodyMetricSummary computes current values and deltas across range', () => {
  const ref = new Date(2026, 10, 26, 12, 0, 0);
  const series = buildBodyMetricSeries(SAMPLE_LOGS, { days: 30, referenceDate: ref });
  const summary = computeBodyMetricSummary(series);

  assert.equal(summary.latestWeightKg, 64.9);
  assert.equal(summary.latestBodyFatPct, 22.9);
  assert.equal(summary.weightDeltaKg, -1.9);
  assert.equal(summary.bodyFatDeltaPct, -1.9);
  assert.equal(summary.entriesCount, 3);

  const single = computeBodyMetricSummary([series[0]]);
  assert.equal(single.weightDeltaKg, null);
  assert.equal(single.bodyFatDeltaPct, null);

  const empty = computeBodyMetricSummary([]);
  assert.equal(empty.latestWeightKg, null);
  assert.equal(empty.entriesCount, 0);
});

test('validateBodyMetricPayload enforces date, weight, body fat, and note constraints', () => {
  assert.equal(
    validateBodyMetricPayload(
      { loggedDate: '2026-11-26', weightKg: 72.4, bodyFatPct: 16.5, note: 'Fasted' },
      'en'
    ),
    null
  );
  assert.ok(
    validateBodyMetricPayload({ loggedDate: 'bad', weightKg: 72, bodyFatPct: 16 }, 'en')
  );
  assert.ok(
    validateBodyMetricPayload({ loggedDate: '2026-11-26', weightKg: 10, bodyFatPct: 16 }, 'en')
  );
  assert.ok(
    validateBodyMetricPayload({ loggedDate: '2026-11-26', weightKg: 72, bodyFatPct: 80 }, 'en')
  );
  assert.ok(
    validateBodyMetricPayload(
      { loggedDate: '2026-11-26', weightKg: 72, bodyFatPct: 16, note: 'a'.repeat(121) },
      'en'
    )
  );
});
