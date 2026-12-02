import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Loader2,
  Plus,
  RefreshCw,
  Sparkles,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { AiServiceError, requestAiWorkoutFrequency } from '../services/aiService';
import type { AppLanguage } from '../types/fitness';
import { groupWorkoutsByDate } from '../utils/analytics';
import { getIntlLocale, getLocalIsoDate } from '../utils/date';
import {
  buildAthletePerformanceSnapshot,
  type AiFrequencySuggestion,
  type AthletePerformanceSnapshot,
} from '../utils/frequencyAnalytics';
import { buildTrainerAthleteOptions } from '../utils/templates';

const WEEKDAYS_BY_LANG: Record<AppLanguage, string[]> = {
  de: ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'],
  en: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
  pt: ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'],
};

const CALENDAR_EXTRA_COPY: Record<
  AppLanguage,
  {
    prevMonth: string;
    nextMonth: string;
    aiErrorFallback: string;
    aiMissingKey: string;
    aiUnavailable: string;
    setsLabel: string;
    scheduleAction: string;
    emptyDate: string;
    exercisesUnit: string;
    openSession: string;
  }
> = {
  de: {
    prevMonth: 'Vorheriger Monat',
    nextMonth: 'Nächster Monat',
    aiErrorFallback: 'KI-Analyse konnte nicht durchgeführt werden.',
    aiMissingKey:
      'Für die KI-Frequenzempfehlung ist serverseitig noch kein API-Schlüssel unter Settings > Secrets hinterlegt.',
    aiUnavailable:
      'Der KI-Dienst ist derzeit vorübergehend überlastet. Bitte versuchen Sie es in einem Moment erneut.',
    setsLabel: 'Sätze',
    scheduleAction: 'Planen',
    emptyDate: 'Für dieses Datum sind keine Trainingseinheiten geplant.',
    exercisesUnit: 'Übungen',
    openSession: 'Einheit öffnen',
  },
  en: {
    prevMonth: 'Previous month',
    nextMonth: 'Next month',
    aiErrorFallback: 'Could not complete AI frequency analysis.',
    aiMissingKey:
      'No API key is configured on the server for AI recommendations yet. Add it in Settings > Secrets.',
    aiUnavailable:
      'The AI service is temporarily experiencing high demand. Please try again in a moment.',
    setsLabel: 'sets',
    scheduleAction: 'Schedule',
    emptyDate: 'No training sessions scheduled for this date.',
    exercisesUnit: 'exercises',
    openSession: 'Open session',
  },
  pt: {
    prevMonth: 'Mês anterior',
    nextMonth: 'Próximo mês',
    aiErrorFallback: 'Não foi possível realizar a análise com IA.',
    aiMissingKey:
      'Nenhuma chave de API foi configurada no servidor para recomendações de IA. Adicione em Settings > Secrets.',
    aiUnavailable:
      'O serviço de IA está temporariamente com alta demanda. Tente novamente em instantes.',
    setsLabel: 'séries',
    scheduleAction: 'Agendar',
    emptyDate: 'Nenhuma sessão de treino agendada para esta data.',
    exercisesUnit: 'exercícios',
    openSession: 'Abrir treino',
  },
};

export const CalendarView: React.FC = () => {
  const {
    profile,
    t,
    language,
    workouts,
    workoutLogs,
    clients,
    directory,
    setActiveView,
  } = useApp();

  const locale = getIntlLocale(language);
  const weekdays = WEEKDAYS_BY_LANG[language];
  const extra = CALENDAR_EXTRA_COPY[language];

  const [cursor, setCursor] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDate, setSelectedDate] = useState(() => getLocalIsoDate());

  const isTrainerOrAdmin = profile?.role === 'trainer' || profile?.role === 'admin';
  const athleteOptions = useMemo(
    () => (isTrainerOrAdmin ? buildTrainerAthleteOptions(directory, clients, profile) : []),
    [isTrainerOrAdmin, directory, clients, profile]
  );

  const [selectedAthleteId, setSelectedAthleteId] = useState<string>(
    athleteOptions[0]?.uid ?? ''
  );

  useEffect(() => {
    if (!isTrainerOrAdmin) return;
    if (athleteOptions.length === 0) {
      setSelectedAthleteId('');
      return;
    }
    if (!athleteOptions.some((a) => a.uid === selectedAthleteId)) {
      setSelectedAthleteId(athleteOptions[0].uid);
    }
  }, [isTrainerOrAdmin, athleteOptions, selectedAthleteId]);

  const targetAthlete = useMemo(() => {
    if (!profile) return null;
    if (!isTrainerOrAdmin) {
      return {
        uid: profile.uid,
        name: profile.displayName,
        goal: profile.specialtyOrGoal,
        targetSessionsPerWeek: undefined as number | undefined,
      };
    }
    const picked = athleteOptions.find((a) => a.uid === selectedAthleteId) ?? athleteOptions[0];
    if (!picked) return null;
    const rosterMatch = clients.find(
      (c) => c.athleteUid === picked.uid || c.id === picked.uid
    );
    const dirMatch = directory.find((d) => d.uid === picked.uid);
    return {
      uid: picked.uid,
      name: picked.name,
      goal: rosterMatch?.goal ?? dirMatch?.specialtyOrGoal,
      targetSessionsPerWeek: rosterMatch?.targetSessionsPerWeek,
    };
  }, [profile, isTrainerOrAdmin, athleteOptions, selectedAthleteId, clients, directory]);

  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiResult, setAiResult] = useState<{
    suggestion: AiFrequencySuggestion;
    snapshot: AthletePerformanceSnapshot;
  } | null>(null);

  const grouped = useMemo(() => groupWorkoutsByDate(workouts), [workouts]);

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const monthLabel = cursor.toLocaleDateString(locale, {
    month: 'long',
    year: 'numeric',
  });

  // Monday-first grid
  const firstDayOffset = (new Date(year, month, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const cells: Array<{ iso: string; day: number } | null> = [];
  for (let i = 0; i < firstDayOffset; i++) cells.push(null);
  for (let day = 1; day <= daysInMonth; day++) {
    const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    cells.push({ iso, day });
  }

  const selectedWorkouts = grouped[selectedDate] ?? [];

  const handleSuggestFrequency = async () => {
    setAiError(null);
    if (!targetAthlete) {
      setAiError(t.calendar.noAthleteAvailable);
      return;
    }

    const snapshot = buildAthletePerformanceSnapshot({
      athleteId: targetAthlete.uid,
      athleteName: targetAthlete.name,
      goal: targetAthlete.goal,
      currentTargetSessionsPerWeek: targetAthlete.targetSessionsPerWeek,
      workouts,
      workoutLogs,
    });

    setAiLoading(true);
    try {
      const result = await requestAiWorkoutFrequency({
        language,
        performance: snapshot,
      });
      setAiResult({
        suggestion: result.suggestion,
        snapshot,
      });
    } catch (err: unknown) {
      if (err instanceof AiServiceError && err.code === 'MISSING_GEMINI_KEY') {
        setAiError(extra.aiMissingKey);
      } else if (
        err instanceof AiServiceError &&
        (err.code === 'AI_UNAVAILABLE' ||
          err.status === 503 ||
          err.status === 504 ||
          err.status === 429)
      ) {
        setAiError(extra.aiUnavailable);
      } else {
        setAiError(
          err instanceof Error && err.message && !err.message.trim().startsWith('{')
            ? err.message
            : extra.aiErrorFallback
        );
      }
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            {t.nav.calendar}
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{t.calendar.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isTrainerOrAdmin && athleteOptions.length > 0 && (
            <select
              aria-label={t.calendar.athleteSelectorLabel}
              value={selectedAthleteId}
              onChange={(e) => {
                setSelectedAthleteId(e.target.value);
                setAiResult(null);
                setAiError(null);
              }}
              className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
            >
              {athleteOptions.map((a) => (
                <option key={a.uid} value={a.uid}>
                  {a.name}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={handleSuggestFrequency}
            disabled={aiLoading || !targetAthlete}
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            {aiLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Sparkles className="w-4 h-4" aria-hidden="true" />
            )}
            <span>
              {aiLoading ? t.calendar.analyzingBtn : t.calendar.suggestFrequencyBtn}
            </span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label={extra.prevMonth}
              onClick={() => setCursor(new Date(year, month - 1, 1))}
              className="p-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-4 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm font-semibold text-slate-900 dark:text-slate-100 min-w-[160px] text-center whitespace-nowrap">
              {monthLabel}
            </span>
            <button
              type="button"
              aria-label={extra.nextMonth}
              onClick={() => setCursor(new Date(year, month + 1, 1))}
              className="p-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {aiError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 px-4 py-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 rounded-xl text-sm text-red-800 dark:text-red-300"
        >
          <span>{aiError}</span>
          <button
            type="button"
            onClick={() => setAiError(null)}
            aria-label={t.common.close}
            className="p-1 text-red-600 dark:text-red-400 hover:text-red-900 dark:hover:text-red-200 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {aiResult && (
        <section
          aria-live="polite"
          aria-label={t.calendar.resultTitle}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 space-y-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{t.calendar.resultTitle}</span>
                <span className="text-slate-300 dark:text-slate-600">·</span>
                <span className="text-slate-700 dark:text-slate-200 font-semibold">
                  {aiResult.snapshot.athleteName}
                </span>
                <span className="text-slate-300 dark:text-slate-600">·</span>
                <span className="text-slate-500 dark:text-slate-400">
                  {t.calendar.confidenceLabel}:{' '}
                  {t.calendar.confidenceLevels[aiResult.suggestion.confidence]}
                </span>
              </div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                {aiResult.suggestion.headline}
              </h3>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleSuggestFrequency}
                disabled={aiLoading}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-60 rounded-lg flex items-center gap-1.5 whitespace-nowrap"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.calendar.refreshBtn}</span>
              </button>
              <button
                type="button"
                onClick={() => setAiResult(null)}
                aria-label={t.common.close}
                className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-4 space-y-3 border border-emerald-200 dark:border-emerald-800 bg-emerald-50/50 dark:bg-emerald-950/30 rounded-lg p-4">
              <div>
                <p className="text-xs font-medium text-emerald-800 dark:text-emerald-300">
                  {t.calendar.recommendedPerWeek}
                </p>
                <p className="mt-1 text-3xl font-bold font-mono-tabular text-slate-900 dark:text-slate-100">
                  {aiResult.suggestion.recommendedSessionsPerWeek}×{' '}
                  <span className="text-base font-medium text-slate-600 dark:text-slate-400">
                    / {t.calendar.perWeekShort}
                  </span>
                </p>
              </div>

              {aiResult.suggestion.recommendedDays.length > 0 && (
                <div className="pt-2 border-t border-emerald-200/70 dark:border-emerald-800/70">
                  <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
                    {t.calendar.recommendedDaysLabel}
                  </p>
                  <p className="mt-1 text-sm font-semibold font-mono-tabular text-slate-900 dark:text-slate-100">
                    {aiResult.suggestion.recommendedDays.join(' · ')}
                  </p>
                </div>
              )}
            </div>

            <div className="lg:col-span-8 space-y-3">
              <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                {aiResult.suggestion.rationale}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                <div>
                  <p className="font-semibold text-slate-900 dark:text-slate-100">{t.calendar.recoveryLabel}</p>
                  <p className="mt-1 text-slate-600 dark:text-slate-400 leading-relaxed">
                    {aiResult.suggestion.recoveryNotes}
                  </p>
                </div>

                {aiResult.suggestion.focusDistribution.length > 0 && (
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-slate-100">{t.calendar.focusLabel}</p>
                    <ul className="mt-1 space-y-1 text-slate-600 dark:text-slate-400">
                      {aiResult.suggestion.focusDistribution.map((item, idx) => (
                        <li key={idx} className="truncate">
                          • {item}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Historical Performance Baseline Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg bg-slate-50/70 dark:bg-slate-800/60">
            <div className="p-3.5">
              <p className="text-xs text-slate-500 dark:text-slate-400">{t.calendar.observedFreqLabel}</p>
              <p className="mt-0.5 text-base font-bold font-mono-tabular text-slate-900 dark:text-slate-100">
                {aiResult.snapshot.observedSessionsPerWeek}× / {t.calendar.perWeekShort}
              </p>
            </div>
            <div className="p-3.5">
              <p className="text-xs text-slate-500 dark:text-slate-400">{t.calendar.completionRateLabel}</p>
              <p className="mt-0.5 text-base font-bold font-mono-tabular text-slate-900 dark:text-slate-100">
                {aiResult.snapshot.completionRatePercent} %
              </p>
            </div>
            <div className="p-3.5">
              <p className="text-xs text-slate-500 dark:text-slate-400">{t.calendar.loggedSessionsLabel}</p>
              <p className="mt-0.5 text-base font-bold font-mono-tabular text-slate-900 dark:text-slate-100">
                {aiResult.snapshot.uniqueTrainingDays} ({aiResult.snapshot.totalLogs} {extra.setsLabel})
              </p>
            </div>
            <div className="p-3.5">
              <p className="text-xs text-slate-500 dark:text-slate-400">{t.calendar.volumeTrendLabel}</p>
              <p className="mt-0.5 text-base font-bold font-mono-tabular text-slate-900 dark:text-slate-100">
                {aiResult.snapshot.recentVolumeTrendPercent !== null
                  ? `${aiResult.snapshot.recentVolumeTrendPercent > 0 ? '+' : ''}${
                      aiResult.snapshot.recentVolumeTrendPercent
                    } %`
                  : `${aiResult.snapshot.totalVolumeKg.toLocaleString(locale)} kg`}
              </p>
            </div>
          </div>
        </section>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-6">
          <div className="grid grid-cols-7 gap-2 mb-2">
            {weekdays.map((wd) => (
              <div key={wd} className="text-center text-xs font-semibold text-slate-500 dark:text-slate-400 py-1">
                {wd}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-2">
            {cells.map((cell, idx) => {
              if (!cell) {
                return <div key={`empty-${idx}`} className="h-20 sm:h-24 rounded-lg bg-slate-50/50 dark:bg-slate-950/40" />;
              }
              const dayWorkouts = grouped[cell.iso] ?? [];
              const isSelected = selectedDate === cell.iso;
              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() => setSelectedDate(cell.iso)}
                  className={`h-20 sm:h-24 p-2 rounded-lg border text-left flex flex-col justify-between transition-colors ${
                    isSelected
                      ? 'border-emerald-600 dark:border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/40'
                      : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 bg-white dark:bg-slate-900'
                  }`}
                >
                  <span className="text-xs font-mono-tabular font-semibold text-slate-800 dark:text-slate-200">
                    {cell.day}
                  </span>
                  <div className="space-y-1 overflow-hidden w-full">
                    {dayWorkouts.slice(0, 2).map((w) => (
                      <div
                        key={w.id}
                        className={`text-[10px] font-medium truncate px-1.5 py-0.5 rounded ${
                          w.status === 'completed'
                            ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-900 dark:text-emerald-300'
                            : w.status === 'in_progress'
                            ? 'bg-amber-100 dark:bg-amber-950/70 text-amber-900 dark:text-amber-300'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200'
                        }`}
                      >
                        {w.title}
                      </div>
                    ))}
                    {dayWorkouts.length > 2 && (
                      <div className="text-[10px] font-mono-tabular text-slate-500 dark:text-slate-400">
                        +{dayWorkouts.length - 2}
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        <section className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4 h-fit">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 font-mono-tabular">
              {selectedDate}
            </h3>
            {isTrainerOrAdmin && (
              <button
                type="button"
                onClick={() => setActiveView('workouts')}
                className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:text-emerald-800 dark:hover:text-emerald-300 flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{extra.scheduleAction}</span>
              </button>
            )}
          </div>

          {selectedWorkouts.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-6">
              {extra.emptyDate}
            </p>
          ) : (
            <div className="space-y-3">
              {selectedWorkouts.map((w) => (
                <div key={w.id} className="p-4 border border-slate-200 dark:border-slate-800 dark:bg-slate-950/40 rounded-lg space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{w.title}</p>
                    <span className="text-xs font-medium text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {t.status[w.status]}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {w.athleteName} · {w.muscleGroup}
                  </p>
                  <p className="text-xs font-mono-tabular text-slate-600 dark:text-slate-300">
                    {w.exercises.length} {extra.exercisesUnit}
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveView('workouts')}
                    className="text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline"
                  >
                    {extra.openSession}
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
