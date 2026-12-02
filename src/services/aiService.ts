import type { AppLanguage } from '../types/fitness';
import type {
  AiFrequencySuggestion,
  AthletePerformanceSnapshot,
} from '../utils/frequencyAnalytics';

export interface SuggestFrequencyResponse {
  suggestion: AiFrequencySuggestion;
  model: string;
}

export class AiServiceError extends Error {
  code?: string;
  status?: number;

  constructor(message: string, code?: string, status?: number) {
    super(message);
    this.name = 'AiServiceError';
    this.code = code;
    this.status = status;
  }
}

export async function requestAiWorkoutFrequency(params: {
  language: AppLanguage;
  performance: AthletePerformanceSnapshot;
}): Promise<SuggestFrequencyResponse> {
  const response = await fetch('/api/ai/suggest-frequency', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    signal: typeof AbortSignal !== 'undefined' && 'timeout' in AbortSignal ? AbortSignal.timeout(20000) : undefined,
    body: JSON.stringify(params),
  });

  const payload = (await response.json().catch(() => ({}))) as {
    suggestion?: AiFrequencySuggestion;
    model?: string;
    error?: string;
    code?: string;
  };

  if (!response.ok || !payload.suggestion) {
    throw new AiServiceError(
      payload.error || `AI frequency suggestion failed (HTTP ${response.status}).`,
      payload.code,
      response.status
    );
  }

  return {
    suggestion: payload.suggestion,
    model: payload.model ?? 'gemini-4-hydrogen',
  };
}
