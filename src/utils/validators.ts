import type { AppLanguage, WorkoutExercise } from '../types/fitness';

export const BLUEPRINT_LIMITS = {
  UID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  USERNAME_PATTERN: /^[a-zA-Z0-9_.-]+$/,
  DATE_PATTERN: /^\d{4}-\d{2}-\d{2}$/,
  DISPLAY_NAME_MIN: 2,
  DISPLAY_NAME_MAX: 80,
  USERNAME_MIN: 2,
  USERNAME_MAX: 40,
  EMAIL_MAX: 200,
  BIO_MAX: 500,
  SPECIALTY_MAX: 160,
  WORKOUT_TITLE_MIN: 2,
  WORKOUT_TITLE_MAX: 120,
  WORKOUT_DESC_MAX: 600,
  MUSCLE_GROUP_MAX: 60,
  MAX_EXERCISES: 30,
  EXERCISE_NAME_MAX: 100,
  MESSAGE_MAX: 2000,
  CLIENT_NOTES_MAX: 600,
} as const;

export function sanitizeText(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}

export function isValidEmail(email: string): boolean {
  const trimmed = email.trim();
  return trimmed.length >= 3 && trimmed.length <= BLUEPRINT_LIMITS.EMAIL_MAX && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
}

export function isValidUsername(username: string): boolean {
  const trimmed = username.trim();
  return (
    trimmed.length >= BLUEPRINT_LIMITS.USERNAME_MIN &&
    trimmed.length <= BLUEPRINT_LIMITS.USERNAME_MAX &&
    BLUEPRINT_LIMITS.USERNAME_PATTERN.test(trimmed)
  );
}

export function isValidDateStr(dateStr: string): boolean {
  return BLUEPRINT_LIMITS.DATE_PATTERN.test(dateStr);
}

export function buildConversationId(uidA: string, uidB: string): string {
  return uidA < uidB ? `${uidA}_${uidB}` : `${uidB}_${uidA}`;
}

export function isValidHttpsUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed.startsWith('https://') || trimmed.length < 10 || trimmed.length > 300) {
    return false;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function normalizeExerciseInput(ex: Partial<WorkoutExercise>, index: number): WorkoutExercise {
  const safeName = sanitizeText(ex.name ?? '', BLUEPRINT_LIMITS.EXERCISE_NAME_MAX);
  const sets = Math.min(20, Math.max(1, Math.round(Number(ex.sets) || 3)));
  const loadKg = Math.min(1000, Math.max(0, Number(ex.loadKg) || 0));
  const restSec = Math.min(600, Math.max(10, Math.round(Number(ex.restSec) || 90)));
  const reps = sanitizeText(ex.reps ?? '10', 20) || '10';
  const id = ex.id && BLUEPRINT_LIMITS.UID_PATTERN.test(ex.id) ? ex.id : `ex_${index + 1}_${Date.now().toString(36)}`;
  const normalized: WorkoutExercise = {
    id,
    name: safeName,
    sets,
    reps,
    loadKg,
    restSec,
    completed: Boolean(ex.completed),
  };
  if (ex.libraryExerciseId && ex.libraryExerciseId.trim()) {
    normalized.libraryExerciseId = sanitizeText(ex.libraryExerciseId, 80);
  }
  if (ex.muscleGroup && ex.muscleGroup.trim()) {
    normalized.muscleGroup = sanitizeText(ex.muscleGroup, BLUEPRINT_LIMITS.MUSCLE_GROUP_MAX);
  }
  if (ex.equipment && ex.equipment.trim()) {
    normalized.equipment = sanitizeText(ex.equipment, 60);
  }
  if (ex.description && ex.description.trim()) {
    normalized.description = sanitizeText(ex.description, BLUEPRINT_LIMITS.WORKOUT_DESC_MAX);
  }
  if (Array.isArray(ex.instructions) && ex.instructions.length > 0) {
    const cleanSteps = ex.instructions
      .filter((step): step is string => typeof step === 'string' && step.trim().length > 0)
      .slice(0, 10)
      .map((step) => sanitizeText(step, 240));
    if (cleanSteps.length > 0) {
      normalized.instructions = cleanSteps;
    }
  }
  if (ex.videoUrl && isValidHttpsUrl(ex.videoUrl)) {
    normalized.videoUrl = ex.videoUrl.trim();
  }
  if (ex.notes && ex.notes.trim()) {
    normalized.notes = sanitizeText(ex.notes, 200);
  }
  if (typeof ex.actualLoadKg === 'number' && !Number.isNaN(ex.actualLoadKg)) {
    normalized.actualLoadKg = Math.min(1000, Math.max(0, ex.actualLoadKg));
  }
  if (typeof ex.actualReps === 'number' && !Number.isNaN(ex.actualReps)) {
    normalized.actualReps = Math.min(200, Math.max(0, Math.round(ex.actualReps)));
  }
  if (ex.completedAt) {
    normalized.completedAt = ex.completedAt;
  }
  return normalized;
}

const VALIDATOR_MESSAGES: Record<
  AppLanguage,
  {
    workoutTitle: string;
    selectAthlete: string;
    muscleGroup: string;
    invalidDate: string;
    minOneExercise: string;
    maxExercisesWorkout: string;
    exerciseNeedsName: string;
    templateTitle: string;
    templateMuscleGroup: string;
    templateDuration: string;
    templateMinOneExercise: string;
    maxExercisesTemplate: string;
    foodName: string;
    caloriesRange: string;
    proteinRange: string;
    carbsRange: string;
    fatRange: string;
    waterAmountRange: string;
    waterNoteMax: string;
    targetBaseCalories: string;
    targetBonusCalories: string;
    targetProtein: string;
    targetCarbs: string;
    targetFat: string;
    targetWater: string;
    bodyWeightRange: string;
    bodyFatRange: string;
    bodyNoteMax: string;
    workoutLogExercise: string;
    workoutLogTitleMax: string;
    workoutLogSets: string;
    workoutLogReps: string;
    workoutLogLoad: string;
    workoutLogNotesMax: string;
    sessionNotesMax: string;
  }
> = {
  de: {
    workoutTitle: 'Titel muss zwischen 2 und 120 Zeichen lang sein.',
    selectAthlete: 'Bitte wählen Sie einen Athleten aus.',
    muscleGroup: 'Bitte geben Sie eine Muskelgruppe an.',
    invalidDate: 'Bitte wählen Sie ein gültiges Datum (JJJJ-MM-TT).',
    minOneExercise: 'Fügen Sie mindestens eine Übung hinzu.',
    maxExercisesWorkout: `Maximal ${BLUEPRINT_LIMITS.MAX_EXERCISES} Übungen pro Trainingseinheit erlaubt.`,
    exerciseNeedsName: 'Jede Übung benötigt einen Namen.',
    templateTitle: 'Der Vorlagentitel muss zwischen 2 und 120 Zeichen lang sein.',
    templateMuscleGroup: 'Bitte geben Sie eine gültige Muskelgruppe an (2–60 Zeichen).',
    templateDuration: 'Die geschätzte Dauer muss zwischen 10 und 240 Minuten liegen.',
    templateMinOneExercise: 'Fügen Sie mindestens eine Übung zur Vorlage hinzu.',
    maxExercisesTemplate: `Maximal ${BLUEPRINT_LIMITS.MAX_EXERCISES} Übungen pro Vorlage erlaubt.`,
    foodName: 'Bitte geben Sie eine gültige Bezeichnung der Mahlzeit ein (1–120 Zeichen).',
    caloriesRange: 'Kalorien müssen zwischen 0 und 10.000 kcal liegen.',
    proteinRange: 'Protein muss zwischen 0 und 1.000 g liegen.',
    carbsRange: 'Kohlenhydrate müssen zwischen 0 und 1.500 g liegen.',
    fatRange: 'Fett muss zwischen 0 und 1.000 g liegen.',
    waterAmountRange: 'Die Wassermenge muss zwischen 50 ml und 5.000 ml liegen.',
    waterNoteMax: 'Die Notiz darf maximal 120 Zeichen lang sein.',
    targetBaseCalories: 'Das Grundkalorienziel muss zwischen 800 und 8.000 kcal liegen.',
    targetBonusCalories: 'Der Trainingstag-Bonus muss zwischen 0 und 2.000 kcal liegen.',
    targetProtein: 'Das Proteinziel muss zwischen 0 und 1.000 g liegen.',
    targetCarbs: 'Das Kohlenhydratziel muss zwischen 0 und 1.500 g liegen.',
    targetFat: 'Das Fettziel muss zwischen 0 und 1.000 g liegen.',
    targetWater: 'Das tägliche Wasserziel muss zwischen 1.000 ml und 8.000 ml liegen.',
    bodyWeightRange: 'Das Körpergewicht muss zwischen 20 kg und 350 kg liegen.',
    bodyFatRange: 'Der Körperfettanteil muss zwischen 3 % und 70 % liegen.',
    bodyNoteMax: 'Die Notiz darf maximal 120 Zeichen lang sein.',
    workoutLogExercise: 'Bitte geben Sie einen gültigen Übungsnamen ein (1–100 Zeichen).',
    workoutLogTitleMax: 'Der Einheitstitel darf maximal 120 Zeichen lang sein.',
    workoutLogSets: 'Die Satzzahl muss zwischen 1 und 30 liegen.',
    workoutLogReps: 'Die Wiederholungszahl muss zwischen 1 und 200 liegen.',
    workoutLogLoad: 'Die Last muss zwischen 0 kg und 1.000 kg liegen.',
    workoutLogNotesMax: 'Die Notiz darf maximal 300 Zeichen lang sein.',
    sessionNotesMax: 'Die Notiz darf maximal 600 Zeichen lang sein.',
  },
  en: {
    workoutTitle: 'Title must be between 2 and 120 characters long.',
    selectAthlete: 'Please select an athlete.',
    muscleGroup: 'Please enter a muscle group.',
    invalidDate: 'Please choose a valid date (YYYY-MM-DD).',
    minOneExercise: 'Add at least one exercise.',
    maxExercisesWorkout: `Maximum ${BLUEPRINT_LIMITS.MAX_EXERCISES} exercises per workout allowed.`,
    exerciseNeedsName: 'Each exercise requires a name.',
    templateTitle: 'Template title must be between 2 and 120 characters.',
    templateMuscleGroup: 'Please enter a valid muscle group (2–60 characters).',
    templateDuration: 'Estimated duration must be between 10 and 240 minutes.',
    templateMinOneExercise: 'Add at least one exercise to the template.',
    maxExercisesTemplate: `Maximum ${BLUEPRINT_LIMITS.MAX_EXERCISES} exercises per template allowed.`,
    foodName: 'Please enter a valid meal name (1–120 characters).',
    caloriesRange: 'Calories must be between 0 and 10,000 kcal.',
    proteinRange: 'Protein must be between 0 and 1,000 g.',
    carbsRange: 'Carbohydrates must be between 0 and 1,500 g.',
    fatRange: 'Fat must be between 0 and 1,000 g.',
    waterAmountRange: 'Water intake must be between 50 ml and 5,000 ml.',
    waterNoteMax: 'Note may be at most 120 characters long.',
    targetBaseCalories: 'Base calorie target must be between 800 and 8,000 kcal.',
    targetBonusCalories: 'Training-day bonus must be between 0 and 2,000 kcal.',
    targetProtein: 'Protein target must be between 0 and 1,000 g.',
    targetCarbs: 'Carbs target must be between 0 and 1,500 g.',
    targetFat: 'Fat target must be between 0 and 1,000 g.',
    targetWater: 'Daily water target must be between 1,000 ml and 8,000 ml.',
    bodyWeightRange: 'Body weight must be between 20 kg and 350 kg.',
    bodyFatRange: 'Body fat percentage must be between 3% and 70%.',
    bodyNoteMax: 'Note may be at most 120 characters long.',
    workoutLogExercise: 'Please enter a valid exercise name (1–100 characters).',
    workoutLogTitleMax: 'Session title may be at most 120 characters.',
    workoutLogSets: 'Sets must be between 1 and 30.',
    workoutLogReps: 'Reps must be between 1 and 200.',
    workoutLogLoad: 'Load must be between 0 kg and 1,000 kg.',
    workoutLogNotesMax: 'Notes may be at most 300 characters.',
    sessionNotesMax: 'Notes may be at most 600 characters.',
  },
  pt: {
    workoutTitle: 'O título deve ter entre 2 e 120 caracteres.',
    selectAthlete: 'Por favor, selecione um aluno.',
    muscleGroup: 'Informe um grupo muscular.',
    invalidDate: 'Escolha uma data válida (AAAA-MM-DD).',
    minOneExercise: 'Adicione pelo menos um exercício.',
    maxExercisesWorkout: `Máximo de ${BLUEPRINT_LIMITS.MAX_EXERCISES} exercícios por treino.`,
    exerciseNeedsName: 'Cada exercício precisa de um nome.',
    templateTitle: 'O título do modelo deve ter entre 2 e 120 caracteres.',
    templateMuscleGroup: 'Informe um grupo muscular válido (2–60 caracteres).',
    templateDuration: 'A duração estimada deve ficar entre 10 e 240 minutos.',
    templateMinOneExercise: 'Adicione pelo menos um exercício ao modelo.',
    maxExercisesTemplate: `Máximo de ${BLUEPRINT_LIMITS.MAX_EXERCISES} exercícios por modelo.`,
    foodName: 'Informe um nome de refeição válido (1–120 caracteres).',
    caloriesRange: 'As calorias devem ficar entre 0 e 10.000 kcal.',
    proteinRange: 'As proteínas devem ficar entre 0 e 1.000 g.',
    carbsRange: 'Os carboidratos devem ficar entre 0 e 1.500 g.',
    fatRange: 'As gorduras devem ficar entre 0 e 1.000 g.',
    waterAmountRange: 'A quantidade de água deve ficar entre 50 ml e 5.000 ml.',
    waterNoteMax: 'A observação deve ter no máximo 120 caracteres.',
    targetBaseCalories: 'A meta base de calorias deve ficar entre 800 e 8.000 kcal.',
    targetBonusCalories: 'O bônus de dia de treino deve ficar entre 0 e 2.000 kcal.',
    targetProtein: 'A meta de proteína deve ficar entre 0 e 1.000 g.',
    targetCarbs: 'A meta de carboidratos deve ficar entre 0 e 1.500 g.',
    targetFat: 'A meta de gorduras deve ficar entre 0 e 1.000 g.',
    targetWater: 'A meta diária de água deve ficar entre 1.000 ml e 8.000 ml.',
    bodyWeightRange: 'O peso corporal deve ficar entre 20 kg e 350 kg.',
    bodyFatRange: 'O percentual de gordura deve ficar entre 3% e 70%.',
    bodyNoteMax: 'A observação deve ter no máximo 120 caracteres.',
    workoutLogExercise: 'Informe um nome de exercício válido (1–100 caracteres).',
    workoutLogTitleMax: 'O título do treino deve ter no máximo 120 caracteres.',
    workoutLogSets: 'As séries devem ficar entre 1 e 30.',
    workoutLogReps: 'As repetições devem ficar entre 1 e 200.',
    workoutLogLoad: 'A carga deve ficar entre 0 kg e 1.000 kg.',
    workoutLogNotesMax: 'A observação deve ter no máximo 300 caracteres.',
    sessionNotesMax: 'A observação deve ter no máximo 600 caracteres.',
  },
};

export function validateWorkoutPayload(
  input: {
    title: string;
    athleteId: string;
    muscleGroup: string;
    scheduledDate: string;
    exercises: WorkoutExercise[];
  },
  lang: AppLanguage = 'de'
): string | null {
  const m = VALIDATOR_MESSAGES[lang];
  const title = input.title.trim();
  if (title.length < BLUEPRINT_LIMITS.WORKOUT_TITLE_MIN || title.length > BLUEPRINT_LIMITS.WORKOUT_TITLE_MAX) {
    return m.workoutTitle;
  }
  if (!input.athleteId.trim()) {
    return m.selectAthlete;
  }
  if (input.muscleGroup.trim().length < 2) {
    return m.muscleGroup;
  }
  if (!isValidDateStr(input.scheduledDate)) {
    return m.invalidDate;
  }
  if (input.exercises.length === 0) {
    return m.minOneExercise;
  }
  if (input.exercises.length > BLUEPRINT_LIMITS.MAX_EXERCISES) {
    return m.maxExercisesWorkout;
  }
  for (const ex of input.exercises) {
    if (!ex.name || ex.name.trim().length < 1) {
      return m.exerciseNeedsName;
    }
  }
  return null;
}

export function validateTrainingSessionPayload(
  input: {
    title: string;
    muscleGroup: string;
    sessionDate: string;
    notes?: string;
    exercises: WorkoutExercise[];
  },
  lang: AppLanguage = 'de'
): string | null {
  const m = VALIDATOR_MESSAGES[lang];
  const title = input.title.trim();
  if (title.length < BLUEPRINT_LIMITS.WORKOUT_TITLE_MIN || title.length > BLUEPRINT_LIMITS.WORKOUT_TITLE_MAX) {
    return m.workoutTitle;
  }
  const muscle = input.muscleGroup.trim();
  if (muscle.length < 2 || muscle.length > BLUEPRINT_LIMITS.MUSCLE_GROUP_MAX) {
    return m.templateMuscleGroup;
  }
  if (!isValidDateStr(input.sessionDate)) {
    return m.invalidDate;
  }
  if (input.notes && input.notes.trim().length > BLUEPRINT_LIMITS.WORKOUT_DESC_MAX) {
    return m.sessionNotesMax;
  }
  if (input.exercises.length === 0) {
    return m.minOneExercise;
  }
  if (input.exercises.length > BLUEPRINT_LIMITS.MAX_EXERCISES) {
    return m.maxExercisesWorkout;
  }
  for (const ex of input.exercises) {
    if (!ex.name || ex.name.trim().length < 1) {
      return m.exerciseNeedsName;
    }
  }
  return null;
}

export function validateTemplatePayload(
  input: {
    title: string;
    muscleGroup: string;
    estimatedDurationMin?: number;
    exercises: WorkoutExercise[];
  },
  lang: AppLanguage = 'de'
): string | null {
  const m = VALIDATOR_MESSAGES[lang];
  const title = input.title.trim();
  if (title.length < BLUEPRINT_LIMITS.WORKOUT_TITLE_MIN || title.length > BLUEPRINT_LIMITS.WORKOUT_TITLE_MAX) {
    return m.templateTitle;
  }
  const mg = input.muscleGroup.trim();
  if (mg.length < 2 || mg.length > BLUEPRINT_LIMITS.MUSCLE_GROUP_MAX) {
    return m.templateMuscleGroup;
  }
  if (
    input.estimatedDurationMin !== undefined &&
    (!Number.isFinite(input.estimatedDurationMin) ||
      input.estimatedDurationMin < 10 ||
      input.estimatedDurationMin > 240)
  ) {
    return m.templateDuration;
  }
  if (input.exercises.length === 0) {
    return m.templateMinOneExercise;
  }
  if (input.exercises.length > BLUEPRINT_LIMITS.MAX_EXERCISES) {
    return m.maxExercisesTemplate;
  }
  for (const ex of input.exercises) {
    if (!ex.name || ex.name.trim().length < 1) {
      return m.exerciseNeedsName;
    }
  }
  return null;
}

export async function sha256Hex(input: string): Promise<string> {
  const normalized = input.trim().toLowerCase();
  const encoded = new TextEncoder().encode(normalized);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export const NUTRITION_LIMITS = {
  FOOD_NAME_MIN: 1,
  FOOD_NAME_MAX: 120,
  NOTES_MAX: 300,
  MAX_CALORIES: 10000,
  MAX_PROTEIN_G: 1000,
  MAX_CARBS_G: 1500,
  MAX_FAT_G: 1000,
  TARGET_CALORIES_MIN: 800,
  TARGET_CALORIES_MAX: 8000,
  TRAINING_BONUS_MAX: 2000,
} as const;

export function validateNutritionEntryPayload(
  input: {
    foodName: string;
    loggedDate: string;
    calories: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
  },
  lang: AppLanguage = 'de'
): string | null {
  const m = VALIDATOR_MESSAGES[lang];
  const name = input.foodName.trim();
  if (name.length < NUTRITION_LIMITS.FOOD_NAME_MIN || name.length > NUTRITION_LIMITS.FOOD_NAME_MAX) {
    return m.foodName;
  }
  if (!isValidDateStr(input.loggedDate)) {
    return m.invalidDate;
  }
  if (!Number.isFinite(input.calories) || input.calories < 0 || input.calories > NUTRITION_LIMITS.MAX_CALORIES) {
    return m.caloriesRange;
  }
  if (!Number.isFinite(input.proteinG) || input.proteinG < 0 || input.proteinG > NUTRITION_LIMITS.MAX_PROTEIN_G) {
    return m.proteinRange;
  }
  if (!Number.isFinite(input.carbsG) || input.carbsG < 0 || input.carbsG > NUTRITION_LIMITS.MAX_CARBS_G) {
    return m.carbsRange;
  }
  if (!Number.isFinite(input.fatG) || input.fatG < 0 || input.fatG > NUTRITION_LIMITS.MAX_FAT_G) {
    return m.fatRange;
  }
  return null;
}

export const WATER_LIMITS = {
  MIN_ENTRY_ML: 50,
  MAX_ENTRY_ML: 5000,
  TARGET_MIN_ML: 1000,
  TARGET_MAX_ML: 8000,
  NOTE_MAX: 120,
} as const;

export function validateWaterIntakePayload(
  input: {
    amountMl: number;
    loggedDate: string;
    note?: string;
  },
  lang: AppLanguage = 'de'
): string | null {
  const m = VALIDATOR_MESSAGES[lang];
  if (
    !Number.isFinite(input.amountMl) ||
    !Number.isInteger(Math.round(input.amountMl)) ||
    input.amountMl < WATER_LIMITS.MIN_ENTRY_ML ||
    input.amountMl > WATER_LIMITS.MAX_ENTRY_ML
  ) {
    return m.waterAmountRange;
  }
  if (!isValidDateStr(input.loggedDate)) {
    return m.invalidDate;
  }
  if (input.note && input.note.trim().length > WATER_LIMITS.NOTE_MAX) {
    return m.waterNoteMax;
  }
  return null;
}

export function validateNutritionTargetPayload(
  input: {
    dailyCalories: number;
    trainingDayBonusCalories: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
    waterTargetMl?: number;
  },
  lang: AppLanguage = 'de'
): string | null {
  const m = VALIDATOR_MESSAGES[lang];
  if (
    !Number.isFinite(input.dailyCalories) ||
    input.dailyCalories < NUTRITION_LIMITS.TARGET_CALORIES_MIN ||
    input.dailyCalories > NUTRITION_LIMITS.TARGET_CALORIES_MAX
  ) {
    return m.targetBaseCalories;
  }
  if (
    !Number.isFinite(input.trainingDayBonusCalories) ||
    input.trainingDayBonusCalories < 0 ||
    input.trainingDayBonusCalories > NUTRITION_LIMITS.TRAINING_BONUS_MAX
  ) {
    return m.targetBonusCalories;
  }
  if (input.proteinG < 0 || input.proteinG > NUTRITION_LIMITS.MAX_PROTEIN_G) {
    return m.targetProtein;
  }
  if (input.carbsG < 0 || input.carbsG > NUTRITION_LIMITS.MAX_CARBS_G) {
    return m.targetCarbs;
  }
  if (input.fatG < 0 || input.fatG > NUTRITION_LIMITS.MAX_FAT_G) {
    return m.targetFat;
  }
  if (
    input.waterTargetMl !== undefined &&
    (!Number.isFinite(input.waterTargetMl) ||
      input.waterTargetMl < WATER_LIMITS.TARGET_MIN_ML ||
      input.waterTargetMl > WATER_LIMITS.TARGET_MAX_ML)
  ) {
    return m.targetWater;
  }
  return null;
}

export const BODY_METRIC_LIMITS = {
  MIN_WEIGHT_KG: 20,
  MAX_WEIGHT_KG: 350,
  MIN_BODY_FAT_PCT: 3,
  MAX_BODY_FAT_PCT: 70,
  NOTE_MAX: 120,
} as const;

export function validateBodyMetricPayload(
  input: {
    loggedDate: string;
    weightKg: number;
    bodyFatPct: number;
    note?: string;
  },
  lang: AppLanguage = 'de'
): string | null {
  const m = VALIDATOR_MESSAGES[lang];
  if (!isValidDateStr(input.loggedDate)) {
    return m.invalidDate;
  }
  if (
    !Number.isFinite(input.weightKg) ||
    input.weightKg < BODY_METRIC_LIMITS.MIN_WEIGHT_KG ||
    input.weightKg > BODY_METRIC_LIMITS.MAX_WEIGHT_KG
  ) {
    return m.bodyWeightRange;
  }
  if (
    !Number.isFinite(input.bodyFatPct) ||
    input.bodyFatPct < BODY_METRIC_LIMITS.MIN_BODY_FAT_PCT ||
    input.bodyFatPct > BODY_METRIC_LIMITS.MAX_BODY_FAT_PCT
  ) {
    return m.bodyFatRange;
  }
  if (input.note && input.note.trim().length > BODY_METRIC_LIMITS.NOTE_MAX) {
    return m.bodyNoteMax;
  }
  return null;
}

export const WORKOUT_LOG_LIMITS = {
  TITLE_MAX: 120,
  EXERCISE_MIN: 1,
  EXERCISE_MAX: 100,
  SETS_MIN: 1,
  SETS_MAX: 30,
  REPS_MIN: 1,
  REPS_MAX: 200,
  LOAD_MIN: 0,
  LOAD_MAX: 1000,
  NOTES_MAX: 300,
} as const;

export function validateStandaloneWorkoutLogPayload(
  input: {
    loggedDate: string;
    workoutTitle?: string;
    exerciseName: string;
    setsCompleted: number;
    repsCompleted: number;
    loadKg: number;
    notes?: string;
  },
  lang: AppLanguage = 'de'
): string | null {
  const m = VALIDATOR_MESSAGES[lang];
  if (!isValidDateStr(input.loggedDate)) {
    return m.invalidDate;
  }
  const exercise = input.exerciseName.trim();
  if (
    exercise.length < WORKOUT_LOG_LIMITS.EXERCISE_MIN ||
    exercise.length > WORKOUT_LOG_LIMITS.EXERCISE_MAX
  ) {
    return m.workoutLogExercise;
  }
  if (input.workoutTitle && input.workoutTitle.trim().length > WORKOUT_LOG_LIMITS.TITLE_MAX) {
    return m.workoutLogTitleMax;
  }
  if (
    !Number.isFinite(input.setsCompleted) ||
    !Number.isInteger(Math.round(input.setsCompleted)) ||
    input.setsCompleted < WORKOUT_LOG_LIMITS.SETS_MIN ||
    input.setsCompleted > WORKOUT_LOG_LIMITS.SETS_MAX
  ) {
    return m.workoutLogSets;
  }
  if (
    !Number.isFinite(input.repsCompleted) ||
    !Number.isInteger(Math.round(input.repsCompleted)) ||
    input.repsCompleted < WORKOUT_LOG_LIMITS.REPS_MIN ||
    input.repsCompleted > WORKOUT_LOG_LIMITS.REPS_MAX
  ) {
    return m.workoutLogReps;
  }
  if (
    !Number.isFinite(input.loadKg) ||
    input.loadKg < WORKOUT_LOG_LIMITS.LOAD_MIN ||
    input.loadKg > WORKOUT_LOG_LIMITS.LOAD_MAX
  ) {
    return m.workoutLogLoad;
  }
  if (input.notes && input.notes.trim().length > WORKOUT_LOG_LIMITS.NOTES_MAX) {
    return m.workoutLogNotesMax;
  }
  return null;
}


