import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  CalendarPlus,
  Check,
  Edit3,
  ExternalLink,
  Layers,
  Plus,
  Search,
  Send,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { EXERCISE_MUSCLE_GROUPS } from '../data/exerciseLibrary';
import { formatFirestoreErrorMessage } from '../utils/firestoreErrors';
import type {
  AppLanguage,
  ExerciseDifficulty,
  LibraryExercise,
  WorkoutExercise,
  WorkoutTemplate,
} from '../types/fitness';
import {
  filterExerciseLibrary,
  libraryExerciseToWorkoutExercise,
} from '../utils/analytics';
import { getLocalIsoDate } from '../utils/date';
import {
  filterWorkoutTemplates,
  formatDifficultyLabel,
  summarizeTemplateVolume,
} from '../utils/templates';
import { validateTemplatePayload } from '../utils/validators';

const TEMPLATES_EXTRA_COPY: Record<
  AppLanguage,
  {
    saveError: string;
    selectAthleteError: string;
    invalidDateError: string;
    assignError: string;
    fallbackAthlete: string;
    takeOver: string;
    removeExercise: (n: number) => string;
    confirmDelete: string;
    deleteVerb: string;
  }
> = {
  de: {
    saveError: 'Fehler beim Speichern der Vorlage.',
    selectAthleteError: 'Bitte wählen Sie einen Athleten aus.',
    invalidDateError: 'Bitte wählen Sie ein gültiges Datum.',
    assignError: 'Fehler bei der Zuweisung.',
    fallbackAthlete: 'Athlet',
    takeOver: '+ Übernehmen',
    removeExercise: (n) => `Vorlagen-Übung ${n} entfernen`,
    confirmDelete: 'Löschen bestätigen',
    deleteVerb: 'löschen',
  },
  en: {
    saveError: 'Error saving template.',
    selectAthleteError: 'Please select an athlete.',
    invalidDateError: 'Please choose a valid date.',
    assignError: 'Error assigning template.',
    fallbackAthlete: 'Athlete',
    takeOver: '+ Add',
    removeExercise: (n) => `Remove template exercise ${n}`,
    confirmDelete: 'Confirm delete',
    deleteVerb: 'delete',
  },
  pt: {
    saveError: 'Erro ao salvar modelo.',
    selectAthleteError: 'Selecione um aluno.',
    invalidDateError: 'Escolha uma data válida.',
    assignError: 'Erro ao atribuir modelo.',
    fallbackAthlete: 'Aluno',
    takeOver: '+ Adicionar',
    removeExercise: (n) => `Remover exercício do modelo ${n}`,
    confirmDelete: 'Confirmar exclusão',
    deleteVerb: 'excluir',
  },
};

interface AthleteOption {
  uid: string;
  name: string;
}

interface WorkoutTemplatesPanelProps {
  athleteOptions: AthleteOption[];
  showForm: boolean;
  setShowForm: (open: boolean) => void;
  editingTemplate: WorkoutTemplate | null;
  setEditingTemplate: (tpl: WorkoutTemplate | null) => void;
  searchQuery?: string;
  onSearchQueryChange?: (q: string) => void;
  levelFilter?: string;
  onLevelFilterChange?: (level: string) => void;
  onCustomizeInBuilder: (tpl: WorkoutTemplate) => void;
  onAssignedSuccess: (message: string) => void;
}

const emptyTemplateExercise = (idx: number): WorkoutExercise => ({
  id: `tpl_ex_${Date.now().toString(36)}_${idx}`,
  name: '',
  sets: 3,
  reps: '10',
  loadKg: 20,
  restSec: 90,
  notes: '',
  completed: false,
});

export const WorkoutTemplatesPanel: React.FC<WorkoutTemplatesPanelProps> = ({
  athleteOptions,
  showForm,
  setShowForm,
  editingTemplate,
  setEditingTemplate,
  searchQuery: controlledQuery,
  onSearchQueryChange,
  levelFilter: controlledLevel,
  onLevelFilterChange,
  onCustomizeInBuilder,
  onAssignedSuccess,
}) => {
  const {
    language,
    t,
    workoutTemplates,
    exerciseLibrary,
    createOrUpdateWorkoutTemplate,
    removeWorkoutTemplate,
    assignTemplateToAthlete,
  } = useApp();

  const tplText = t.trainer.templates;
  const copy = TEMPLATES_EXTRA_COPY[language];

  const [internalQuery, setInternalQuery] = useState('');
  const [internalLevelFilter, setInternalLevelFilter] = useState<string>('all');
  const isControlledSearch = controlledQuery !== undefined;
  const query = controlledQuery ?? internalQuery;
  const levelFilter = controlledLevel ?? internalLevelFilter;
  const setQuery = onSearchQueryChange ?? setInternalQuery;
  const setLevelFilter = onLevelFilterChange ?? setInternalLevelFilter;

  // Form state
  const [title, setTitle] = useState('');
  const [muscleGroup, setMuscleGroup] = useState('Ganzkörper');
  const [targetLevel, setTargetLevel] = useState<ExerciseDifficulty>('Fortgeschritten');
  const [estimatedDurationMin, setEstimatedDurationMin] = useState<number>(50);
  const [description, setDescription] = useState('');
  const [exercises, setExercises] = useState<WorkoutExercise[]>([emptyTemplateExercise(0)]);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Library quick picker inside Template Form
  const [showLibraryPicker, setShowLibraryPicker] = useState(false);
  const [libQuery, setLibQuery] = useState('');
  const [libMuscle, setLibMuscle] = useState('all');

  // Quick-assign inline state per template card
  const [assigningId, setAssigningId] = useState<string | null>(null);
  const [assignAthleteId, setAssignAthleteId] = useState<string>(athleteOptions[0]?.uid ?? '');
  const [assignDate, setAssignDate] = useState<string>(getLocalIsoDate());
  const [assigningBusy, setAssigningBusy] = useState(false);
  const [assignError, setAssignError] = useState<string | null>(null);

  // Confirm delete
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  React.useEffect(() => {
    if (athleteOptions.length === 0) {
      if (assignAthleteId) setAssignAthleteId('');
      return;
    }
    if (!assignAthleteId || !athleteOptions.some((a) => a.uid === assignAthleteId)) {
      setAssignAthleteId(athleteOptions[0].uid);
    }
  }, [athleteOptions, assignAthleteId]);

  // Sync editingTemplate prop into local form fields when opened for editing or reset
  React.useEffect(() => {
    if (!showForm) return;
    if (editingTemplate) {
      setTitle(editingTemplate.title);
      setMuscleGroup(editingTemplate.muscleGroup);
      setTargetLevel(editingTemplate.targetLevel ?? 'Fortgeschritten');
      setEstimatedDurationMin(editingTemplate.estimatedDurationMin ?? 50);
      setDescription(editingTemplate.description ?? '');
      setExercises(
        editingTemplate.exercises.length > 0
          ? editingTemplate.exercises.map((e) => ({ ...e }))
          : [emptyTemplateExercise(0)]
      );
      setFormError(null);
    } else {
      setTitle('');
      setMuscleGroup('Oberkörper');
      setTargetLevel('Fortgeschritten');
      setEstimatedDurationMin(50);
      setDescription('');
      setExercises([emptyTemplateExercise(0)]);
      setFormError(null);
      setShowLibraryPicker(true);
    }
  }, [showForm, editingTemplate]);

  const pickerResults = useMemo(
    () =>
      filterExerciseLibrary(exerciseLibrary, {
        query: libQuery,
        muscleGroup: libMuscle,
      }),
    [exerciseLibrary, libQuery, libMuscle]
  );

  const filteredTemplates = useMemo(
    () =>
      filterWorkoutTemplates(workoutTemplates, {
        query,
        level: levelFilter,
      }),
    [workoutTemplates, query, levelFilter]
  );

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

  const handleSaveTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const validationError = validateTemplatePayload(
      {
        title,
        muscleGroup,
        estimatedDurationMin,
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
      await createOrUpdateWorkoutTemplate({
        id: editingTemplate?.id,
        title: title.trim(),
        description: description.trim() || undefined,
        muscleGroup: muscleGroup.trim(),
        targetLevel,
        estimatedDurationMin,
        exercises,
      });
      setShowForm(false);
      setEditingTemplate(null);
    } catch (err: unknown) {
      setFormError(formatFirestoreErrorMessage(err, language, copy.saveError));
    } finally {
      setSaving(false);
    }
  };

  const openQuickAssign = (tpl: WorkoutTemplate) => {
    setAssigningId(tpl.id);
    setAssignAthleteId((prev) => prev || athleteOptions[0]?.uid || '');
    setAssignDate(getLocalIsoDate());
    setAssignError(null);
  };

  const handleQuickAssignSubmit = async (tpl: WorkoutTemplate) => {
    setAssignError(null);
    if (!assignAthleteId) {
      setAssignError(copy.selectAthleteError);
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(assignDate)) {
      setAssignError(copy.invalidDateError);
      return;
    }

    const athleteName =
      athleteOptions.find((a) => a.uid === assignAthleteId)?.name ?? copy.fallbackAthlete;

    setAssigningBusy(true);
    try {
      await assignTemplateToAthlete({
        template: tpl,
        athleteId: assignAthleteId,
        athleteName,
        scheduledDate: assignDate,
      });
      setAssigningId(null);
      onAssignedSuccess(`${tplText.assignSuccess} (${tpl.title} → ${athleteName})`);
    } catch (err: unknown) {
      setAssignError(formatFirestoreErrorMessage(err, language, copy.assignError));
    } finally {
      setAssigningBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Search & Level Filter Bar (when uncontrolled standalone) */}
      {!isControlledSearch && (
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="relative flex-1 max-w-md">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={tplText.searchPlaceholder}
              aria-label={tplText.searchPlaceholder}
              className="w-full pl-9 pr-3 py-2 text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg w-fit overflow-x-auto">
            {(['all', 'Anfänger', 'Fortgeschritten', 'Profi'] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setLevelFilter(lvl)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  levelFilter === lvl
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {lvl === 'all' ? tplText.allLevels : formatDifficultyLabel(lvl, language)}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Create / Edit Template Form */}
      {showForm && (
        <form
          onSubmit={handleSaveTemplate}
          noValidate
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5"
        >
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {editingTemplate ? tplText.editTemplate : tplText.createTemplate}
            </h3>
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                setEditingTemplate(null);
              }}
              aria-label={t.common.cancel}
              className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="tpl-title" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                {t.trainer.workoutTitle}
              </label>
              <input
                id="tpl-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Oberkörper Push · Hypertrophie"
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
              />
            </div>

            <div>
              <label htmlFor="tpl-level" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                {tplText.levelLabel}
              </label>
              <select
                id="tpl-level"
                value={targetLevel}
                onChange={(e) => setTargetLevel(e.target.value as ExerciseDifficulty)}
                className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
              >
                <option value="Anfänger">{formatDifficultyLabel('Anfänger', language)}</option>
                <option value="Fortgeschritten">
                  {formatDifficultyLabel('Fortgeschritten', language)}
                </option>
                <option value="Profi">{formatDifficultyLabel('Profi', language)}</option>
              </select>
            </div>

            <div>
              <label htmlFor="tpl-duration" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                {tplText.durationMin}
              </label>
              <input
                id="tpl-duration"
                type="number"
                min={10}
                max={240}
                value={estimatedDurationMin}
                onChange={(e) => setEstimatedDurationMin(Number(e.target.value) || 45)}
                className="w-full px-3 py-2 text-sm font-mono-tabular bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="tpl-muscle" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                {t.trainer.muscleGroup}
              </label>
              <input
                id="tpl-muscle"
                type="text"
                value={muscleGroup}
                onChange={(e) => setMuscleGroup(e.target.value)}
                placeholder="Brust, Schultern & Trizeps"
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="tpl-desc" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                {t.trainer.description}
              </label>
              <input
                id="tpl-desc"
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Kontrollierte Exzentrik, 1-2 RIR bei den Grundübungen."
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
              />
            </div>
          </div>

          {/* Template Exercises + Library Picker */}
          <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {t.trainer.exercises} ({exercises.length})
              </h4>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowLibraryPicker((prev) => !prev)}
                  className="px-3 py-1.5 text-xs font-medium bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 rounded-lg flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {showLibraryPicker ? t.library.hideLibraryPicker : t.library.pickFromLibrary}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setExercises((prev) => [...prev, emptyTemplateExercise(prev.length)])}
                  className="px-3 py-1.5 text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 rounded-lg flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.trainer.addExercise}</span>
                </button>
              </div>
            </div>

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
                  <div className="grid grid-cols-2 sm:grid-cols-12 gap-3 items-end">
                    <div className="col-span-2 sm:col-span-4">
                      <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                        {t.trainer.exerciseName}
                      </label>
                      <input
                        type="text"
                        value={ex.name}
                        onChange={(e) => updateExerciseField(idx, 'name', e.target.value)}
                        placeholder="Bankdrücken"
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
                </div>
              ))}
            </div>
          </div>

          {formError && (
            <p role="alert" className="text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 p-3 rounded-lg">
              {formError}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                setEditingTemplate(null);
              }}
              className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 rounded-lg flex items-center gap-2 whitespace-nowrap"
            >
              <Check className="w-4 h-4" aria-hidden="true" />
              <span>{t.common.save}</span>
            </button>
          </div>
        </form>
      )}

      {/* Templates Grid */}
      {filteredTemplates.length === 0 ? (
        workoutTemplates.length > 0 ? (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center space-y-3">
            <div className="w-10 h-10 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 mx-auto flex items-center justify-center">
              <Search className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {tplText.noSearchMatchesTitle}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                {tplText.noSearchMatchesDesc}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setLevelFilter('all');
              }}
              className="px-4 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg inline-flex items-center gap-1.5"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{tplText.resetFilters}</span>
            </button>
          </div>
        ) : (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center space-y-3">
            <div className="w-10 h-10 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 mx-auto flex items-center justify-center">
              <Layers className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{tplText.emptyTitle}</p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">{tplText.emptyDesc}</p>
            </div>
            {!showForm && (
              <button
                type="button"
                onClick={() => {
                  setEditingTemplate(null);
                  setShowForm(true);
                }}
                className="px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{tplText.createTemplate}</span>
              </button>
            )}
          </div>
        )
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredTemplates.map((tpl) => {
            const summary = summarizeTemplateVolume(tpl.exercises);
            const isAssigning = assigningId === tpl.id;
            return (
              <article
                key={tpl.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {tpl.title}
                      </h3>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        {tpl.muscleGroup}
                        {tpl.targetLevel ? ` · ${formatDifficultyLabel(tpl.targetLevel, language)}` : ''}
                        {tpl.estimatedDurationMin ? (
                          <>
                            {' · '}
                            <span className="font-mono-tabular">~{tpl.estimatedDurationMin} min</span>
                          </>
                        ) : null}
                      </p>
                    </div>
                    <span className="text-xs font-mono-tabular text-slate-600 dark:text-slate-400 whitespace-nowrap shrink-0">
                      {summary.exerciseCount} {tplText.exercisesCount} · {summary.totalSets} {tplText.setsTotal}
                    </span>
                  </div>

                  {tpl.description && (
                    <p className="mt-2.5 text-xs text-slate-600 dark:text-slate-300">{tpl.description}</p>
                  )}

                  <ul className="mt-4 divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-100 dark:border-slate-800">
                    {tpl.exercises.map((ex) => (
                      <li
                        key={ex.id}
                        className="py-2 flex items-center justify-between gap-3 text-xs"
                      >
                        <span className="font-medium text-slate-800 dark:text-slate-200 truncate">{ex.name}</span>
                        <span className="font-mono-tabular text-slate-500 dark:text-slate-400 whitespace-nowrap">
                          {ex.sets} × {ex.reps} @ {ex.loadKg} kg · {ex.restSec}s
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Inline Quick-Assign Panel */}
                {isAssigning ? (
                  <div className="pt-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 -mx-5 -mb-5 p-4 rounded-b-xl space-y-3">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">{tplText.assignTitle}</p>
                      <button
                        type="button"
                        onClick={() => setAssigningId(null)}
                        aria-label={t.common.cancel}
                        className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label
                          htmlFor={`assign-athlete-${tpl.id}`}
                          className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1"
                        >
                          {t.trainer.selectAthlete}
                        </label>
                        <select
                          id={`assign-athlete-${tpl.id}`}
                          value={assignAthleteId}
                          onChange={(e) => setAssignAthleteId(e.target.value)}
                          className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-lg"
                        >
                          <option value="">{t.trainer.selectAthlete}…</option>
                          {athleteOptions.map((a) => (
                            <option key={a.uid} value={a.uid}>
                              {a.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label
                          htmlFor={`assign-date-${tpl.id}`}
                          className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1"
                        >
                          {t.trainer.scheduledDate}
                        </label>
                        <input
                          id={`assign-date-${tpl.id}`}
                          type="date"
                          value={assignDate}
                          onChange={(e) => setAssignDate(e.target.value)}
                          className="w-full px-2.5 py-1.5 text-xs font-mono-tabular bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-lg"
                        />
                      </div>
                    </div>

                    {assignError && (
                      <p role="alert" className="text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 px-2.5 py-1.5 rounded-md">
                        {assignError}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setAssigningId(null);
                          onCustomizeInBuilder(tpl);
                        }}
                        className="px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{tplText.customizeInBuilder}</span>
                      </button>

                      <button
                        type="button"
                        disabled={assigningBusy}
                        onClick={() => handleQuickAssignSubmit(tpl)}
                        className="px-3.5 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 rounded-lg flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <Send className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{tplText.assignSubmit}</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => openQuickAssign(tpl)}
                      aria-label={`${tpl.title} ${tplText.quickAssign}`}
                      className="px-3.5 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <CalendarPlus className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{tplText.quickAssign}</span>
                    </button>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingTemplate(tpl);
                          setShowForm(true);
                        }}
                        aria-label={`${tpl.title} ${t.common.edit}`}
                        className="px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{t.common.edit}</span>
                      </button>

                      {confirmDeleteId === tpl.id ? (
                        <button
                          type="button"
                          onClick={() => {
                            removeWorkoutTemplate(tpl.id);
                            setConfirmDeleteId(null);
                          }}
                          className="px-3 py-1.5 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg whitespace-nowrap"
                        >
                          {copy.confirmDelete}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(tpl.id)}
                          aria-label={`${tpl.title} ${copy.deleteVerb}`}
                          className="px-3 py-1.5 text-xs font-medium text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 rounded-lg flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{t.common.delete}</span>
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
