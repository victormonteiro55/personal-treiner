import type { BodyMetricLog } from '../types/fitness';
import { getLocalIsoDate } from './date';

export type BodyMetricRange = 30 | 90 | 'all';

export interface BodyMetricPoint {
  date: string;
  label: string;
  weightKg: number;
  bodyFatPct: number;
  leanMassKg: number;
  fatMassKg: number;
  note?: string;
}

export interface BodyMetricSummary {
  latestWeightKg: number | null;
  latestBodyFatPct: number | null;
  latestLeanMassKg: number | null;
  weightDeltaKg: number | null;
  bodyFatDeltaPct: number | null;
  entriesCount: number;
}

function roundToOneDecimal(value: number): number {
  return Math.round(value * 10) / 10;
}

function formatShortDateLabel(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}.${parts[1]}.`;
}

export function computeLeanAndFatMassKg(
  weightKg: number,
  bodyFatPct: number
): { leanMassKg: number; fatMassKg: number } {
  const safeWeight = Math.max(0, weightKg);
  const safePct = Math.min(100, Math.max(0, bodyFatPct));
  const fatMassKg = roundToOneDecimal((safeWeight * safePct) / 100);
  const leanMassKg = roundToOneDecimal(Math.max(0, safeWeight - fatMassKg));
  return { leanMassKg, fatMassKg };
}

export function buildBodyMetricSeries(
  logs: BodyMetricLog[],
  options?: {
    days?: BodyMetricRange;
    referenceDate?: Date;
  }
): BodyMetricPoint[] {
  const days = options?.days ?? 90;
  const ref = options?.referenceDate ?? new Date();

  let cutoffIso: string | null = null;
  if (days !== 'all') {
    const d = new Date(ref);
    d.setDate(ref.getDate() - Math.max(0, days - 1));
    cutoffIso = getLocalIsoDate(d);
  }

  // Keep the most recent entry per calendar date so same-day updates show cleanly on the timeline.
  const byDate = new Map<string, BodyMetricLog>();
  for (const log of logs) {
    if (cutoffIso && log.loggedDate < cutoffIso) continue;
    const existing = byDate.get(log.loggedDate);
    if (!existing) {
      byDate.set(log.loggedDate, log);
    } else {
      const existingStamp = existing.updatedAt || existing.createdAt;
      const nextStamp = log.updatedAt || log.createdAt;
      if (nextStamp.localeCompare(existingStamp) >= 0) {
        byDate.set(log.loggedDate, log);
      }
    }
  }

  return Array.from(byDate.values())
    .sort((a, b) => a.loggedDate.localeCompare(b.loggedDate))
    .map((entry) => {
      const weightKg = roundToOneDecimal(entry.weightKg);
      const bodyFatPct = roundToOneDecimal(entry.bodyFatPct);
      const { leanMassKg, fatMassKg } = computeLeanAndFatMassKg(weightKg, bodyFatPct);
      return {
        date: entry.loggedDate,
        label: formatShortDateLabel(entry.loggedDate),
        weightKg,
        bodyFatPct,
        leanMassKg,
        fatMassKg,
        note: entry.note,
      };
    });
}

export function computeBodyMetricSummary(series: BodyMetricPoint[]): BodyMetricSummary {
  if (series.length === 0) {
    return {
      latestWeightKg: null,
      latestBodyFatPct: null,
      latestLeanMassKg: null,
      weightDeltaKg: null,
      bodyFatDeltaPct: null,
      entriesCount: 0,
    };
  }

  const first = series[0];
  const latest = series[series.length - 1];

  return {
    latestWeightKg: latest.weightKg,
    latestBodyFatPct: latest.bodyFatPct,
    latestLeanMassKg: latest.leanMassKg,
    weightDeltaKg: series.length >= 2 ? roundToOneDecimal(latest.weightKg - first.weightKg) : null,
    bodyFatDeltaPct:
      series.length >= 2 ? roundToOneDecimal(latest.bodyFatPct - first.bodyFatPct) : null,
    entriesCount: series.length,
  };
}
