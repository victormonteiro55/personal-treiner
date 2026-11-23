import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  Edit3,
  ExternalLink,
  Plus,
  Search,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { EXERCISE_MUSCLE_GROUPS } from '../data/exerciseLibrary';
import type { LibraryExercise, WorkoutExercise, WorkoutPlan } from '../types/fitness';
import {
  filterExerciseLibrary,
  libraryExerciseToWorkoutExercise,
} from '../utils/analytics';
import { validateWorkoutPayload } from '../utils/validators';
import { AthleteDashboard } from './AthleteDashboard';

const emptyExercise = (idx: number): WorkoutExercise => ({
  id: `ex_${Date.now().toString(36)}_${idx}`,
  name: '',
  sets: 3,
  reps: '10',
  loadKg: 20,
  restSec: 90,
  notes: '',
  completed: false,
});

const TrainerWorkoutManager: React.FC = () => {
  const {
    t,
    clients,
    directory,
    workouts,
    exerciseLibrary,
    pendingLibraryExercise,
    setPendingLibraryExercise,
    createOrUpdateWorkout,
    removeWorkout,
  } = useApp();

  const [filterStatus, setFilterStatus] = useState<'all' | WorkoutPlan['status']>('all');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  const [title, setTitle] = useState('');
  const [athleteId, setAthleteId] = useState('');
  const [muscleGroup, setMuscleGroup] = useState('Ganzkörper');
  const [scheduledDate, setScheduledDate] = useState(new Date().toISOString().slice(0, 10));
  const [description, setDescription] = useState('');
  const [exercises, setExercises] = useState<WorkoutExercise[]>([emptyExercise(0)]);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Library quick picker inside WorkoutBuilder
  const [showLibraryPicker, setShowLibraryPicker] = useState(false);
  const [libQuery, setLibQuery] = useState('');
  const [libMuscle, setLibMuscle] = useState('all');

  const athleteOptions = useMemo(() => {
    const map = new Map<string, { uid: string; name: string }>();
    for (const d of directory) {
      if (d.role === 'athlete' && d.status === 'active') {
        map.set(d.uid, { uid: d.uid, name: d.displayName });
      }
    }
    for (const c of clients) {
      if (c.athleteUid && !map.has(c.athleteUid)) {
        map.set(c.athleteUid, { uid: c.athleteUid, name: c.name });
      }
    }
    return Array.from(map.values());
  }, [directory, clients]);

  // If Trainer clicked "Neuen Plan mit Übung starten" from ExerciseLibraryView
  useEffect(() => {
    if (!pendingLibraryExercise) return;
    const prefilled = libraryExerciseToWorkoutExercise(pendingLibraryExercise, 0);
    setEditingId(null);
    setTitle(`${pendingLibraryExercise.muscleGroup} Fokus`);
    setAthleteId((prev) => prev || athleteOptions[0]?.uid || '');
    setMuscleGroup(pendingLibraryExercise.muscleGroup);
    setScheduledDate(new Date().toISOString().slice(0, 10));
    setDescription(pendingLibraryExercise.description);
    setExercises([prefilled]);
    setFormError(null);
    setShowForm(true);
    setPendingLibraryExercise(null);
  }, [pendingLibraryExercise, athleteOptions, setPendingLibraryExercise]);

  const pickerResults = useMemo(
    () =>
      filterExerciseLibrary(exerciseLibrary, {
        query: libQuery,
        muscleGroup: libMuscle,
      }),
    [exerciseLibrary, libQuery, libMuscle]
  );

  const startCreate = () => {
    setEditingId(null);
    setTitle('');
    setAthleteId(athleteOptions[0]?.uid ?? '');
    setMuscleGroup('Oberkörper');
    setScheduledDate(new Date().toISOString().slice(0, 10));
    setDescription('');
    setExercises([emptyExercise(0)]);
    setFormError(null);
    setShowForm(true);
    setShowLibraryPicker(true);
  };

  const startEdit = (w: WorkoutPlan) => {
    setEditingId(w.id);
    setTitle(w.title);
    setAthleteId(w.athleteId);
    setMuscleGroup(w.muscleGroup);
    setScheduledDate(w.scheduledDate);
    setDescription(w.description ?? '');
    setExercises(w.exercises.length > 0 ? w.exercises.map((e) => ({ ...e })) : [emptyExercise(0)]);
    setFormError(null);
    setShowForm(true);
  };

  const updateExerciseField = <K extends keyof WorkoutExercise>(
    idx: number,
    key: K,
    value: WorkoutExercise[K]
  ) => {
    setExercises((prev) => prev.map((ex, i) => (i === idx ? { ...ex, [key]: value } : ex)));
  };

  const appendLibraryExercise = (item: LibraryExercise) => {
    setExercises((prev) => {
      const converted = libraryExerciseToWorkoutExercise(item, prev.length);
      if (prev.length === 1 && !prev[0].name.trim()) {
        return [converted];
      }
      return [...prev, converted];
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const validationError = validateWorkoutPayload({
      title,
      athleteId,
      muscleGroup,
      scheduledDate,
      exercises,
    });

    if (validationError) {
      setFormError(validationError);
      return;
    }

    const athleteName =
      athleteOptions.find((a) => a.uid === athleteId)?.name ?? 'Athlet';

    setSaving(true);
    try {
      await createOrUpdateWorkout({
        id: editingId ?? undefined,
        athleteId,
        athleteName,
        title: title.trim(),
        description: description.trim() || undefined,
        muscleGroup: muscleGroup.trim(),
        scheduledDate,
        status: editingId
          ? workouts.find((w) => w.id === editingId)?.status ?? 'planned'
          : 'planned',
        exercises,
      });
      setShowForm(false);
      setEditingId(null);
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Fehler beim Speichern.');
    } finally {
      setSaving(false);
    }
  };

  const filteredWorkouts = workouts.filter((w) =>
    filterStatus === 'all' ? true : w.status === filterStatus
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">
            {t.nav.workouts}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Individuelle Trainingspläne mit Übungen, Sätzen, Wiederholungen, Last und Pausenzeit.
          </p>
        </div>

        <button
          type="button"
          onClick={startCreate}
          className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-lg transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>{t.trainer.createWorkout}</span>
        </button>
      </div>

      {/* Filter Bar */}
      <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit overflow-x-auto">
        {(['all', 'planned', 'in_progress', 'completed'] as const).map((statusKey) => (
          <button
            key={statusKey}
            type="button"
            onClick={() => setFilterStatus(statusKey)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              filterStatus === statusKey
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {statusKey === 'all' ? 'Alle' : t.status[statusKey]}
          </button>
        ))}
      </div>

      {/* Create / Edit Form */}
      {showForm && (
        <form
          onSubmit={handleSave}
          noValidate
          className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <h3 className="text-base font-semibold text-slate-900">
              {editingId ? t.trainer.editWorkout : t.trainer.createWorkout}
            </h3>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              aria-label={t.common.cancel}
              className="p-1.5 text-slate-400 hover:text-slate-700"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="w-title" className="block text-xs font-medium text-slate-700 mb-1">
                {t.trainer.workoutTitle}
              </label>
              <input
                id="w-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Oberkörper Push A"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
              />
            </div>

            <div>
              <label htmlFor="w-athlete" className="block text-xs font-medium text-slate-700 mb-1">
                {t.trainer.selectAthlete}
              </label>
              <select
                id="w-athlete"
                value={athleteId}
                onChange={(e) => setAthleteId(e.target.value)}
                disabled={Boolean(editingId)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
              >
                <option value="">Athlet wählen…</option>
                {athleteOptions.map((a) => (
                  <option key={a.uid} value={a.uid}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="w-date" className="block text-xs font-medium text-slate-700 mb-1">
                {t.trainer.scheduledDate}
              </label>
              <input
                id="w-date"
                type="date"
                value={scheduledDate}
                onChange={(e) => setScheduledDate(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono-tabular border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="w-muscle" className="block text-xs font-medium text-slate-700 mb-1">
                {t.trainer.muscleGroup}
              </label>
              <input
                id="w-muscle"
                type="text"
                value={muscleGroup}
                onChange={(e) => setMuscleGroup(e.target.value)}
                placeholder="Brust, Schultern, Trizeps"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="w-desc" className="block text-xs font-medium text-slate-700 mb-1">
                {t.trainer.description}
              </label>
              <input
                id="w-desc"
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="RPE 8, saubere Pause unten."
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
              />
            </div>
          </div>

          {/* Exercises Builder + Library Picker */}
          <div className="space-y-3 pt-2 border-t border-slate-100">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-sm font-semibold text-slate-900">
                {t.trainer.exercises} ({exercises.length})
              </h4>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowLibraryPicker((prev) => !prev)}
                  className="px-3 py-1.5 text-xs font-medium bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-lg flex items-center gap-1.5 whitespace-nowrap"
                >
                  <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {showLibraryPicker ? t.library.hideLibraryPicker : t.library.pickFromLibrary}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setExercises((prev) => [...prev, emptyExercise(prev.length)])}
                  className="px-3 py-1.5 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg flex items-center gap-1 whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.trainer.addExercise}</span>
                </button>
              </div>
            </div>

            {showLibraryPicker && (
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="relative flex-1">
                    <Search
                      className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                      aria-hidden="true"
                    />
                    <input
                      type="text"
                      value={libQuery}
                      onChange={(e) => setLibQuery(e.target.value)}
                      placeholder={t.library.searchPlaceholder}
                      className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
                    />
                  </div>
                  <select
                    value={libMuscle}
                    onChange={(e) => setLibMuscle(e.target.value)}
                    className="px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
                  >
                    <option value="all">{t.library.allMuscles}</option>
                    {EXERCISE_MUSCLE_GROUPS.map((mg) => (
                      <option key={mg} value={mg}>
                        {mg}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="max-h-56 overflow-y-auto divide-y divide-slate-200 bg-white border border-slate-200 rounded-lg">
                  {pickerResults.slice(0, 12).map((item) => (
                    <div
                      key={item.id}
                      className="px-3 py-2.5 flex items-center justify-between gap-3 hover:bg-slate-50"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-900 truncate">{item.name}</p>
                        <p className="text-[11px] text-slate-500 truncate">
                          {item.muscleGroup} · {item.equipment} · {item.defaultSets} × {item.defaultReps}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <a
                          href={item.videoUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[11px] font-medium text-emerald-700 hover:text-emerald-800 flex items-center gap-1"
                        >
                          <Video className="w-3 h-3" aria-hidden="true" />
                          <span>Video</span>
                        </a>
                        <button
                          type="button"
                          onClick={() => appendLibraryExercise(item)}
                          className="px-2.5 py-1 text-[11px] font-semibold bg-slate-900 hover:bg-slate-800 text-white rounded-md whitespace-nowrap"
                        >
                          + Übernehmen
                        </button>
                      </div>
                    </div>
                  ))}
                  {pickerResults.length === 0 && (
                    <p className="p-3 text-xs text-slate-500 text-center">{t.common.noData}</p>
                  )}
                </div>
              </div>
            )}

            <div className="space-y-3">
              {exercises.map((ex, idx) => (
                <div
                  key={ex.id}
                  className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-2.5"
                >
                  <div className="grid grid-cols-2 sm:grid-cols-12 gap-3 items-end">
                    <div className="col-span-2 sm:col-span-4">
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        {t.trainer.exerciseName}
                      </label>
                      <input
                        type="text"
                        value={ex.name}
                        onChange={(e) => updateExerciseField(idx, 'name', e.target.value)}
                        placeholder="Bankdrücken"
                        className="w-full px-2.5 py-1.5 text-sm bg-white border border-slate-200 rounded-md"
                      />
                    </div>
                    <div className="col-span-1 sm:col-span-2">
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        {t.trainer.sets}
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={20}
                        value={ex.sets}
                        onChange={(e) => updateExerciseField(idx, 'sets', Number(e.target.value) || 1)}
                        className="w-full px-2.5 py-1.5 text-sm font-mono-tabular bg-white border border-slate-200 rounded-md"
                      />
                    </div>
                    <div className="col-span-1 sm:col-span-2">
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        {t.trainer.reps}
                      </label>
                      <input
                        type="text"
                        value={ex.reps}
                        onChange={(e) => updateExerciseField(idx, 'reps', e.target.value)}
                        placeholder="8-10"
                        className="w-full px-2.5 py-1.5 text-sm font-mono-tabular bg-white border border-slate-200 rounded-md"
                      />
                    </div>
                    <div className="col-span-1 sm:col-span-2">
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        {t.trainer.loadKg}
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={1000}
                        step="0.5"
                        value={ex.loadKg}
                        onChange={(e) => updateExerciseField(idx, 'loadKg', Number(e.target.value) || 0)}
                        className="w-full px-2.5 py-1.5 text-sm font-mono-tabular bg-white border border-slate-200 rounded-md"
                      />
                    </div>
                    <div className="col-span-1 sm:col-span-1">
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        {t.trainer.restSec}
                      </label>
                      <input
                        type="number"
                        min={10}
                        max={600}
                        value={ex.restSec}
                        onChange={(e) => updateExerciseField(idx, 'restSec', Number(e.target.value) || 60)}
                        className="w-full px-2 py-1.5 text-sm font-mono-tabular bg-white border border-slate-200 rounded-md"
                      />
                    </div>
                    <div className="col-span-2 sm:col-span-1 flex justify-end">
                      {exercises.length > 1 && (
                        <button
                          type="button"
                          aria-label={`Übung ${idx + 1} entfernen`}
                          onClick={() =>
                            setExercises((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="p-2 text-slate-400 hover:text-red-600 rounded-md"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {(ex.videoUrl || (ex.instructions && ex.instructions.length > 0)) && (
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 pt-1 border-t border-slate-200/70">
                      <span>
                        {ex.instructions?.length
                          ? `${ex.instructions.length} Ausführungsschritte hinterlegt`
                          : 'Bibliotheksübung verknüpft'}
                      </span>
                      {ex.videoUrl && (
                        <a
                          href={ex.videoUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-emerald-700 hover:text-emerald-800 font-medium flex items-center gap-1"
                        >
                          <Video className="w-3 h-3" aria-hidden="true" />
                          <span>{t.library.watchVideo}</span>
                          <ExternalLink className="w-2.5 h-2.5" aria-hidden="true" />
                        </a>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {formError && (
            <p role="alert" className="text-xs text-red-700 bg-red-50 border border-red-200 p-3 rounded-lg">
              {formError}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 rounded-lg flex items-center gap-2"
            >
              <Check className="w-4 h-4" aria-hidden="true" />
              <span>{t.common.save}</span>
            </button>
          </div>
        </form>
      )}

      {/* Workouts List */}
      {filteredWorkouts.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <p className="text-sm text-slate-500">{t.common.noData}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredWorkouts.map((w) => (
            <article
              key={w.id}
              className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-base font-semibold text-slate-900">{w.title}</h3>
                    <p className="mt-1 text-xs text-slate-500">
                      {w.athleteName} · {w.muscleGroup} ·{' '}
                      <span className="font-mono-tabular">{w.scheduledDate}</span>
                    </p>
                  </div>
                  <span
                    className={`text-xs font-semibold whitespace-nowrap ${
                      w.status === 'completed'
                        ? 'text-emerald-700'
                        : w.status === 'in_progress'
                        ? 'text-amber-700'
                        : 'text-slate-600'
                    }`}
                  >
                    {t.status[w.status]}
                  </span>
                </div>

                {w.description && (
                  <p className="mt-2.5 text-xs text-slate-600">{w.description}</p>
                )}

                <ul className="mt-4 divide-y divide-slate-100 border-t border-slate-100">
                  {w.exercises.map((ex) => (
                    <li
                      key={ex.id}
                      className="py-2 flex items-center justify-between gap-3 text-xs"
                    >
                      <span className="font-medium text-slate-800 truncate">{ex.name}</span>
                      <span className="font-mono-tabular text-slate-500 whitespace-nowrap">
                        {ex.sets} × {ex.reps} @ {ex.loadKg} kg · {ex.restSec}s
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => startEdit(w)}
                  className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg flex items-center gap-1.5"
                >
                  <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.common.edit}</span>
                </button>
                {confirmDeleteId === w.id ? (
                  <button
                    type="button"
                    onClick={() => {
                      removeWorkout(w.id);
                      setConfirmDeleteId(null);
                    }}
                    className="px-3 py-1.5 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg"
                  >
                    {t.common.delete} bestätigen
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(w.id)}
                    aria-label={`${w.title} löschen`}
                    className="px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 rounded-lg flex items-center gap-1.5"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t.common.delete}</span>
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};

export const WorkoutBuilder: React.FC = () => {
  const { profile } = useApp();
  if (profile?.role === 'athlete') {
    return <AthleteDashboard focusWorkoutsOnly />;
  }
  return <TrainerWorkoutManager />;
};
