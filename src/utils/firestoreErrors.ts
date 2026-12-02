import type { AppLanguage } from '../types/fitness';

const QUOTA_PATTERNS = [
  'resource-exhausted',
  'quota limit exceeded',
  'quota exceeded',
  'free daily write units',
  'free daily read units',
];

export function extractErrorMessageText(error: unknown): string {
  if (!error) return '';
  if (typeof error === 'string') {
    const trimmed = error.trim();
    if (trimmed.startsWith('{')) {
      try {
        const parsed = JSON.parse(trimmed) as { error?: unknown };
        if (typeof parsed?.error === 'string' && parsed.error.trim()) {
          return parsed.error;
        }
      } catch {
        // Not JSON; fall back to raw string
      }
    }
    return trimmed;
  }
  if (error instanceof Error) {
    const msg = error.message ?? '';
    const code = (error as { code?: unknown }).code;
    const extracted = extractErrorMessageText(msg);
    if (typeof code === 'string' && code && !extracted.toLowerCase().includes(code.toLowerCase())) {
      return `${code}: ${extracted}`;
    }
    return extracted;
  }
  if (typeof error === 'object') {
    const record = error as { code?: unknown; message?: unknown; error?: unknown };
    const parts = [record.code, record.message, record.error]
      .filter((v): v is string => typeof v === 'string' && v.trim().length > 0);
    if (parts.length > 0) {
      return extractErrorMessageText(parts.join(' '));
    }
  }
  return String(error);
}

export function isFirestoreQuotaError(error: unknown): boolean {
  const text = extractErrorMessageText(error).toLowerCase();
  if (!text) return false;
  return QUOTA_PATTERNS.some((pattern) => text.includes(pattern));
}

export function getQuotaExceededMessage(language: AppLanguage): string {
  if (language === 'pt') {
    return 'Limite diário gratuito de gravações do Firestore atingido. A cota será redefinida amanhã. Você pode continuar testando normalmente no Modo de Visualização.';
  }
  if (language === 'en') {
    return 'Daily free-tier Firestore write quota exceeded. The quota resets tomorrow. You can continue testing offline in Preview Mode.';
  }
  return 'Das kostenlose tägliche Firestore-Schreibkontingent wurde erreicht und wird morgen zurückgesetzt. Sie können im Vorschau-Modus weiterarbeiten.';
}

export function formatFirestoreErrorMessage(
  error: unknown,
  language: AppLanguage,
  fallbackMessage: string
): string {
  if (isFirestoreQuotaError(error)) {
    return getQuotaExceededMessage(language);
  }
  return fallbackMessage;
}
