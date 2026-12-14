import type { AppLanguage } from '../types/fitness';
import {
  extractErrorMessageText,
  getQuotaExceededMessage,
  isFirestoreQuotaError,
} from './firestoreErrors';

export type AuthSetupHint =
  | 'mobile_pwa_auth'
  | 'in_app_browser'
  | null;

export interface FormattedAuthError {
  message: string;
  setupHint: AuthSetupHint;
}

export interface AuthRuntimeContext {
  hostname: string;
  isStandalonePwa: boolean;
  isEmbeddedInAppBrowser: boolean;
  isMobile: boolean;
  isIOS: boolean;
  isInIframe: boolean;
}

export function detectAuthRuntimeContext(overrides?: {
  hostname?: string;
  userAgent?: string;
  isStandalone?: boolean;
  isInIframe?: boolean;
}): AuthRuntimeContext {
  const hasWindow = typeof window !== 'undefined';
  const hostname =
    overrides?.hostname !== undefined
      ? overrides.hostname.trim()
      : hasWindow
        ? window.location.hostname.trim()
        : '';

  const userAgent =
    overrides?.userAgent !== undefined
      ? overrides.userAgent
      : typeof navigator !== 'undefined'
        ? navigator.userAgent
        : '';

  const uaLower = userAgent.toLowerCase();
  const isIOS = /iphone|ipad|ipod/.test(uaLower);
  const isMobile = /android|iphone|ipad|ipod|mobile/.test(uaLower);
  const isEmbeddedInAppBrowser =
    /\bwv\b|fban|fbav|instagram|whatsapp|line\/|micromessenger|snapchat|bytedance|tiktok/i.test(
      userAgent
    );

  let isStandalonePwa = false;
  if (overrides?.isStandalone !== undefined) {
    isStandalonePwa = overrides.isStandalone;
  } else if (hasWindow) {
    const mediaStandalone =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(display-mode: standalone)').matches;
    const iosStandalone =
      typeof navigator !== 'undefined' &&
      (navigator as Navigator & { standalone?: boolean }).standalone === true;
    isStandalonePwa = Boolean(mediaStandalone || iosStandalone);
  }

  let isInIframe = false;
  if (overrides?.isInIframe !== undefined) {
    isInIframe = overrides.isInIframe;
  } else if (hasWindow) {
    try {
      isInIframe = window.self !== window.top;
    } catch {
      isInIframe = true;
    }
  }

  return {
    hostname,
    isStandalonePwa,
    isEmbeddedInAppBrowser,
    isMobile,
    isIOS,
    isInIframe,
  };
}

export function shouldFallbackToRedirect(
  code: string | null,
  runtime: Pick<AuthRuntimeContext, 'isInIframe' | 'isStandalonePwa' | 'isMobile'>
): boolean {
  if (runtime.isInIframe) return false;
  if (code === 'auth/popup-blocked') return true;
  if ((runtime.isMobile || runtime.isStandalonePwa) && code === 'auth/internal-error') {
    return true;
  }
  return false;
}

export function extractFirebaseAuthCode(error: unknown): string | null {
  if (!error) return null;
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const rawCode = (error as { code?: unknown }).code;
    if (typeof rawCode === 'string' && rawCode.trim()) {
      return rawCode.trim().toLowerCase();
    }
  }
  const text = extractErrorMessageText(error).toLowerCase();
  const match = text.match(/auth\/[a-z0-9-]+/);
  return match ? match[0] : null;
}

export function buildSafeGoogleDisplayName(
  displayName: string | null | undefined,
  email: string
): string {
  const raw = (displayName ?? '').replace(/[\r\n\t]+/g, ' ').trim();
  if (raw.length >= 2) {
    return raw.slice(0, 80);
  }
  const local = email.split('@')[0]?.replace(/[\r\n\t]+/g, ' ').trim() ?? '';
  if (local.length >= 2) {
    return local.slice(0, 80);
  }
  return 'FormWerk User';
}

export function buildSafeGoogleUsername(
  displayName: string | null | undefined,
  email: string,
  uid: string
): string {
  const seedSource = (displayName ?? '').trim() || email.split('@')[0] || 'user';
  const asciiSeed = seedSource
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9_.-]/g, '')
    .replace(/^[._-]+|[._-]+$/g, '');

  const uidSuffix = uid.replace(/[^a-zA-Z0-9]/g, '').slice(0, 6) || 'user';
  const base = asciiSeed.length >= 2 ? asciiSeed.slice(0, 32) : 'user';
  const candidate = `${base}_${uidSuffix}`.slice(0, 40);
  return candidate.length >= 2 ? candidate : `u_${uidSuffix}`.slice(0, 40);
}

export function resolveInitialLanguage(
  storedLang?: string | null,
  navigatorLang?: string | null
): AppLanguage {
  if (storedLang === 'de' || storedLang === 'en' || storedLang === 'pt') {
    return storedLang;
  }
  const nav = (navigatorLang ?? '').trim().toLowerCase();
  if (nav.startsWith('pt')) return 'pt';
  if (nav.startsWith('en')) return 'en';
  if (nav.startsWith('de')) return 'de';
  return 'de';
}

function normalizeRuntimeArg(
  hostnameOrRuntime: string | Partial<AuthRuntimeContext> = ''
): AuthRuntimeContext {
  if (typeof hostnameOrRuntime === 'string') {
    return {
      hostname: hostnameOrRuntime.trim(),
      isStandalonePwa: false,
      isEmbeddedInAppBrowser: false,
      isMobile: false,
      isIOS: false,
      isInIframe: false,
    };
  }
  return {
    hostname: (hostnameOrRuntime.hostname ?? '').trim(),
    isStandalonePwa: Boolean(hostnameOrRuntime.isStandalonePwa),
    isEmbeddedInAppBrowser: Boolean(hostnameOrRuntime.isEmbeddedInAppBrowser),
    isMobile: Boolean(hostnameOrRuntime.isMobile),
    isIOS: Boolean(hostnameOrRuntime.isIOS),
    isInIframe: Boolean(hostnameOrRuntime.isInIframe),
  };
}

function isTechnicalProviderString(text: string): boolean {
  return /firebase|firestore|identitytoolkit|auth\/[a-z0-9-]+|permission-denied/i.test(text);
}

export function formatFirebaseAuthError(
  error: unknown,
  language: AppLanguage,
  hostnameOrRuntime: string | Partial<AuthRuntimeContext> = '',
  flow: 'email' | 'google' = 'email'
): FormattedAuthError {
  if (isFirestoreQuotaError(error)) {
    return {
      message: getQuotaExceededMessage(language),
      setupHint: null,
    };
  }

  const runtime = normalizeRuntimeArg(hostnameOrRuntime);
  const code = extractFirebaseAuthCode(error);

  if (code === 'auth/unauthorized-domain') {
    if (language === 'pt') {
      return {
        message:
          'O login com Google não está disponível neste endereço no momento. Acesse pelo link oficial do aplicativo ou entre com e-mail e senha.',
        setupHint: null,
      };
    }
    if (language === 'en') {
      return {
        message:
          'Google sign-in is not available from this web address right now. Please open the official app link or sign in with email and password.',
        setupHint: null,
      };
    }
    return {
      message:
        'Die Google-Anmeldung ist über diese Webadresse derzeit nicht verfügbar. Bitte nutzen Sie den offiziellen App-Link oder E-Mail & Passwort.',
      setupHint: null,
    };
  }

  if (code === 'auth/operation-not-allowed') {
    if (flow === 'google') {
      if (language === 'pt') {
        return {
          message:
            'O login com Google está temporariamente indisponível. Tente entrar com e-mail e senha.',
          setupHint: null,
        };
      }
      if (language === 'en') {
        return {
          message:
            'Google sign-in is temporarily unavailable. Please sign in with email and password.',
          setupHint: null,
        };
      }
      return {
        message:
          'Die Google-Anmeldung ist derzeit nicht verfügbar. Bitte melden Sie sich mit E-Mail und Passwort an.',
        setupHint: null,
      };
    }

    if (language === 'pt') {
      return {
        message:
          'O acesso por e-mail e senha não está disponível no momento. Tente continuar com o Google.',
        setupHint: null,
      };
    }
    if (language === 'en') {
      return {
        message:
          'Email and password sign-in is currently unavailable. Please try continuing with Google.',
        setupHint: null,
      };
    }
    return {
      message:
        'Die Anmeldung per E-Mail und Passwort ist derzeit nicht verfügbar. Bitte nutzen Sie die Google-Anmeldung.',
      setupHint: null,
    };
  }

  if (
    flow === 'google' &&
    runtime.isEmbeddedInAppBrowser &&
    (code === 'auth/popup-blocked' ||
      code === 'auth/popup-closed-by-user' ||
      code === 'auth/web-storage-unsupported' ||
      code === 'auth/missing-initial-state' ||
      code === 'auth/internal-error' ||
      code === 'auth/disallowed_useragent')
  ) {
    if (language === 'pt') {
      return {
        message:
          'O navegador interno deste app bloqueia o login com Google. Abra o link no Chrome ou Safari do celular.',
        setupHint: 'in_app_browser',
      };
    }
    if (language === 'en') {
      return {
        message:
          'This in-app browser blocks Google sign-in. Open the link in Chrome or Safari on your phone.',
        setupHint: 'in_app_browser',
      };
    }
    return {
      message:
        'Dieser In-App-Browser blockiert die Google-Anmeldung. Öffnen Sie den Link in Chrome oder Safari.',
      setupHint: 'in_app_browser',
    };
  }

  if (code === 'auth/web-storage-unsupported' || code === 'auth/missing-initial-state') {
    const mobileHint: AuthSetupHint = runtime.isEmbeddedInAppBrowser
      ? 'in_app_browser'
      : 'mobile_pwa_auth';
    if (language === 'pt') {
      return {
        message:
          'O navegador ou app instalado no celular bloqueou o armazenamento temporário exigido pelo login com Google.',
        setupHint: mobileHint,
      };
    }
    if (language === 'en') {
      return {
        message:
          'Your mobile browser or installed app blocked the temporary storage required for Google sign-in.',
        setupHint: mobileHint,
      };
    }
    return {
      message:
        'Der mobile Browser oder die installierte App blockiert den für Google Login benötigten Zwischenspeicher.',
      setupHint: mobileHint,
    };
  }

  if (
    flow === 'google' &&
    runtime.isStandalonePwa &&
    (code === 'auth/popup-blocked' ||
      code === 'auth/popup-closed-by-user' ||
      code === 'auth/internal-error')
  ) {
    if (language === 'pt') {
      return {
        message:
          'O app instalado no celular bloqueou a janela de login do Google. Abra no Chrome/Safari ou entre com e-mail e senha.',
        setupHint: 'mobile_pwa_auth',
      };
    }
    if (language === 'en') {
      return {
        message:
          'The installed mobile app blocked the Google sign-in window. Open in Chrome/Safari or sign in with email and password.',
        setupHint: 'mobile_pwa_auth',
      };
    }
    return {
      message:
        'Die installierte Mobile-App hat das Google-Anmeldefenster blockiert. Öffnen Sie die Seite in Chrome/Safari oder nutzen Sie E-Mail & Passwort.',
      setupHint: 'mobile_pwa_auth',
    };
  }

  if (code === 'auth/popup-blocked') {
    if (language === 'pt') {
      return {
        message:
          'O navegador bloqueou a janela do Google. Permita pop-ups para este site ou use o link direto no Chrome/Safari.',
        setupHint: runtime.isMobile ? 'mobile_pwa_auth' : null,
      };
    }
    if (language === 'en') {
      return {
        message:
          'Your browser blocked the Google sign-in popup. Allow popups for this site and try again.',
        setupHint: runtime.isMobile ? 'mobile_pwa_auth' : null,
      };
    }
    return {
      message:
        'Ihr Browser hat das Google-Anmeldefenster blockiert. Erlauben Sie Pop-ups für diese Seite und versuchen Sie es erneut.',
      setupHint: runtime.isMobile ? 'mobile_pwa_auth' : null,
    };
  }

  if (
    code === 'auth/popup-closed-by-user' ||
    code === 'auth/cancelled-popup-request' ||
    code === 'auth/redirect-cancelled-by-user'
  ) {
    if (language === 'pt') {
      return { message: 'Login com Google cancelado.', setupHint: null };
    }
    if (language === 'en') {
      return { message: 'Google sign-in cancelled.', setupHint: null };
    }
    return { message: 'Google-Anmeldung abgebrochen.', setupHint: null };
  }

  if (code === 'auth/redirect-operation-pending') {
    if (language === 'pt') {
      return {
        message: 'Já existe um login com Google em andamento. Aguarde um instante.',
        setupHint: null,
      };
    }
    if (language === 'en') {
      return {
        message: 'A Google sign-in is already in progress. Please wait a moment.',
        setupHint: null,
      };
    }
    return {
      message: 'Eine Google-Anmeldung läuft bereits. Bitte warten Sie einen Moment.',
      setupHint: null,
    };
  }

  if (code === 'auth/account-exists-with-different-credential') {
    if (language === 'pt') {
      return {
        message:
          'Já existe uma conta cadastrada com este e-mail usando outro método (como e-mail e senha).',
        setupHint: null,
      };
    }
    if (language === 'en') {
      return {
        message:
          'An account already exists with this email address using a different sign-in method.',
        setupHint: null,
      };
    }
    return {
      message:
        'Für diese E-Mail-Adresse existiert bereits ein Konto mit einer anderen Anmeldemethode.',
      setupHint: null,
    };
  }

  if (code === 'auth/network-request-failed') {
    if (language === 'pt') {
      return {
        message: 'Falha de conexão ao tentar entrar. Verifique sua internet e tente novamente.',
        setupHint: null,
      };
    }
    if (language === 'en') {
      return {
        message: 'Connection failed while signing in. Check your internet connection and try again.',
        setupHint: null,
      };
    }
    return {
      message:
        'Verbindungsfehler bei der Anmeldung. Bitte prüfen Sie Ihre Internetverbindung und versuchen Sie es erneut.',
      setupHint: null,
    };
  }

  if (code === 'auth/too-many-requests') {
    if (language === 'pt') {
      return {
        message: 'Muitas tentativas seguidas. Aguarde alguns instantes e tente novamente.',
        setupHint: null,
      };
    }
    if (language === 'en') {
      return {
        message: 'Too many attempts. Please wait a moment and try again.',
        setupHint: null,
      };
    }
    return {
      message: 'Zu viele Anmeldeversuche. Bitte warten Sie einen Moment und versuchen Sie es erneut.',
      setupHint: null,
    };
  }

  if (code === 'auth/user-disabled') {
    if (language === 'pt') {
      return { message: 'Esta conta foi desativada pelo administrador.', setupHint: null };
    }
    if (language === 'en') {
      return { message: 'This account has been disabled by an administrator.', setupHint: null };
    }
    return { message: 'Dieses Konto wurde von einem Administrator deaktiviert.', setupHint: null };
  }

  if (
    code === 'auth/invalid-credential' ||
    code === 'auth/wrong-password' ||
    code === 'auth/user-not-found'
  ) {
    if (language === 'pt') {
      return { message: 'E-mail ou senha incorretos.', setupHint: null };
    }
    if (language === 'en') {
      return { message: 'Email or password is incorrect.', setupHint: null };
    }
    return { message: 'E-Mail oder Passwort sind nicht korrekt.', setupHint: null };
  }

  if (code === 'auth/email-already-in-use') {
    if (language === 'pt') {
      return { message: 'Este e-mail já está cadastrado.', setupHint: null };
    }
    if (language === 'en') {
      return { message: 'This email address is already registered.', setupHint: null };
    }
    return { message: 'Diese E-Mail-Adresse ist bereits registriert.', setupHint: null };
  }

  const rawText = extractErrorMessageText(error);
  if (rawText && !isTechnicalProviderString(rawText)) {
    return { message: rawText, setupHint: null };
  }

  if (language === 'pt') {
    return {
      message:
        flow === 'google'
          ? 'Não foi possível concluir o login com Google. Tente novamente.'
          : 'Não foi possível concluir a autenticação. Tente novamente.',
      setupHint: null,
    };
  }
  if (language === 'en') {
    return {
      message:
        flow === 'google'
          ? 'Could not complete Google sign-in. Please try again.'
          : 'Could not complete authentication. Please try again.',
      setupHint: null,
    };
  }
  return {
    message:
      flow === 'google'
        ? 'Google-Anmeldung konnte nicht abgeschlossen werden. Bitte versuchen Sie es erneut.'
        : 'Anmeldung konnte nicht abgeschlossen werden. Bitte versuchen Sie es erneut.',
    setupHint: null,
  };
}
