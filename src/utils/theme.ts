import type { AppTheme } from '../types/fitness';

export const THEME_STORAGE_KEY = 'formwerk_theme';

export function normalizeTheme(value: unknown): AppTheme {
  return value === 'dark' ? 'dark' : 'light';
}

export function resolveInitialTheme(
  savedValue?: string | null,
  prefersDarkSystem = false
): AppTheme {
  if (savedValue === 'dark' || savedValue === 'light') {
    return savedValue;
  }
  return prefersDarkSystem ? 'dark' : 'light';
}

export function getNextTheme(current: AppTheme): AppTheme {
  return current === 'dark' ? 'light' : 'dark';
}

export interface ChartThemeTokens {
  gridStroke: string;
  axisTickFill: string;
  primaryLineStroke: string;
  secondaryLineStroke: string;
  accentBarFill: string;
  activeDotStroke: string;
  tooltipSurfaceClass: string;
}

export function getChartThemeTokens(theme: AppTheme): ChartThemeTokens {
  if (theme === 'dark') {
    return {
      gridStroke: '#1e293b',
      axisTickFill: '#94a3b8',
      primaryLineStroke: '#f1f5f9',
      secondaryLineStroke: '#34d399',
      accentBarFill: '#10b981',
      activeDotStroke: '#0f172a',
      tooltipSurfaceClass: 'bg-slate-900 border-slate-700 text-slate-100',
    };
  }
  return {
    gridStroke: '#e2e8f0',
    axisTickFill: '#64748b',
    primaryLineStroke: '#0f172a',
    secondaryLineStroke: '#059669',
    accentBarFill: '#059669',
    activeDotStroke: '#ffffff',
    tooltipSurfaceClass: 'bg-white border-slate-200 text-slate-900',
  };
}

export function applyThemeToDocument(theme: AppTheme, doc: Document | undefined = typeof document !== 'undefined' ? document : undefined): void {
  if (!doc) return;
  const root = doc.documentElement;
  root.classList.toggle('dark', theme === 'dark');
  root.dataset.theme = theme;
  root.style.colorScheme = theme;
}

export function readStoredTheme(): AppTheme {
  if (typeof window === 'undefined') return 'light';
  let saved: string | null = null;
  try {
    saved = window.localStorage.getItem(THEME_STORAGE_KEY);
  } catch {
    saved = null;
  }
  const prefersDark =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches;
  return resolveInitialTheme(saved, prefersDark);
}

export function persistTheme(theme: AppTheme): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore storage quota / privacy mode restrictions
  }
}
