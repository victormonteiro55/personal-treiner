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
import { Plus } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { TranslationBundle } from '../i18n/translations';
import type { WorkoutLog } from '../types/fitness';
import {
  buildAthleteProgressionSeries,
  calculateExerciseVolume,
  computeProgressionSummary,
  extractLoggedExerciseNames,
  type AthleteProgressionPoint,
} from '../utils/analytics';
import { getLocalIsoDate } from '../utils/date';
import { formatFirestoreErrorMessage } from '../utils/firestoreErrors';
import { getChartThemeTokens } from '../utils/theme';
import { WORKOUT_LOG_LIMITS, validateStandaloneWorkoutLogPayload } from '../utils/validators';

type ChartMode = 'combined' | 'strength' | 'volume';
type TimeRange = 14 | 30 | 'all';

export interface StandaloneWorkoutLogInput {
  loggedDate: string;
  workoutTitle?: string;
  exerciseName: string;
  setsCompleted: number;
  repsCompleted: number;
  loadKg: number;
  notes?: string;
}

interface AthleteProgressionChartProps {
  logs: WorkoutLog[];
  t: TranslationBundle;
  locale?: string;
  exerciseSuggestions?: string[];
  onAddLog?: (params: StandaloneWorkoutLogInput) => Promise<void>;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ payload?: AthleteProgressionPoint }>;
  mode: ChartMode;
  t: TranslationBundle;
  locale: string;
}

const ProgressionTooltip: React.FC<CustomTooltipProps> = ({
  active,
  payload,
  mode,
  t,
  locale,
}) => {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0]?.payload;
  if (!point) return null;

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg shadow-sm px-3 py-2 text-xs space-y-1">
      <div className="font-mono-tabular font-semibold text-slate-900 dark:text-slate-100">{point.date}</div>
      <div className="text-slate-500 dark:text-slate-400 max-w-[200px] truncate">{point.exerciseSummary}</div>
      {mode === 'combined' ? (
        <div className="pt-0.5 space-y-0.5">
          <div className="flex items-center justify-between gap-4">
            <span className="text-slate-600 dark:text-slate-300">{t.athlete.progression.loadMetric}</span>
            <span className="font-mono-tabular font-semibold text-slate-900 dark:text-slate-100">
              {point.maxLoadKg.toLocaleString(locale)} kg
            </span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="text-slate-600 dark:text-slate-300">{t.athlete.progression.volumeMetric}</span>
            <span className="font-mono-tabular font-semibold text-emerald-700 dark:text-emerald-400">
              {point.volumeKg.toLocaleString(locale)} kg
            </span>
          </div>
          <div className="flex items-center justify-between gap-4 border-t border-slate-100 dark:border-slate-800 pt-1 mt-1">
            <span className="text-slate-500 dark:text-slate-400">{t.athlete.progression.est1RmMetric}</span>
            <span className="font-mono-tabular font-medium text-slate-700 dark:text-slate-300">
              {point.estimated1RmKg.toLocaleString(locale)} kg
            </span>
          </div>
        </div>
      ) : mode === 'volume' ? (
        <div className="pt-0.5 flex items-center justify-between gap-4">
          <span className="text-slate-600 dark:text-slate-300">{t.athlete.progression.volumeMetric}</span>
          <span className="font-mono-tabular font-semibold text-emerald-700 dark:text-emerald-400">
            {point.volumeKg.toLocaleString(locale)} kg
          </span>
        </div>
      ) : (
        <div className="pt-0.5 space-y-0.5">
          <div className="flex items-center justify-between gap-4">
            <span className="text-slate-600 dark:text-slate-300">{t.athlete.progression.loadMetric}</span>
            <span className="font-mono-tabular font-semibold text-slate-900 dark:text-slate-100">
              {point.maxLoadKg.toLocaleString(locale)} kg
            </span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="text-slate-600 dark:text-slate-300">{t.athlete.progression.est1RmMetric}</span>
            <span className="font-mono-tabular font-semibold text-emerald-700 dark:text-emerald-400">
              {point.estimated1RmKg.toLocaleString(locale)} kg
            </span>
          </div>
        </div>
      )}
    </div>
  );
};

export const AthleteProgressionChart: React.FC<AthleteProgressionChartProps> = ({
  logs,
  t,
  locale = 'de-DE',
  exerciseSuggestions = [],
  onAddLog,
}) => {
  const { theme, language } = useApp();
  const chartTheme = useMemo(() => getChartThemeTokens(theme), [theme]);
  const [mode, setMode] = useState<ChartMode>('combined');
  const [range, setRange] = useState<TimeRange>(30);
  const [selectedExercise, setSelectedExercise] = useState<string>('all');
  const [showLogForm, setShowLogForm] = useState(false);

  const [loggedDate, setLoggedDate] = useState(() => getLocalIsoDate());
  const [exerciseInput, setExerciseInput] = useState('');
  const [sessionTitleInput, setSessionTitleInput] = useState('');
  const [setsInput, setSetsInput] = useState('4');
  const [repsInput, setRepsInput] = useState('10');
  const [loadInput, setLoadInput] = useState('40');
  const [notesInput, setNotesInput] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const exerciseNames = useMemo(() => extractLoggedExerciseNames(logs), [logs]);

  const suggestionList = useMemo(() => {
    const merged = new Set<string>();
    for (const name of exerciseNames) merged.add(name);
    for (const name of exerciseSuggestions) {
      if (name.trim()) merged.add(name.trim());
    }
    return Array.from(merged);
  }, [exerciseNames, exerciseSuggestions]);

  const activeExercise =
    selectedExercise === 'all' || exerciseNames.includes(selectedExercise)
      ? selectedExercise
      : 'all';

  const series = useMemo(
    () =>
      buildAthleteProgressionSeries(logs, {
        days: range,
        exerciseName: activeExercise,
      }),
    [logs, range, activeExercise]
  );

  const summary = useMemo(() => computeProgressionSummary(series), [series]);

  const previewVolume = useMemo(
    () =>
      calculateExerciseVolume(
        Number(setsInput) || 0,
        Number(repsInput) || 0,
        Number(loadInput) || 0
      ),
    [setsInput, repsInput, loadInput]
  );

  const handleOpenForm = () => {
    setFormError(null);
    if (!showLogForm) {
      setLoggedDate(getLocalIsoDate());
      if (activeExercise !== 'all' && !exerciseInput.trim()) {
        setExerciseInput(activeExercise);
      }
    }
    setShowLogForm((prev) => !prev);
  };

  const handleSubmitLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onAddLog) return;
    setFormError(null);

    const parsedSets = Number(setsInput);
    const parsedReps = Number(repsInput);
    const parsedLoad = Number(loadInput);

    const validationError = validateStandaloneWorkoutLogPayload(
      {
        loggedDate,
        workoutTitle: sessionTitleInput,
        exerciseName: exerciseInput,
        setsCompleted: parsedSets,
        repsCompleted: parsedReps,
        loadKg: parsedLoad,
        notes: notesInput,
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
        workoutTitle: sessionTitleInput.trim() || undefined,
        exerciseName: exerciseInput.trim(),
        setsCompleted: Math.round(parsedSets),
        repsCompleted: Math.round(parsedReps),
        loadKg: Math.round(parsedLoad * 10) / 10,
        notes: notesInput.trim() || undefined,
      });
      setExerciseInput('');
      setSessionTitleInput('');
      setNotesInput('');
      setShowLogForm(false);
    } catch (err: unknown) {
      setFormError(formatFirestoreErrorMessage(err, language, t.common.noData));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">{t.athlete.progressTitle}</h3>

        <div className="flex flex-wrap items-center gap-2">
          {/* Metric Mode Segmented Control */}
          <div
            role="group"
            aria-label={t.athlete.progressTitle}
            className="inline-flex items-center p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg"
          >
            <button
              type="button"
              aria-pressed={mode === 'combined'}
              onClick={() => setMode('combined')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                mode === 'combined'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {t.athlete.progression.combinedTab}
            </button>
            <button
              type="button"
              aria-pressed={mode === 'strength'}
              onClick={() => setMode('strength')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                mode === 'strength'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {t.athlete.progression.strengthTab}
            </button>
            <button
              type="button"
              aria-pressed={mode === 'volume'}
              onClick={() => setMode('volume')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                mode === 'volume'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {t.athlete.progression.volumeTab}
            </button>
          </div>

          {/* Timeframe Segmented Control */}
          <div className="inline-flex items-center p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg">
            {(
              [
                { value: 14 as TimeRange, label: t.athlete.progression.range14 },
                { value: 30 as TimeRange, label: t.athlete.progression.range30 },
                { value: 'all' as TimeRange, label: t.athlete.progression.rangeAll },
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

          {onAddLog && (
            <button
              type="button"
              onClick={handleOpenForm}
              data-testid="progression-log-toggle"
              className="px-3 py-1.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {showLogForm
                  ? t.athlete.progression.hideLogFormBtn
                  : t.athlete.progression.logWorkoutBtn}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Quick Inline Workout Log Form */}
      {onAddLog && showLogForm && (
        <form
          onSubmit={handleSubmitLog}
          className="p-4 bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 rounded-xl space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
            <div className="lg:col-span-1">
              <label
                htmlFor="prog-log-date"
                className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1"
              >
                {t.athlete.progression.dateLabel}
              </label>
              <input
                id="prog-log-date"
                type="date"
                required
                value={loggedDate}
                onChange={(e) => setLoggedDate(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs font-mono-tabular bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-600"
              />
            </div>

            <div className="sm:col-span-1 lg:col-span-2">
              <label
                htmlFor="prog-log-exercise"
                className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1"
              >
                {t.athlete.progression.exerciseLabel}
              </label>
              <input
                id="prog-log-exercise"
                type="text"
                list="prog-exercise-suggestions"
                required
                maxLength={WORKOUT_LOG_LIMITS.EXERCISE_MAX}
                placeholder={t.athlete.progression.exercisePlaceholder}
                value={exerciseInput}
                onChange={(e) => setExerciseInput(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-600"
              />
              <datalist id="prog-exercise-suggestions">
                {suggestionList.map((name) => (
                  <option key={name} value={name} />
                ))}
              </datalist>
            </div>

            <div>
              <label
                htmlFor="prog-log-sets"
                className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1"
              >
                {t.athlete.progression.setsLabel}
              </label>
              <input
                id="prog-log-sets"
                type="number"
                required
                min={WORKOUT_LOG_LIMITS.SETS_MIN}
                max={WORKOUT_LOG_LIMITS.SETS_MAX}
                value={setsInput}
                onChange={(e) => setSetsInput(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs font-mono-tabular bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-600"
              />
            </div>

            <div>
              <label
                htmlFor="prog-log-reps"
                className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1"
              >
                {t.athlete.progression.repsLabel}
              </label>
              <input
                id="prog-log-reps"
                type="number"
                required
                min={WORKOUT_LOG_LIMITS.REPS_MIN}
                max={WORKOUT_LOG_LIMITS.REPS_MAX}
                value={repsInput}
                onChange={(e) => setRepsInput(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs font-mono-tabular bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-600"
              />
            </div>

            <div>
              <label
                htmlFor="prog-log-load"
                className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1"
              >
                {t.athlete.progression.loadLabel}
              </label>
              <input
                id="prog-log-load"
                type="number"
                required
                min={WORKOUT_LOG_LIMITS.LOAD_MIN}
                max={WORKOUT_LOG_LIMITS.LOAD_MAX}
                step="0.5"
                value={loadInput}
                onChange={(e) => setLoadInput(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs font-mono-tabular bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="prog-log-title"
                className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1"
              >
                {t.athlete.progression.sessionTitleLabel}
              </label>
              <input
                id="prog-log-title"
                type="text"
                maxLength={WORKOUT_LOG_LIMITS.TITLE_MAX}
                placeholder={t.athlete.progression.sessionTitlePlaceholder}
                value={sessionTitleInput}
                onChange={(e) => setSessionTitleInput(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-600"
              />
            </div>

            <div>
              <label
                htmlFor="prog-log-notes"
                className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1"
              >
                {t.athlete.progression.notesLabel}
              </label>
              <input
                id="prog-log-notes"
                type="text"
                maxLength={WORKOUT_LOG_LIMITS.NOTES_MAX}
                placeholder={t.athlete.progression.notesPlaceholder}
                value={notesInput}
                onChange={(e) => setNotesInput(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-600"
              />
            </div>
          </div>

          {formError && (
            <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
              {formError}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <p className="text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
              {t.athlete.progression.estimatedVolumeLabel}:{' '}
              <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                {previewVolume.toLocaleString(locale)} kg
              </span>
            </p>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowLogForm(false)}
                className="px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
              >
                {t.common.cancel}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-3.5 py-1.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white rounded-lg transition-colors"
              >
                {t.athlete.progression.saveLogBtn}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Exercise Filter + Inline Tabular Readout */}
      <div className="space-y-2 pt-1 pb-2 border-b border-slate-100 dark:border-slate-800">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 min-w-0 shrink-0">
            <label htmlFor="progression-exercise-filter" className="sr-only">
              {t.trainer.exerciseName}
            </label>
            <select
              id="progression-exercise-filter"
              value={activeExercise}
              onChange={(e) => setSelectedExercise(e.target.value)}
              className="max-w-full sm:w-44 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:border-emerald-600 truncate"
            >
              <option value="all">{t.athlete.progression.allExercises}</option>
              {exerciseNames.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
            {mode === 'combined' ? (
              <>
                <span className="whitespace-nowrap">
                  <span className="text-slate-500 dark:text-slate-400">{t.athlete.progression.peakLoad}: </span>
                  <span className="font-mono-tabular font-semibold text-slate-900 dark:text-slate-100">
                    {summary.peakLoadKg.toLocaleString(locale)} kg
                  </span>
                  {summary.loadDeltaKg !== null && (
                    <span
                      className={`ml-1 font-mono-tabular font-semibold ${
                        summary.loadDeltaKg >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      ({summary.loadDeltaKg >= 0 ? '+' : ''}
                      {summary.loadDeltaKg.toLocaleString(locale)} kg)
                    </span>
                  )}
                </span>
                <span className="whitespace-nowrap">
                  <span className="text-slate-500 dark:text-slate-400">{t.athlete.progression.volumeMetric}: </span>
                  <span className="font-mono-tabular font-semibold text-emerald-700 dark:text-emerald-400">
                    {summary.totalVolumeKg.toLocaleString(locale)} kg
                  </span>
                  {summary.volumeDeltaPercent !== null && (
                    <span
                      className={`ml-1 font-mono-tabular font-semibold ${
                        summary.volumeDeltaPercent >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      ({summary.volumeDeltaPercent >= 0 ? '+' : ''}
                      {summary.volumeDeltaPercent}%)
                    </span>
                  )}
                </span>
              </>
            ) : mode === 'volume' ? (
              <>
                <span className="whitespace-nowrap">
                  <span className="text-slate-500 dark:text-slate-400">{t.athlete.progression.volumeMetric}: </span>
                  <span className="font-mono-tabular font-semibold text-slate-900 dark:text-slate-100">
                    {summary.totalVolumeKg.toLocaleString(locale)} kg
                  </span>
                </span>
                {summary.volumeDeltaPercent !== null && (
                  <span
                    className={`font-mono-tabular font-semibold whitespace-nowrap ${
                      summary.volumeDeltaPercent >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'
                    }`}
                  >
                    {summary.volumeDeltaPercent >= 0 ? '+' : ''}
                    {summary.volumeDeltaPercent}%
                  </span>
                )}
              </>
            ) : (
              <>
                <span className="whitespace-nowrap">
                  <span className="text-slate-500 dark:text-slate-400">{t.athlete.progression.peakLoad}: </span>
                  <span className="font-mono-tabular font-semibold text-slate-900 dark:text-slate-100">
                    {summary.peakLoadKg.toLocaleString(locale)} kg
                  </span>
                </span>
                <span className="whitespace-nowrap">
                  <span className="text-slate-500 dark:text-slate-400">{t.athlete.progression.est1Rm}: </span>
                  <span className="font-mono-tabular font-semibold text-emerald-700 dark:text-emerald-400">
                    {summary.peakEstimated1RmKg.toLocaleString(locale)} kg
                  </span>
                </span>
                {summary.loadDeltaKg !== null && (
                  <span
                    className={`font-mono-tabular font-semibold whitespace-nowrap ${
                      summary.loadDeltaKg >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'
                    }`}
                  >
                    {summary.loadDeltaKg >= 0 ? '+' : ''}
                    {summary.loadDeltaKg.toLocaleString(locale)} kg
                  </span>
                )}
              </>
            )}
            <span className="text-slate-500 dark:text-slate-400 font-mono-tabular whitespace-nowrap">
              {summary.sessionsCount} {t.athlete.progression.sessionsLogged}
            </span>
          </div>
        </div>

        {series.length > 0 && (
          <div className="flex items-center gap-4 text-[11px] text-slate-500 dark:text-slate-400">
            {(mode === 'combined' || mode === 'strength') && (
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <span className="w-3 h-0.5 bg-slate-900 dark:bg-slate-100 inline-block" aria-hidden="true" />
                <span>{t.athlete.progression.loadMetric} (kg)</span>
              </span>
            )}
            {mode === 'combined' && (
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <span
                  className="w-3 h-0 border-t-2 border-dashed border-emerald-600 dark:border-emerald-400 inline-block"
                  aria-hidden="true"
                />
                <span>{t.athlete.progression.volumeMetric} (kg)</span>
              </span>
            )}
            {mode === 'strength' && (
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <span
                  className="w-3 h-0 border-t-2 border-dashed border-emerald-600 dark:border-emerald-400 inline-block"
                  aria-hidden="true"
                />
                <span>{t.athlete.progression.est1RmMetric} (kg)</span>
              </span>
            )}
            {mode === 'volume' && (
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <span className="w-3 h-0.5 bg-emerald-600 dark:bg-emerald-400 inline-block" aria-hidden="true" />
                <span>{t.athlete.progression.volumeMetric} (kg)</span>
              </span>
            )}
          </div>
        )}
      </div>

      {/* Recharts LineChart Canvas */}
      {series.length === 0 ? (
        <div className="min-h-[16rem] flex flex-col items-center justify-center gap-3 border border-dashed border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-500 dark:text-slate-400 px-4 py-6 text-center">
          <p className="font-medium text-slate-700 dark:text-slate-300">
            {logs.length === 0 ? t.common.noData : t.athlete.progression.emptyFiltered}
          </p>
          {onAddLog && (
            <>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm">
                {t.athlete.progression.emptyCtaHint}
              </p>
              {!showLogForm && (
                <button
                  type="button"
                  onClick={handleOpenForm}
                  className="px-3.5 py-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg inline-flex items-center gap-1.5 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.athlete.progression.logWorkoutBtn}</span>
                </button>
              )}
            </>
          )}
        </div>
      ) : (
        <div
          className="h-64 w-full min-w-0"
          data-testid="athlete-progression-chart"
          role="region"
          aria-label={t.athlete.progressTitle}
        >
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={series} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={chartTheme.gridStroke} />
              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
                padding={{ left: 12, right: 12 }}
                tick={{ fill: chartTheme.axisTickFill, fontSize: 11 }}
                dy={6}
              />
              {(mode === 'combined' || mode === 'strength') && (
                <YAxis
                  yAxisId="weight"
                  orientation="left"
                  axisLine={false}
                  tickLine={false}
                  domain={[
                    (dataMin: number) => Math.max(0, Math.floor(dataMin - 5)),
                    (dataMax: number) => Math.ceil(dataMax + 5),
                  ]}
                  tick={{ fill: chartTheme.axisTickFill, fontSize: 11 }}
                  tickFormatter={(v: number) => `${v} kg`}
                  width={56}
                />
              )}
              {(mode === 'combined' || mode === 'volume') && (
                <YAxis
                  yAxisId="volume"
                  orientation={mode === 'combined' ? 'right' : 'left'}
                  axisLine={false}
                  tickLine={false}
                  domain={[
                    (dataMin: number) => Math.max(0, Math.floor(dataMin - 150)),
                    (dataMax: number) => Math.ceil(dataMax + 150),
                  ]}
                  tick={{ fill: chartTheme.secondaryLineStroke, fontSize: 11 }}
                  tickFormatter={(v: number) => `${v}`}
                  width={54}
                />
              )}
              <Tooltip content={<ProgressionTooltip mode={mode} t={t} locale={locale} />} />
              {(mode === 'combined' || mode === 'strength') && (
                <Line
                  yAxisId="weight"
                  type="monotone"
                  dataKey="maxLoadKg"
                  name={t.athlete.progression.loadMetric}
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
              {mode === 'combined' && (
                <Line
                  yAxisId="volume"
                  type="monotone"
                  dataKey="volumeKg"
                  name={t.athlete.progression.volumeMetric}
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
              {mode === 'strength' && (
                <Line
                  yAxisId="weight"
                  type="monotone"
                  dataKey="estimated1RmKg"
                  name={t.athlete.progression.est1RmMetric}
                  stroke={chartTheme.secondaryLineStroke}
                  strokeWidth={2}
                  strokeDasharray="4 4"
                  animationDuration={200}
                  dot={{ r: 3, fill: chartTheme.secondaryLineStroke, strokeWidth: 0 }}
                  activeDot={{
                    r: 5,
                    fill: chartTheme.secondaryLineStroke,
                    stroke: chartTheme.activeDotStroke,
                    strokeWidth: 2,
                  }}
                />
              )}
              {mode === 'volume' && (
                <Line
                  yAxisId="volume"
                  type="monotone"
                  dataKey="volumeKg"
                  name={t.athlete.progression.volumeMetric}
                  stroke={chartTheme.secondaryLineStroke}
                  strokeWidth={2.2}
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
    </div>
  );
};
