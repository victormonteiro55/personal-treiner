import React, { useEffect, useMemo, useState } from 'react';
import {
  BookmarkPlus,
  BookOpen,
  Check,
  Dumbbell,
  Edit3,
  ExternalLink,
  Flame,
  Layers,
  Plus,
  Save,
  Search,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { EXERCISE_MUSCLE_GROUPS } from '../data/exerciseLibrary';
import { formatFirestoreErrorMessage } from '../utils/firestoreErrors';
import type {
  AppLanguage,
  LibraryExercise,
  TrainingSession,
  WorkoutExercise,
  WorkoutPlan,
  WorkoutTemplate,
} from '../types/fitness';
import {
  computeTrainingSessionVolume,
  filterExerciseLibrary,
  libraryExerciseToWorkoutExercise,
} from '../utils/analytics';
import { getIntlLocale, getLocalIsoDate } from '../utils/date';
import {
  buildTrainerAthleteOptions,
  cloneExercisesForAssignment,
  workoutToTemplateDraft,
} from '../utils/templates';
import {
  WARMUP_FOCUS_KEYS,
  generateWarmupExercises,
  isWarmupExercise,
  prependWarmupToExercises,
  resolveWarmupFocus,
  type WarmupFocusKey,
} from '../utils/warmup';
import {
  validateTrainingSessionPayload,
  validateWorkoutPayload,
} from '../utils/validators';
import { AthleteDashboard } from './AthleteDashboard';
import { AthleteProgressionChart } from './AthleteProgressionChart';

const BUILDER_EXTRA_COPY: Record<
  AppLanguage,
  {
    subtitle: string;
    all: string;
    selectAthletePlaceholder: string;
    titlePlaceholder: string;
    musclePlaceholder: string;
    descPlaceholder: string;
    exercisePlaceholder: string;
    takeOver: string;
    stepsIncluded: string;
    libraryLinked: string;
    removeExercise: (n: number) => string;
    confirmDelete: string;
    deleteVerb: string;
    saveError: string;
    fallbackAthlete: string;
    focusSuffix: string;
  }
> = {
  de: {
    subtitle: 'Individuelle Trainingspläne mit Übungen, Sätzen, Wiederholungen, Last und Pausenzeit.',
    all: 'Alle',
    selectAthletePlaceholder: 'Athlet wählen…',
    titlePlaceholder: 'Oberkörper Push A',
    musclePlaceholder: 'Brust, Schultern, Trizeps',
    descPlaceholder: 'RPE 8, saubere Pause unten.',
    exercisePlaceholder: 'Bankdrücken',
    takeOver: '+ Übernehmen',
    stepsIncluded: 'Ausführungsschritte hinterlegt',
    libraryLinked: 'Bibliotheksübung verknüpft',
    removeExercise: (n) => `Übung ${n} entfernen`,
    confirmDelete: 'Löschen bestätigen',
    deleteVerb: 'löschen',
    saveError: 'Fehler beim Speichern.',
    fallbackAthlete: 'Athlet',
    focusSuffix: 'Fokus',
  },
  en: {
    subtitle: 'Custom training plans with exercises, sets, reps, load, and rest times.',
    all: 'All',
    selectAthletePlaceholder: 'Select athlete…',
    titlePlaceholder: 'Upper Body Push A',
    musclePlaceholder: 'Chest, Shoulders, Triceps',
    descPlaceholder: 'RPE 8, controlled pause at the bottom.',
    exercisePlaceholder: 'Bench Press',
    takeOver: '+ Add',
    stepsIncluded: 'execution steps included',
    libraryLinked: 'Library exercise linked',
    removeExercise: (n) => `Remove exercise ${n}`,
    confirmDelete: 'Confirm delete',
    deleteVerb: 'delete',
    saveError: 'Error saving workout.',
    fallbackAthlete: 'Athlete',
    focusSuffix: 'Focus',
  },
  pt: {
    subtitle: 'Planos de treino individuais com exercícios, séries, repetições, carga e descanso.',
    all: 'Todos',
    selectAthletePlaceholder: 'Selecionar aluno…',
    titlePlaceholder: 'Superior Push A',
    musclePlaceholder: 'Peito, Ombros, Tríceps',
    descPlaceholder: 'RPE 8, pausa controlada embaixo.',
    exercisePlaceholder: 'Supino reto',
    takeOver: '+ Adicionar',
    stepsIncluded: 'passos de execução incluídos',
    libraryLinked: 'Exercício da biblioteca vinculado',
    removeExercise: (n) => `Remover exercício ${n}`,
    confirmDelete: 'Confirmar exclusão',
    deleteVerb: 'excluir',
    saveError: 'Erro ao salvar treino.',
    fallbackAthlete: 'Aluno',
    focusSuffix: 'Foco',
  },
};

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
    profile,
    language,
    t,
    clients,
    directory,
    workouts,
    workoutLogs,
    workoutTemplates,
    trainingSessions,
    exerciseLibrary,
    pendingLibraryExercise,
    setPendingLibraryExercise,
    pendingTemplateForBuilder,
    setPendingTemplateForBuilder,
    setActiveView,
    createOrUpdateWorkout,
    removeWorkout,
    createOrUpdateWorkoutTemplate,
    addStandaloneWorkoutLog,
    saveTrainingSession,
    removeTrainingSession,
  } = useApp();

  const tplText = t.trainer.templates;
  const warmupText = t.trainer.warmup;
  const sessionText = t.trainer.trainingSession;
  const copy = BUILDER_EXTRA_COPY[language];
  const locale = getIntlLocale(language);

  const [filterStatus, setFilterStatus] = useState<'all' | WorkoutPlan['status']>('all');
  const [chartAthleteFilter, setChartAthleteFilter] = useState<string>('all');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  const [showTemplatePicker, setShowTemplatePicker] = useState(false);
  const [statusFeedback, setStatusFeedback] = useState<{
    message: string;
    showTemplatesLink?: boolean;
  } | null>(null);

  const [title, setTitle] = useState('');
  const [athleteId, setAthleteId] = useState('');
  const [muscleGroup, setMuscleGroup] = useState('Ganzkörper');
  const [scheduledDate, setScheduledDate] = useState(getLocalIsoDate());
  const [description, setDescription] = useState('');
  const [exercises, setExercises] = useState<WorkoutExercise[]>([emptyExercise(0)]);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Library quick picker inside WorkoutBuilder
  const [showLibraryPicker, setShowLibraryPicker] = useState(false);
  const [libQuery, setLibQuery] = useState('');
  const [libMuscle, setLibMuscle] = useState('all');

  // Warm-up Generator inside WorkoutBuilder
  const [showWarmupGenerator, setShowWarmupGenerator] = useState(false);
  const [warmupFocusOverride, setWarmupFocusOverride] = useState<WarmupFocusKey | null>(null);
  const [warmupFeedback, setWarmupFeedback] = useState<string | null>(null);

  const activeWarmupFocus = useMemo(
    () => warmupFocusOverride ?? resolveWarmupFocus(muscleGroup),
    [warmupFocusOverride, muscleGroup]
  );

  const warmupPreview = useMemo(
    () => generateWarmupExercises(activeWarmupFocus, language),
    [activeWarmupFocus, language]
  );

  const athleteOptions = useMemo(
    () => buildTrainerAthleteOptions(directory, clients, profile),
    [directory, clients, profile]
  );

  // If Trainer clicked "Neuen Plan mit Übung starten" from ExerciseLibraryView
  useEffect(() => {
    if (!pendingLibraryExercise) return;
    const prefilled = libraryExerciseToWorkoutExercise(pendingLibraryExercise, 0);
    setEditingId(null);
    setTitle(`${pendingLibraryExercise.muscleGroup} ${copy.focusSuffix}`);
    setAthleteId((prev) => prev || athleteOptions[0]?.uid || '');
    setMuscleGroup(pendingLibraryExercise.muscleGroup);
    setScheduledDate(getLocalIsoDate());
    setDescription(pendingLibraryExercise.description);
    setExercises([prefilled]);
    setFormError(null);
    setShowForm(true);
    setPendingLibraryExercise(null);
  }, [pendingLibraryExercise, athleteOptions, setPendingLibraryExercise, copy.focusSuffix]);

  // If Trainer clicked "Im Builder anpassen" from WorkoutTemplatesView
  useEffect(() => {
    if (!pendingTemplateForBuilder) return;
    setEditingId(null);
    setTitle(pendingTemplateForBuilder.title);
    setAthleteId((prev) => prev || athleteOptions[0]?.uid || '');
    setMuscleGroup(pendingTemplateForBuilder.muscleGroup);
    setScheduledDate(getLocalIsoDate());
    setDescription(pendingTemplateForBuilder.description ?? '');
    setExercises(
      pendingTemplateForBuilder.exercises.length > 0
        ? cloneExercisesForAssignment(pendingTemplateForBuilder.exercises)
        : [emptyExercise(0)]
    );
    setFormError(null);
    setShowForm(true);
    setShowTemplatePicker(false);
    setPendingTemplateForBuilder(null);
  }, [pendingTemplateForBuilder, athleteOptions, setPendingTemplateForBuilder]);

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
    setScheduledDate(getLocalIsoDate());
    setDescription('');
    setExercises([emptyExercise(0)]);
    setFormError(null);
    setWarmupFocusOverride(null);
    setWarmupFeedback(null);
    setShowWarmupGenerator(false);
    setShowForm(true);
    setShowLibraryPicker(true);
    setShowTemplatePicker(false);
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
    setWarmupFocusOverride(null);
    setWarmupFeedback(null);
    setShowWarmupGenerator(false);
    setShowForm(true);
    setShowTemplatePicker(false);
  };

  const applyTemplateToBuilder = (tpl: WorkoutTemplate) => {
    setEditingId(null);
    setTitle(tpl.title);
    setAthleteId((prev) => prev || athleteOptions[0]?.uid || '');
    setMuscleGroup(tpl.muscleGroup);
    setScheduledDate(getLocalIsoDate());
    setDescription(tpl.description ?? '');
    setExercises(
      tpl.exercises.length > 0 ? cloneExercisesForAssignment(tpl.exercises) : [emptyExercise(0)]
    );
    setFormError(null);
    setWarmupFocusOverride(null);
    setWarmupFeedback(null);
    setShowWarmupGenerator(false);
    setShowForm(true);
    setShowTemplatePicker(false);
  };

  const handleAddWarmupToStart = () => {
    const { exercises: generated } = generateWarmupExercises(activeWarmupFocus, language);
    const nonEmptyCount = exercises.filter((ex) => ex.name.trim().length > 0).length;
    const merged = prependWarmupToExercises(exercises, generated);
    if (merged.length === nonEmptyCount) {
      setWarmupFeedback(warmupText.alreadyAddedToast);
      return;
    }
    setExercises(merged);
    setFormError(null);
    setWarmupFeedback(warmupText.addedToast);
  };

  const handleSaveWorkoutAsTemplate = async (w: WorkoutPlan) => {
    try {
      const draft = workoutToTemplateDraft(w);
      await createOrUpdateWorkoutTemplate(draft);
      const nextMsg = `${tplText.savedAsTemplateToast} (${w.title})`;
      setStatusFeedback({ message: nextMsg, showTemplatesLink: true });
      setTimeout(() => {
        setStatusFeedback((curr) => (curr?.message === nextMsg ? null : curr));
      }, 4000);
    } catch (err: unknown) {
      setStatusFeedback({ message: formatFirestoreErrorMessage(err, language, copy.saveError) });
    }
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

    const validationError = validateWorkoutPayload(
      {
        title,
        athleteId,
        muscleGroup,
        scheduledDate,
        exercises,
      },
      language
    );

    if (validationError) {
      setFormError(validationError);
      return;
    }

    const athleteName =
      athleteOptions.find((a) => a.uid === athleteId)?.name ?? copy.fallbackAthlete;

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
      setFormError(formatFirestoreErrorMessage(err, language, copy.saveError));
    } finally {
      setSaving(false);
    }
  };

  const handleSaveTrainingSession = async () => {
    setFormError(null);

    const validationError = validateTrainingSessionPayload(
      {
        title,
        muscleGroup,
        sessionDate: scheduledDate,
        notes: description,
        exercises,
      },
      language
    );

    if (validationError) {
      setFormError(validationError);
      return;
    }

    setSaving(true);
    try {
      const saved = await saveTrainingSession({
        title: title.trim(),
        muscleGroup: muscleGroup.trim(),
        sessionDate: scheduledDate,
        notes: description.trim() || undefined,
        exercises,
      });
      setShowForm(false);
      setEditingId(null);
      const nextMsg = saved ? `${sessionText.savedToast} (${saved.title})` : sessionText.savedToast;
      setStatusFeedback({ message: nextMsg, showTemplatesLink: false });
      setTimeout(() => {
        setStatusFeedback((curr) => (curr?.message === nextMsg ? null : curr));
      }, 4500);
    } catch (err: unknown) {
      setFormError(formatFirestoreErrorMessage(err, language, copy.saveError));
    } finally {
      setSaving(false);
    }
  };

  const filteredWorkouts = workouts.filter((w) =>
    filterStatus === 'all' ? true : w.status === filterStatus
  );

  const filteredChartLogs = useMemo(
    () =>
      chartAthleteFilter === 'all'
        ? workoutLogs
        : workoutLogs.filter((l) => l.athleteId === chartAthleteFilter),
    [workoutLogs, chartAthleteFilter]
  );

  const exerciseSuggestions = useMemo(
    () => exerciseLibrary.map((ex) => ex.name),
    [exerciseLibrary]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            {t.nav.workouts}
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{copy.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setActiveView('templates')}
            className="px-4 py-2.5 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-sm font-medium rounded-lg transition-colors flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <Layers className="w-4 h-4 text-slate-500 dark:text-slate-400" aria-hidden="true" />
            <span>
              {tplText.openTemplatesView} ({workoutTemplates.length})
            </span>
          </button>

          <button
            type="button"
            onClick={startCreate}
            className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-lg transition-colors flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>{t.trainer.createWorkout}</span>
          </button>
        </div>
      </div>

      {/* Training Volume & Weight Progression Chart */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        {athleteOptions.length > 0 && (
          <div className="flex items-center justify-end gap-2">
            <label
              htmlFor="trainer-workouts-chart-athlete"
              className="text-xs font-medium text-slate-500 dark:text-slate-400"
            >
              {t.trainer.selectAthlete}
            </label>
            <select
              id="trainer-workouts-chart-athlete"
              value={chartAthleteFilter}
              onChange={(e) => setChartAthleteFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:border-emerald-600"
            >
              <option value="all">{copy.all}</option>
              {athleteOptions.map((a) => (
                <option key={a.uid} value={a.uid}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>
        )}
        <AthleteProgressionChart
          logs={filteredChartLogs}
          t={t}
          locale={locale}
          exerciseSuggestions={exerciseSuggestions}
          onAddLog={
            chartAthleteFilter !== 'all'
              ? (input) =>
                  addStandaloneWorkoutLog({
                    ...input,
                    athleteId: chartAthleteFilter,
                  })
              : undefined
          }
        />
      </section>

      {/* Status Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg w-fit overflow-x-auto">
          {(['all', 'planned', 'in_progress', 'completed'] as const).map((statusKey) => (
            <button
              key={statusKey}
              type="button"
              onClick={() => setFilterStatus(statusKey)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                filterStatus === statusKey
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {statusKey === 'all' ? copy.all : t.status[statusKey]}
            </button>
          ))}
        </div>
      </div>

      {statusFeedback && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-lg text-xs font-medium text-emerald-900 dark:text-emerald-200"
        >
          <span>{statusFeedback.message}</span>
          <div className="flex items-center gap-3">
            {statusFeedback.showTemplatesLink && (
              <button
                type="button"
                onClick={() => setActiveView('templates')}
                className="font-semibold text-emerald-800 dark:text-emerald-300 underline hover:text-emerald-950 dark:hover:text-emerald-100 whitespace-nowrap"
              >
                {tplText.openTemplatesView}
              </button>
            )}
            <button
              type="button"
              onClick={() => setStatusFeedback(null)}
              aria-label={t.common.close}
              className="text-emerald-700 dark:text-emerald-300 hover:text-emerald-900 dark:hover:text-emerald-100"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Create / Edit Form */}
      {showForm && (
        <form
          onSubmit={handleSave}
          noValidate
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5"
        >
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {editingId ? t.trainer.editWorkout : t.trainer.createWorkout}
            </h3>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              aria-label={t.common.cancel}
              className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="w-title" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                {t.trainer.workoutTitle}
              </label>
              <input
                id="w-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={copy.titlePlaceholder}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
              />
            </div>

            <div>
              <label htmlFor="w-athlete" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                {t.trainer.selectAthlete}
              </label>
              <select
                id="w-athlete"
                value={athleteId}
                onChange={(e) => setAthleteId(e.target.value)}
                disabled={Boolean(editingId)}
                className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
              >
                <option value="">{copy.selectAthletePlaceholder}</option>
                {athleteOptions.map((a) => (
                  <option key={a.uid} value={a.uid}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="w-date" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                {t.trainer.scheduledDate}
              </label>
              <input
                id="w-date"
                type="date"
                value={scheduledDate}
                onChange={(e) => setScheduledDate(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono-tabular bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="w-muscle" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                {t.trainer.muscleGroup}
              </label>
              <input
                id="w-muscle"
                type="text"
                value={muscleGroup}
                onChange={(e) => setMuscleGroup(e.target.value)}
                placeholder={copy.musclePlaceholder}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="w-desc" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                {t.trainer.description}
              </label>
              <input
                id="w-desc"
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={copy.descPlaceholder}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
              />
            </div>
          </div>

          {/* Exercises Builder + Library Picker */}
          <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {t.trainer.exercises} ({exercises.length})
              </h4>
              <div className="flex flex-wrap items-center gap-2">
                {workoutTemplates.length > 0 && !editingId && (
                  <button
                    type="button"
                    onClick={() => setShowTemplatePicker((prev) => !prev)}
                    className="px-3 py-1.5 text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 rounded-lg flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      {showTemplatePicker ? tplText.hideTemplatePicker : tplText.loadFromTemplate}
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  aria-expanded={showWarmupGenerator}
                  onClick={() => {
                    setShowWarmupGenerator((prev) => !prev);
                    setWarmupFeedback(null);
                  }}
                  className="px-3 py-1.5 text-xs font-medium bg-amber-50 dark:bg-amber-950/50 hover:bg-amber-100 dark:hover:bg-amber-900/50 text-amber-900 dark:text-amber-200 border border-amber-200 dark:border-amber-800 rounded-lg flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Flame className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                  <span>
                    {showWarmupGenerator ? warmupText.hideButtonLabel : warmupText.buttonLabel}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowLibraryPicker((prev) => !prev)}
                  className="px-3 py-1.5 text-xs font-medium bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 rounded-lg flex items-center gap-1.5 whitespace-nowrap"
                >
                  <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {showLibraryPicker ? t.library.hideLibraryPicker : t.library.pickFromLibrary}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setExercises((prev) => [...prev, emptyExercise(prev.length)])}
                  className="px-3 py-1.5 text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 rounded-lg flex items-center gap-1 whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.trainer.addExercise}</span>
                </button>
              </div>
            </div>

            {showWarmupGenerator && (
              <div
                data-testid="warmup-generator-panel"
                className="p-4 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-xl space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <div>
                    <h5 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {warmupText.panelTitle}
                    </h5>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {warmupText.panelSubtitle}
                    </p>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-end gap-2.5">
                  <div className="flex-1 min-w-0">
                    <label
                      htmlFor="warmup-focus-select"
                      className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1"
                    >
                      {warmupText.focusLabel}
                    </label>
                    <select
                      id="warmup-focus-select"
                      value={activeWarmupFocus}
                      onChange={(e) => {
                        setWarmupFocusOverride(e.target.value as WarmupFocusKey);
                        setWarmupFeedback(null);
                      }}
                      className="w-full px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:border-emerald-600"
                    >
                      {WARMUP_FOCUS_KEYS.map((key) => (
                        <option key={key} value={key}>
                          {warmupText.focuses[key]}
                        </option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="button"
                    onClick={handleAddWarmupToStart}
                    className="px-4 py-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <Flame className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{warmupText.addToStartBtn}</span>
                  </button>
                </div>

                <div className="divide-y divide-slate-200 dark:divide-slate-800 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg">
                  {warmupPreview.exercises.map((wu, idx) => (
                    <div key={wu.libraryExerciseId ?? wu.id} className="px-3 py-2.5 space-y-0.5">
                      <div className="flex items-center justify-between gap-3">
                        <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                          {idx + 1}. {wu.name}
                        </p>
                        <span className="text-[11px] font-mono-tabular text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
                          {wu.sets} × {wu.reps} · {wu.restSec}s
                        </span>
                      </div>
                      {wu.notes && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">{wu.notes}</p>
                      )}
                    </div>
                  ))}
                </div>

                {warmupFeedback && (
                  <p role="status" className="text-xs font-medium text-emerald-800 dark:text-emerald-300">
                    {warmupFeedback}
                  </p>
                )}
              </div>
            )}

            {showTemplatePicker && workoutTemplates.length > 0 && (
              <div className="p-3.5 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-xl space-y-2">
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">{tplText.templatesTab}</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {workoutTemplates.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => applyTemplateToBuilder(tpl)}
                      className="text-left p-2.5 bg-white dark:bg-slate-900 hover:bg-emerald-50/60 dark:hover:bg-emerald-950/40 border border-slate-200 dark:border-slate-800 hover:border-emerald-300 dark:hover:border-emerald-700 rounded-lg transition-colors flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">{tpl.title}</p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {tpl.muscleGroup} · {tpl.exercises.length} {tplText.exercisesCount}
                        </p>
                      </div>
                      <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 whitespace-nowrap shrink-0">
                        {tplText.useTemplate}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {showLibraryPicker && (
              <div className="p-4 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-xl space-y-3">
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
                      className="w-full pl-8 pr-3 py-1.5 text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-slate-700 rounded-lg"
                    />
                  </div>
                  <select
                    value={libMuscle}
                    onChange={(e) => setLibMuscle(e.target.value)}
                    className="px-3 py-1.5 text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-lg"
                  >
                    <option value="all">{t.library.allMuscles}</option>
                    {EXERCISE_MUSCLE_GROUPS.map((mg) => (
                      <option key={mg} value={mg}>
                        {mg}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="max-h-56 overflow-y-auto divide-y divide-slate-200 dark:divide-slate-800 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg">
                  {pickerResults.slice(0, 12).map((item) => (
                    <div
                      key={item.id}
                      className="px-3 py-2.5 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/60"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">{item.name}</p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {item.muscleGroup} · {item.equipment} · {item.defaultSets} × {item.defaultReps}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <a
                          href={item.videoUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400 hover:text-emerald-800 dark:hover:text-emerald-300 flex items-center gap-1"
                        >
                          <Video className="w-3 h-3" aria-hidden="true" />
                          <span>Video</span>
                        </a>
                        <button
                          type="button"
                          onClick={() => appendLibraryExercise(item)}
                          className="px-2.5 py-1 text-[11px] font-semibold bg-slate-900 dark:bg-emerald-600 hover:bg-slate-800 dark:hover:bg-emerald-500 text-white rounded-md whitespace-nowrap"
                        >
                          {copy.takeOver}
                        </button>
                      </div>
                    </div>
                  ))}
                  {pickerResults.length === 0 && (
                    <p className="p-3 text-xs text-slate-500 dark:text-slate-400 text-center">{t.common.noData}</p>
                  )}
                </div>
              </div>
            )}

            <div className="space-y-3">
              {exercises.map((ex, idx) => (
                <div
                  key={ex.id}
                  className="p-4 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-lg space-y-2.5"
                >
                  {isWarmupExercise(ex) && (
                    <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-amber-800 dark:text-amber-300">
                      <span>{warmupText.badgeLabel}</span>
                    </div>
                  )}
                  <div className="grid grid-cols-2 sm:grid-cols-12 gap-3 items-end">
                    <div className="col-span-2 sm:col-span-4">
                      <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                        {t.trainer.exerciseName}
                      </label>
                      <input
                        type="text"
                        value={ex.name}
                        onChange={(e) => updateExerciseField(idx, 'name', e.target.value)}
                        placeholder={copy.exercisePlaceholder}
                        className="w-full px-2.5 py-1.5 text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-slate-700 rounded-md"
                      />
                    </div>
                    <div className="col-span-1 sm:col-span-2">
                      <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                        {t.trainer.sets}
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={20}
                        value={ex.sets}
                        onChange={(e) => updateExerciseField(idx, 'sets', Number(e.target.value) || 1)}
                        className="w-full px-2.5 py-1.5 text-sm font-mono-tabular bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-md"
                      />
                    </div>
                    <div className="col-span-1 sm:col-span-2">
                      <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                        {t.trainer.reps}
                      </label>
                      <input
                        type="text"
                        value={ex.reps}
                        onChange={(e) => updateExerciseField(idx, 'reps', e.target.value)}
                        placeholder="8-10"
                        className="w-full px-2.5 py-1.5 text-sm font-mono-tabular bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-slate-700 rounded-md"
                      />
                    </div>
                    <div className="col-span-1 sm:col-span-2">
                      <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                        {t.trainer.loadKg}
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={1000}
                        step="0.5"
                        value={ex.loadKg}
                        onChange={(e) => updateExerciseField(idx, 'loadKg', Number(e.target.value) || 0)}
                        className="w-full px-2.5 py-1.5 text-sm font-mono-tabular bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-md"
                      />
                    </div>
                    <div className="col-span-1 sm:col-span-1">
                      <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                        {t.trainer.restSec}
                      </label>
                      <input
                        type="number"
                        min={10}
                        max={600}
                        value={ex.restSec}
                        onChange={(e) => updateExerciseField(idx, 'restSec', Number(e.target.value) || 60)}
                        className="w-full px-2 py-1.5 text-sm font-mono-tabular bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-md"
                      />
                    </div>
                    <div className="col-span-2 sm:col-span-1 flex justify-end">
                      {exercises.length > 1 && (
                        <button
                          type="button"
                          aria-label={copy.removeExercise(idx + 1)}
                          onClick={() =>
                            setExercises((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="p-2 text-slate-400 hover:text-red-600 dark:hover:text-red-400 rounded-md"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {(ex.videoUrl || (ex.instructions && ex.instructions.length > 0)) && (
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-200/70 dark:border-slate-800">
                      <span>
                        {ex.instructions?.length
                          ? `${ex.instructions.length} ${copy.stepsIncluded}`
                          : copy.libraryLinked}
                      </span>
                      {ex.videoUrl && (
                        <a
                          href={ex.videoUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-emerald-700 dark:text-emerald-400 hover:text-emerald-800 dark:hover:text-emerald-300 font-medium flex items-center gap-1"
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
            <p role="alert" className="text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 p-3 rounded-lg">
              {formError}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <p className="text-[11px] text-slate-500 dark:text-slate-400">{sessionText.hint}</p>
            <div className="flex flex-wrap items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700"
              >
                {t.common.cancel}
              </button>
              <button
                type="button"
                data-testid="save-training-btn"
                disabled={saving}
                onClick={handleSaveTrainingSession}
                className="px-4 py-2 text-sm font-semibold text-emerald-900 dark:text-emerald-100 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 border border-emerald-300 dark:border-emerald-700 disabled:opacity-60 rounded-lg flex items-center gap-2 whitespace-nowrap"
              >
                <Save className="w-4 h-4 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                <span>{t.trainer.saveTraining}</span>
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
          </div>
        </form>
      )}

      {/* Personal Saved Training Sessions for current user */}
      {trainingSessions.length > 0 && (
        <SavedTrainingSessionsList
          sessions={trainingSessions}
          locale={locale}
          sectionTitle={sessionText.sectionTitle}
          totalVolumeLabel={sessionText.totalVolumeLabel}
          exercisesCountLabel={sessionText.exercisesCountLabel}
          confirmDeleteLabel={copy.confirmDelete}
          deleteLabel={t.common.delete}
          deleteVerb={copy.deleteVerb}
          onDelete={removeTrainingSession}
        />
      )}

      {/* Workouts List */}
      {filteredWorkouts.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center">
          <p className="text-sm text-slate-500 dark:text-slate-400">{t.common.noData}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredWorkouts.map((w) => (
            <article
              key={w.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">{w.title}</h3>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {w.athleteName} · {w.muscleGroup} ·{' '}
                      <span className="font-mono-tabular">{w.scheduledDate}</span>
                    </p>
                  </div>
                  <span
                    className={`text-xs font-semibold whitespace-nowrap ${
                      w.status === 'completed'
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : w.status === 'in_progress'
                        ? 'text-amber-700 dark:text-amber-400'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {t.status[w.status]}
                  </span>
                </div>

                {w.description && (
                  <p className="mt-2.5 text-xs text-slate-600 dark:text-slate-300">{w.description}</p>
                )}

                <ul className="mt-4 divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-100 dark:border-slate-800">
                  {w.exercises.map((ex) => (
                    <li
                      key={ex.id}
                      className="py-2 flex items-center justify-between gap-3 text-xs"
                    >
                      <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                        {isWarmupExercise(ex) && (
                          <span className="text-amber-700 dark:text-amber-400 mr-1.5">Warm-up ·</span>
                        )}
                        {ex.name}
                      </span>
                      <span className="font-mono-tabular text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {ex.sets} × {ex.reps} @ {ex.loadKg} kg · {ex.restSec}s
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => handleSaveWorkoutAsTemplate(w)}
                  aria-label={`${w.title} ${tplText.saveAsTemplate}`}
                  className="px-3 py-1.5 text-xs font-medium text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 rounded-lg flex items-center gap-1.5 whitespace-nowrap"
                >
                  <BookmarkPlus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{tplText.saveAsTemplate}</span>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => startEdit(w)}
                    className="px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg flex items-center gap-1.5"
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
                      {copy.confirmDelete}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(w.id)}
                      aria-label={`${w.title} ${copy.deleteVerb}`}
                      className="px-3 py-1.5 text-xs font-medium text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 rounded-lg flex items-center gap-1.5"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t.common.delete}</span>
                    </button>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};

interface SavedTrainingSessionsListProps {
  sessions: TrainingSession[];
  locale: string;
  sectionTitle: string;
  totalVolumeLabel: string;
  exercisesCountLabel: string;
  confirmDeleteLabel: string;
  deleteLabel: string;
  deleteVerb: string;
  onDelete: (sessionId: string) => Promise<void>;
}

const SavedTrainingSessionsList: React.FC<SavedTrainingSessionsListProps> = ({
  sessions,
  locale,
  sectionTitle,
  totalVolumeLabel,
  exercisesCountLabel,
  confirmDeleteLabel,
  deleteLabel,
  deleteVerb,
  onDelete,
}) => {
  const [confirmId, setConfirmId] = useState<string | null>(null);

  return (
    <section
      data-testid="saved-training-sessions"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Dumbbell className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {sectionTitle} ({sessions.length})
          </h3>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {sessions.map((s) => (
          <article
            key={s.id}
            data-testid={`saved-session-${s.id}`}
            className="p-4 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-xl flex flex-col justify-between gap-3"
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {s.title}
                  </h4>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {s.muscleGroup} · <span className="font-mono-tabular">{s.sessionDate}</span>
                  </p>
                </div>
                <span className="text-xs font-mono-tabular font-semibold text-emerald-700 dark:text-emerald-400 whitespace-nowrap shrink-0">
                  {s.totalVolumeKg.toLocaleString(locale)} kg
                </span>
              </div>

              {s.notes && (
                <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">{s.notes}</p>
              )}

              <ul className="mt-3 divide-y divide-slate-200/80 dark:divide-slate-800 border-t border-slate-200/80 dark:border-slate-800">
                {s.exercises.map((ex) => (
                  <li
                    key={ex.id}
                    className="py-1.5 flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                      {ex.name}
                    </span>
                    <span className="font-mono-tabular text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
                      {ex.sets} × {ex.reps} @ {ex.loadKg} kg
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="pt-2.5 border-t border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
              <span>
                {s.exercises.length} {exercisesCountLabel} · {totalVolumeLabel}:{' '}
                <strong className="font-mono-tabular text-slate-800 dark:text-slate-200">
                  {s.totalVolumeKg.toLocaleString(locale)} kg
                </strong>
              </span>
              {confirmId === s.id ? (
                <button
                  type="button"
                  onClick={() => {
                    onDelete(s.id);
                    setConfirmId(null);
                  }}
                  className="px-2.5 py-1 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-md"
                >
                  {confirmDeleteLabel}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmId(s.id)}
                  aria-label={`${s.title} ${deleteVerb}`}
                  className="px-2 py-1 text-xs font-medium text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 rounded-md inline-flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{deleteLabel}</span>
                </button>
              )}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
};

const AthleteSessionBuilder: React.FC = () => {
  const {
    language,
    t,
    trainingSessions,
    exerciseLibrary,
    pendingLibraryExercise,
    setPendingLibraryExercise,
    saveTrainingSession,
    removeTrainingSession,
  } = useApp();

  const warmupText = t.trainer.warmup;
  const sessionText = t.trainer.trainingSession;
  const copy = BUILDER_EXTRA_COPY[language];
  const locale = getIntlLocale(language);

  const [showBuilder, setShowBuilder] = useState(false);
  const [title, setTitle] = useState('');
  const [muscleGroup, setMuscleGroup] = useState(language === 'de' ? 'Ganzkörper' : language === 'pt' ? 'Corpo Inteiro' : 'Full Body');
  const [sessionDate, setSessionDate] = useState(getLocalIsoDate());
  const [notes, setNotes] = useState('');
  const [exercises, setExercises] = useState<WorkoutExercise[]>([emptyExercise(0)]);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [statusFeedback, setStatusFeedback] = useState<string | null>(null);

  const [showLibraryPicker, setShowLibraryPicker] = useState(false);
  const [libQuery, setLibQuery] = useState('');
  const [libMuscle, setLibMuscle] = useState('all');

  const [showWarmupGenerator, setShowWarmupGenerator] = useState(false);
  const [warmupFocusOverride, setWarmupFocusOverride] = useState<WarmupFocusKey | null>(null);
  const [warmupFeedback, setWarmupFeedback] = useState<string | null>(null);

  const activeWarmupFocus = useMemo(
    () => warmupFocusOverride ?? resolveWarmupFocus(muscleGroup),
    [warmupFocusOverride, muscleGroup]
  );

  const warmupPreview = useMemo(
    () => generateWarmupExercises(activeWarmupFocus, language),
    [activeWarmupFocus, language]
  );

  const pickerResults = useMemo(
    () =>
      filterExerciseLibrary(exerciseLibrary, {
        query: libQuery,
        muscleGroup: libMuscle,
      }),
    [exerciseLibrary, libQuery, libMuscle]
  );

  useEffect(() => {
    if (!pendingLibraryExercise) return;
    const prefilled = libraryExerciseToWorkoutExercise(pendingLibraryExercise, 0);
    setTitle(`${pendingLibraryExercise.muscleGroup} ${copy.focusSuffix}`);
    setMuscleGroup(pendingLibraryExercise.muscleGroup);
    setSessionDate(getLocalIsoDate());
    setNotes(pendingLibraryExercise.description);
    setExercises([prefilled]);
    setFormError(null);
    setShowBuilder(true);
    setPendingLibraryExercise(null);
  }, [pendingLibraryExercise, setPendingLibraryExercise, copy.focusSuffix]);

  const openFreshBuilder = () => {
    setTitle('');
    setMuscleGroup(language === 'de' ? 'Oberkörper' : language === 'pt' ? 'Superiores' : 'Upper Body');
    setSessionDate(getLocalIsoDate());
    setNotes('');
    setExercises([emptyExercise(0)]);
    setFormError(null);
    setWarmupFocusOverride(null);
    setWarmupFeedback(null);
    setShowWarmupGenerator(false);
    setShowBuilder(true);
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

  const handleAddWarmupToStart = () => {
    const { exercises: generated } = generateWarmupExercises(activeWarmupFocus, language);
    const nonEmptyCount = exercises.filter((ex) => ex.name.trim().length > 0).length;
    const merged = prependWarmupToExercises(exercises, generated);
    if (merged.length === nonEmptyCount) {
      setWarmupFeedback(warmupText.alreadyAddedToast);
      return;
    }
    setExercises(merged);
    setFormError(null);
    setWarmupFeedback(warmupText.addedToast);
  };

  const estimatedSessionVolume = useMemo(
    () => computeTrainingSessionVolume(exercises),
    [exercises]
  );

  const handleSaveTraining = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const validationError = validateTrainingSessionPayload(
      {
        title,
        muscleGroup,
        sessionDate,
        notes,
        exercises,
      },
      language
    );

    if (validationError) {
      setFormError(validationError);
      return;
    }

    setSaving(true);
    try {
      const saved = await saveTrainingSession({
        title: title.trim(),
        muscleGroup: muscleGroup.trim(),
        sessionDate,
        notes: notes.trim() || undefined,
        exercises,
      });
      setShowBuilder(false);
      const nextMsg = saved ? `${sessionText.savedToast} (${saved.title})` : sessionText.savedToast;
      setStatusFeedback(nextMsg);
      setTimeout(() => {
        setStatusFeedback((curr) => (curr === nextMsg ? null : curr));
      }, 4500);
    } catch (err: unknown) {
      setFormError(formatFirestoreErrorMessage(err, language, copy.saveError));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {sessionText.newSessionBtn}
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {sessionText.hint}
            </p>
          </div>
          <button
            type="button"
            data-testid="new-training-session-btn"
            onClick={() => (showBuilder ? setShowBuilder(false) : openFreshBuilder())}
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-lg transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
          >
            {showBuilder ? (
              <>
                <X className="w-4 h-4" aria-hidden="true" />
                <span>{sessionText.hideBuilderBtn}</span>
              </>
            ) : (
              <>
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>{sessionText.newSessionBtn}</span>
              </>
            )}
          </button>
        </div>

        {statusFeedback && (
          <div
            role="status"
            className="flex items-center justify-between gap-3 px-4 py-2.5 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-lg text-xs font-medium text-emerald-900 dark:text-emerald-200"
          >
            <span>{statusFeedback}</span>
            <button
              type="button"
              onClick={() => setStatusFeedback(null)}
              aria-label={t.common.close}
              className="text-emerald-700 dark:text-emerald-300 hover:text-emerald-900 dark:hover:text-emerald-100"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {showBuilder && (
          <form
            onSubmit={handleSaveTraining}
            noValidate
            className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <label
                  htmlFor="w-title"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  {t.trainer.workoutTitle}
                </label>
                <input
                  id="w-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={copy.titlePlaceholder}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                />
              </div>

              <div>
                <label
                  htmlFor="w-date"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  {t.trainer.scheduledDate}
                </label>
                <input
                  id="w-date"
                  type="date"
                  value={sessionDate}
                  onChange={(e) => setSessionDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono-tabular bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label
                  htmlFor="w-muscle"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  {t.trainer.muscleGroup}
                </label>
                <input
                  id="w-muscle"
                  type="text"
                  value={muscleGroup}
                  onChange={(e) => setMuscleGroup(e.target.value)}
                  placeholder={copy.musclePlaceholder}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                />
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="w-desc"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  {t.trainer.notes}
                </label>
                <input
                  id="w-desc"
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={copy.descPlaceholder}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                />
              </div>
            </div>

            <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {t.trainer.exercises} ({exercises.length})
                </h4>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    aria-expanded={showWarmupGenerator}
                    onClick={() => {
                      setShowWarmupGenerator((prev) => !prev);
                      setWarmupFeedback(null);
                    }}
                    className="px-3 py-1.5 text-xs font-medium bg-amber-50 dark:bg-amber-950/50 hover:bg-amber-100 dark:hover:bg-amber-900/50 text-amber-900 dark:text-amber-200 border border-amber-200 dark:border-amber-800 rounded-lg flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Flame className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                    <span>
                      {showWarmupGenerator ? warmupText.hideButtonLabel : warmupText.buttonLabel}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowLibraryPicker((prev) => !prev)}
                    className="px-3 py-1.5 text-xs font-medium bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 rounded-lg flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      {showLibraryPicker ? t.library.hideLibraryPicker : t.library.pickFromLibrary}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setExercises((prev) => [...prev, emptyExercise(prev.length)])}
                    className="px-3 py-1.5 text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 rounded-lg flex items-center gap-1 whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t.trainer.addExercise}</span>
                  </button>
                </div>
              </div>

              {showWarmupGenerator && (
                <div className="p-4 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-xl space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-end gap-2.5">
                    <div className="flex-1 min-w-0">
                      <label
                        htmlFor="athlete-warmup-focus-select"
                        className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1"
                      >
                        {warmupText.focusLabel}
                      </label>
                      <select
                        id="athlete-warmup-focus-select"
                        value={activeWarmupFocus}
                        onChange={(e) => {
                          setWarmupFocusOverride(e.target.value as WarmupFocusKey);
                          setWarmupFeedback(null);
                        }}
                        className="w-full px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:border-emerald-600"
                      >
                        {WARMUP_FOCUS_KEYS.map((key) => (
                          <option key={key} value={key}>
                            {warmupText.focuses[key]}
                          </option>
                        ))}
                      </select>
                    </div>
                    <button
                      type="button"
                      onClick={handleAddWarmupToStart}
                      className="px-4 py-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
                    >
                      <Flame className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{warmupText.addToStartBtn}</span>
                    </button>
                  </div>

                  <div className="divide-y divide-slate-200 dark:divide-slate-800 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg">
                    {warmupPreview.exercises.map((wu, idx) => (
                      <div key={wu.libraryExerciseId ?? wu.id} className="px-3 py-2 flex items-center justify-between gap-3">
                        <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                          {idx + 1}. {wu.name}
                        </p>
                        <span className="text-[11px] font-mono-tabular text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
                          {wu.sets} × {wu.reps}
                        </span>
                      </div>
                    ))}
                  </div>

                  {warmupFeedback && (
                    <p role="status" className="text-xs font-medium text-emerald-800 dark:text-emerald-300">
                      {warmupFeedback}
                    </p>
                  )}
                </div>
              )}

              {showLibraryPicker && (
                <div className="p-4 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-xl space-y-3">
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
                        className="w-full pl-8 pr-3 py-1.5 text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-slate-700 rounded-lg"
                      />
                    </div>
                    <select
                      value={libMuscle}
                      onChange={(e) => setLibMuscle(e.target.value)}
                      className="px-3 py-1.5 text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-lg"
                    >
                      <option value="all">{t.library.allMuscles}</option>
                      {EXERCISE_MUSCLE_GROUPS.map((mg) => (
                        <option key={mg} value={mg}>
                          {mg}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="max-h-52 overflow-y-auto divide-y divide-slate-200 dark:divide-slate-800 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg">
                    {pickerResults.slice(0, 12).map((item) => (
                      <div
                        key={item.id}
                        className="px-3 py-2 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/60"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {item.name}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {item.muscleGroup} · {item.equipment} · {item.defaultSets} × {item.defaultReps}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => appendLibraryExercise(item)}
                          className="px-2.5 py-1 text-[11px] font-semibold bg-slate-900 dark:bg-emerald-600 hover:bg-slate-800 dark:hover:bg-emerald-500 text-white rounded-md whitespace-nowrap shrink-0"
                        >
                          {copy.takeOver}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-3">
                {exercises.map((ex, idx) => (
                  <div
                    key={ex.id}
                    className="p-4 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-lg space-y-2"
                  >
                    <div className="grid grid-cols-2 sm:grid-cols-12 gap-3 items-end">
                      <div className="col-span-2 sm:col-span-4">
                        <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                          {t.trainer.exerciseName}
                        </label>
                        <input
                          type="text"
                          value={ex.name}
                          onChange={(e) => updateExerciseField(idx, 'name', e.target.value)}
                          placeholder={copy.exercisePlaceholder}
                          className="w-full px-2.5 py-1.5 text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-slate-700 rounded-md"
                        />
                      </div>
                      <div className="col-span-1 sm:col-span-2">
                        <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                          {t.trainer.sets}
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={20}
                          value={ex.sets}
                          onChange={(e) =>
                            updateExerciseField(idx, 'sets', Number(e.target.value) || 1)
                          }
                          className="w-full px-2.5 py-1.5 text-sm font-mono-tabular bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-md"
                        />
                      </div>
                      <div className="col-span-1 sm:col-span-2">
                        <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                          {t.trainer.reps}
                        </label>
                        <input
                          type="text"
                          value={ex.reps}
                          onChange={(e) => updateExerciseField(idx, 'reps', e.target.value)}
                          placeholder="8-10"
                          className="w-full px-2.5 py-1.5 text-sm font-mono-tabular bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-slate-700 rounded-md"
                        />
                      </div>
                      <div className="col-span-1 sm:col-span-2">
                        <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                          {t.trainer.loadKg}
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={1000}
                          step="0.5"
                          value={ex.loadKg}
                          onChange={(e) =>
                            updateExerciseField(idx, 'loadKg', Number(e.target.value) || 0)
                          }
                          className="w-full px-2.5 py-1.5 text-sm font-mono-tabular bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-md"
                        />
                      </div>
                      <div className="col-span-1 sm:col-span-1">
                        <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                          {t.trainer.restSec}
                        </label>
                        <input
                          type="number"
                          min={10}
                          max={600}
                          value={ex.restSec}
                          onChange={(e) =>
                            updateExerciseField(idx, 'restSec', Number(e.target.value) || 60)
                          }
                          className="w-full px-2 py-1.5 text-sm font-mono-tabular bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-md"
                        />
                      </div>
                      <div className="col-span-2 sm:col-span-1 flex justify-end">
                        {exercises.length > 1 && (
                          <button
                            type="button"
                            aria-label={copy.removeExercise(idx + 1)}
                            onClick={() =>
                              setExercises((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="p-2 text-slate-400 hover:text-red-600 dark:hover:text-red-400 rounded-md"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {formError && (
              <p
                role="alert"
                className="text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 p-3 rounded-lg"
              >
                {formError}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {sessionText.totalVolumeLabel}:{' '}
                <strong className="font-mono-tabular text-slate-900 dark:text-slate-100">
                  {estimatedSessionVolume.toLocaleString(locale)} kg
                </strong>
              </p>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowBuilder(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700"
                >
                  {t.common.cancel}
                </button>
                <button
                  type="submit"
                  data-testid="save-training-btn"
                  disabled={saving}
                  className="px-5 py-2 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 rounded-lg inline-flex items-center gap-2 whitespace-nowrap"
                >
                  <Save className="w-4 h-4" aria-hidden="true" />
                  <span>{t.trainer.saveTraining}</span>
                </button>
              </div>
            </div>
          </form>
        )}
      </section>

      {trainingSessions.length > 0 && (
        <SavedTrainingSessionsList
          sessions={trainingSessions}
          locale={locale}
          sectionTitle={sessionText.sectionTitle}
          totalVolumeLabel={sessionText.totalVolumeLabel}
          exercisesCountLabel={sessionText.exercisesCountLabel}
          confirmDeleteLabel={copy.confirmDelete}
          deleteLabel={t.common.delete}
          deleteVerb={copy.deleteVerb}
          onDelete={removeTrainingSession}
        />
      )}
    </div>
  );
};

export const WorkoutBuilder: React.FC = () => {
  const { profile } = useApp();
  if (profile?.role === 'athlete') {
    return (
      <div className="space-y-6">
        <AthleteSessionBuilder />
        <AthleteDashboard focusWorkoutsOnly />
      </div>
    );
  }
  return <TrainerWorkoutManager />;
};
