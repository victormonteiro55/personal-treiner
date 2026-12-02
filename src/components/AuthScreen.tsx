import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Globe, KeyRound, Moon, Sun } from 'lucide-react';
import firebaseConfig from '../../firebase-applet-config.json';
import heroStudioImg from '../assets/images/hero_studio_training_1795400778525.jpg';
import { useApp } from '../context/AppContext';
import type { AppLanguage } from '../types/fitness';
import { getQuotaExceededMessage, isFirestoreQuotaError } from '../utils/firestoreErrors';
import { isValidEmail, isValidUsername } from '../utils/validators';

type AuthMode = 'login' | 'register' | 'reset';

const AUTH_EXTRA_COPY: Record<
  AppLanguage,
  {
    invalidEmail: string;
    resetFailed: string;
    shortPassword: string;
    shortName: string;
    invalidUsername: string;
    authFailed: string;
    providerDisabled: string;
    invalidCredentials: string;
    emailInUse: string;
    googleCancelled: string;
    setupTipTitle: string;
    setupTipPrefix: string;
    setupTipSuffix: string;
    orDivider: string;
    heroAlt: string;
    trainerPlaceholder: string;
    athletePlaceholder: string;
  }
> = {
  de: {
    invalidEmail: 'Bitte geben Sie eine gültige E-Mail-Adresse ein.',
    resetFailed: 'Fehler beim Zurücksetzen.',
    shortPassword: 'Das Passwort muss mindestens 6 Zeichen lang sein.',
    shortName: 'Bitte geben Sie Ihren vollständigen Namen an (mind. 2 Zeichen).',
    invalidUsername: 'Der Benutzername benötigt 2–40 Zeichen (Buchstaben, Zahlen, _, ., -).',
    authFailed: 'Authentifizierung fehlgeschlagen.',
    providerDisabled:
      'E-Mail/Passwort-Anmeldung ist im Firebase-Projekt noch nicht aktiviert. Nutzen Sie Google-Anmeldung oder aktivieren Sie den Anbieter in der Firebase Console.',
    invalidCredentials: 'E-Mail oder Passwort sind nicht korrekt.',
    emailInUse: 'Diese E-Mail-Adresse ist bereits registriert.',
    googleCancelled: 'Google-Anmeldung abgebrochen.',
    setupTipTitle: 'Firebase Console Einrichtung (E-Mail/Passwort):',
    setupTipPrefix: 'Öffnen Sie Authentication → Sign-in method im Projekt',
    setupTipSuffix: 'und aktivieren Sie den Anbieter „E-Mail/Passwort“.',
    orDivider: 'oder',
    heroAlt: 'Minimalistisches deutsches Personal-Training-Studio mit Langhanteln und Turnringen',
    trainerPlaceholder: 'Kraftaufbau & Athletik',
    athletePlaceholder: 'Muskelaufbau & Fitness',
  },
  en: {
    invalidEmail: 'Please enter a valid email address.',
    resetFailed: 'Could not send password reset email.',
    shortPassword: 'Password must be at least 6 characters long.',
    shortName: 'Please enter your full name (at least 2 characters).',
    invalidUsername: 'Username requires 2–40 characters (letters, numbers, _, ., -).',
    authFailed: 'Authentication failed.',
    providerDisabled:
      'Email/password sign-in is not yet enabled in Firebase. Use Google sign-in or enable the provider in Firebase Console.',
    invalidCredentials: 'Email or password is incorrect.',
    emailInUse: 'This email address is already registered.',
    googleCancelled: 'Google sign-in cancelled.',
    setupTipTitle: 'Firebase Console setup (Email/Password):',
    setupTipPrefix: 'Open Authentication → Sign-in method in project',
    setupTipSuffix: 'and enable the Email/Password sign-in provider.',
    orDivider: 'or',
    heroAlt: 'Minimalist personal training studio with barbells and gymnastic rings',
    trainerPlaceholder: 'Strength & Conditioning',
    athletePlaceholder: 'Hypertrophy & Fitness',
  },
  pt: {
    invalidEmail: 'Por favor, informe um e-mail válido.',
    resetFailed: 'Erro ao enviar e-mail de redefinição.',
    shortPassword: 'A senha deve ter pelo menos 6 caracteres.',
    shortName: 'Por favor, informe seu nome completo (mín. 2 caracteres).',
    invalidUsername: 'O nome de usuário precisa ter entre 2 e 40 caracteres (letras, números, _, ., -).',
    authFailed: 'Falha na autenticação.',
    providerDisabled:
      'O login por e-mail/senha ainda não está ativado no Firebase. Use o login com Google ou ative o provedor no Firebase Console.',
    invalidCredentials: 'E-mail ou senha incorretos.',
    emailInUse: 'Este e-mail já está cadastrado.',
    googleCancelled: 'Login com Google cancelado.',
    setupTipTitle: 'Configuração no Firebase Console (E-mail/Senha):',
    setupTipPrefix: 'Abra Authentication → Sign-in method no projeto',
    setupTipSuffix: 'e ative o provedor de E-mail/Senha.',
    orDivider: 'ou',
    heroAlt: 'Estúdio minimalista de treinamento personalizado com barras e argolas',
    trainerPlaceholder: 'Força e Condicionamento',
    athletePlaceholder: 'Hipertrofia e Saúde',
  },
};

export const AuthScreen: React.FC = () => {
  const {
    t,
    language,
    setLanguage,
    theme,
    toggleTheme,
    loginWithEmail,
    registerWithEmail,
    loginWithGoogle,
    requestPasswordReset,
    enterPreviewMode,
    quotaExceeded,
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

  const copy = AUTH_EXTRA_COPY[language];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);
    setShowProviderSetupTip(false);

    if (!isValidEmail(email)) {
      setError(copy.invalidEmail);
      return;
    }

    if (mode === 'reset') {
      setSubmitting(true);
      try {
        await requestPasswordReset(email);
        setInfoMessage(t.auth.resetSent);
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : copy.resetFailed);
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (password.length < 6) {
      setError(copy.shortPassword);
      return;
    }

    if (mode === 'register') {
      if (displayName.trim().length < 2) {
        setError(copy.shortName);
        return;
      }
      if (!isValidUsername(username)) {
        setError(copy.invalidUsername);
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
      if (isFirestoreQuotaError(err)) {
        setError(getQuotaExceededMessage(language));
        return;
      }
      const msg = err instanceof Error ? err.message : copy.authFailed;
      if (msg.includes('operation-not-allowed')) {
        setShowProviderSetupTip(true);
        setError(copy.providerDisabled);
      } else if (msg.includes('invalid-credential') || msg.includes('wrong-password')) {
        setError(copy.invalidCredentials);
      } else if (msg.includes('email-already-in-use')) {
        setError(copy.emailInUse);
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
      if (isFirestoreQuotaError(err)) {
        setError(getQuotaExceededMessage(language));
      } else {
        setError(err instanceof Error ? err.message : copy.googleCancelled);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col">
      <header className="w-full border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-4">
          <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0">
            {t.brand}
          </span>
          <div className="flex items-center gap-3 sm:gap-4 shrink-0">
            <button
              type="button"
              data-testid="theme-toggle"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? t.common.theme.switchToLight : t.common.theme.switchToDark}
              aria-pressed={theme === 'dark'}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors"
            >
              {theme === 'dark' ? (
                <Sun className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
              ) : (
                <Moon className="w-3.5 h-3.5 text-slate-600" aria-hidden="true" />
              )}
              <span className="hidden sm:inline">
                {theme === 'dark' ? t.common.theme.light : t.common.theme.dark}
              </span>
            </button>
            <label htmlFor="auth-lang" className="sr-only">
              {t.common.language}
            </label>
            <div className="flex items-center gap-1.5 text-sm text-slate-600 dark:text-slate-300">
              <Globe className="w-4 h-4 text-slate-400 dark:text-slate-500" aria-hidden="true" />
              <select
                id="auth-lang"
                value={language}
                onChange={(e) => setLanguage(e.target.value as AppLanguage)}
                className="bg-transparent text-sm font-medium text-slate-700 dark:text-slate-200 focus:outline-none cursor-pointer"
              >
                <option value="de" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">Deutsch</option>
                <option value="en" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">English</option>
                <option value="pt" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">Português</option>
              </select>
            </div>
          </div>
        </div>
      </header>

      {quotaExceeded && (
        <div
          role="alert"
          className="bg-rose-50 dark:bg-rose-950/50 border-b border-rose-200 dark:border-rose-900/60 px-6 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-rose-900 dark:text-rose-200"
        >
          <span>{getQuotaExceededMessage(language)}</span>
          <button
            type="button"
            onClick={() => enterPreviewMode(role)}
            className="font-semibold underline hover:text-rose-950 dark:hover:text-rose-100 whitespace-nowrap"
          >
            {language === 'pt'
              ? 'Usar Modo de Visualização'
              : language === 'en'
                ? 'Switch to Preview Mode'
                : 'Vorschau-Modus nutzen'}
          </button>
        </div>
      )}

      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-10 grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
        <section className="lg:col-span-6 flex flex-col justify-center">
          <div className="max-w-md w-full mx-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8">
            <div className="mb-6">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                {mode === 'login'
                  ? t.auth.loginTitle
                  : mode === 'register'
                  ? t.auth.registerTitle
                  : t.auth.resetTitle}
              </h1>
              <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">{t.auth.noInviteHint}</p>
            </div>

            {mode !== 'reset' && (
              <div className="mb-5">
                <span className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-2">
                  {t.auth.roleLabel}
                </span>
                <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setRole('trainer')}
                    className={`px-3 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                      role === 'trainer'
                        ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-sm'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {t.auth.roleTrainer}
                  </button>
                  <button
                    type="button"
                    onClick={() => setRole('athlete')}
                    className={`px-3 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                      role === 'athlete'
                        ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-sm'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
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
                    <label htmlFor="auth-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      {t.auth.displayName}
                    </label>
                    <input
                      id="auth-name"
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="Lukas Weber"
                      className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                    />
                  </div>
                  <div>
                    <label htmlFor="auth-username" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      {t.auth.username}
                    </label>
                    <input
                      id="auth-username"
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="lukas.weber"
                      className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                    />
                  </div>
                </>
              )}

              <div>
                <label htmlFor="auth-email" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  {t.auth.email}
                </label>
                <input
                  id="auth-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@studio.de"
                  className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                />
              </div>

              {mode !== 'reset' && (
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label htmlFor="auth-password" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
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
                        className="text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:text-emerald-800 dark:hover:text-emerald-300"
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
                    className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                  />
                </div>
              )}

              {mode === 'register' && (
                <div>
                  <label htmlFor="auth-spec" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    {role === 'trainer' ? t.auth.specialtyLabel : t.auth.goalLabel}
                  </label>
                  <input
                    id="auth-spec"
                    type="text"
                    value={specialtyOrGoal}
                    onChange={(e) => setSpecialtyOrGoal(e.target.value)}
                    placeholder={
                      role === 'trainer' ? copy.trainerPlaceholder : copy.athletePlaceholder
                    }
                    className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                  />
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900/70 text-xs text-red-700 dark:text-red-300 leading-relaxed"
                >
                  {error}
                </div>
              )}

              {showProviderSetupTip && (
                <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/70 text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
                  <p className="font-semibold flex items-center gap-1.5">
                    <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                    {copy.setupTipTitle}
                  </p>
                  <p className="mt-1">
                    {copy.setupTipPrefix}{' '}
                    <span className="font-mono-tabular">{firebaseConfig.projectId}</span>{' '}
                    {copy.setupTipSuffix}
                  </p>
                </div>
              )}

              {infoMessage && (
                <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-200 flex items-start gap-2">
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
                  <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
                  <span className="text-xs text-slate-400 dark:text-slate-500">{copy.orDivider}</span>
                  <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
                </div>

                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={submitting}
                  className="w-full py-2.5 px-4 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-sm font-medium rounded-lg transition-colors"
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
                  className="text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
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
                  className="text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
                >
                  {mode === 'reset' ? t.auth.backToLogin : t.auth.switchToLogin}
                </button>
              )}
            </div>

            <div className="mt-6 pt-5 border-t border-slate-100 dark:border-slate-800">
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-2.5">{t.auth.previewCta}</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => enterPreviewMode('trainer')}
                  className="px-2.5 py-2 text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 rounded-lg transition-colors whitespace-nowrap"
                >
                  {t.auth.previewTrainer}
                </button>
                <button
                  type="button"
                  onClick={() => enterPreviewMode('athlete')}
                  className="px-2.5 py-2 text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 rounded-lg transition-colors whitespace-nowrap"
                >
                  {t.auth.previewAthlete}
                </button>
                <button
                  type="button"
                  onClick={() => enterPreviewMode('admin')}
                  className="px-2.5 py-2 text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 rounded-lg transition-colors whitespace-nowrap"
                >
                  {t.auth.previewAdmin}
                </button>
              </div>
            </div>
          </div>
        </section>

        <section className="lg:col-span-6 flex items-stretch">
          <div className="relative w-full rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-900 min-h-[440px]">
            {!imgFailed ? (
              <img
                src={heroStudioImg}
                alt={copy.heroAlt}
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
