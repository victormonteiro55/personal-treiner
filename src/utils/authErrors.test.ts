import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSafeGoogleDisplayName,
  buildSafeGoogleUsername,
  detectAuthRuntimeContext,
  extractFirebaseAuthCode,
  formatFirebaseAuthError,
  resolveInitialLanguage,
  shouldFallbackToRedirect,
} from './authErrors';

test('resolveInitialLanguage honors saved preference and falls back to mobile browser locale', () => {
  assert.equal(resolveInitialLanguage('pt', 'de-DE'), 'pt');
  assert.equal(resolveInitialLanguage('en', 'pt-BR'), 'en');
  assert.equal(resolveInitialLanguage(null, 'pt-BR'), 'pt');
  assert.equal(resolveInitialLanguage(null, 'en-US'), 'en');
  assert.equal(resolveInitialLanguage(null, 'de-AT'), 'de');
  assert.equal(resolveInitialLanguage('fr', 'es-ES'), 'de');
});

test('extractFirebaseAuthCode reads code property or auth/* code from message string', () => {
  assert.equal(extractFirebaseAuthCode({ code: 'auth/unauthorized-domain' }), 'auth/unauthorized-domain');
  assert.equal(
    extractFirebaseAuthCode(new Error('Firebase: Error (auth/popup-blocked).')),
    'auth/popup-blocked'
  );
  assert.equal(extractFirebaseAuthCode(new Error('Unknown error')), null);
});

test('buildSafeGoogleDisplayName and buildSafeGoogleUsername always satisfy Firestore rules bounds', () => {
  assert.equal(buildSafeGoogleDisplayName('A', 'joao@example.com'), 'joao');
  assert.equal(buildSafeGoogleDisplayName('', 'x@example.com'), 'FormWerk User');
  assert.equal(buildSafeGoogleDisplayName('Victor Monteiro', 'v@example.com'), 'Victor Monteiro');

  const u1 = buildSafeGoogleUsername('João Silva!', 'joao@example.com', 'uid123456789');
  assert.match(u1, /^[a-zA-Z0-9_.-]{2,40}$/);
  assert.equal(u1, 'joaosilva_uid123');

  const u2 = buildSafeGoogleUsername('!!!', 'a@b.com', 'abc123');
  assert.match(u2, /^[a-zA-Z0-9_.-]{2,40}$/);
});

test('detectAuthRuntimeContext and shouldFallbackToRedirect identify mobile PWA, in-app WebView, and iframe safely', () => {
  const iosStandalone = detectAuthRuntimeContext({
    hostname: 'meintrainer.workers.dev',
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148',
    isStandalone: true,
    isInIframe: false,
  });
  assert.equal(iosStandalone.isIOS, true);
  assert.equal(iosStandalone.isMobile, true);
  assert.equal(iosStandalone.isStandalonePwa, true);
  assert.equal(iosStandalone.isEmbeddedInAppBrowser, false);
  assert.equal(shouldFallbackToRedirect('auth/popup-blocked', iosStandalone), true);
  assert.equal(shouldFallbackToRedirect('auth/internal-error', iosStandalone), true);
  assert.equal(shouldFallbackToRedirect('auth/popup-closed-by-user', iosStandalone), false);

  const iframeCtx = detectAuthRuntimeContext({
    hostname: 'ais-dev.run.app',
    userAgent: 'Mozilla/5.0 (Linux; Android 14)',
    isStandalone: false,
    isInIframe: true,
  });
  assert.equal(shouldFallbackToRedirect('auth/popup-blocked', iframeCtx), false);

  const whatsappWebview = detectAuthRuntimeContext({
    hostname: 'meintrainer.workers.dev',
    userAgent:
      'Mozilla/5.0 (Linux; Android 14; Pixel 8 Build/AP1A) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/123.0 Mobile Safari/537.36 WhatsApp/2.24',
    isStandalone: false,
    isInIframe: false,
  });
  assert.equal(whatsappWebview.isEmbeddedInAppBrowser, true);
});

test('formatFirebaseAuthError never exposes Firebase technical strings and guides mobile/PWA errors clearly', () => {
  const cases = [
    formatFirebaseAuthError({ code: 'auth/unauthorized-domain' }, 'pt', 'meintrainer.workers.dev', 'google'),
    formatFirebaseAuthError(new Error('Firebase: Error (auth/operation-not-allowed).'), 'pt', 'localhost', 'google'),
    formatFirebaseAuthError(new Error('Firebase: Error (auth/operation-not-allowed).'), 'de', 'localhost', 'email'),
    formatFirebaseAuthError({ code: 'auth/network-request-failed' }, 'en', 'localhost', 'google'),
    formatFirebaseAuthError(new Error('Firebase: Error (auth/invalid-api-key).'), 'pt', 'localhost', 'google'),
    formatFirebaseAuthError({ code: 'auth/redirect-cancelled-by-user' }, 'pt', 'meintrainer.workers.dev', 'google'),
    formatFirebaseAuthError({ code: 'auth/redirect-operation-pending' }, 'pt', 'meintrainer.workers.dev', 'google'),
  ];

  for (const result of cases) {
    assert.doesNotMatch(result.message, /firebase|identitytoolkit|auth\//i);
    assert.equal(result.setupHint, null);
  }

  const pwaBlocked = formatFirebaseAuthError(
    { code: 'auth/popup-blocked' },
    'pt',
    { hostname: 'meintrainer.workers.dev', isStandalonePwa: true, isMobile: true },
    'google'
  );
  assert.equal(pwaBlocked.setupHint, 'mobile_pwa_auth');
  assert.match(pwaBlocked.message, /app instalado/i);
  assert.doesNotMatch(pwaBlocked.message, /firebase/i);

  const webStorage = formatFirebaseAuthError(
    { code: 'auth/missing-initial-state' },
    'pt',
    { hostname: 'meintrainer.workers.dev', isStandalonePwa: true, isMobile: true },
    'google'
  );
  assert.equal(webStorage.setupHint, 'mobile_pwa_auth');
  assert.doesNotMatch(webStorage.message, /firebase/i);

  const inApp = formatFirebaseAuthError(
    { code: 'auth/internal-error' },
    'pt',
    { hostname: 'meintrainer.workers.dev', isEmbeddedInAppBrowser: true, isMobile: true },
    'google'
  );
  assert.equal(inApp.setupHint, 'in_app_browser');
  assert.doesNotMatch(inApp.message, /firebase/i);
});
