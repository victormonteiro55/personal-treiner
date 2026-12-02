import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  CheckCircle2,
  ExternalLink,
  MessageSquare,
  Timer,
  Trash2,
  UserPlus,
  Utensils,
  Video,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { AppLanguage, WorkoutPlan } from '../types/fitness';
import { calculateWorkoutCompletion } from '../utils/analytics';
import { getIntlLocale, getLocalIsoDate } from '../utils/date';
import { formatFirestoreErrorMessage } from '../utils/firestoreErrors';
import { resolveDailyNutritionTarget, summarizeDailyNutrition } from '../utils/nutrition';
import { AthleteBodyMetricsChart } from './AthleteBodyMetricsChart';
import { AthleteProgressionChart } from './AthleteProgressionChart';
import { WorkoutRestTimer, type RestTimerTrigger } from './WorkoutRestTimer';

const ATHLETE_EXTRA_COPY: Record<
  AppLanguage,
  {
    trainerNotFound: string;
    trainerLookupError: string;
    changeTrainer: string;
    searchPlaceholder: string;
    connect: string;
    targetPrefix: string;
    restPrefix: string;
    colDate: string;
    colPlan: string;
    colExercise: string;
    colSetsReps: string;
    colLoad: string;
    colVolume: string;
  }
> = {
  de: {
    trainerNotFound: 'Kein aktiver Personal Trainer unter diesem Namen oder dieser E-Mail gefunden.',
    trainerLookupError: 'Verbindung zum Trainer konnte nicht hergestellt werden.',
    changeTrainer: 'Wechseln',
    searchPlaceholder: 'lukas.weber oder E-Mail',
    connect: 'Verbinden',
    targetPrefix: 'Soll:',
    restPrefix: 'Pause',
    colDate: 'Datum',
    colPlan: 'Plan',
    colExercise: 'Übung',
    colSetsReps: 'Sätze × Wdh.',
    colLoad: 'Last',
    colVolume: 'Volumen',
  },
  en: {
    trainerNotFound: 'No active personal trainer found for this username or email.',
    trainerLookupError: 'Could not connect to trainer.',
    changeTrainer: 'Switch',
    searchPlaceholder: 'lukas.weber or email',
    connect: 'Connect',
    targetPrefix: 'Target:',
    restPrefix: 'Rest',
    colDate: 'Date',
    colPlan: 'Plan',
    colExercise: 'Exercise',
    colSetsReps: 'Sets × Reps',
    colLoad: 'Load',
    colVolume: 'Volume',
  },
  pt: {
    trainerNotFound: 'Nenhum personal trainer ativo encontrado com este usuário ou e-mail.',
    trainerLookupError: 'Não foi possível conectar ao personal trainer.',
    changeTrainer: 'Trocar',
    searchPlaceholder: 'lukas.weber ou e-mail',
    connect: 'Conectar',
    targetPrefix: 'Meta:',
    restPrefix: 'Descanso',
    colDate: 'Data',
    colPlan: 'Treino',
    colExercise: 'Exercício',
    colSetsReps: 'Séries × Reps',
    colLoad: 'Carga',
    colVolume: 'Volume',
  },
};

export const AthleteDashboard: React.FC<{ focusWorkoutsOnly?: boolean }> = ({
  focusWorkoutsOnly = false,
}) => {
  const {
    profile,
    language,
    t,
    workouts,
    workoutLogs,
    nutritionLogs,
    nutritionTargets,
    bodyMetrics,
    connectedTrainer,
    exerciseLibrary,
    setActiveView,
    lookupUser,
    connectToTrainer,
    openChatWithUser,
    logExerciseAndToggle,
    addStandaloneWorkoutLog,
    removeWorkoutLog,
    markEntireWorkoutCompleted,
    addBodyMetricLog,
    removeBodyMetricLog,
  } = useApp();

  const [trainerSearch, setTrainerSearch] = useState('');
  const [switchingTrainer, setSwitchingTrainer] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [draftInputs, setDraftInputs] = useState<
    Record<string, { loadKg: number; reps: number }>
  >({});
  const [busyExerciseId, setBusyExerciseId] = useState<string | null>(null);
  const [completingWorkoutId, setCompletingWorkoutId] = useState<string | null>(null);
  const [searchingTrainer, setSearchingTrainer] = useState(false);
  const [openGuideId, setOpenGuideId] = useState<string | null>(null);
  const [timerOpen, setTimerOpen] = useState<boolean>(focusWorkoutsOnly);
  const [autoStartRestOnLog, setAutoStartRestOnLog] = useState<boolean>(false);
  const [restRequest, setRestRequest] = useState<RestTimerTrigger | null>(null);

  const exerciseSuggestions = useMemo(
    () => exerciseLibrary.map((ex) => ex.name),
    [exerciseLibrary]
  );

  if (!profile) return null;

  const locale = getIntlLocale(language);
  const copy = ATHLETE_EXTRA_COPY[language];
  const completedSessions = workouts.filter((w) => w.status === 'completed').length;
  const totalVolume = Math.round(workoutLogs.reduce((acc, l) => acc + l.volumeKg, 0));
  const todayIso = getLocalIsoDate();
  const athleteNutritionTarget = nutritionTargets.find((item) => item.athleteId === profile.uid) ?? null;
  const todayTarget = resolveDailyNutritionTarget(athleteNutritionTarget, workouts, todayIso);
  const todayNutrition = summarizeDailyNutrition(
    nutritionLogs.filter((l) => l.athleteId === profile.uid),
    todayIso,
    todayTarget
  );

  const handleFindTrainer = async (e: React.FormEvent) => {
    e.preventDefault();
    setSearchError(null);
    if (!trainerSearch.trim()) return;
    setSearchingTrainer(true);
    try {
      const found = await lookupUser(trainerSearch);
      if (!found || found.role !== 'trainer') {
        setSearchError(copy.trainerNotFound);
        return;
      }
      await connectToTrainer(found);
      setTrainerSearch('');
      setSwitchingTrainer(false);
    } catch (err: unknown) {
      setSearchError(formatFirestoreErrorMessage(err, language, copy.trainerLookupError));
    } finally {
      setSearchingTrainer(false);
    }
  };

  const handleCompleteWorkout = async (workout: WorkoutPlan) => {
    setCompletingWorkoutId(workout.id);
    try {
      await markEntireWorkoutCompleted(workout);
    } finally {
      setCompletingWorkoutId(null);
    }
  };

  const getDraft = (exId: string, defaultLoad: number, defaultReps: string) => {
    if (draftInputs[exId]) return draftInputs[exId];
    return {
      loadKg: defaultLoad,
      reps: parseInt(defaultReps, 10) || 10,
    };
  };

  const handleSaveExercise = async (
    workout: WorkoutPlan,
    exId: string,
    defaultLoad: number,
    defaultReps: string,
    markCompleted: boolean
  ) => {
    const draft = getDraft(exId, defaultLoad, defaultReps);
    setBusyExerciseId(exId);
    try {
      await logExerciseAndToggle({
        workout,
        exerciseId: exId,
        actualLoadKg: draft.loadKg,
        actualReps: draft.reps,
        completed: markCompleted,
      });
      if (markCompleted && autoStartRestOnLog) {
        const matched = workout.exercises.find((e) => e.id === exId);
        if (matched) {
          setTimerOpen(true);
          setRestRequest({
            id: Date.now(),
            seconds: matched.restSec,
            exerciseName: matched.name,
          });
        }
      }
    } finally {
      setBusyExerciseId(null);
    }
  };

  const triggerExerciseRestTimer = (exerciseName: string, restSec: number) => {
    setTimerOpen(true);
    setRestRequest({
      id: Date.now() + Math.floor(Math.random() * 1000),
      seconds: restSec,
      exerciseName,
    });
  };

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          {focusWorkoutsOnly ? t.athlete.assignedWorkouts : t.athlete.welcome}
        </h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          {profile.displayName} · {profile.specialtyOrGoal || t.roles[profile.role]}
        </p>
      </div>

      {!focusWorkoutsOnly && (
        <>
          {/* KPI Strip */}
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{t.athlete.assignedWorkouts}</p>
              <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100 font-mono-tabular">
                {workouts.length}
              </p>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{t.athlete.completedCount}</p>
              <p className="mt-2 text-2xl font-bold text-emerald-700 dark:text-emerald-400 font-mono-tabular">
                {completedSessions}
              </p>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{t.athlete.totalVolume}</p>
              <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100 font-mono-tabular">
                {totalVolume.toLocaleString(locale)} kg
              </p>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{t.athlete.activeStreak}</p>
              <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100 font-mono-tabular">
                {workoutLogs.length}
              </p>
            </div>
          </section>

          {/* Compact Daily Nutrition Alignment Strip */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 shrink-0">
                <Utensils className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  <span>{t.nutrition.title}</span>
                  <span className="text-slate-300 dark:text-slate-700">·</span>
                  <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                    {todayTarget.isTrainingDay
                      ? t.nutrition.trainingDayBadge
                      : t.nutrition.restDayBadge}
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 font-mono-tabular">
                  {todayNutrition.calories.toLocaleString(locale)} /{' '}
                  {todayTarget.effectiveCalories.toLocaleString(locale)} kcal · P{' '}
                  {todayNutrition.proteinG}/{todayTarget.proteinG}g · C{' '}
                  {todayNutrition.carbsG}/{todayTarget.carbsG}g · F{' '}
                  {todayNutrition.fatG}/{todayTarget.fatG}g
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setActiveView('nutrition')}
              className="px-3.5 py-2 text-xs font-semibold bg-slate-900 dark:bg-emerald-600 hover:bg-slate-800 dark:hover:bg-emerald-500 text-white rounded-lg whitespace-nowrap shrink-0 self-start sm:self-center"
            >
              {t.nutrition.addMealTitle}
            </button>
          </section>

          {/* Trainer Connection + Progress Chart */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <section className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  {t.athlete.connectedTrainer}
                </h3>
                {connectedTrainer && (
                  <button
                    type="button"
                    onClick={() => {
                      setSwitchingTrainer((prev) => !prev);
                      setSearchError(null);
                    }}
                    className="text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
                  >
                      {switchingTrainer ? t.common.cancel : copy.changeTrainer}
                    </button>
                  )}
                </div>

              {connectedTrainer && !switchingTrainer ? (
                <div className="space-y-4">
                  <div>
                    <p className="text-lg font-bold text-slate-900 dark:text-slate-100">
                      {connectedTrainer.displayName}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      @{connectedTrainer.username} ·{' '}
                      {connectedTrainer.specialtyOrGoal || t.roles.trainer}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      openChatWithUser({
                        uid: connectedTrainer.uid,
                        displayName: connectedTrainer.displayName,
                        role: connectedTrainer.role,
                      })
                    }
                    className="w-full py-2.5 px-4 bg-slate-900 dark:bg-emerald-600 hover:bg-slate-800 dark:hover:bg-emerald-500 text-white text-sm font-medium rounded-lg flex items-center justify-center gap-2 transition-colors"
                  >
                    <MessageSquare className="w-4 h-4" aria-hidden="true" />
                    <span>{t.athlete.messageTrainer}</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="text-sm text-slate-500 dark:text-slate-400">{t.athlete.noTrainerYet}</p>
                  <form onSubmit={handleFindTrainer} noValidate className="space-y-2">
                    <label htmlFor="find-trainer" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      {t.athlete.findTrainer}
                    </label>
                    <div className="flex gap-2">
                      <input
                        id="find-trainer"
                        type="text"
                        value={trainerSearch}
                        onChange={(e) => setTrainerSearch(e.target.value)}
                        placeholder={copy.searchPlaceholder}
                        className="flex-1 min-w-0 px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-slate-700 rounded-lg"
                      />
                      <button
                        type="submit"
                        disabled={searchingTrainer}
                        className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{copy.connect}</span>
                      </button>
                    </div>
                    {searchError && <p className="text-xs text-red-600 dark:text-red-400">{searchError}</p>}
                  </form>
                </div>
              )}
            </section>

            <section className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
              <AthleteProgressionChart
                logs={workoutLogs}
                t={t}
                locale={locale}
                exerciseSuggestions={exerciseSuggestions}
                onAddLog={addStandaloneWorkoutLog}
              />
            </section>
          </div>

          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
            <AthleteBodyMetricsChart
              logs={bodyMetrics.filter((m) => m.athleteId === profile.uid)}
              t={t}
              language={language}
              locale={locale}
              onAddLog={addBodyMetricLog}
              onDeleteLog={removeBodyMetricLog}
            />
          </section>
        </>
      )}

      {focusWorkoutsOnly && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <AthleteProgressionChart
            logs={workoutLogs}
            t={t}
            locale={locale}
            exerciseSuggestions={exerciseSuggestions}
            onAddLog={addStandaloneWorkoutLog}
          />
        </section>
      )}

      {(focusWorkoutsOnly || timerOpen) && (
        <WorkoutRestTimer
          t={t}
          restRequest={restRequest}
          autoStartOnLog={autoStartRestOnLog}
          onToggleAutoStart={setAutoStartRestOnLog}
        />
      )}

      {/* Assigned Workouts with Interactive Exercise Logging */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">{t.athlete.assignedWorkouts}</h3>
          {!focusWorkoutsOnly && (
            <button
              type="button"
              onClick={() => setTimerOpen((prev) => !prev)}
              className="px-3 py-1.5 text-xs font-medium bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Timer className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
              <span>{t.athlete.timer.title}</span>
            </button>
          )}
        </div>

        {workouts.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            {t.common.noData}
          </div>
        ) : (
          <div className="space-y-4">
            {workouts.map((w) => {
              const progress = calculateWorkoutCompletion(w.exercises);
              const isLocked = w.status === 'completed';

              return (
                <article
                  key={w.id}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div>
                      <h4 className="text-base font-bold text-slate-900 dark:text-slate-100">{w.title}</h4>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        {w.muscleGroup} ·{' '}
                        <span className="font-mono-tabular">{w.scheduledDate}</span> ·{' '}
                        <span className="font-mono-tabular">
                          {progress.completedCount}/{progress.totalCount} ({progress.percent}%)
                        </span>
                      </p>
                      {w.description && (
                        <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">{w.description}</p>
                      )}
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span
                        className={`text-xs font-semibold ${
                          isLocked
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : w.status === 'in_progress'
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {t.status[w.status]}
                      </span>
                      {!isLocked && (
                        <button
                          type="button"
                          disabled={completingWorkoutId === w.id}
                          onClick={() => handleCompleteWorkout(w)}
                          className="px-3.5 py-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white rounded-lg flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{t.athlete.completeWorkout}</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Progress bar */}
                  <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div
                      style={{ width: `${progress.percent}%` }}
                      className="h-full bg-emerald-600 transition-all duration-200"
                    />
                  </div>

                  {/* Exercises list */}
                  <div className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-100 dark:border-slate-800">
                    {w.exercises.map((ex) => {
                      const draft = getDraft(
                        ex.id,
                        ex.actualLoadKg ?? ex.loadKg,
                        String(ex.actualReps ?? ex.reps)
                      );
                      return (
                        <div
                          key={ex.id}
                          className="py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                        >
                          <div className="min-w-0 space-y-1">
                            <p
                              className={`text-sm font-semibold ${
                                ex.completed ? 'text-emerald-800 dark:text-emerald-400' : 'text-slate-900 dark:text-slate-100'
                              }`}
                            >
                              {ex.name}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
                              {copy.targetPrefix} {ex.sets} × {ex.reps} @ {ex.loadKg} kg · {copy.restPrefix} {ex.restSec}s
                            </p>
                            {ex.notes && (
                              <p className="text-xs text-slate-500 dark:text-slate-400">{ex.notes}</p>
                            )}
                            {(ex.description ||
                              (ex.instructions && ex.instructions.length > 0) ||
                              ex.videoUrl) && (
                              <div className="pt-1 flex flex-wrap items-center gap-3">
                                {(ex.description ||
                                  (ex.instructions && ex.instructions.length > 0)) && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setOpenGuideId(openGuideId === ex.id ? null : ex.id)
                                    }
                                    className="text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white flex items-center gap-1"
                                  >
                                    <BookOpen className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                                    <span>
                                      {openGuideId === ex.id
                                        ? t.library.hideTechnique
                                        : t.library.showTechnique}
                                    </span>
                                  </button>
                                )}
                                {ex.videoUrl && (
                                  <a
                                    href={ex.videoUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:text-emerald-800 dark:hover:text-emerald-300 flex items-center gap-1"
                                  >
                                    <Video className="w-3.5 h-3.5" aria-hidden="true" />
                                    <span>{t.library.watchVideo}</span>
                                    <ExternalLink className="w-3 h-3" aria-hidden="true" />
                                  </a>
                                )}
                              </div>
                            )}
                            {openGuideId === ex.id && (
                              <div className="mt-2 p-3 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-lg space-y-2 text-xs text-slate-600 dark:text-slate-300">
                                {ex.description && <p>{ex.description}</p>}
                                {ex.instructions && ex.instructions.length > 0 && (
                                  <ol className="pl-4 list-decimal space-y-1">
                                    {ex.instructions.map((step, i) => (
                                      <li key={i}>{step}</li>
                                    ))}
                                  </ol>
                                )}
                              </div>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-3 shrink-0">
                            <div className="flex items-center gap-1.5">
                              <label
                                htmlFor={`load-${ex.id}`}
                                className="text-[11px] text-slate-500 dark:text-slate-400"
                              >
                                {t.athlete.actualLoad}
                              </label>
                              <input
                                id={`load-${ex.id}`}
                                type="number"
                                min={0}
                                max={1000}
                                step="0.5"
                                disabled={isLocked}
                                value={draft.loadKg}
                                onChange={(e) =>
                                  setDraftInputs((prev) => ({
                                    ...prev,
                                    [ex.id]: {
                                      ...draft,
                                      loadKg: Number(e.target.value) || 0,
                                    },
                                  }))
                                }
                                className="w-20 px-2.5 py-1.5 text-xs font-mono-tabular border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 disabled:bg-slate-50 dark:disabled:bg-slate-900"
                              />
                            </div>

                            <div className="flex items-center gap-1.5">
                              <label
                                htmlFor={`reps-${ex.id}`}
                                className="text-[11px] text-slate-500 dark:text-slate-400"
                              >
                                {t.athlete.actualReps}
                              </label>
                              <input
                                id={`reps-${ex.id}`}
                                type="number"
                                min={0}
                                max={200}
                                disabled={isLocked}
                                value={draft.reps}
                                onChange={(e) =>
                                  setDraftInputs((prev) => ({
                                    ...prev,
                                    [ex.id]: {
                                      ...draft,
                                      reps: Number(e.target.value) || 0,
                                    },
                                  }))
                                }
                                className="w-16 px-2.5 py-1.5 text-xs font-mono-tabular border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 disabled:bg-slate-50 dark:disabled:bg-slate-900"
                              />
                            </div>

                            <button
                              type="button"
                              onClick={() => triggerExerciseRestTimer(ex.name, ex.restSec)}
                              aria-label={`${t.athlete.timer.startRestPrefix} ${ex.restSec}s (${ex.name})`}
                              className="px-2.5 py-1.5 text-xs font-mono-tabular font-medium bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg inline-flex items-center gap-1 transition-colors whitespace-nowrap"
                            >
                              <Timer className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                              <span>
                                {t.athlete.timer.startRestPrefix} {ex.restSec}s
                              </span>
                            </button>

                            <button
                              type="button"
                              disabled={isLocked || busyExerciseId === ex.id}
                              onClick={() =>
                                handleSaveExercise(
                                  w,
                                  ex.id,
                                  ex.loadKg,
                                  ex.reps,
                                  !ex.completed
                                )
                              }
                              className={`px-3 py-1.5 text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                                ex.completed
                                  ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                                  : 'bg-slate-900 dark:bg-emerald-600 hover:bg-slate-800 dark:hover:bg-emerald-500 text-white'
                              } disabled:opacity-60`}
                            >
                              <Check className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>
                                {ex.completed ? t.athlete.doneLabel : t.athlete.markDone}
                              </span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Workout History Table */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">{t.athlete.historyTitle}</h3>

        {workoutLogs.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">{t.common.noData}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="py-2 pr-3 font-medium">{copy.colDate}</th>
                  <th className="py-2 pr-3 font-medium">{copy.colPlan}</th>
                  <th className="py-2 pr-3 font-medium">{copy.colExercise}</th>
                  <th className="py-2 pr-3 font-medium text-right">{copy.colSetsReps}</th>
                  <th className="py-2 pr-3 font-medium text-right">{copy.colLoad}</th>
                  <th className="py-2 font-medium text-right">{copy.colVolume}</th>
                  <th className="py-2 pl-2 text-right font-medium">
                    <span className="sr-only">{t.common.delete}</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {workoutLogs.slice(0, 12).map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 pr-3 font-mono-tabular text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {log.loggedDate}
                    </td>
                    <td className="py-2.5 pr-3 text-slate-600 dark:text-slate-300">{log.workoutTitle}</td>
                    <td className="py-2.5 pr-3 font-medium text-slate-900 dark:text-slate-100">{log.exerciseName}</td>
                    <td className="py-2.5 pr-3 text-right font-mono-tabular text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {log.setsCompleted} × {log.repsCompleted}
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono-tabular text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {log.loadKg} kg
                    </td>
                    <td className="py-2.5 text-right font-mono-tabular font-semibold text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                      {log.volumeKg.toLocaleString(locale)} kg
                    </td>
                    <td className="py-2.5 pl-2 text-right">
                      {log.workoutId === 'standalone' && (
                        <button
                          type="button"
                          onClick={() => removeWorkoutLog(log.id)}
                          aria-label={`${t.athlete.progression.deleteLogAria} (${log.exerciseName})`}
                          className="p-1 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
