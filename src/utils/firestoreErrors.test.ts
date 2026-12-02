import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractErrorMessageText,
  formatFirestoreErrorMessage,
  getQuotaExceededMessage,
  isFirestoreQuotaError,
} from './firestoreErrors';

test('isFirestoreQuotaError detects raw Error, code, and JSON-wrapped handleFirestoreError payloads', () => {
  const rawErr = new Error(
    'FirebaseError: [code=resource-exhausted]: Quota limit exceeded. Cause - Quota exceeded for quota metric Free daily write units per project'
  );
  assert.equal(isFirestoreQuotaError(rawErr), true);

  const wrappedErr = new Error(
    JSON.stringify({
      error: 'Quota limit exceeded (resource-exhausted)',
      operationType: 'create',
      path: 'conversations/a_b/mediaChunks/m_0',
    })
  );
  assert.equal(isFirestoreQuotaError(wrappedErr), true);
  assert.equal(extractErrorMessageText(wrappedErr), 'Quota limit exceeded (resource-exhausted)');

  const codedObj = { code: 'resource-exhausted', message: 'Quota exceeded' };
  assert.equal(isFirestoreQuotaError(codedObj), true);

  const permissionErr = new Error('Missing or insufficient permissions.');
  assert.equal(isFirestoreQuotaError(permissionErr), false);
});

test('formatFirestoreErrorMessage returns localized quota message or fallback', () => {
  const quotaErr = new Error('Quota exceeded for quota metric Free daily write units per project');
  assert.equal(
    formatFirestoreErrorMessage(quotaErr, 'pt', 'Erro genérico'),
    getQuotaExceededMessage('pt')
  );
  assert.equal(
    formatFirestoreErrorMessage(quotaErr, 'en', 'Generic error'),
    getQuotaExceededMessage('en')
  );
  assert.equal(
    formatFirestoreErrorMessage(quotaErr, 'de', 'Allgemeiner Fehler'),
    getQuotaExceededMessage('de')
  );

  const otherErr = new Error('Network timeout');
  assert.equal(formatFirestoreErrorMessage(otherErr, 'pt', 'Erro ao enviar.'), 'Erro ao enviar.');
});
