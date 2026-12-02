import React, { useEffect, useState } from 'react';
import { Bell, CheckCircle2, Moon, Sun } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { AppLanguage } from '../types/fitness';
import { formatFirestoreErrorMessage } from '../utils/firestoreErrors';
import { isValidUsername } from '../utils/validators';

const PROFILE_COPY: Record<
  AppLanguage,
  {
    shortName: string;
    invalidUsername: string;
    saveError: string;
    bioLabel: string;
    savedToast: string;
  }
> = {
  de: {
    shortName: 'Der Name muss mindestens 2 Zeichen lang sein.',
    invalidUsername: 'Ungültiger Benutzername (2–40 Zeichen, nur Buchstaben, Zahlen, _, ., -).',
    saveError: 'Fehler beim Speichern des Profils.',
    bioLabel: 'Kurzprofil / Über mich',
    savedToast: 'Profil erfolgreich aktualisiert.',
  },
  en: {
    shortName: 'Display name must be at least 2 characters long.',
    invalidUsername: 'Invalid username (2–40 characters, letters, numbers, _, ., - only).',
    saveError: 'Failed to save profile settings.',
    bioLabel: 'Short Bio / About',
    savedToast: 'Profile updated successfully.',
  },
  pt: {
    shortName: 'O nome deve ter pelo menos 2 caracteres.',
    invalidUsername: 'Nome de usuário inválido (2–40 caracteres, apenas letras, números, _, ., -).',
    saveError: 'Erro ao salvar as configurações do perfil.',
    bioLabel: 'Biografia / Sobre',
    savedToast: 'Perfil atualizado com sucesso.',
  },
};

export const ProfileSettingsView: React.FC = () => {
  const {
    profile,
    language: activeLanguage,
    theme,
    setTheme,
    t,
    updateProfileSettings,
    notificationPermission,
    enableBrowserNotifications,
  } = useApp();

  const [displayName, setDisplayName] = useState(profile?.displayName ?? '');
  const [username, setUsername] = useState(profile?.username ?? '');
  const [specialtyOrGoal, setSpecialtyOrGoal] = useState(profile?.specialtyOrGoal ?? '');
  const [bio, setBio] = useState(profile?.bio ?? '');
  const [language, setLanguage] = useState<AppLanguage>(profile?.language ?? activeLanguage);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setDisplayName(profile.displayName);
    setUsername(profile.username);
    setSpecialtyOrGoal(profile.specialtyOrGoal ?? '');
    setBio(profile.bio ?? '');
    setLanguage(profile.language ?? 'de');
    setError(null);
    setSaved(false);
  }, [
    profile?.uid,
    profile?.displayName,
    profile?.username,
    profile?.specialtyOrGoal,
    profile?.bio,
    profile?.language,
  ]);

  if (!profile) return null;
  const copy = PROFILE_COPY[activeLanguage];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaved(false);

    if (displayName.trim().length < 2) {
      setError(copy.shortName);
      return;
    }
    if (!isValidUsername(username)) {
      setError(copy.invalidUsername);
      return;
    }

    setSaving(true);
    try {
      await updateProfileSettings({
        displayName: displayName.trim(),
        username: username.trim(),
        specialtyOrGoal: specialtyOrGoal.trim(),
        bio: bio.trim(),
        language,
      });
      setSaved(true);
    } catch (err: unknown) {
      setError(formatFirestoreErrorMessage(err, activeLanguage, copy.saveError));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">{t.nav.profile}</h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          {profile.email} · {t.roles[profile.role]} · {t.status[profile.status]}
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="prof-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              {t.auth.displayName}
            </label>
            <input
              id="prof-name"
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3.5 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
            />
          </div>
          <div>
            <label htmlFor="prof-username" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              {t.auth.username}
            </label>
            <input
              id="prof-username"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full px-3.5 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
            />
          </div>
        </div>

        <div>
          <label htmlFor="prof-spec" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
            {profile.role === 'trainer' ? t.auth.specialtyLabel : t.auth.goalLabel}
          </label>
          <input
            id="prof-spec"
            type="text"
            value={specialtyOrGoal}
            onChange={(e) => setSpecialtyOrGoal(e.target.value)}
            className="w-full px-3.5 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
          />
        </div>

        <div>
          <label htmlFor="prof-bio" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
            {copy.bioLabel}
          </label>
          <textarea
            id="prof-bio"
            rows={3}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="w-full px-3.5 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
          />
        </div>

        <div>
          <label htmlFor="prof-lang" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
            {t.common.language}
          </label>
          <select
            id="prof-lang"
            value={language}
            onChange={(e) => setLanguage(e.target.value as AppLanguage)}
            className="w-full sm:w-56 px-3.5 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
          >
            <option value="de">Deutsch (Standard)</option>
            <option value="en">English</option>
            <option value="pt">Português</option>
          </select>
        </div>

        {error && (
          <p role="alert" className="text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900/70 p-3 rounded-lg">
            {error}
          </p>
        )}

        {saved && (
          <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
            <span>{copy.savedToast}</span>
          </div>
        )}

        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-sm font-semibold rounded-lg"
          >
            {t.common.save}
          </button>
        </div>
      </form>

      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            {theme === 'dark' ? (
              <Moon className="w-4 h-4 text-emerald-500" aria-hidden="true" />
            ) : (
              <Sun className="w-4 h-4 text-amber-500" aria-hidden="true" />
            )}
            <span>{t.common.theme.appearanceTitle}</span>
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">{t.common.theme.appearanceDesc}</p>
        </div>

        <div
          role="group"
          aria-label={t.common.theme.label}
          className="inline-grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg shrink-0"
        >
          <button
            type="button"
            data-testid="profile-theme-light"
            onClick={() => setTheme('light')}
            aria-pressed={theme === 'light'}
            className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              theme === 'light'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Sun className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t.common.theme.light}</span>
          </button>
          <button
            type="button"
            data-testid="profile-theme-dark"
            onClick={() => setTheme('dark')}
            aria-pressed={theme === 'dark'}
            className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              theme === 'dark'
                ? 'bg-slate-900 text-white shadow-sm border border-slate-700'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Moon className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t.common.theme.dark}</span>
          </button>
        </div>
      </section>

      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Bell className="w-4 h-4 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
            <span>{t.notifications.settingsTitle}</span>
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">{t.notifications.settingsDesc}</p>
        </div>

        <div className="shrink-0">
          {notificationPermission === 'granted' ? (
            <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              {t.notifications.pushEnabled}
            </span>
          ) : notificationPermission === 'denied' ? (
            <span className="text-xs font-medium text-amber-700 dark:text-amber-400">
              {t.notifications.pushDenied}
            </span>
          ) : notificationPermission === 'unsupported' ? (
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {t.notifications.pushUnsupported}
            </span>
          ) : (
            <button
              type="button"
              onClick={() => enableBrowserNotifications()}
              className="px-4 py-2 text-xs font-semibold bg-slate-900 dark:bg-emerald-600 hover:bg-slate-800 dark:hover:bg-emerald-500 text-white rounded-lg whitespace-nowrap"
            >
              {t.notifications.enablePush}
            </button>
          )}
        </div>
      </section>
    </div>
  );
};
