import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {
  decodeHeaderFileName,
  extractBearerToken,
  isConversationParticipant,
  parseSingleByteRange,
  prepareValidatedChatUpload,
  resolveConfinedChatMediaPath,
} from './chatMediaServer';

test('extractBearerToken validates JWT bearer header strictly', () => {
  const sampleJwt = `${'a'.repeat(30)}.${'b'.repeat(20)}.${'c'.repeat(20)}`;
  assert.equal(extractBearerToken(`Bearer ${sampleJwt}`), sampleJwt);
  assert.equal(extractBearerToken([`  Bearer ${sampleJwt}  `]), sampleJwt);
  assert.equal(extractBearerToken('Basic abc123'), null);
  assert.equal(extractBearerToken('Bearer short'), null);
  assert.equal(extractBearerToken(undefined), null);
});

test('isConversationParticipant enforces canonical two-user conversation IDs', () => {
  assert.equal(isConversationParticipant('athlete1_trainerA', 'athlete1'), true);
  assert.equal(isConversationParticipant('athlete1_trainerA', 'trainerA'), true);
  assert.equal(isConversationParticipant('athlete1_trainerA', 'athlete2'), false);
  assert.equal(isConversationParticipant('athlete1_athlete1', 'athlete1'), false);
  assert.equal(isConversationParticipant('../evil_trainerA', 'trainerA'), false);
  assert.equal(isConversationParticipant('singleid', 'singleid'), false);
});

test('decodeHeaderFileName safely decodes URI components and blocks traversal', () => {
  assert.equal(
    decodeHeaderFileName(encodeURIComponent('Captura de tela (1).png')),
    'Captura_de_tela_1_.png'
  );
  assert.equal(decodeHeaderFileName('../secret.pdf'), null);
  assert.equal(decodeHeaderFileName(encodeURIComponent('../secret.pdf')), null);
  assert.equal(decodeHeaderFileName(undefined), null);
});

test('resolveConfinedChatMediaPath prevents path traversal outside rootDir', () => {
  const rootDir = path.resolve('/tmp/formwerk-chat-media-test');
  const resolved = resolveConfinedChatMediaPath(
    rootDir,
    'athlete1_trainerA',
    'athlete1',
    '1733080000_plano.pdf'
  );
  assert.equal(
    resolved,
    path.resolve(rootDir, 'athlete1_trainerA', 'athlete1', '1733080000_plano.pdf')
  );

  assert.equal(
    resolveConfinedChatMediaPath(rootDir, 'athlete1_trainerA', 'athlete2', '1733080000_plano.pdf'),
    null
  );
  assert.equal(
    resolveConfinedChatMediaPath(rootDir, 'athlete1_trainerA', 'athlete1', '../evil.pdf'),
    null
  );
  assert.equal(
    resolveConfinedChatMediaPath(rootDir, 'athlete1_trainerA', 'athlete1', 'sub/file.pdf'),
    null
  );
});

test('parseSingleByteRange handles full, open-ended, suffix, and invalid byte ranges', () => {
  assert.deepEqual(parseSingleByteRange(undefined, 1000), { hasRange: false });
  assert.deepEqual(parseSingleByteRange('bytes=0-499', 1000), {
    hasRange: true,
    ok: true,
    start: 0,
    end: 499,
  });
  assert.deepEqual(parseSingleByteRange('bytes=500-', 1000), {
    hasRange: true,
    ok: true,
    start: 500,
    end: 999,
  });
  assert.deepEqual(parseSingleByteRange('bytes=-200', 1000), {
    hasRange: true,
    ok: true,
    start: 800,
    end: 999,
  });
  assert.deepEqual(parseSingleByteRange('bytes=1500-2000', 1000), {
    hasRange: true,
    ok: false,
  });
  assert.deepEqual(parseSingleByteRange('bytes=0-10,20-30', 1000), {
    hasRange: true,
    ok: false,
  });
});

test('prepareValidatedChatUpload accepts image/pdf/video up to 50 MB and rejects unauthorized or unsafe payloads', () => {
  const validPhoto = prepareValidatedChatUpload({
    conversationId: 'athlete1_trainerA',
    uid: 'athlete1',
    rawFileName: encodeURIComponent('Treino Foto.png'),
    contentType: 'image/png',
    expectedKind: 'image',
    byteLength: 40 * 1024 * 1024,
    nowMs: 1733080000000,
    uniqueSuffix: 'abc123',
  });
  assert.equal(validPhoto.ok, true);
  if (validPhoto.ok) {
    assert.equal(validPhoto.kind, 'image');
    assert.equal(validPhoto.mimeType, 'image/png');
    assert.match(validPhoto.apiUrl, /^\/api\/chat-media\/athlete1_trainerA\/athlete1\//);
  }

  const validPdf = prepareValidatedChatUpload({
    conversationId: 'athlete1_trainerA',
    uid: 'trainerA',
    rawFileName: 'plano_hipertrofia.pdf',
    contentType: 'application/pdf',
    expectedKind: 'pdf',
    byteLength: 50 * 1024 * 1024,
    nowMs: 1733080000000,
  });
  assert.equal(validPdf.ok, true);

  const validVideo = prepareValidatedChatUpload({
    conversationId: 'athlete1_trainerA',
    uid: 'athlete1',
    rawFileName: 'agachamento.mp4',
    contentType: 'video/mp4',
    expectedKind: 'video',
    byteLength: 50 * 1024 * 1024,
    nowMs: 1733080000000,
  });
  assert.equal(validVideo.ok, true);

  const validAudioWebm = prepareValidatedChatUpload({
    conversationId: 'athlete1_trainerA',
    uid: 'athlete1',
    rawFileName: 'recado.webm',
    contentType: 'audio/webm;codecs=opus',
    expectedKind: 'audio',
    byteLength: 120_000,
    nowMs: 1733080000000,
  });
  assert.equal(validAudioWebm.ok, true);
  if (validAudioWebm.ok) {
    assert.equal(validAudioWebm.kind, 'audio');
    assert.equal(validAudioWebm.mimeType, 'audio/webm');
    assert.match(validAudioWebm.storedFileName, /\.weba$/);
  }

  const validAudioM4a = prepareValidatedChatUpload({
    conversationId: 'athlete1_trainerA',
    uid: 'trainerA',
    rawFileName: 'audio_20261208_170000.m4a',
    contentType: 'audio/mp4',
    expectedKind: 'audio',
    byteLength: 85_000,
    nowMs: 1733080000000,
  });
  assert.equal(validAudioM4a.ok, true);
  if (validAudioM4a.ok) {
    assert.equal(validAudioM4a.kind, 'audio');
    assert.equal(validAudioM4a.mimeType, 'audio/mp4');
  }

  const oversized = prepareValidatedChatUpload({
    conversationId: 'athlete1_trainerA',
    uid: 'athlete1',
    rawFileName: 'video_4k.mp4',
    contentType: 'video/mp4',
    expectedKind: 'video',
    byteLength: 50 * 1024 * 1024 + 1,
  });
  assert.equal(oversized.ok, false);
  if (!oversized.ok) {
    assert.equal(oversized.status, 413);
  }

  const nonParticipant = prepareValidatedChatUpload({
    conversationId: 'athlete1_trainerA',
    uid: 'outsider99',
    rawFileName: 'foto.png',
    contentType: 'image/png',
    byteLength: 2048,
  });
  assert.equal(nonParticipant.ok, false);
  if (!nonParticipant.ok) {
    assert.equal(nonParticipant.status, 403);
  }

  const blockedSvg = prepareValidatedChatUpload({
    conversationId: 'athlete1_trainerA',
    uid: 'athlete1',
    rawFileName: 'xss.svg',
    contentType: 'image/svg+xml',
    byteLength: 1024,
  });
  assert.equal(blockedSvg.ok, false);
  if (!blockedSvg.ok) {
    assert.equal(blockedSvg.status, 400);
  }

  const traversalName = prepareValidatedChatUpload({
    conversationId: 'athlete1_trainerA',
    uid: 'athlete1',
    rawFileName: encodeURIComponent('../evil.pdf'),
    contentType: 'application/pdf',
    byteLength: 1024,
  });
  assert.equal(traversalName.ok, false);
  if (!traversalName.ok) {
    assert.equal(traversalName.status, 400);
  }
});
