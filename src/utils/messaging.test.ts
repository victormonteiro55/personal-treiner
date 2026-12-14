import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildChatMediaId,
  buildMessageRenderList,
  buildRecordedAudioFileName,
  canDeleteMessageForEveryone,
  filterConversationsAndContacts,
  filterVisibleMessages,
  formatAttachmentPreviewLabel,
  formatAudioDuration,
  formatChatListTime,
  formatDeletedMessagePreview,
  formatFileSize,
  formatMessagePreviewText,
  getAvatarColorClass,
  getInitials,
  isDirectAttachmentUrl,
  isSafeAttachmentUrl,
  isValidChatMediaApiUrl,
  mapMicrophoneErrorCode,
  normalizeRecordedAudioMime,
  pickSupportedAudioRecordingMime,
  reassembleBase64Chunks,
  shouldFallbackToFirestoreMediaChunks,
  splitBytesIntoBase64Chunks,
  validateChatMediaFile,
} from './messaging';
import { buildUniqueChatStorageFileName } from './storageSecurity';
import type { ChatMessage, Conversation, UserDirectoryEntry } from '../types/fitness';

test('getInitials extracts two-character initials cleanly', () => {
  assert.equal(getInitials('Jonas Becker'), 'JB');
  assert.equal(getInitials('Lena'), 'LE');
  assert.equal(getInitials('  '), 'FW');
});

test('getAvatarColorClass deterministically maps user IDs to Tailwind colors', () => {
  const c1 = getAvatarColorClass('uid_jonas');
  const c2 = getAvatarColorClass('uid_jonas');
  assert.equal(c1, c2);
  assert.match(c1, /^bg-/);
});

test('formatChatListTime distinguishes today, yesterday, and older dates', () => {
  const now = new Date('2026-11-23T15:00:00.000Z');
  const todayIso = '2026-11-23T12:30:00.000Z';
  const yesterdayIso = '2026-11-22T18:00:00.000Z';

  assert.match(formatChatListTime(todayIso, 'de', now), /\d{2}:\d{2}/);
  assert.equal(formatChatListTime(yesterdayIso, 'de', now), 'Gestern');
  assert.equal(formatChatListTime(yesterdayIso, 'pt', now), 'Ontem');
  assert.equal(formatChatListTime(yesterdayIso, 'en', now), 'Yesterday');
});

test('filterConversationsAndContacts deduplicates existing chat peers and discovers new contacts by name or username', () => {
  const conversations: Conversation[] = [
    {
      id: 'trainer_1_athlete_1',
      userAId: 'athlete_1',
      userBId: 'trainer_1',
      userAName: 'Lena Meyer',
      userBName: 'Lukas Weber',
      userARole: 'athlete',
      userBRole: 'trainer',
      lastMessage: 'Bis morgen!',
      unreadForA: 0,
      unreadForB: 1,
      createdAt: '2026-11-20T10:00:00.000Z',
      updatedAt: '2026-11-23T10:00:00.000Z',
    },
  ];

  const directory: UserDirectoryEntry[] = [
    {
      uid: 'trainer_1',
      displayName: 'Lukas Weber',
      username: 'lukas.weber',
      usernameLower: 'lukas.weber',
      emailHash: 'a'.repeat(64),
      role: 'trainer',
      status: 'active',
      createdAt: '2026-11-01T10:00:00.000Z',
      updatedAt: '2026-11-01T10:00:00.000Z',
    },
    {
      uid: 'athlete_1',
      displayName: 'Lena Meyer',
      username: 'lena.meyer',
      usernameLower: 'lena.meyer',
      emailHash: 'b'.repeat(64),
      role: 'athlete',
      status: 'active',
      createdAt: '2026-11-01T10:00:00.000Z',
      updatedAt: '2026-11-01T10:00:00.000Z',
    },
    {
      uid: 'athlete_2',
      displayName: 'Jonas Becker',
      username: 'jonas.becker',
      usernameLower: 'jonas.becker',
      emailHash: 'c'.repeat(64),
      role: 'athlete',
      status: 'active',
      createdAt: '2026-11-01T10:00:00.000Z',
      updatedAt: '2026-11-01T10:00:00.000Z',
    },
  ];

  const all = filterConversationsAndContacts({
    currentUid: 'trainer_1',
    conversations,
    directory,
    searchTerm: '',
  });
  assert.equal(all.matchingConversations.length, 1);
  assert.equal(all.discoverableUsers.length, 1);
  assert.equal(all.discoverableUsers[0].uid, 'athlete_2');

  const searchJonas = filterConversationsAndContacts({
    currentUid: 'trainer_1',
    conversations,
    directory,
    searchTerm: 'jonas',
  });
  assert.equal(searchJonas.matchingConversations.length, 0);
  assert.equal(searchJonas.discoverableUsers.length, 1);
  assert.equal(searchJonas.discoverableUsers[0].displayName, 'Jonas Becker');
});

test('buildMessageRenderList groups consecutive sender messages and adds day dividers', () => {
  const msgs: ChatMessage[] = [
    {
      id: 'm1',
      conversationId: 'c1',
      senderId: 'u1',
      recipientId: 'u2',
      senderName: 'Lukas',
      text: 'Hallo!',
      createdAt: '2026-11-22T09:00:00.000Z',
    },
    {
      id: 'm2',
      conversationId: 'c1',
      senderId: 'u1',
      recipientId: 'u2',
      senderName: 'Lukas',
      text: 'Wie lief das Training?',
      createdAt: '2026-11-22T09:01:00.000Z',
    },
    {
      id: 'm3',
      conversationId: 'c1',
      senderId: 'u2',
      recipientId: 'u1',
      senderName: 'Jonas',
      text: 'Super!',
      createdAt: '2026-11-23T10:00:00.000Z',
    },
  ];

  const grouped = buildMessageRenderList(msgs, 'de', new Date('2026-11-23T12:00:00.000Z'));
  assert.equal(grouped[0].showDayDivider, true);
  assert.equal(grouped[0].dayLabel, 'Gestern');
  assert.equal(grouped[0].isFirstInGroup, true);
  assert.equal(grouped[0].isLastInGroup, false);

  assert.equal(grouped[1].showDayDivider, false);
  assert.equal(grouped[1].isFirstInGroup, false);
  assert.equal(grouped[1].isLastInGroup, true);

  assert.equal(grouped[2].showDayDivider, true);
  assert.equal(grouped[2].dayLabel, 'Heute');
  assert.equal(grouped[2].isFirstInGroup, true);
});

test('validateChatMediaFile accepts valid photos, PDFs, and videos while rejecting invalid types or oversized payloads', () => {
  const photo = validateChatMediaFile(
    { name: 'forma_agachamento.png', type: 'image/png', size: 250_000 },
    'image'
  );
  assert.equal(photo.ok, true);
  if (photo.ok) {
    assert.equal(photo.kind, 'image');
    assert.equal(photo.mimeType, 'image/png');
  }

  const pdf = validateChatMediaFile(
    { name: 'plano_hipertrofia.pdf', type: 'application/pdf', size: 1_800_000 },
    'pdf'
  );
  assert.equal(pdf.ok, true);
  if (pdf.ok) {
    assert.equal(pdf.kind, 'pdf');
    assert.equal(pdf.mimeType, 'application/pdf');
  }

  const video = validateChatMediaFile(
    { name: 'execucao_supino.mp4', type: 'video/mp4', size: 12_000_000 },
    'video'
  );
  assert.equal(video.ok, true);
  if (video.ok) {
    assert.equal(video.kind, 'video');
    assert.equal(video.mimeType, 'video/mp4');
  }

  const audioWebm = validateChatMediaFile(
    { name: 'nota_voz.webm', type: 'audio/webm;codecs=opus', size: 64_000 },
    'audio'
  );
  assert.equal(audioWebm.ok, true);
  if (audioWebm.ok) {
    assert.equal(audioWebm.kind, 'audio');
    assert.equal(audioWebm.mimeType, 'audio/webm');
  }

  const audioSafari = validateChatMediaFile(
    { name: 'audio_20261208_170000.m4a', type: 'audio/mp4', size: 48_000 },
    'audio'
  );
  assert.equal(audioSafari.ok, true);
  if (audioSafari.ok) {
    assert.equal(audioSafari.kind, 'audio');
    assert.equal(audioSafari.mimeType, 'audio/mp4');
  }

  // Fallback MIME inference when OS provides empty MIME for .mov or .weba/.ogg
  const mov = validateChatMediaFile(
    { name: 'treino.mov', type: '', size: 4_000_000 },
    'video'
  );
  assert.equal(mov.ok, true);
  if (mov.ok) {
    assert.equal(mov.mimeType, 'video/quicktime');
  }

  const webaEmptyMime = validateChatMediaFile(
    { name: 'voice_note.weba', type: '', size: 12_000 },
    'audio'
  );
  assert.equal(webaEmptyMime.ok, true);
  if (webaEmptyMime.ok) {
    assert.equal(webaEmptyMime.kind, 'audio');
    assert.equal(webaEmptyMime.mimeType, 'audio/webm');
  }

  // Wrong expectedKind rejected
  assert.deepEqual(
    validateChatMediaFile({ name: 'photo.jpg', type: 'image/jpeg', size: 10_000 }, 'pdf'),
    { ok: false, errorCode: 'invalid_type' }
  );
  assert.deepEqual(
    validateChatMediaFile({ name: 'clip.webm', type: 'video/webm', size: 10_000 }, 'audio'),
    { ok: false, errorCode: 'invalid_type' }
  );

  // Photos, PDFs, and videos up to 50 MB accepted; >50 MB rejected
  assert.equal(
    validateChatMediaFile({ name: 'hd_photo.jpg', type: 'image/jpeg', size: 40 * 1024 * 1024 }, 'image').ok,
    true
  );
  assert.equal(
    validateChatMediaFile({ name: 'ebook_treino.pdf', type: 'application/pdf', size: 40 * 1024 * 1024 }, 'pdf').ok,
    true
  );
  assert.equal(
    validateChatMediaFile({ name: 'treino_4k.mp4', type: 'video/mp4', size: 40 * 1024 * 1024 }, 'video').ok,
    true
  );
  assert.deepEqual(
    validateChatMediaFile({ name: 'huge.jpg', type: 'image/jpeg', size: 55 * 1024 * 1024 }, 'image'),
    { ok: false, errorCode: 'too_large' }
  );
  assert.deepEqual(
    validateChatMediaFile({ name: 'huge.pdf', type: 'application/pdf', size: 55 * 1024 * 1024 }, 'pdf'),
    { ok: false, errorCode: 'too_large' }
  );
  assert.deepEqual(
    validateChatMediaFile({ name: 'huge.mp4', type: 'video/mp4', size: 55 * 1024 * 1024 }, 'video'),
    { ok: false, errorCode: 'too_large' }
  );

  // Real-world accented/parenthesized OS filenames & browser MIME quirks succeed
  const screenshot = validateChatMediaFile(
    { name: 'Captura de tela (1).png', type: 'image/png', size: 120_000 },
    'image'
  );
  assert.equal(screenshot.ok, true);
  if (screenshot.ok) {
    assert.equal(screenshot.safeFileName, 'Captura_de_tela_1_.png');
  }

  const leadingParens = validateChatMediaFile(
    { name: '(1) Vídeo Treino.mp4', type: 'video/mp4;codecs=avc1', size: 2_000_000 },
    'video'
  );
  assert.equal(leadingParens.ok, true);
  if (leadingParens.ok) {
    assert.equal(leadingParens.mimeType, 'video/mp4');
    assert.equal(leadingParens.safeFileName, '1_Video_Treino.mp4');
  }

  const movReportedAsMp4 = validateChatMediaFile(
    { name: 'agachamento.mov', type: 'video/mp4', size: 2_000_000 },
    'video'
  );
  assert.equal(movReportedAsMp4.ok, true);
  if (movReportedAsMp4.ok) {
    assert.equal(movReportedAsMp4.mimeType, 'video/quicktime');
  }

  // Dangerous extension or SVG blocked
  assert.deepEqual(
    validateChatMediaFile({ name: 'xss.svg', type: 'image/svg+xml', size: 2048 }),
    { ok: false, errorCode: 'invalid_type' }
  );
  assert.deepEqual(
    validateChatMediaFile({ name: 'empty.pdf', type: 'application/pdf', size: 0 }),
    { ok: false, errorCode: 'empty' }
  );
  assert.deepEqual(
    validateChatMediaFile({ name: '../evil.pdf', type: 'application/pdf', size: 1024 }),
    { ok: false, errorCode: 'unsafe_name' }
  );
});

test('isSafeAttachmentUrl, isDirectAttachmentUrl, isValidChatMediaApiUrl, formatFileSize, formatAttachmentPreviewLabel, unique filenames, and base64 chunk roundtrip behave safely', () => {
  assert.equal(isDirectAttachmentUrl('https://firebasestorage.googleapis.com/v0/b/x/o/a.pdf'), true);
  assert.equal(isDirectAttachmentUrl('blob:http://localhost:3000/1234-5678'), true);
  assert.equal(isDirectAttachmentUrl('/api/chat-media/u1_u2/u1/1733080000_photo.png'), false);

  assert.equal(isValidChatMediaApiUrl('/api/chat-media/u1_u2/u1/1733080000_photo.png'), true);
  assert.equal(isValidChatMediaApiUrl('/api/chat-media/u1_u2/u1/..%2Fsecret.png'), false);
  assert.equal(isValidChatMediaApiUrl('/api/chat-media/u1_u2/u1/../secret.png'), false);
  assert.equal(isValidChatMediaApiUrl('/api/other/u1_u2/u1/photo.png'), false);

  assert.equal(isSafeAttachmentUrl('https://firebasestorage.googleapis.com/v0/b/x/o/a.pdf'), true);
  assert.equal(isSafeAttachmentUrl('blob:http://localhost:3000/1234-5678'), true);
  assert.equal(isSafeAttachmentUrl('/api/chat-media/u1_u2/u1/1733080000_photo.png'), true);
  assert.equal(isSafeAttachmentUrl('javascript:alert(1)'), false);
  assert.equal(isSafeAttachmentUrl('http://insecure.example.com/a.jpg'), false);
  assert.equal(isSafeAttachmentUrl('data:text/html,<script>'), false);

  assert.equal(formatFileSize(512), '512 B');
  assert.equal(formatFileSize(2048), '2 KB');
  assert.equal(formatFileSize(5 * 1024 * 1024), '5.0 MB');

  assert.equal(formatAttachmentPreviewLabel('image', 'foto.jpg', 'pt'), '[Foto] foto.jpg');
  assert.equal(formatAttachmentPreviewLabel('pdf', 'treino.pdf', 'pt'), '[PDF] treino.pdf');
  assert.equal(formatAttachmentPreviewLabel('video', 'agachamento.mp4', 'pt'), '[Vídeo] agachamento.mp4');
  assert.equal(formatAttachmentPreviewLabel('audio', 'audio_01.weba', 'pt'), '[Áudio] audio_01.weba');
  assert.equal(formatAttachmentPreviewLabel('audio', 'audio_01.weba', 'en'), '[Audio] audio_01.weba');

  assert.deepEqual(
    pickSupportedAudioRecordingMime((m) => m === 'audio/mp4'),
    { recorderMimeType: 'audio/mp4', uploadMimeType: 'audio/mp4', extension: 'm4a' }
  );
  assert.deepEqual(
    pickSupportedAudioRecordingMime((m) => m === 'audio/webm;codecs=opus'),
    { recorderMimeType: 'audio/webm;codecs=opus', uploadMimeType: 'audio/webm', extension: 'weba' }
  );
  assert.deepEqual(normalizeRecordedAudioMime('audio/ogg;codecs=opus'), {
    uploadMimeType: 'audio/ogg',
    extension: 'ogg',
  });
  assert.equal(
    buildRecordedAudioFileName('audio/mp4;codecs=mp4a.40.2', Date.UTC(2026, 11, 8, 17, 5, 9)),
    'audio_20261208_170509.m4a'
  );
  assert.equal(formatAudioDuration(0), '0:00');
  assert.equal(formatAudioDuration(65), '1:05');
  assert.equal(formatAudioDuration(-3), '0:00');
  assert.equal(mapMicrophoneErrorCode({ name: 'NotAllowedError' }), 'permission_denied');
  assert.equal(mapMicrophoneErrorCode({ name: 'NotFoundError' }), 'no_device');
  assert.equal(mapMicrophoneErrorCode({ name: 'NotSupportedError' }), 'unsupported');

  const unique = buildUniqueChatStorageFileName('meu treino.mp4', 1733080000000);
  assert.equal(unique, '1733080000000_meu_treino.mp4');

  const raw = new Uint8Array(1_500_000);
  for (let i = 0; i < raw.length; i += 1) {
    raw[i] = i % 251;
  }
  const chunks = splitBytesIntoBase64Chunks(raw);
  assert.equal(chunks.length, 3);
  const restored = reassembleBase64Chunks(chunks);
  assert.equal(restored.length, raw.length);
  assert.deepEqual(restored, raw);
});

test('WhatsApp-style delete helpers enforce delete-for-everyone eligibility, per-user hiding, and grouping integrity', () => {
  const msgs: ChatMessage[] = [
    {
      id: 'm1',
      conversationId: 'c1',
      senderId: 'u1',
      recipientId: 'u2',
      senderName: 'Lukas',
      text: 'Bom dia!',
      createdAt: '2026-11-22T09:00:00.000Z',
    },
    {
      id: 'm2',
      conversationId: 'c1',
      senderId: 'u2',
      recipientId: 'u1',
      senderName: 'Jonas',
      text: 'Apague só para mim',
      deletedForUsers: ['u1'],
      createdAt: '2026-11-22T09:05:00.000Z',
    },
    {
      id: 'm3',
      conversationId: 'c1',
      senderId: 'u1',
      recipientId: 'u2',
      senderName: 'Lukas',
      text: '',
      deletedForEveryone: true,
      deletedAt: '2026-11-22T09:06:00.000Z',
      createdAt: '2026-11-22T09:05:30.000Z',
    },
  ];

  assert.equal(canDeleteMessageForEveryone(msgs[0], 'u1'), true);
  assert.equal(canDeleteMessageForEveryone(msgs[0], 'u2'), false);
  assert.equal(canDeleteMessageForEveryone(msgs[1], 'u1'), false);
  assert.equal(canDeleteMessageForEveryone(msgs[2], 'u1'), false);

  const visibleForU1 = filterVisibleMessages(msgs, 'u1');
  assert.deepEqual(
    visibleForU1.map((m) => m.id),
    ['m1', 'm3']
  );

  const visibleForU2 = filterVisibleMessages(msgs, 'u2');
  assert.deepEqual(
    visibleForU2.map((m) => m.id),
    ['m1', 'm2', 'm3']
  );

  const groupedU1 = buildMessageRenderList(visibleForU1, 'pt', new Date('2026-11-23T12:00:00.000Z'));
  assert.equal(groupedU1.length, 2);
  assert.equal(groupedU1[0].isFirstInGroup, true);
  assert.equal(groupedU1[1].isFirstInGroup, false);

  assert.equal(formatDeletedMessagePreview('pt'), 'Mensagem apagada');
  assert.equal(formatDeletedMessagePreview('en'), 'This message was deleted');
  assert.equal(formatDeletedMessagePreview('de'), 'Diese Nachricht wurde gelöscht');
  assert.equal(formatMessagePreviewText(msgs[2], 'pt'), 'Mensagem apagada');
  assert.equal(formatMessagePreviewText(msgs[0], 'pt'), 'Bom dia!');
});

test('shouldFallbackToFirestoreMediaChunks triggers on static hosts/404/405/HTML fallback and preserves real API errors', () => {
  // Static host / Cloudflare Workers errors or HTML SPA fallbacks trigger Firestore chunk fallback
  assert.equal(shouldFallbackToFirestoreMediaChunks(0, '', ''), true);
  assert.equal(shouldFallbackToFirestoreMediaChunks(404, 'text/html', '<html>Not Found</html>'), true);
  assert.equal(shouldFallbackToFirestoreMediaChunks(405, 'text/plain', 'Method Not Allowed'), true);
  assert.equal(
    shouldFallbackToFirestoreMediaChunks(200, 'text/html; charset=utf-8', '<!doctype html><html></html>'),
    true
  );
  assert.equal(shouldFallbackToFirestoreMediaChunks(502, 'text/plain', 'Bad Gateway'), true);

  // Express API valid response and genuine JSON validation/auth errors do NOT fall back
  assert.equal(
    shouldFallbackToFirestoreMediaChunks(
      201,
      'application/json',
      JSON.stringify({ attachment: { kind: 'audio', url: '/api/chat-media/a_b/a/123.weba' } })
    ),
    false
  );
  assert.equal(
    shouldFallbackToFirestoreMediaChunks(
      413,
      'application/json',
      JSON.stringify({ code: 'TOO_LARGE', error: 'Too large' })
    ),
    false
  );
  assert.equal(
    shouldFallbackToFirestoreMediaChunks(
      401,
      'application/json',
      JSON.stringify({ code: 'UNAUTHORIZED', error: 'Auth required' })
    ),
    false
  );

  const id = buildChatMediaId(1733080000000, 'abc123');
  assert.match(id, /^[a-zA-Z0-9_-]{4,128}$/);
  assert.deepEqual(normalizeRecordedAudioMime('video/mp4'), {
    uploadMimeType: 'audio/mp4',
    extension: 'm4a',
  });
});
