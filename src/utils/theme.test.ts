import test from 'node:test';
import assert from 'node:assert/strict';
import {
  THEME_STORAGE_KEY,
  getChartThemeTokens,
  getNextTheme,
  normalizeTheme,
  resolveInitialTheme,
} from './theme.ts';

test('normalizeTheme returns dark only for exact dark value and defaults to light', () => {
  assert.equal(normalizeTheme('dark'), 'dark');
  assert.equal(normalizeTheme('light'), 'light');
  assert.equal(normalizeTheme('system'), 'light');
  assert.equal(normalizeTheme(null), 'light');
  assert.equal(normalizeTheme(undefined), 'light');
});

test('resolveInitialTheme honors saved preference before system preference', () => {
  assert.equal(resolveInitialTheme('dark', false), 'dark');
  assert.equal(resolveInitialTheme('light', true), 'light');
  assert.equal(resolveInitialTheme(null, true), 'dark');
  assert.equal(resolveInitialTheme(null, false), 'light');
  assert.equal(resolveInitialTheme('invalid', true), 'dark');
});

test('getNextTheme toggles cleanly between light and dark', () => {
  assert.equal(getNextTheme('light'), 'dark');
  assert.equal(getNextTheme('dark'), 'light');
});

test('getChartThemeTokens produces high-contrast colors for light and dark charts', () => {
  const light = getChartThemeTokens('light');
  const dark = getChartThemeTokens('dark');

  assert.equal(light.primaryLineStroke, '#0f172a');
  assert.equal(dark.primaryLineStroke, '#f1f5f9');
  assert.notEqual(light.gridStroke, dark.gridStroke);
  assert.notEqual(light.activeDotStroke, dark.activeDotStroke);
  assert.equal(THEME_STORAGE_KEY, 'formwerk_theme');
});
