import type { WorkoutExercise } from '../types/fitness';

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

export function validateWorkoutPayload(input: {
  title: string;
  athleteId: string;
  muscleGroup: string;
  scheduledDate: string;
  exercises: WorkoutExercise[];
}): string | null {
  const title = input.title.trim();
  if (title.length < BLUEPRINT_LIMITS.WORKOUT_TITLE_MIN || title.length > BLUEPRINT_LIMITS.WORKOUT_TITLE_MAX) {
    return 'Titel muss zwischen 2 und 120 Zeichen lang sein.';
  }
  if (!input.athleteId.trim()) {
    return 'Bitte wählen Sie einen Athleten aus.';
  }
  if (input.muscleGroup.trim().length < 2) {
    return 'Bitte geben Sie eine Muskelgruppe an.';
  }
  if (!isValidDateStr(input.scheduledDate)) {
    return 'Bitte wählen Sie ein gültiges Datum (JJJJ-MM-TT).';
  }
  if (input.exercises.length === 0) {
    return 'Fügen Sie mindestens eine Übung hinzu.';
  }
  if (input.exercises.length > BLUEPRINT_LIMITS.MAX_EXERCISES) {
    return `Maximal ${BLUEPRINT_LIMITS.MAX_EXERCISES} Übungen pro Trainingseinheit erlaubt.`;
  }
  for (const ex of input.exercises) {
    if (!ex.name || ex.name.trim().length < 1) {
      return 'Jede Übung benötigt einen Namen.';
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
