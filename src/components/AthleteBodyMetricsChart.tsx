import React, { useMemo, useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Plus, Scale, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { TranslationBundle } from '../i18n/translations';
import type { AppLanguage, BodyMetricLog } from '../types/fitness';
import {
  buildBodyMetricSeries,
  computeBodyMetricSummary,
  type BodyMetricPoint,
  type BodyMetricRange,
} from '../utils/bodyMetrics';
import { getLocalIsoDate } from '../utils/date';
import { formatFirestoreErrorMessage } from '../utils/firestoreErrors';
import { getChartThemeTokens } from '../utils/theme';
import { BODY_METRIC_LIMITS, validateBodyMetricPayload } from '../utils/validators';

type MetricView = 'both' | 'weight' | 'bodyFat';

interface AthleteBodyMetricsChartProps {
  logs: BodyMetricLog[];
  t: TranslationBundle;
  language: AppLanguage;
  locale?: string;
  onAddLog: (params: {
    loggedDate: string;
    weightKg: number;
    bodyFatPct: number;
    note?: string;
  }) => Promise<void>;
  onDeleteLog: (logId: string) => Promise<void>;
}

interface BodyTooltipProps {
  active?: boolean;
  payload?: Array<{ payload?: BodyMetricPoint }>;
  metricView: MetricView;
  t: TranslationBundle;
  locale: string;
}

const BodyMetricTooltip: React.FC<BodyTooltipProps> = ({
  active,
  payload,
  metricView,
  t,
  locale,
}) => {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0]?.payload;
  if (!point) return null;

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg shadow-sm px-3 py-2 text-xs space-y-1">
      <div className="font-mono-tabular font-semibold text-slate-900 dark:text-slate-100">
        {point.date}
      </div>
      {point.note && (
        <div className="text-slate-500 dark:text-slate-400 max-w-[200px] truncate">
          {point.note}
        </div>
      )}
      <div className="pt-0.5 space-y-0.5">
        {(metricView === 'both' || metricView === 'weight') && (
          <div className="flex items-center justify-between gap-4">
            <span className="text-slate-600 dark:text-slate-300">
              {t.athlete.bodyMetrics.weightUnitLabel}
            </span>
            <span className="font-mono-tabular font-semibold text-slate-900 dark:text-slate-100">
              {point.weightKg.toLocaleString(locale, {
                minimumFractionDigits: 1,
                maximumFractionDigits: 1,
              })}{' '}
              kg
            </span>
          </div>
        )}
        {(metricView === 'both' || metricView === 'bodyFat') && (
          <div className="flex items-center justify-between gap-4">
            <span className="text-slate-600 dark:text-slate-300">
              {t.athlete.bodyMetrics.bodyFatUnitLabel}
            </span>
            <span className="font-mono-tabular font-semibold text-emerald-700 dark:text-emerald-400">
              {point.bodyFatPct.toLocaleString(locale, {
                minimumFractionDigits: 1,
                maximumFractionDigits: 1,
              })}
              %
            </span>
          </div>
        )}
        <div className="flex items-center justify-between gap-4 border-t border-slate-100 dark:border-slate-800 pt-1 mt-1">
          <span className="text-slate-500 dark:text-slate-400">
            {t.athlete.bodyMetrics.leanMass}
          </span>
          <span className="font-mono-tabular font-medium text-slate-700 dark:text-slate-300">
            {point.leanMassKg.toLocaleString(locale, {
              minimumFractionDigits: 1,
              maximumFractionDigits: 1,
            })}{' '}
            kg
          </span>
        </div>
      </div>
    </div>
  );
};

export const AthleteBodyMetricsChart: React.FC<AthleteBodyMetricsChartProps> = ({
  logs,
  t,
  language,
  locale = 'de-DE',
  onAddLog,
  onDeleteLog,
}) => {
  const { theme } = useApp();
  const chartTheme = useMemo(() => getChartThemeTokens(theme), [theme]);
  const [metricView, setMetricView] = useState<MetricView>('both');
  const [range, setRange] = useState<BodyMetricRange>(90);
  const [showForm, setShowForm] = useState(false);

  const latestRaw = logs[0];
  const [loggedDate, setLoggedDate] = useState(() => getLocalIsoDate());
  const [weightInput, setWeightInput] = useState(() =>
    latestRaw ? String(latestRaw.weightKg) : '65.0'
  );
  const [bodyFatInput, setBodyFatInput] = useState(() =>
    latestRaw ? String(latestRaw.bodyFatPct) : '22.0'
  );
  const [noteInput, setNoteInput] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const series = useMemo(
    () => buildBodyMetricSeries(logs, { days: range }),
    [logs, range]
  );

  const summary = useMemo(() => computeBodyMetricSummary(series), [series]);

  const sortedRecentLogs = useMemo(
    () =>
      [...logs]
        .sort((a, b) => {
          const dateDiff = b.loggedDate.localeCompare(a.loggedDate);
          return dateDiff !== 0 ? dateDiff : b.createdAt.localeCompare(a.createdAt);
        })
        .slice(0, 5),
    [logs]
  );

  const handleToggleForm = () => {
    setFormError(null);
    if (!showForm && latestRaw) {
      setWeightInput(String(latestRaw.weightKg));
      setBodyFatInput(String(latestRaw.bodyFatPct));
      setLoggedDate(getLocalIsoDate());
    }
    setShowForm((prev) => !prev);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const parsedWeight = Number(weightInput);
    const parsedBodyFat = Number(bodyFatInput);
    const validationError = validateBodyMetricPayload(
      {
        loggedDate,
        weightKg: parsedWeight,
        bodyFatPct: parsedBodyFat,
        note: noteInput,
      },
      language
    );

    if (validationError) {
      setFormError(validationError);
      return;
    }

    setSubmitting(true);
    try {
      await onAddLog({
        loggedDate,
        weightKg: parsedWeight,
        bodyFatPct: parsedBodyFat,
        note: noteInput.trim() || undefined,
      });
      setNoteInput('');
      setShowForm(false);
    } catch (err: unknown) {
      setFormError(formatFirestoreErrorMessage(err, language, t.common.noData));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (logId: string) => {
    setDeletingId(logId);
    try {
      await onDeleteLog(logId);
    } finally {
      setDeletingId(null);
    }
  };

  const formatOneDecimal = (val: number | null, suffix: string) =>
    val === null
      ? '—'
      : `${val.toLocaleString(locale, {
          minimumFractionDigits: 1,
          maximumFractionDigits: 1,
        })}${suffix}`;

  return (
    <div className="space-y-5">
      {/* Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 shrink-0">
            <Scale className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {t.athlete.bodyMetrics.title}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t.athlete.bodyMetrics.subtitle}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Metric Filter Segmented Control */}
          <div
            role="group"
            aria-label={t.athlete.bodyMetrics.title}
            className="inline-flex items-center p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg"
          >
            {(
              [
                { value: 'both' as MetricView, label: t.athlete.bodyMetrics.bothTab },
                { value: 'weight' as MetricView, label: t.athlete.bodyMetrics.weightTab },
                { value: 'bodyFat' as MetricView, label: t.athlete.bodyMetrics.bodyFatTab },
              ] as const
            ).map((tab) => (
              <button
                key={tab.value}
                type="button"
                aria-pressed={metricView === tab.value}
                onClick={() => setMetricView(tab.value)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  metricView === tab.value
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Timeframe Segmented Control */}
          <div className="inline-flex items-center p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg">
            {(
              [
                { value: 30 as BodyMetricRange, label: t.athlete.bodyMetrics.range30 },
                { value: 90 as BodyMetricRange, label: t.athlete.bodyMetrics.range90 },
                { value: 'all' as BodyMetricRange, label: t.athlete.bodyMetrics.rangeAll },
              ] as const
            ).map((opt) => (
              <button
                key={String(opt.value)}
                type="button"
                aria-pressed={range === opt.value}
                onClick={() => setRange(opt.value)}
                className={`px-2 py-1 text-xs font-medium font-mono-tabular rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  range === opt.value
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            aria-expanded={showForm}
            onClick={handleToggleForm}
            className="px-3 py-1.5 text-xs font-semibold bg-slate-900 dark:bg-emerald-600 hover:bg-slate-800 dark:hover:bg-emerald-500 text-white rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {showForm ? t.athlete.bodyMetrics.hideFormBtn : t.athlete.bodyMetrics.logBtn}
            </span>
          </button>
        </div>
      </div>

      {/* Inline Check-in Form */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          noValidate
          className="p-4 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-xl space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label
                htmlFor="body-metric-date"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                {t.athlete.bodyMetrics.dateLabel}
              </label>
              <input
                id="body-metric-date"
                type="date"
                value={loggedDate}
                onChange={(e) => setLoggedDate(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono-tabular bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-lg"
              />
            </div>

            <div>
              <label
                htmlFor="body-metric-weight"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                {t.athlete.bodyMetrics.weightLabel}
              </label>
              <input
                id="body-metric-weight"
                type="number"
                step="0.1"
                min={BODY_METRIC_LIMITS.MIN_WEIGHT_KG}
                max={BODY_METRIC_LIMITS.MAX_WEIGHT_KG}
                value={weightInput}
                onChange={(e) => setWeightInput(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono-tabular bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-lg"
              />
            </div>

            <div>
              <label
                htmlFor="body-metric-fat"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                {t.athlete.bodyMetrics.bodyFatLabel}
              </label>
              <input
                id="body-metric-fat"
                type="number"
                step="0.1"
                min={BODY_METRIC_LIMITS.MIN_BODY_FAT_PCT}
                max={BODY_METRIC_LIMITS.MAX_BODY_FAT_PCT}
                value={bodyFatInput}
                onChange={(e) => setBodyFatInput(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono-tabular bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-lg"
              />
            </div>

            <div>
              <label
                htmlFor="body-metric-note"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                {t.athlete.bodyMetrics.noteLabel}
              </label>
              <input
                id="body-metric-note"
                type="text"
                maxLength={BODY_METRIC_LIMITS.NOTE_MAX}
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                placeholder={t.athlete.bodyMetrics.notePlaceholder}
                className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-slate-700 rounded-lg"
              />
            </div>
          </div>

          {formError && (
            <p className="text-xs font-medium text-red-600 dark:text-red-400" role="alert">
              {formError}
            </p>
          )}

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setFormError(null);
                setShowForm(false);
              }}
              className="px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-3.5 py-1.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white rounded-lg"
            >
              {t.athlete.bodyMetrics.saveBtn}
            </button>
          </div>
        </form>
      )}

      {/* Summary Strip + Legend */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-slate-100 dark:border-slate-800">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs">
          <span className="whitespace-nowrap">
            <span className="text-slate-500 dark:text-slate-400">
              {t.athlete.bodyMetrics.currentWeight}:{' '}
            </span>
            <span className="font-mono-tabular font-semibold text-slate-900 dark:text-slate-100">
              {formatOneDecimal(summary.latestWeightKg, ' kg')}
            </span>
            {summary.weightDeltaKg !== null && (
              <span
                className={`ml-1.5 font-mono-tabular font-semibold ${
                  summary.weightDeltaKg <= 0
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-amber-700 dark:text-amber-400'
                }`}
              >
                ({summary.weightDeltaKg > 0 ? '+' : ''}
                {summary.weightDeltaKg.toLocaleString(locale, {
                  minimumFractionDigits: 1,
                  maximumFractionDigits: 1,
                })}{' '}
                kg)
              </span>
            )}
          </span>

          <span className="whitespace-nowrap">
            <span className="text-slate-500 dark:text-slate-400">
              {t.athlete.bodyMetrics.currentBodyFat}:{' '}
            </span>
            <span className="font-mono-tabular font-semibold text-emerald-700 dark:text-emerald-400">
              {formatOneDecimal(summary.latestBodyFatPct, '%')}
            </span>
            {summary.bodyFatDeltaPct !== null && (
              <span
                className={`ml-1.5 font-mono-tabular font-semibold ${
                  summary.bodyFatDeltaPct <= 0
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-amber-700 dark:text-amber-400'
                }`}
              >
                ({summary.bodyFatDeltaPct > 0 ? '+' : ''}
                {summary.bodyFatDeltaPct.toLocaleString(locale, {
                  minimumFractionDigits: 1,
                  maximumFractionDigits: 1,
                })}
                %)
              </span>
            )}
          </span>

          <span className="whitespace-nowrap">
            <span className="text-slate-500 dark:text-slate-400">
              {t.athlete.bodyMetrics.leanMass}:{' '}
            </span>
            <span className="font-mono-tabular font-semibold text-slate-900 dark:text-slate-100">
              {formatOneDecimal(summary.latestLeanMassKg, ' kg')}
            </span>
          </span>

          <span className="text-slate-500 dark:text-slate-400 font-mono-tabular whitespace-nowrap">
            {summary.entriesCount} {t.athlete.bodyMetrics.entriesLabel}
          </span>
        </div>

        {series.length > 0 && (
          <div className="flex items-center gap-4 text-[11px] text-slate-500 dark:text-slate-400">
            {(metricView === 'both' || metricView === 'weight') && (
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <span
                  className="w-3 h-0.5 bg-slate-900 dark:bg-slate-100 inline-block"
                  aria-hidden="true"
                />
                <span>{t.athlete.bodyMetrics.weightUnitLabel}</span>
              </span>
            )}
            {(metricView === 'both' || metricView === 'bodyFat') && (
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <span
                  className="w-3 h-0 border-t-2 border-dashed border-emerald-600 dark:border-emerald-400 inline-block"
                  aria-hidden="true"
                />
                <span>{t.athlete.bodyMetrics.bodyFatUnitLabel}</span>
              </span>
            )}
          </div>
        )}
      </div>

      {/* Recharts LineChart */}
      {series.length === 0 ? (
        <div className="h-64 flex items-center justify-center border border-dashed border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-500 dark:text-slate-400 px-4 text-center">
          {t.athlete.bodyMetrics.emptyState}
        </div>
      ) : (
        <div
          className="h-64 w-full min-w-0"
          data-testid="athlete-body-metrics-chart"
          role="region"
          aria-label={t.athlete.bodyMetrics.title}
        >
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={series} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke={chartTheme.gridStroke}
              />
              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
                padding={{ left: 12, right: 12 }}
                tick={{ fill: chartTheme.axisTickFill, fontSize: 11 }}
                dy={6}
              />
              {(metricView === 'both' || metricView === 'weight') && (
                <YAxis
                  yAxisId="weight"
                  orientation="left"
                  axisLine={false}
                  tickLine={false}
                  domain={[
                    (dataMin: number) => Math.max(20, Math.floor(dataMin - 2)),
                    (dataMax: number) => Math.ceil(dataMax + 2),
                  ]}
                  tick={{ fill: chartTheme.axisTickFill, fontSize: 11 }}
                  tickFormatter={(v: number) => `${v} kg`}
                  width={56}
                />
              )}
              {(metricView === 'both' || metricView === 'bodyFat') && (
                <YAxis
                  yAxisId="fat"
                  orientation={metricView === 'both' ? 'right' : 'left'}
                  axisLine={false}
                  tickLine={false}
                  domain={[
                    (dataMin: number) => Math.max(2, Math.floor(dataMin - 2)),
                    (dataMax: number) => Math.min(70, Math.ceil(dataMax + 2)),
                  ]}
                  tick={{ fill: chartTheme.secondaryLineStroke, fontSize: 11 }}
                  tickFormatter={(v: number) => `${v}%`}
                  width={48}
                />
              )}
              <Tooltip
                content={
                  <BodyMetricTooltip
                    metricView={metricView}
                    t={t}
                    locale={locale}
                  />
                }
              />
              {(metricView === 'both' || metricView === 'weight') && (
                <Line
                  yAxisId="weight"
                  type="monotone"
                  dataKey="weightKg"
                  name={t.athlete.bodyMetrics.weightUnitLabel}
                  stroke={chartTheme.primaryLineStroke}
                  strokeWidth={2.2}
                  animationDuration={200}
                  dot={{ r: 3.5, fill: chartTheme.primaryLineStroke, strokeWidth: 0 }}
                  activeDot={{
                    r: 5,
                    fill: chartTheme.primaryLineStroke,
                    stroke: chartTheme.activeDotStroke,
                    strokeWidth: 2,
                  }}
                />
              )}
              {(metricView === 'both' || metricView === 'bodyFat') && (
                <Line
                  yAxisId="fat"
                  type="monotone"
                  dataKey="bodyFatPct"
                  name={t.athlete.bodyMetrics.bodyFatUnitLabel}
                  stroke={chartTheme.secondaryLineStroke}
                  strokeWidth={2}
                  strokeDasharray="4 4"
                  animationDuration={200}
                  dot={{ r: 3.5, fill: chartTheme.secondaryLineStroke, strokeWidth: 0 }}
                  activeDot={{
                    r: 5,
                    fill: chartTheme.secondaryLineStroke,
                    stroke: chartTheme.activeDotStroke,
                    strokeWidth: 2,
                  }}
                />
              )}
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Recent Check-ins */}
      {sortedRecentLogs.length > 0 && (
        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
          <h4 className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            {t.athlete.bodyMetrics.recentEntriesTitle}
          </h4>
          <ul className="flex flex-wrap gap-2">
            {sortedRecentLogs.map((entry) => (
              <li
                key={entry.id}
                className="inline-flex flex-wrap items-center gap-x-2.5 gap-y-1 max-w-full px-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-lg"
              >
                <span className="font-mono-tabular whitespace-nowrap text-slate-500 dark:text-slate-400">
                  {entry.loggedDate}
                </span>
                <span className="font-mono-tabular whitespace-nowrap font-semibold text-slate-900 dark:text-slate-100">
                  {entry.weightKg.toLocaleString(locale, {
                    minimumFractionDigits: 1,
                    maximumFractionDigits: 1,
                  })}{' '}
                  kg
                </span>
                <span className="font-mono-tabular whitespace-nowrap font-semibold text-emerald-700 dark:text-emerald-400">
                  {entry.bodyFatPct.toLocaleString(locale, {
                    minimumFractionDigits: 1,
                    maximumFractionDigits: 1,
                  })}
                  %
                </span>
                {entry.note && (
                  <span className="text-slate-500 dark:text-slate-400 max-w-[140px] truncate">
                    · {entry.note}
                  </span>
                )}
                <button
                  type="button"
                  disabled={deletingId === entry.id}
                  onClick={() => handleDelete(entry.id)}
                  aria-label={`${t.athlete.bodyMetrics.deleteEntryAria} (${entry.loggedDate})`}
                  className="text-slate-400 dark:text-slate-500 hover:text-red-600 dark:hover:text-red-400 disabled:opacity-50 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};
