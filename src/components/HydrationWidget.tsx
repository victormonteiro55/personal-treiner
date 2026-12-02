import React, { useMemo, useState } from 'react';
import { CheckCircle2, Droplets, Plus, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { AppLanguage, NutritionTarget, WaterIntakeLog, WorkoutPlan } from '../types/fitness';
import { getIntlLocale } from '../utils/date';
import { formatFirestoreErrorMessage } from '../utils/firestoreErrors';
import {
  WATER_QUICK_ADD_PRESETS,
  buildWeeklyHydrationSummary,
  resolveDailyWaterTarget,
  summarizeDailyHydration,
} from '../utils/nutrition';
import { WATER_LIMITS, validateWaterIntakePayload } from '../utils/validators';

interface HydrationWidgetProps {
  selectedDate: string;
  waterLogs: WaterIntakeLog[];
  workouts: WorkoutPlan[];
  nutritionTarget: NutritionTarget | null;
  canLog: boolean;
  onAddWater: (params: {
    loggedDate: string;
    amountMl: number;
    note?: string;
  }) => Promise<void>;
  onRemoveWater: (logId: string) => Promise<void>;
  onSelectDate?: (dateIso: string) => void;
}

function formatLiters(liters: number, language: AppLanguage): string {
  const fixed = liters.toFixed(2);
  return language === 'en' ? fixed : fixed.replace('.', ',');
}

export const HydrationWidget: React.FC<HydrationWidgetProps> = ({
  selectedDate,
  waterLogs,
  workouts,
  nutritionTarget,
  canLog,
  onAddWater,
  onRemoveWater,
  onSelectDate,
}) => {
  const { t, language } = useApp();
  const locale = getIntlLocale(language);
  const saveErrorFallback =
    language === 'en'
      ? 'Could not save water intake.'
      : language === 'pt'
      ? 'Não foi possível registrar o consumo de água.'
      : 'Speichern fehlgeschlagen.';
  const [customMl, setCustomMl] = useState<string>('300');
  const [customNote, setCustomNote] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const resolvedTarget = useMemo(
    () => resolveDailyWaterTarget(nutritionTarget, workouts, selectedDate),
    [nutritionTarget, workouts, selectedDate]
  );

  const dailySummary = useMemo(
    () => summarizeDailyHydration(waterLogs, selectedDate, resolvedTarget.effectiveTargetMl),
    [waterLogs, selectedDate, resolvedTarget.effectiveTargetMl]
  );

  const dayEntries = useMemo(
    () => waterLogs.filter((l) => l.loggedDate === selectedDate),
    [waterLogs, selectedDate]
  );

  const weeklySummary = useMemo(
    () => buildWeeklyHydrationSummary(waterLogs, workouts, nutritionTarget, 7),
    [waterLogs, workouts, nutritionTarget]
  );

  const submitAmount = async (amountMl: number, note?: string) => {
    setError(null);
    const validationErr = validateWaterIntakePayload(
      {
        amountMl,
        loggedDate: selectedDate,
        note,
      },
      language
    );
    if (validationErr) {
      setError(validationErr);
      return;
    }

    setSaving(true);
    try {
      await onAddWater({
        loggedDate: selectedDate,
        amountMl: Math.round(amountMl),
        note: note?.trim() || undefined,
      });
      if (note !== undefined) {
        setCustomNote('');
      }
    } catch (err) {
      setError(formatFirestoreErrorMessage(err, language, saveErrorFallback));
    } finally {
      setSaving(false);
    }
  };

  const handleCustomSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number(customMl);
    await submitAmount(Number.isFinite(parsed) ? parsed : 0, customNote);
  };

  const handleRemoveEntry = async (logId: string) => {
    setError(null);
    setSaving(true);
    try {
      await onRemoveWater(logId);
    } catch (err) {
      setError(formatFirestoreErrorMessage(err, language, saveErrorFallback));
    } finally {
      setSaving(false);
    }
  };

  const clampedPercent = Math.min(100, Math.max(0, dailySummary.percent));

  return (
    <section
      data-testid="hydration-widget"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-lg bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-400 shrink-0">
            <Droplets className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {t.nutrition.hydration.title}
              </h3>
              <span className="text-slate-300 dark:text-slate-600">·</span>
              <span className="text-xs font-mono-tabular text-slate-500 dark:text-slate-400">
                {selectedDate}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {t.nutrition.hydration.subtitle}
            </p>
          </div>
        </div>

        <div className="text-left sm:text-right shrink-0">
          <p
            className={`text-xs font-semibold inline-flex items-center gap-1 ${
              dailySummary.goalMet
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-sky-700 dark:text-sky-400'
            }`}
          >
            {dailySummary.goalMet && (
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>
              {dailySummary.goalMet
                ? t.nutrition.hydration.goalMetLabel
                : `${t.nutrition.hydration.remainingLabel}: ${dailySummary.remainingMl.toLocaleString(locale)} ml`}
            </span>
          </p>
          {resolvedTarget.isTrainingDay && (
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {t.nutrition.hydration.trainingBonusNote}
            </p>
          )}
        </div>
      </div>

      {/* Body Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-4 border-t border-slate-100 dark:border-slate-800">
        {/* Daily Progress + Quick Log */}
        <div className="lg:col-span-6 space-y-4">
          <div className="space-y-2.5" data-testid="hydration-daily-progress">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <div className="flex flex-wrap items-baseline gap-x-2">
                <span className="text-2xl font-bold font-mono-tabular text-slate-900 dark:text-slate-100 whitespace-nowrap">
                  {dailySummary.totalMl.toLocaleString(locale)} ml
                </span>
                <span className="text-xs font-mono-tabular text-slate-500 dark:text-slate-400 whitespace-nowrap">
                  / {dailySummary.targetMl.toLocaleString(locale)} ml
                </span>
                <span className="text-xs font-mono-tabular text-slate-400 dark:text-slate-500 whitespace-nowrap">
                  ({formatLiters(dailySummary.totalLiters, language)} /{' '}
                  {formatLiters(dailySummary.targetLiters, language)} L)
                </span>
              </div>
              <span
                className={`text-sm font-bold font-mono-tabular ${
                  dailySummary.goalMet
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-sky-700 dark:text-sky-400'
                }`}
              >
                {dailySummary.percent}%
              </span>
            </div>

            <div
              role="progressbar"
              data-testid="hydration-progress-bar"
              aria-label={t.nutrition.hydration.title}
              aria-valuenow={dailySummary.totalMl}
              aria-valuemin={0}
              aria-valuemax={dailySummary.targetMl}
              className="w-full h-3 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden"
            >
              <div
                style={{ width: `${clampedPercent}%` }}
                className={`h-full rounded-full transition-all duration-300 ${
                  dailySummary.goalMet ? 'bg-emerald-600' : 'bg-sky-600'
                }`}
              />
            </div>
          </div>

          {canLog && (
            <div className="space-y-3 pt-1">
              <div className="flex flex-wrap items-center gap-2">
                {WATER_QUICK_ADD_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    disabled={saving}
                    onClick={() => submitAmount(preset)}
                    className="px-3 py-1.5 text-xs font-mono-tabular font-semibold bg-sky-50 dark:bg-sky-950/50 hover:bg-sky-100 dark:hover:bg-sky-900/60 disabled:opacity-60 text-sky-800 dark:text-sky-300 border border-sky-200 dark:border-sky-800 rounded-lg transition-colors"
                  >
                    +{preset} ml
                  </button>
                ))}
              </div>

              <form
                onSubmit={handleCustomSubmit}
                noValidate
                className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end"
              >
                <div className="sm:col-span-4">
                  <label
                    htmlFor="hydration-custom-ml"
                    className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1"
                  >
                    {t.nutrition.hydration.customAmountLabel}
                  </label>
                  <input
                    id="hydration-custom-ml"
                    type="number"
                    min={WATER_LIMITS.MIN_ENTRY_ML}
                    max={WATER_LIMITS.MAX_ENTRY_ML}
                    step={50}
                    value={customMl}
                    onChange={(e) => setCustomMl(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs font-mono-tabular border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div className="sm:col-span-5">
                  <label
                    htmlFor="hydration-custom-note"
                    className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1"
                  >
                    {t.nutrition.notesLabel}
                  </label>
                  <input
                    id="hydration-custom-note"
                    type="text"
                    maxLength={WATER_LIMITS.NOTE_MAX}
                    value={customNote}
                    onChange={(e) => setCustomNote(e.target.value)}
                    placeholder={t.nutrition.hydration.customNotePlaceholder}
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                  />
                </div>
                <div className="sm:col-span-3">
                  <button
                    type="submit"
                    disabled={saving}
                    className="w-full py-1.5 px-3 bg-sky-600 hover:bg-sky-700 disabled:opacity-60 text-white text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-1 transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t.nutrition.hydration.addBtn}</span>
                  </button>
                </div>
              </form>
              {error && <p role="alert" className="text-xs text-red-600 dark:text-red-400">{error}</p>}
            </div>
          )}

          {/* Daily Entries */}
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {t.nutrition.hydration.todayEntriesTitle}
              </h4>
              <span className="text-[11px] font-mono-tabular text-slate-500 dark:text-slate-400">
                {dayEntries.length}
              </span>
            </div>
            {dayEntries.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-2">
                {t.nutrition.hydration.emptyDay}
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800 max-h-36 overflow-y-auto pr-1">
                {dayEntries.map((entry) => (
                  <li
                    key={entry.id}
                    className="py-1.5 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0 flex items-center gap-2">
                      <span className="font-mono-tabular font-semibold text-slate-900 dark:text-slate-100 shrink-0">
                        +{entry.amountMl.toLocaleString(locale)} ml
                      </span>
                      {entry.note && (
                        <span className="text-slate-500 dark:text-slate-400 truncate">{entry.note}</span>
                      )}
                    </div>
                    {canLog && (
                      <button
                        type="button"
                        disabled={saving}
                        aria-label={`${t.common.delete}: ${entry.amountMl} ml`}
                        onClick={() => handleRemoveEntry(entry.id)}
                        className="p-1 text-slate-400 hover:text-red-600 dark:hover:text-red-400 disabled:opacity-50 rounded transition-colors shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* 7-Day Weekly Summary */}
        <div
          data-testid="hydration-weekly-summary"
          className="lg:col-span-6 space-y-4 lg:border-l lg:border-slate-100 dark:lg:border-slate-800 lg:pl-6"
        >
          <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {t.nutrition.hydration.weeklySummaryTitle}
          </h4>

          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            <div className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 rounded-lg p-2.5 sm:p-3">
              <p className="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 leading-tight">
                {t.nutrition.hydration.weeklyAverageLabel}
              </p>
              <p className="mt-1 text-sm sm:text-base font-bold font-mono-tabular text-slate-900 dark:text-slate-100 whitespace-nowrap">
                {formatLiters(weeklySummary.averageLiters, language)} L
              </p>
            </div>
            <div className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 rounded-lg p-2.5 sm:p-3">
              <p className="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 leading-tight">
                {t.nutrition.hydration.weeklyTotalLabel}
              </p>
              <p className="mt-1 text-sm sm:text-base font-bold font-mono-tabular text-slate-900 dark:text-slate-100 whitespace-nowrap">
                {formatLiters(weeklySummary.totalLiters, language)} L
              </p>
            </div>
            <div className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 rounded-lg p-2.5 sm:p-3">
              <p className="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 leading-tight">
                {t.nutrition.hydration.goalDaysLabel}
              </p>
              <p className="mt-1 text-sm sm:text-base font-bold font-mono-tabular text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                {weeklySummary.targetMetDays} / {weeklySummary.totalDays}{' '}
                <span className="text-[10px] sm:text-[11px] font-normal text-slate-500 dark:text-slate-400">
                  {t.nutrition.hydration.daysUnit}
                </span>
              </p>
            </div>
          </div>

          <div className="space-y-1">
            {weeklySummary.points.map((pt) => {
              const isSelected = pt.date === selectedDate;
              const widthPct = Math.min(100, Math.max(0, pt.percent));
              return (
                <button
                  key={pt.date}
                  type="button"
                  onClick={() => onSelectDate?.(pt.date)}
                  className={`w-full flex items-center gap-3 px-2 py-1 rounded-lg text-left transition-colors ${
                    isSelected
                      ? 'bg-sky-50/80 dark:bg-sky-950/50 ring-1 ring-sky-200 dark:ring-sky-800'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <span
                    className={`w-12 text-xs font-mono-tabular shrink-0 ${
                      isSelected
                        ? 'font-semibold text-sky-900 dark:text-sky-300'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {pt.label}
                  </span>
                  <div className="flex-1 h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div
                      style={{ width: `${widthPct}%` }}
                      className={`h-full rounded-full transition-all duration-200 ${
                        pt.goalMet ? 'bg-emerald-600' : 'bg-sky-600'
                      }`}
                    />
                  </div>
                  <span className="w-24 text-right text-xs font-mono-tabular text-slate-700 dark:text-slate-300 shrink-0">
                    {formatLiters(pt.totalMl / 1000, language)} L{' '}
                    <span className="text-slate-400 dark:text-slate-500">({pt.percent}%)</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};
