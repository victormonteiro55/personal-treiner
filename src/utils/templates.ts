import type {
  AppLanguage,
  ExerciseDifficulty,
  WorkoutExercise,
  WorkoutPlan,
  WorkoutTemplate,
} from '../types/fitness';
import { BLUEPRINT_LIMITS, normalizeExerciseInput, sanitizeText } from './validators';

export function cloneExercisesForAssignment(
  exercises: WorkoutExercise[],
  idSeed = Date.now().toString(36)
): WorkoutExercise[] {
  return exercises.slice(0, BLUEPRINT_LIMITS.MAX_EXERCISES).map((ex, idx) => {
    const normalized = normalizeExerciseInput(
      {
        ...ex,
        id: `ex_${idSeed}_${idx}`,
        completed: false,
        actualLoadKg: undefined,
        actualReps: undefined,
        completedAt: undefined,
      },
      idx
    );
    return normalized;
  });
}

export function templateToWorkoutDraft(
  template: WorkoutTemplate,
  target: {
    athleteId: string;
    athleteName: string;
    scheduledDate: string;
  }
): {
  athleteId: string;
  athleteName: string;
  title: string;
  description?: string;
  muscleGroup: string;
  scheduledDate: string;
  status: WorkoutPlan['status'];
  exercises: WorkoutExercise[];
} {
  return {
    athleteId: target.athleteId,
    athleteName: sanitizeText(target.athleteName, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX) || 'Athlet',
    title: sanitizeText(template.title, BLUEPRINT_LIMITS.WORKOUT_TITLE_MAX),
    description: template.description
      ? sanitizeText(template.description, BLUEPRINT_LIMITS.WORKOUT_DESC_MAX)
      : undefined,
    muscleGroup: sanitizeText(template.muscleGroup, BLUEPRINT_LIMITS.MUSCLE_GROUP_MAX),
    scheduledDate: target.scheduledDate,
    status: 'planned',
    exercises: cloneExercisesForAssignment(template.exercises),
  };
}

export function workoutToTemplateDraft(workout: WorkoutPlan): {
  title: string;
  description?: string;
  muscleGroup: string;
  targetLevel: ExerciseDifficulty;
  estimatedDurationMin: number;
  exercises: WorkoutExercise[];
} {
  const totalSets = workout.exercises.reduce((acc, ex) => acc + Math.max(1, ex.sets), 0);
  const estimatedDurationMin = Math.min(240, Math.max(20, Math.round(totalSets * 3.5 + 10)));

  return {
    title: sanitizeText(workout.title, BLUEPRINT_LIMITS.WORKOUT_TITLE_MAX),
    description: workout.description
      ? sanitizeText(workout.description, BLUEPRINT_LIMITS.WORKOUT_DESC_MAX)
      : undefined,
    muscleGroup: sanitizeText(workout.muscleGroup, BLUEPRINT_LIMITS.MUSCLE_GROUP_MAX),
    targetLevel: 'Fortgeschritten',
    estimatedDurationMin,
    exercises: cloneExercisesForAssignment(workout.exercises),
  };
}

export function filterWorkoutTemplates(
  templates: WorkoutTemplate[],
  options?: {
    query?: string;
    level?: string;
  }
): WorkoutTemplate[] {
  const q = (options?.query ?? '').trim().toLowerCase();
  const level = (options?.level ?? 'all').trim();
  const tokens = q ? q.split(/\s+/).filter(Boolean) : [];

  return templates.filter((tpl) => {
    if (level !== 'all' && tpl.targetLevel !== level) return false;
    if (tokens.length === 0) return true;

    const searchableFields = [
      tpl.title,
      tpl.muscleGroup,
      tpl.description ?? '',
      tpl.targetLevel ?? '',
      ...tpl.exercises.flatMap((ex) => [
        ex.name,
        ex.muscleGroup ?? '',
        ex.equipment ?? '',
        ex.notes ?? '',
      ]),
    ]
      .join(' ')
      .toLowerCase();

    return tokens.every((token) => searchableFields.includes(token));
  });
}

export function summarizeTemplateVolume(exercises: WorkoutExercise[]): {
  exerciseCount: number;
  totalSets: number;
  plannedVolumeKg: number;
} {
  let totalSets = 0;
  let plannedVolumeKg = 0;

  for (const ex of exercises) {
    const sets = Math.max(0, ex.sets || 0);
    const parsedReps = parseInt(String(ex.reps), 10);
    const reps = Number.isFinite(parsedReps) && parsedReps > 0 ? parsedReps : 0;
    const load = Math.max(0, ex.loadKg || 0);
    totalSets += sets;
    plannedVolumeKg += sets * reps * load;
  }

  return {
    exerciseCount: exercises.length,
    totalSets,
    plannedVolumeKg: Math.round(plannedVolumeKg),
  };
}

export interface TrainerAthleteOption {
  uid: string;
  name: string;
}

export function buildTrainerAthleteOptions(
  directory: Array<{
    uid: string;
    displayName: string;
    role: string;
    status: string;
    trainerId?: string;
  }>,
  clients: Array<{ athleteUid?: string; name: string }>,
  profile: { uid: string; role: string } | null
): TrainerAthleteOption[] {
  const map = new Map<string, TrainerAthleteOption>();
  for (const d of directory) {
    if (
      d.role === 'athlete' &&
      d.status === 'active' &&
      (profile?.role === 'admin' || d.trainerId === profile?.uid)
    ) {
      map.set(d.uid, { uid: d.uid, name: d.displayName });
    }
  }
  for (const c of clients) {
    if (c.athleteUid && !map.has(c.athleteUid)) {
      map.set(c.athleteUid, { uid: c.athleteUid, name: c.name });
    }
  }
  return Array.from(map.values());
}

export function computeTemplateCatalogStats(templates: WorkoutTemplate[]): {
  totalTemplates: number;
  totalExercises: number;
  avgDurationMin: number;
} {
  if (templates.length === 0) {
    return { totalTemplates: 0, totalExercises: 0, avgDurationMin: 0 };
  }
  let totalExercises = 0;
  let durationSum = 0;
  let durationCount = 0;

  for (const tpl of templates) {
    totalExercises += tpl.exercises.length;
    if (typeof tpl.estimatedDurationMin === 'number' && tpl.estimatedDurationMin > 0) {
      durationSum += tpl.estimatedDurationMin;
      durationCount += 1;
    }
  }

  return {
    totalTemplates: templates.length,
    totalExercises,
    avgDurationMin: durationCount > 0 ? Math.round(durationSum / durationCount) : 45,
  };
}

const DIFFICULTY_LABELS: Record<AppLanguage, Record<ExerciseDifficulty, string>> = {
  de: {
    Anfänger: 'Anfänger',
    Fortgeschritten: 'Fortgeschritten',
    Profi: 'Profi',
  },
  en: {
    Anfänger: 'Beginner',
    Fortgeschritten: 'Intermediate',
    Profi: 'Pro',
  },
  pt: {
    Anfänger: 'Iniciante',
    Fortgeschritten: 'Intermediário',
    Profi: 'Avançado',
  },
};

export function formatDifficultyLabel(
  level: ExerciseDifficulty,
  lang: AppLanguage = 'de'
): string {
  return DIFFICULTY_LABELS[lang]?.[level] ?? level;
}

