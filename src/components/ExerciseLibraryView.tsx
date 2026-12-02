import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Plus,
  Search,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatFirestoreErrorMessage } from '../utils/firestoreErrors';
import {
  EXERCISE_EQUIPMENT_OPTIONS,
  EXERCISE_MUSCLE_GROUPS,
} from '../data/exerciseLibrary';
import type { AppLanguage, ExerciseDifficulty, LibraryExercise } from '../types/fitness';
import {
  filterExerciseLibrary,
  libraryExerciseToWorkoutExercise,
} from '../utils/analytics';
import { isValidHttpsUrl } from '../utils/validators';

const LIB_EXTRA_COPY: Record<
  AppLanguage,
  {
    nameErr: string;
    descErr: string;
    stepsErr: string;
    urlErr: string;
    saveErr: string;
    assignErr: string;
    equipmentLabel: string;
    difficultyLabel: string;
    defaultSetsLabel: string;
    defaultRepsLabel: string;
    restSecLabel: string;
    descLabel: string;
    descPlaceholder: string;
    videoLabel: string;
    videoHint: string;
    exercisesUnit: string;
    customBadge: string;
    restLabel: string;
    deleteVerb: string;
  }
> = {
  de: {
    nameErr: 'Bitte geben Sie einen Übungsnamen (mind. 2 Zeichen) ein.',
    descErr: 'Bitte beschreiben Sie die Übung (mind. 5 Zeichen).',
    stepsErr: 'Bitte geben Sie mindestens einen Ausführungsschritt ein.',
    urlErr: 'Die Video-URL muss mit https:// beginnen.',
    saveErr: 'Fehler beim Speichern.',
    assignErr: 'Fehler beim Hinzufügen.',
    equipmentLabel: 'Gerät / Equipment',
    difficultyLabel: 'Schwierigkeit',
    defaultSetsLabel: 'Standard-Sätze',
    defaultRepsLabel: 'Standard-Wdh.',
    restSecLabel: 'Pause (Sek.)',
    descLabel: 'Beschreibung & Zielmuskulatur',
    descPlaceholder: 'Kurze Beschreibung der Übungsfunktion und muskulären Schwerpunkte…',
    videoLabel: 'Video-Link (https://…, optional)',
    videoHint: 'Ohne eigenen Link wird automatisch ein kuratierter Technik-Videolink verknüpft.',
    exercisesUnit: 'Übungen',
    customBadge: 'Eigene Übung',
    restLabel: 'Pause',
    deleteVerb: 'löschen',
  },
  en: {
    nameErr: 'Please enter an exercise name (at least 2 characters).',
    descErr: 'Please describe the exercise (at least 5 characters).',
    stepsErr: 'Please enter at least one execution step.',
    urlErr: 'The video URL must start with https://.',
    saveErr: 'Error saving exercise.',
    assignErr: 'Error adding exercise.',
    equipmentLabel: 'Equipment',
    difficultyLabel: 'Difficulty',
    defaultSetsLabel: 'Default Sets',
    defaultRepsLabel: 'Default Reps',
    restSecLabel: 'Rest (sec)',
    descLabel: 'Description & Target Muscles',
    descPlaceholder: 'Brief description of exercise mechanics and target muscles…',
    videoLabel: 'Video Link (https://…, optional)',
    videoHint: 'Without a custom link, a curated technique video link will be attached automatically.',
    exercisesUnit: 'exercises',
    customBadge: 'Custom exercise',
    restLabel: 'Rest',
    deleteVerb: 'delete',
  },
  pt: {
    nameErr: 'Informe o nome do exercício (mínimo de 2 caracteres).',
    descErr: 'Descreva o exercício (mínimo de 5 caracteres).',
    stepsErr: 'Informe pelo menos um passo de execução.',
    urlErr: 'A URL do vídeo deve começar com https://.',
    saveErr: 'Erro ao salvar.',
    assignErr: 'Erro ao adicionar.',
    equipmentLabel: 'Equipamento',
    difficultyLabel: 'Dificuldade',
    defaultSetsLabel: 'Séries Padrão',
    defaultRepsLabel: 'Reps Padrão',
    restSecLabel: 'Descanso (seg)',
    descLabel: 'Descrição e Músculos-Alvo',
    descPlaceholder: 'Breve descrição da execução e foco muscular…',
    videoLabel: 'Link de Vídeo (https://…, opcional)',
    videoHint: 'Sem link próprio, um vídeo técnico curado será vinculado automaticamente.',
    exercisesUnit: 'exercícios',
    customBadge: 'Exercício próprio',
    restLabel: 'Descanso',
    deleteVerb: 'excluir',
  },
};

export const ExerciseLibraryView: React.FC = () => {
  const {
    profile,
    language,
    t,
    exerciseLibrary,
    workouts,
    createOrUpdateWorkout,
    sendLibraryExerciseToWorkoutBuilder,
    addCustomExercise,
    removeCustomExercise,
  } = useApp();

  const copy = LIB_EXTRA_COPY[language];

  const [query, setQuery] = useState('');
  const [muscleGroup, setMuscleGroup] = useState('all');
  const [equipment, setEquipment] = useState('all');
  const [difficulty, setDifficulty] = useState('all');
  const [expandedId, setExpandedId] = useState<string | null>(
    exerciseLibrary[0]?.id ?? null
  );

  // Add to existing workout state
  const [assigningExercise, setAssigningExercise] = useState<LibraryExercise | null>(null);
  const [selectedWorkoutId, setSelectedWorkoutId] = useState('');
  const [assignSuccess, setAssignSuccess] = useState<string | null>(null);
  const [assignError, setAssignError] = useState<string | null>(null);
  const [assigning, setAssigning] = useState(false);

  // Custom exercise modal/panel state (Trainers & Admins)
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customMuscle, setCustomMuscle] = useState<string>(EXERCISE_MUSCLE_GROUPS[0]);
  const [customEquipment, setCustomEquipment] = useState<string>(EXERCISE_EQUIPMENT_OPTIONS[0]);
  const [customDifficulty, setCustomDifficulty] = useState<ExerciseDifficulty>('Fortgeschritten');
  const [customDescription, setCustomDescription] = useState('');
  const [customSteps, setCustomSteps] = useState('');
  const [customVideoUrl, setCustomVideoUrl] = useState('');
  const [customSets, setCustomSets] = useState(3);
  const [customReps, setCustomReps] = useState('10');
  const [customRestSec, setCustomRestSec] = useState(90);
  const [customError, setCustomError] = useState<string | null>(null);
  const [customSaving, setCustomSaving] = useState(false);

  const isTrainerOrAdmin = profile?.role === 'trainer' || profile?.role === 'admin';

  const editableWorkouts = useMemo(
    () => workouts.filter((w) => w.status !== 'completed'),
    [workouts]
  );

  const filtered = useMemo(
    () =>
      filterExerciseLibrary(exerciseLibrary, {
        query,
        muscleGroup,
        equipment,
        difficulty,
      }),
    [exerciseLibrary, query, muscleGroup, equipment, difficulty]
  );

  const openAssignPanel = (exercise: LibraryExercise) => {
    setAssigningExercise(exercise);
    setSelectedWorkoutId(editableWorkouts[0]?.id ?? '');
    setAssignError(null);
  };

  const handleAppendToExistingWorkout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assigningExercise || !selectedWorkoutId) return;
    const target = workouts.find((w) => w.id === selectedWorkoutId);
    if (!target) return;

    setAssigning(true);
    setAssignError(null);
    try {
      const converted = libraryExerciseToWorkoutExercise(
        assigningExercise,
        target.exercises.length
      );
      await createOrUpdateWorkout({
        id: target.id,
        athleteId: target.athleteId,
        athleteName: target.athleteName,
        title: target.title,
        description: target.description,
        muscleGroup: target.muscleGroup,
        scheduledDate: target.scheduledDate,
        status: target.status,
        exercises: [...target.exercises, converted],
      });
      setAssignSuccess(
        `„${assigningExercise.name}“ → „${target.title}“ (${target.athleteName})`
      );
      setAssigningExercise(null);
    } catch (err: unknown) {
      setAssignError(formatFirestoreErrorMessage(err, language, copy.assignErr));
    } finally {
      setAssigning(false);
    }
  };

  const handleCreateCustom = async (e: React.FormEvent) => {
    e.preventDefault();
    setCustomError(null);
    if (customName.trim().length < 2) {
      setCustomError(copy.nameErr);
      return;
    }
    if (customDescription.trim().length < 5) {
      setCustomError(copy.descErr);
      return;
    }
    const steps = customSteps
      .split('\n')
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
    if (steps.length === 0) {
      setCustomError(copy.stepsErr);
      return;
    }
    if (customVideoUrl.trim() && !isValidHttpsUrl(customVideoUrl)) {
      setCustomError(copy.urlErr);
      return;
    }

    setCustomSaving(true);
    try {
      const videoUrl =
        customVideoUrl.trim() ||
        `https://www.youtube.com/results?search_query=${encodeURIComponent(
          `${customName.trim()} Technik Ausführung Tutorial`
        )}`;
      await addCustomExercise({
        name: customName.trim(),
        muscleGroup: customMuscle,
        equipment: customEquipment,
        difficulty: customDifficulty,
        description: customDescription.trim(),
        instructions: steps,
        videoUrl,
        defaultSets: customSets,
        defaultReps: customReps.trim() || '10',
        defaultRestSec: customRestSec,
      });
      setShowCustomForm(false);
      setCustomName('');
      setCustomDescription('');
      setCustomSteps('');
      setCustomVideoUrl('');
    } catch (err: unknown) {
      setCustomError(formatFirestoreErrorMessage(err, language, copy.saveErr));
    } finally {
      setCustomSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            {t.library.title}
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{t.library.subtitle}</p>
        </div>

        {isTrainerOrAdmin && (
          <button
            type="button"
            onClick={() => setShowCustomForm((prev) => !prev)}
            className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-lg transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>{t.library.createCustomBtn}</span>
          </button>
        )}
      </div>

      {assignSuccess && (
        <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-xl px-4 py-3 flex items-center justify-between gap-3 text-xs text-emerald-900 dark:text-emerald-200">
          <span className="flex items-center gap-2 font-medium">
            <Check className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" aria-hidden="true" />
            <span>{assignSuccess}</span>
          </span>
          <button
            type="button"
            onClick={() => setAssignSuccess(null)}
            aria-label={t.common.close}
            className="text-emerald-700 dark:text-emerald-300 hover:text-emerald-950 dark:hover:text-emerald-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Custom Exercise Creation Form */}
      {showCustomForm && isTrainerOrAdmin && (
        <form
          onSubmit={handleCreateCustom}
          noValidate
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {t.library.createCustomTitle}
            </h3>
            <button
              type="button"
              onClick={() => setShowCustomForm(false)}
              aria-label={t.common.cancel}
              className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="lib-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                {t.trainer.exerciseName}
              </label>
              <input
                id="lib-name"
                type="text"
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder="z. B. T-Bar Rudern mit Bruststütze"
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-slate-700 rounded-lg"
              />
            </div>

            <div>
              <label htmlFor="lib-muscle" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                {t.trainer.muscleGroup}
              </label>
              <select
                id="lib-muscle"
                value={customMuscle}
                onChange={(e) => setCustomMuscle(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                {EXERCISE_MUSCLE_GROUPS.map((mg) => (
                  <option key={mg} value={mg}>
                    {mg}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="lib-equip" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                {copy.equipmentLabel}
              </label>
              <select
                id="lib-equip"
                value={customEquipment}
                onChange={(e) => setCustomEquipment(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                {EXERCISE_EQUIPMENT_OPTIONS.map((eq) => (
                  <option key={eq} value={eq}>
                    {eq}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div>
              <label htmlFor="lib-diff" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                {copy.difficultyLabel}
              </label>
              <select
                id="lib-diff"
                value={customDifficulty}
                onChange={(e) => setCustomDifficulty(e.target.value as ExerciseDifficulty)}
                className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                <option value="Anfänger">Anfänger</option>
                <option value="Fortgeschritten">Fortgeschritten</option>
                <option value="Profi">Profi</option>
              </select>
            </div>
            <div>
              <label htmlFor="lib-sets" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                {copy.defaultSetsLabel}
              </label>
              <input
                id="lib-sets"
                type="number"
                min={1}
                max={20}
                value={customSets}
                onChange={(e) => setCustomSets(Number(e.target.value) || 3)}
                className="w-full px-3 py-2 text-sm font-mono-tabular bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-lg"
              />
            </div>
            <div>
              <label htmlFor="lib-reps" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                {copy.defaultRepsLabel}
              </label>
              <input
                id="lib-reps"
                type="text"
                value={customReps}
                onChange={(e) => setCustomReps(e.target.value)}
                placeholder="8-12"
                className="w-full px-3 py-2 text-sm font-mono-tabular bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-slate-700 rounded-lg"
              />
            </div>
            <div>
              <label htmlFor="lib-rest" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                {copy.restSecLabel}
              </label>
              <input
                id="lib-rest"
                type="number"
                min={10}
                max={600}
                value={customRestSec}
                onChange={(e) => setCustomRestSec(Number(e.target.value) || 90)}
                className="w-full px-3 py-2 text-sm font-mono-tabular bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-lg"
              />
            </div>
          </div>

          <div>
            <label htmlFor="lib-desc" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              {copy.descLabel}
            </label>
            <textarea
              id="lib-desc"
              rows={2}
              value={customDescription}
              onChange={(e) => setCustomDescription(e.target.value)}
              placeholder={copy.descPlaceholder}
              className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-slate-700 rounded-lg"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="lib-steps" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                {t.library.instructions} ({t.library.customStepsHint})
              </label>
              <textarea
                id="lib-steps"
                rows={3}
                value={customSteps}
                onChange={(e) => setCustomSteps(e.target.value)}
                placeholder={
                  'Ausgangsposition stabil einnehmen.\nGewicht kontrolliert führen.\nEndpunkt kurz halten.'
                }
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-slate-700 rounded-lg"
              />
            </div>
            <div>
              <label htmlFor="lib-video" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                {copy.videoLabel}
              </label>
              <input
                id="lib-video"
                type="url"
                value={customVideoUrl}
                onChange={(e) => setCustomVideoUrl(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=..."
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-slate-700 rounded-lg"
              />
              <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">{copy.videoHint}</p>
            </div>
          </div>

          {customError && (
            <p role="alert" className="text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 p-3 rounded-lg">
              {customError}
            </p>
          )}

          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setShowCustomForm(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              disabled={customSaving}
              className="px-5 py-2 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 rounded-lg"
            >
              {t.common.save}
            </button>
          </div>
        </form>
      )}

      {/* Search & Filter Toolbar */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-center">
        <div className="lg:col-span-5 relative">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="text"
            aria-label={t.common.search}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.library.searchPlaceholder}
            className="w-full pl-9 pr-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
          />
        </div>

        <div className="lg:col-span-3">
          <select
            aria-label={t.trainer.muscleGroup}
            value={muscleGroup}
            onChange={(e) => setMuscleGroup(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
          >
            <option value="all">{t.library.allMuscles}</option>
            {EXERCISE_MUSCLE_GROUPS.map((mg) => (
              <option key={mg} value={mg}>
                {mg}
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-2">
          <select
            aria-label="Equipment"
            value={equipment}
            onChange={(e) => setEquipment(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
          >
            <option value="all">{t.library.allEquipment}</option>
            {EXERCISE_EQUIPMENT_OPTIONS.map((eq) => (
              <option key={eq} value={eq}>
                {eq}
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-2">
          <select
            aria-label="Schwierigkeitsgrad"
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
          >
            <option value="all">{t.library.allLevels}</option>
            <option value="Anfänger">Anfänger</option>
            <option value="Fortgeschritten">Fortgeschritten</option>
            <option value="Profi">Profi</option>
          </select>
        </div>
      </section>

      {/* Inline Assign Modal Panel when trainer clicks "Zu Training hinzufügen" */}
      {assigningExercise && isTrainerOrAdmin && (
        <form
          onSubmit={handleAppendToExistingWorkout}
          className="bg-slate-900 dark:bg-slate-800 dark:border dark:border-slate-700 text-white rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
        >
          <div className="space-y-1">
            <p className="text-xs text-emerald-400 font-semibold uppercase tracking-wide">
              {t.library.addToWorkout}
            </p>
            <p className="text-base font-bold">{assigningExercise.name}</p>
            <p className="text-xs text-slate-300 font-mono-tabular">
              {assigningExercise.defaultSets} × {assigningExercise.defaultReps} · {copy.restLabel}{' '}
              {assigningExercise.defaultRestSec}s
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {editableWorkouts.length > 0 && (
              <>
                <select
                  aria-label={t.library.addToExistingWorkout}
                  value={selectedWorkoutId}
                  onChange={(e) => setSelectedWorkoutId(e.target.value)}
                  className="px-3 py-2 text-xs font-medium bg-slate-800 dark:bg-slate-900 text-white border border-slate-700 dark:border-slate-600 rounded-lg"
                >
                  {editableWorkouts.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.title} ({w.athleteName} · {w.scheduledDate})
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  disabled={assigning || !selectedWorkoutId}
                  className="px-4 py-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg whitespace-nowrap"
                >
                  {t.library.addToExistingWorkout}
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => {
                const chosen = assigningExercise;
                setAssigningExercise(null);
                sendLibraryExerciseToWorkoutBuilder(chosen);
              }}
              className="px-4 py-2 text-xs font-semibold bg-white text-slate-900 hover:bg-slate-100 rounded-lg whitespace-nowrap"
            >
              {t.library.newWorkoutWithExercise}
            </button>

            <button
              type="button"
              onClick={() => setAssigningExercise(null)}
              aria-label={t.common.close}
              className="p-2 text-slate-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          {assignError && <p className="text-xs text-red-300">{assignError}</p>}
        </form>
      )}

      {/* Results Count */}
      <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
        <span className="font-mono-tabular">
          {filtered.length} / {exerciseLibrary.length} {copy.exercisesUnit}
        </span>
      </div>

      {/* Exercise Cards */}
      {filtered.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center text-sm text-slate-500 dark:text-slate-400">
          {t.common.noData}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filtered.map((ex) => {
            const isExpanded = expandedId === ex.id;
            return (
              <article
                key={ex.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">{ex.name}</h3>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        {ex.muscleGroup} · {ex.equipment} · {ex.difficulty}
                        {ex.isCustom ? ` · ${copy.customBadge}` : ''}
                      </p>
                    </div>
                    <span className="text-xs font-mono-tabular font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap shrink-0">
                      {ex.defaultSets} × {ex.defaultReps} · {ex.defaultRestSec}s
                    </span>
                  </div>

                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{ex.description}</p>

                  {isExpanded && (
                    <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                      <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                        <BookOpen className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                        <span>{t.library.instructions}</span>
                      </p>
                      <ol className="space-y-1.5 pl-4 list-decimal text-xs text-slate-600 dark:text-slate-300">
                        {ex.instructions.map((step, idx) => (
                          <li key={idx} className="leading-relaxed">
                            {step}
                          </li>
                        ))}
                      </ol>
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setExpandedId(isExpanded ? null : ex.id)}
                      className="text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-slate-100 flex items-center gap-1"
                    >
                      {isExpanded ? (
                        <>
                          <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{t.library.hideTechnique}</span>
                        </>
                      ) : (
                        <>
                          <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{t.library.instructions}</span>
                        </>
                      )}
                    </button>

                    <a
                      href={ex.videoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:text-emerald-800 dark:hover:text-emerald-300 flex items-center gap-1 whitespace-nowrap"
                    >
                      <Video className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t.library.watchVideo}</span>
                      <ExternalLink className="w-3 h-3" aria-hidden="true" />
                    </a>
                  </div>

                  <div className="flex items-center gap-2">
                    {ex.isCustom && (ex.createdBy === profile?.uid || profile?.role === 'admin') && (
                      <button
                        type="button"
                        aria-label={`${ex.name} ${copy.deleteVerb}`}
                        onClick={() => removeCustomExercise(ex.id)}
                        className="p-1.5 text-slate-400 hover:text-red-600 dark:hover:text-red-400 rounded-md"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}

                    {isTrainerOrAdmin && (
                      <button
                        type="button"
                        onClick={() => openAssignPanel(ex)}
                        className="px-3 py-1.5 text-xs font-semibold bg-slate-900 dark:bg-emerald-600 hover:bg-slate-800 dark:hover:bg-emerald-500 text-white rounded-lg flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{t.library.addToWorkout}</span>
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
