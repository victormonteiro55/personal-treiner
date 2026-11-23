import React, { useState } from 'react';
import {
  BookOpen,
  Check,
  CheckCircle2,
  ExternalLink,
  MessageSquare,
  UserPlus,
  Video,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { WorkoutPlan } from '../types/fitness';
import { buildDailyVolumeSeries, calculateWorkoutCompletion } from '../utils/analytics';
import { VolumeBarChart } from './Charts';

export const AthleteDashboard: React.FC<{ focusWorkoutsOnly?: boolean }> = ({
  focusWorkoutsOnly = false,
}) => {
  const {
    profile,
    t,
    workouts,
    workoutLogs,
    connectedTrainer,
    lookupUser,
    connectToTrainer,
    openChatWithUser,
    logExerciseAndToggle,
    markEntireWorkoutCompleted,
  } = useApp();

  const [trainerSearch, setTrainerSearch] = useState('');
  const [switchingTrainer, setSwitchingTrainer] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [draftInputs, setDraftInputs] = useState<
    Record<string, { loadKg: number; reps: number }>
  >({});
  const [busyExerciseId, setBusyExerciseId] = useState<string | null>(null);
  const [openGuideId, setOpenGuideId] = useState<string | null>(null);

  if (!profile) return null;

  const completedSessions = workouts.filter((w) => w.status === 'completed').length;
  const totalVolume = Math.round(workoutLogs.reduce((acc, l) => acc + l.volumeKg, 0));
  const series = buildDailyVolumeSeries(workoutLogs, 7);

  const handleFindTrainer = async (e: React.FormEvent) => {
    e.preventDefault();
    setSearchError(null);
    if (!trainerSearch.trim()) return;
    const found = await lookupUser(trainerSearch);
    if (!found || found.role !== 'trainer') {
      setSearchError('Kein aktiver Personal Trainer unter diesem Namen oder dieser E-Mail gefunden.');
      return;
    }
    await connectToTrainer(found);
    setTrainerSearch('');
    setSwitchingTrainer(false);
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
    } finally {
      setBusyExerciseId(null);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-900">
          {focusWorkoutsOnly ? t.athlete.assignedWorkouts : t.athlete.welcome}
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          {profile.displayName} · {profile.specialtyOrGoal || t.roles[profile.role]}
        </p>
      </div>

      {!focusWorkoutsOnly && (
        <>
          {/* KPI Strip */}
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">{t.athlete.assignedWorkouts}</p>
              <p className="mt-2 text-2xl font-bold text-slate-900 font-mono-tabular">
                {workouts.length}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">{t.athlete.completedCount}</p>
              <p className="mt-2 text-2xl font-bold text-emerald-700 font-mono-tabular">
                {completedSessions}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">{t.athlete.totalVolume}</p>
              <p className="mt-2 text-2xl font-bold text-slate-900 font-mono-tabular">
                {totalVolume.toLocaleString('de-DE')} kg
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">{t.athlete.activeStreak}</p>
              <p className="mt-2 text-2xl font-bold text-slate-900 font-mono-tabular">
                {workoutLogs.length}
              </p>
            </div>
          </section>

          {/* Trainer Connection + Progress Chart */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-semibold text-slate-900">
                  {t.athlete.connectedTrainer}
                </h3>
                {connectedTrainer && (
                  <button
                    type="button"
                    onClick={() => {
                      setSwitchingTrainer((prev) => !prev);
                      setSearchError(null);
                    }}
                    className="text-xs font-medium text-slate-500 hover:text-slate-900"
                  >
                    {switchingTrainer ? t.common.cancel : 'Wechseln'}
                  </button>
                )}
              </div>

              {connectedTrainer && !switchingTrainer ? (
                <div className="space-y-4">
                  <div>
                    <p className="text-lg font-bold text-slate-900">
                      {connectedTrainer.displayName}
                    </p>
                    <p className="text-xs text-slate-500">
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
                    className="w-full py-2.5 px-4 bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium rounded-lg flex items-center justify-center gap-2 transition-colors"
                  >
                    <MessageSquare className="w-4 h-4" aria-hidden="true" />
                    <span>{t.athlete.messageTrainer}</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="text-sm text-slate-500">{t.athlete.noTrainerYet}</p>
                  <form onSubmit={handleFindTrainer} className="space-y-2">
                    <label htmlFor="find-trainer" className="block text-xs font-medium text-slate-700">
                      {t.athlete.findTrainer}
                    </label>
                    <div className="flex gap-2">
                      <input
                        id="find-trainer"
                        type="text"
                        value={trainerSearch}
                        onChange={(e) => setTrainerSearch(e.target.value)}
                        placeholder="lukas.weber oder E-Mail"
                        className="flex-1 min-w-0 px-3 py-2 text-sm border border-slate-200 rounded-lg"
                      />
                      <button
                        type="submit"
                        className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Verbinden</span>
                      </button>
                    </div>
                    {searchError && <p className="text-xs text-red-600">{searchError}</p>}
                  </form>
                </div>
              )}
            </section>

            <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
              <h3 className="text-base font-semibold text-slate-900 mb-4">
                {t.athlete.progressTitle}
              </h3>
              <VolumeBarChart data={series} emptyLabel={t.common.noData} />
            </section>
          </div>
        </>
      )}

      {/* Assigned Workouts with Interactive Exercise Logging */}
      <section className="space-y-4">
        <h3 className="text-lg font-semibold text-slate-900">{t.athlete.assignedWorkouts}</h3>

        {workouts.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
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
                  className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div>
                      <h4 className="text-base font-bold text-slate-900">{w.title}</h4>
                      <p className="mt-1 text-xs text-slate-500">
                        {w.muscleGroup} ·{' '}
                        <span className="font-mono-tabular">{w.scheduledDate}</span> ·{' '}
                        <span className="font-mono-tabular">
                          {progress.completedCount}/{progress.totalCount} ({progress.percent}%)
                        </span>
                      </p>
                      {w.description && (
                        <p className="mt-2 text-xs text-slate-600">{w.description}</p>
                      )}
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span
                        className={`text-xs font-semibold ${
                          isLocked
                            ? 'text-emerald-700'
                            : w.status === 'in_progress'
                            ? 'text-amber-700'
                            : 'text-slate-600'
                        }`}
                      >
                        {t.status[w.status]}
                      </span>
                      {!isLocked && (
                        <button
                          type="button"
                          onClick={() => markEntireWorkoutCompleted(w)}
                          className="px-3.5 py-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{t.athlete.completeWorkout}</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Progress bar */}
                  <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      style={{ width: `${progress.percent}%` }}
                      className="h-full bg-emerald-600 transition-all duration-200"
                    />
                  </div>

                  {/* Exercises list */}
                  <div className="divide-y divide-slate-100 border-t border-slate-100">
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
                                ex.completed ? 'text-emerald-800' : 'text-slate-900'
                              }`}
                            >
                              {ex.name}
                            </p>
                            <p className="text-xs text-slate-500 font-mono-tabular">
                              Soll: {ex.sets} × {ex.reps} @ {ex.loadKg} kg · Pause {ex.restSec}s
                            </p>
                            {ex.notes && (
                              <p className="text-xs text-slate-500">{ex.notes}</p>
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
                                    className="text-xs font-medium text-slate-700 hover:text-slate-950 flex items-center gap-1"
                                  >
                                    <BookOpen className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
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
                                    className="text-xs font-medium text-emerald-700 hover:text-emerald-800 flex items-center gap-1"
                                  >
                                    <Video className="w-3.5 h-3.5" aria-hidden="true" />
                                    <span>{t.library.watchVideo}</span>
                                    <ExternalLink className="w-3 h-3" aria-hidden="true" />
                                  </a>
                                )}
                              </div>
                            )}
                            {openGuideId === ex.id && (
                              <div className="mt-2 p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-2 text-xs text-slate-600">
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
                                className="text-[11px] text-slate-500"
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
                                className="w-20 px-2.5 py-1.5 text-xs font-mono-tabular border border-slate-200 rounded-md bg-white disabled:bg-slate-50"
                              />
                            </div>

                            <div className="flex items-center gap-1.5">
                              <label
                                htmlFor={`reps-${ex.id}`}
                                className="text-[11px] text-slate-500"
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
                                className="w-16 px-2.5 py-1.5 text-xs font-mono-tabular border border-slate-200 rounded-md bg-white disabled:bg-slate-50"
                              />
                            </div>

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
                                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                  : 'bg-slate-900 hover:bg-slate-800 text-white'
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
      {!focusWorkoutsOnly && (
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h3 className="text-base font-semibold text-slate-900">{t.athlete.historyTitle}</h3>

          {workoutLogs.length === 0 ? (
            <p className="text-sm text-slate-500">{t.common.noData}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 font-medium">Datum</th>
                    <th className="py-2 font-medium">Plan</th>
                    <th className="py-2 font-medium">Übung</th>
                    <th className="py-2 font-medium text-right">Sätze × Wdh.</th>
                    <th className="py-2 font-medium text-right">Last</th>
                    <th className="py-2 font-medium text-right">Volumen</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {workoutLogs.slice(0, 12).map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50/60">
                      <td className="py-2.5 font-mono-tabular text-slate-600">{log.loggedDate}</td>
                      <td className="py-2.5 text-slate-600">{log.workoutTitle}</td>
                      <td className="py-2.5 font-medium text-slate-900">{log.exerciseName}</td>
                      <td className="py-2.5 text-right font-mono-tabular text-slate-700">
                        {log.setsCompleted} × {log.repsCompleted}
                      </td>
                      <td className="py-2.5 text-right font-mono-tabular text-slate-700">
                        {log.loadKg} kg
                      </td>
                      <td className="py-2.5 text-right font-mono-tabular font-semibold text-emerald-700">
                        {log.volumeKg.toLocaleString('de-DE')} kg
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
};
