import React, { useState } from 'react';
import { Bell, CheckCircle2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { AppLanguage } from '../types/fitness';
import { isValidUsername } from '../utils/validators';

export const ProfileSettingsView: React.FC = () => {
  const {
    profile,
    t,
    updateProfileSettings,
    notificationPermission,
    enableBrowserNotifications,
  } = useApp();

  const [displayName, setDisplayName] = useState(profile?.displayName ?? '');
  const [username, setUsername] = useState(profile?.username ?? '');
  const [specialtyOrGoal, setSpecialtyOrGoal] = useState(profile?.specialtyOrGoal ?? '');
  const [bio, setBio] = useState(profile?.bio ?? '');
  const [language, setLanguage] = useState<AppLanguage>(profile?.language ?? 'de');
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  if (!profile) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaved(false);

    if (displayName.trim().length < 2) {
      setError('Der Name muss mindestens 2 Zeichen lang sein.');
      return;
    }
    if (!isValidUsername(username)) {
      setError('Ungültiger Benutzername (2–40 Zeichen, nur Buchstaben, Zahlen, _, ., -).');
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
      setError(err instanceof Error ? err.message : 'Fehler beim Speichern des Profils.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-900">{t.nav.profile}</h2>
        <p className="mt-1 text-sm text-slate-500">
          {profile.email} · {t.roles[profile.role]} · {t.status[profile.status]}
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="prof-name" className="block text-xs font-medium text-slate-700 mb-1">
              {t.auth.displayName}
            </label>
            <input
              id="prof-name"
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label htmlFor="prof-username" className="block text-xs font-medium text-slate-700 mb-1">
              {t.auth.username}
            </label>
            <input
              id="prof-username"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
        </div>

        <div>
          <label htmlFor="prof-spec" className="block text-xs font-medium text-slate-700 mb-1">
            {profile.role === 'trainer' ? t.auth.specialtyLabel : t.auth.goalLabel}
          </label>
          <input
            id="prof-spec"
            type="text"
            value={specialtyOrGoal}
            onChange={(e) => setSpecialtyOrGoal(e.target.value)}
            className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg"
          />
        </div>

        <div>
          <label htmlFor="prof-bio" className="block text-xs font-medium text-slate-700 mb-1">
            Kurzprofil / Über mich
          </label>
          <textarea
            id="prof-bio"
            rows={3}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg"
          />
        </div>

        <div>
          <label htmlFor="prof-lang" className="block text-xs font-medium text-slate-700 mb-1">
            {t.common.language}
          </label>
          <select
            id="prof-lang"
            value={language}
            onChange={(e) => setLanguage(e.target.value as AppLanguage)}
            className="w-full sm:w-56 px-3.5 py-2 text-sm border border-slate-200 rounded-lg bg-white"
          >
            <option value="de">Deutsch (Standard)</option>
            <option value="en">English</option>
            <option value="pt">Português</option>
          </select>
        </div>

        {error && (
          <p role="alert" className="text-xs text-red-700 bg-red-50 border border-red-200 p-3 rounded-lg">
            {error}
          </p>
        )}

        {saved && (
          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
            <span>Profil erfolgreich aktualisiert.</span>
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

      <section className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
            <Bell className="w-4 h-4 text-emerald-700" aria-hidden="true" />
            <span>{t.notifications.settingsTitle}</span>
          </h3>
          <p className="text-xs text-slate-500">{t.notifications.settingsDesc}</p>
        </div>

        <div className="shrink-0">
          {notificationPermission === 'granted' ? (
            <span className="text-xs font-semibold text-emerald-700">
              {t.notifications.pushEnabled}
            </span>
          ) : notificationPermission === 'denied' ? (
            <span className="text-xs font-medium text-amber-700">
              {t.notifications.pushDenied}
            </span>
          ) : notificationPermission === 'unsupported' ? (
            <span className="text-xs font-medium text-slate-500">
              {t.notifications.pushUnsupported}
            </span>
          ) : (
            <button
              type="button"
              onClick={() => enableBrowserNotifications()}
              className="px-4 py-2 text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-white rounded-lg whitespace-nowrap"
            >
              {t.notifications.enablePush}
            </button>
          )}
        </div>
      </section>
    </div>
  );
};
