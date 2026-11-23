import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Globe, KeyRound } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { AppLanguage } from '../types/fitness';
import { isValidEmail, isValidUsername } from '../utils/validators';

type AuthMode = 'login' | 'register' | 'reset';

export const AuthScreen: React.FC = () => {
  const {
    t,
    language,
    setLanguage,
    loginWithEmail,
    registerWithEmail,
    loginWithGoogle,
    requestPasswordReset,
    enterPreviewMode,
  } = useApp();

  const [mode, setMode] = useState<AuthMode>('login');
  const [role, setRole] = useState<'trainer' | 'athlete'>('trainer');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [specialtyOrGoal, setSpecialtyOrGoal] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const [showProviderSetupTip, setShowProviderSetupTip] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);
    setShowProviderSetupTip(false);

    if (!isValidEmail(email)) {
      setError('Bitte geben Sie eine gültige E-Mail-Adresse ein.');
      return;
    }

    if (mode === 'reset') {
      setSubmitting(true);
      try {
        await requestPasswordReset(email);
        setInfoMessage(t.auth.resetSent);
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Fehler beim Zurücksetzen.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (password.length < 6) {
      setError('Das Passwort muss mindestens 6 Zeichen lang sein.');
      return;
    }

    if (mode === 'register') {
      if (displayName.trim().length < 2) {
        setError('Bitte geben Sie Ihren vollständigen Namen an (mind. 2 Zeichen).');
        return;
      }
      if (!isValidUsername(username)) {
        setError('Der Benutzername benötigt 2–40 Zeichen (Buchstaben, Zahlen, _, ., -).');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (mode === 'login') {
        await loginWithEmail(email, password);
      } else {
        await registerWithEmail({
          email,
          password,
          displayName,
          username,
          role,
          specialtyOrGoal,
        });
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Authentifizierung fehlgeschlagen.';
      if (msg.includes('operation-not-allowed')) {
        setShowProviderSetupTip(true);
        setError(
          'E-Mail/Passwort-Anmeldung ist im Firebase-Projekt noch nicht aktiviert. Nutzen Sie Google-Anmeldung oder aktivieren Sie den Anbieter in der Firebase Console.'
        );
      } else if (msg.includes('invalid-credential') || msg.includes('wrong-password')) {
        setError('E-Mail oder Passwort sind nicht korrekt.');
      } else if (msg.includes('email-already-in-use')) {
        setError('Diese E-Mail-Adresse ist bereits registriert.');
      } else {
        setError(msg);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setSubmitting(true);
    try {
      await loginWithGoogle(role);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Google-Anmeldung abgebrochen.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="w-full border-b border-slate-200 bg-white">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <span className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            {t.brand}
          </span>
          <div className="flex items-center gap-4 shrink-0">
            <label htmlFor="auth-lang" className="sr-only">
              {t.common.language}
            </label>
            <div className="flex items-center gap-1.5 text-sm text-slate-600">
              <Globe className="w-4 h-4 text-slate-400" aria-hidden="true" />
              <select
                id="auth-lang"
                value={language}
                onChange={(e) => setLanguage(e.target.value as AppLanguage)}
                className="bg-transparent text-sm font-medium text-slate-700 focus:outline-none cursor-pointer"
              >
                <option value="de">Deutsch</option>
                <option value="en">English</option>
                <option value="pt">Português</option>
              </select>
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-10 grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
        <section className="lg:col-span-6 flex flex-col justify-center">
          <div className="max-w-md w-full mx-auto bg-white border border-slate-200 rounded-xl p-8">
            <div className="mb-6">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                {mode === 'login'
                  ? t.auth.loginTitle
                  : mode === 'register'
                  ? t.auth.registerTitle
                  : t.auth.resetTitle}
              </h1>
              <p className="mt-1.5 text-sm text-slate-500">{t.auth.noInviteHint}</p>
            </div>

            {mode !== 'reset' && (
              <div className="mb-5">
                <span className="block text-xs font-medium text-slate-600 mb-2">
                  {t.auth.roleLabel}
                </span>
                <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setRole('trainer')}
                    className={`px-3 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                      role === 'trainer'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {t.auth.roleTrainer}
                  </button>
                  <button
                    type="button"
                    onClick={() => setRole('athlete')}
                    className={`px-3 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                      role === 'athlete'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {t.auth.roleAthlete}
                  </button>
                </div>
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              {mode === 'register' && (
                <>
                  <div>
                    <label htmlFor="auth-name" className="block text-xs font-medium text-slate-700 mb-1">
                      {t.auth.displayName}
                    </label>
                    <input
                      id="auth-name"
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="Lukas Weber"
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                    />
                  </div>
                  <div>
                    <label htmlFor="auth-username" className="block text-xs font-medium text-slate-700 mb-1">
                      {t.auth.username}
                    </label>
                    <input
                      id="auth-username"
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="lukas.weber"
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                    />
                  </div>
                </>
              )}

              <div>
                <label htmlFor="auth-email" className="block text-xs font-medium text-slate-700 mb-1">
                  {t.auth.email}
                </label>
                <input
                  id="auth-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@studio.de"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                />
              </div>

              {mode !== 'reset' && (
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label htmlFor="auth-password" className="block text-xs font-medium text-slate-700">
                      {t.auth.password}
                    </label>
                    {mode === 'login' && (
                      <button
                        type="button"
                        onClick={() => {
                          setMode('reset');
                          setError(null);
                          setInfoMessage(null);
                        }}
                        className="text-xs font-medium text-emerald-700 hover:text-emerald-800"
                      >
                        {t.auth.forgotLink}
                      </button>
                    )}
                  </div>
                  <input
                    id="auth-password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                  />
                </div>
              )}

              {mode === 'register' && (
                <div>
                  <label htmlFor="auth-spec" className="block text-xs font-medium text-slate-700 mb-1">
                    {role === 'trainer' ? t.auth.specialtyLabel : t.auth.goalLabel}
                  </label>
                  <input
                    id="auth-spec"
                    type="text"
                    value={specialtyOrGoal}
                    onChange={(e) => setSpecialtyOrGoal(e.target.value)}
                    placeholder={
                      role === 'trainer' ? 'Kraftaufbau & Athletik' : 'Muskelaufbau & Fitness'
                    }
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                  />
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 leading-relaxed"
                >
                  {error}
                </div>
              )}

              {showProviderSetupTip && (
                <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 leading-relaxed">
                  <p className="font-semibold flex items-center gap-1.5">
                    <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                    Firebase Console Einrichtung (E-Mail/Passwort):
                  </p>
                  <p className="mt-1">
                    Öffnen Sie Authentication → Sign-in method im Projekt{' '}
                    <span className="font-mono-tabular">astral-runway-391ww</span> und aktivieren Sie
                    den Anbieter „E-Mail/Passwort“.
                  </p>
                </div>
              )}

              {infoMessage && (
                <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{infoMessage}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors flex items-center justify-center gap-2"
              >
                <span>
                  {mode === 'login'
                    ? t.auth.loginAction
                    : mode === 'register'
                    ? t.auth.registerAction
                    : t.auth.resetAction}
                </span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </form>

            {mode !== 'reset' && (
              <>
                <div className="my-4 flex items-center gap-3">
                  <div className="h-px flex-1 bg-slate-200" />
                  <span className="text-xs text-slate-400">oder</span>
                  <div className="h-px flex-1 bg-slate-200" />
                </div>

                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={submitting}
                  className="w-full py-2.5 px-4 bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 text-sm font-medium rounded-lg transition-colors"
                >
                  {t.auth.googleAction}
                </button>
              </>
            )}

            <div className="mt-5 text-center">
              {mode === 'login' ? (
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setError(null);
                  }}
                  className="text-xs font-medium text-slate-600 hover:text-slate-900"
                >
                  {t.auth.switchToRegister}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError(null);
                  }}
                  className="text-xs font-medium text-slate-600 hover:text-slate-900"
                >
                  {mode === 'reset' ? t.auth.backToLogin : t.auth.switchToLogin}
                </button>
              )}
            </div>

            <div className="mt-6 pt-5 border-t border-slate-100">
              <p className="text-xs text-slate-500 mb-2.5">{t.auth.previewCta}</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => enterPreviewMode('trainer')}
                  className="px-2.5 py-2 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg transition-colors whitespace-nowrap"
                >
                  {t.auth.previewTrainer}
                </button>
                <button
                  type="button"
                  onClick={() => enterPreviewMode('athlete')}
                  className="px-2.5 py-2 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg transition-colors whitespace-nowrap"
                >
                  {t.auth.previewAthlete}
                </button>
                <button
                  type="button"
                  onClick={() => enterPreviewMode('admin')}
                  className="px-2.5 py-2 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg transition-colors whitespace-nowrap"
                >
                  {t.auth.previewAdmin}
                </button>
              </div>
            </div>
          </div>
        </section>

        <section className="lg:col-span-6 flex items-stretch">
          <div className="relative w-full rounded-xl overflow-hidden border border-slate-200 bg-slate-900 min-h-[440px]">
            {!imgFailed ? (
              <img
                src="/src/assets/images/hero_studio_training_1795400778525.jpg"
                alt="Minimalistisches deutsches Personal-Training-Studio mit Langhanteln und Turnringen"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-slate-800 via-slate-900 to-emerald-950" />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/40 to-transparent flex flex-col justify-end p-8">
              <p className="text-xs font-medium text-emerald-300 mb-2">
                DACH Coaching Workspace · DE / EN / PT
              </p>
              <h2 className="text-3xl font-bold text-white tracking-tight text-balance">
                {t.auth.heroHeadline}
              </h2>
              <p className="mt-3 text-sm text-slate-200 max-w-lg leading-relaxed">
                {t.auth.heroSub}
              </p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
};
