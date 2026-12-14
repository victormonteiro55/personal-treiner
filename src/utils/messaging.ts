import type {
  AppLanguage,
  ChatAttachmentKind,
  ChatMessage,
  Conversation,
  UserDirectoryEntry,
} from '../types/fitness.ts';
import {
  ALLOWED_AUDIO_MIME_TYPES,
  ALLOWED_DOCUMENT_MIME_TYPES,
  ALLOWED_IMAGE_MIME_TYPES,
  ALLOWED_VIDEO_MIME_TYPES,
  resolveAttachmentMimeType,
  sanitizeStorageFileName,
  validateStorageUpload,
} from './storageSecurity.ts';

const AVATAR_COLORS = [
  'bg-emerald-600',
  'bg-sky-600',
  'bg-indigo-600',
  'bg-amber-600',
  'bg-teal-600',
  'bg-rose-600',
  'bg-violet-600',
  'bg-cyan-700',
] as const;

export function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter((p) => p.length > 0);
  if (parts.length === 0) return 'FW';
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function getAvatarColorClass(uid: string): string {
  let hash = 0;
  for (let i = 0; i < uid.length; i += 1) {
    hash = (hash * 31 + uid.charCodeAt(i)) >>> 0;
  }
  return AVATAR_COLORS[hash % AVATAR_COLORS.length];
}

function isSameCalendarDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function getLocale(language: AppLanguage): string {
  if (language === 'pt') return 'pt-BR';
  if (language === 'en') return 'en-US';
  return 'de-DE';
}

export function formatChatListTime(
  iso: string,
  language: AppLanguage,
  now: Date = new Date()
): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';

  const locale = getLocale(language);
  if (isSameCalendarDay(date, now)) {
    return date.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
  }

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (isSameCalendarDay(date, yesterday)) {
    if (language === 'pt') return 'Ontem';
    if (language === 'en') return 'Yesterday';
    return 'Gestern';
  }

  const diffDays = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays >= 0 && diffDays < 7) {
    return date.toLocaleDateString(locale, { weekday: 'short' });
  }

  return date.toLocaleDateString(locale, { day: '2-digit', month: '2-digit' });
}

export function formatChatDayLabel(
  iso: string,
  language: AppLanguage,
  now: Date = new Date()
): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';

  if (isSameCalendarDay(date, now)) {
    if (language === 'pt') return 'Hoje';
    if (language === 'en') return 'Today';
    return 'Heute';
  }

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (isSameCalendarDay(date, yesterday)) {
    if (language === 'pt') return 'Ontem';
    if (language === 'en') return 'Yesterday';
    return 'Gestern';
  }

  return date.toLocaleDateString(getLocale(language), {
    day: '2-digit',
    month: 'long',
    year: date.getFullYear() !== now.getFullYear() ? 'numeric' : undefined,
  });
}

export function getCalendarDayKey(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export interface SidebarFilterResult {
  matchingConversations: Conversation[];
  discoverableUsers: UserDirectoryEntry[];
}

export function filterConversationsAndContacts(params: {
  currentUid: string;
  conversations: Conversation[];
  directory: UserDirectoryEntry[];
  extraResolvedUser?: UserDirectoryEntry | null;
  searchTerm: string;
}): SidebarFilterResult {
  const term = params.searchTerm.trim().toLowerCase();

  const peerIdsWithConv = new Set<string>();
  const usernameByUid = new Map<string, string>();
  for (const entry of params.directory) {
    usernameByUid.set(entry.uid, entry.usernameLower || entry.username.toLowerCase());
  }

  const matchingConversations = params.conversations.filter((conv) => {
    const isA = conv.userAId === params.currentUid;
    const peerId = isA ? conv.userBId : conv.userAId;
    const peerName = (isA ? conv.userBName : conv.userAName).toLowerCase();
    const peerUsername = usernameByUid.get(peerId) ?? '';
    const lastMsg = (conv.lastMessage ?? '').toLowerCase();
    peerIdsWithConv.add(peerId);

    if (!term) return true;
    return (
      peerName.includes(term) ||
      peerUsername.includes(term) ||
      lastMsg.includes(term)
    );
  });

  const combinedDirectory: UserDirectoryEntry[] = [...params.directory];
  if (
    params.extraResolvedUser &&
    params.extraResolvedUser.uid !== params.currentUid &&
    !combinedDirectory.some((u) => u.uid === params.extraResolvedUser!.uid)
  ) {
    combinedDirectory.unshift(params.extraResolvedUser);
  }

  const discoverableUsers = combinedDirectory.filter((user) => {
    if (user.uid === params.currentUid || user.status !== 'active') return false;
    if (peerIdsWithConv.has(user.uid)) return false;

    if (!term) return true;
    return (
      user.displayName.toLowerCase().includes(term) ||
      user.username.toLowerCase().includes(term) ||
      (user.specialtyOrGoal ?? '').toLowerCase().includes(term) ||
      (params.extraResolvedUser?.uid === user.uid)
    );
  });

  discoverableUsers.sort((a, b) => a.displayName.localeCompare(b.displayName, 'de'));

  return {
    matchingConversations,
    discoverableUsers,
  };
}

export interface MessageGroupItem {
  message: ChatMessage;
  isFirstInGroup: boolean;
  isLastInGroup: boolean;
  showDayDivider: boolean;
  dayLabel: string;
}

export function buildMessageRenderList(
  messages: ChatMessage[],
  language: AppLanguage,
  now: Date = new Date()
): MessageGroupItem[] {
  return messages.map((msg, idx) => {
    const prev = idx > 0 ? messages[idx - 1] : null;
    const next = idx < messages.length - 1 ? messages[idx + 1] : null;
    const currentDay = getCalendarDayKey(msg.createdAt);
    const prevDay = prev ? getCalendarDayKey(prev.createdAt) : null;
    const nextDay = next ? getCalendarDayKey(next.createdAt) : null;

    const showDayDivider = currentDay !== prevDay;
    const isFirstInGroup = showDayDivider || !prev || prev.senderId !== msg.senderId;
    const isLastInGroup = !next || nextDay !== currentDay || next.senderId !== msg.senderId;

    return {
      message: msg,
      isFirstInGroup,
      isLastInGroup,
      showDayDivider,
      dayLabel: formatChatDayLabel(msg.createdAt, language, now),
    };
  });
}

export type ChatMediaValidationResult =
  | {
      ok: true;
      kind: ChatAttachmentKind;
      mimeType: string;
      safeFileName: string;
      sizeBytes: number;
    }
  | {
      ok: false;
      errorCode: 'empty' | 'unsafe_name' | 'invalid_type' | 'too_large';
    };

export function validateChatMediaFile(
  file: { name: string; type: string; size: number },
  expectedKind?: ChatAttachmentKind
): ChatMediaValidationResult {
  if (!Number.isFinite(file.size) || file.size <= 0) {
    return { ok: false, errorCode: 'empty' };
  }

  const safeFileName = sanitizeStorageFileName(file.name);
  if (!safeFileName) {
    return { ok: false, errorCode: 'unsafe_name' };
  }

  const mimeType = resolveAttachmentMimeType(safeFileName, file.type || '');
  if (!mimeType) {
    return { ok: false, errorCode: 'invalid_type' };
  }

  let kind: ChatAttachmentKind | null = null;
  if ((ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(mimeType)) {
    kind = 'image';
  } else if ((ALLOWED_DOCUMENT_MIME_TYPES as readonly string[]).includes(mimeType)) {
    kind = 'pdf';
  } else if ((ALLOWED_VIDEO_MIME_TYPES as readonly string[]).includes(mimeType)) {
    kind = 'video';
  } else if ((ALLOWED_AUDIO_MIME_TYPES as readonly string[]).includes(mimeType)) {
    kind = 'audio';
  }

  if (!kind || (expectedKind && kind !== expectedKind)) {
    return { ok: false, errorCode: 'invalid_type' };
  }

  const storageCheck = validateStorageUpload({
    area: 'conversation_attachment',
    fileName: safeFileName,
    contentType: mimeType,
    sizeBytes: file.size,
  });

  if (!storageCheck.valid) {
    if (storageCheck.reason?.includes('size')) {
      return { ok: false, errorCode: 'too_large' };
    }
    return { ok: false, errorCode: 'invalid_type' };
  }

  return {
    ok: true,
    kind,
    mimeType,
    safeFileName,
    sizeBytes: Math.round(file.size),
  };
}

const CHAT_MEDIA_API_PATH_REGEX =
  /^\/api\/chat-media\/[a-zA-Z0-9_-]{1,128}\/[a-zA-Z0-9_-]{1,128}\/[a-zA-Z0-9][a-zA-Z0-9._-]{2,127}$/;

export function isValidChatMediaApiUrl(url: string): boolean {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed || trimmed.length > 1000 || trimmed.includes('..')) return false;
  return CHAT_MEDIA_API_PATH_REGEX.test(trimmed);
}

export function isDirectAttachmentUrl(url: string): boolean {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed || trimmed.length > 1000) return false;
  if (trimmed.startsWith('blob:')) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function isSafeAttachmentUrl(url: string): boolean {
  return isDirectAttachmentUrl(url) || isValidChatMediaApiUrl(url);
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(mb >= 10 ? 0 : 1)} MB`;
}

export function formatAttachmentPreviewLabel(
  kind: ChatAttachmentKind,
  fileName: string,
  language: AppLanguage
): string {
  const labels: Record<AppLanguage, Record<ChatAttachmentKind, string>> = {
    pt: { image: 'Foto', pdf: 'PDF', video: 'Vídeo', audio: 'Áudio' },
    en: { image: 'Photo', pdf: 'PDF', video: 'Video', audio: 'Audio' },
    de: { image: 'Foto', pdf: 'PDF', video: 'Video', audio: 'Audio' },
  };
  const tag = labels[language][kind];
  const cleanName = fileName.trim().slice(0, 140);
  return `[${tag}] ${cleanName}`.slice(0, 400);
}

export const AUDIO_RECORDING_MAX_SECONDS = 300;

export interface AudioRecordingFormat {
  recorderMimeType?: string;
  uploadMimeType: string;
  extension: 'weba' | 'ogg' | 'm4a';
}

const AUDIO_RECORDING_CANDIDATES: ReadonlyArray<{
  mimeType: string;
  uploadMimeType: string;
  extension: 'weba' | 'ogg' | 'm4a';
}> = [
  { mimeType: 'audio/webm;codecs=opus', uploadMimeType: 'audio/webm', extension: 'weba' },
  { mimeType: 'audio/webm', uploadMimeType: 'audio/webm', extension: 'weba' },
  { mimeType: 'audio/ogg;codecs=opus', uploadMimeType: 'audio/ogg', extension: 'ogg' },
  { mimeType: 'audio/ogg', uploadMimeType: 'audio/ogg', extension: 'ogg' },
  { mimeType: 'audio/mp4;codecs=mp4a.40.2', uploadMimeType: 'audio/mp4', extension: 'm4a' },
  { mimeType: 'audio/mp4', uploadMimeType: 'audio/mp4', extension: 'm4a' },
];

export function pickSupportedAudioRecordingMime(
  isTypeSupported?: (mimeType: string) => boolean
): AudioRecordingFormat {
  if (typeof isTypeSupported === 'function') {
    for (const candidate of AUDIO_RECORDING_CANDIDATES) {
      try {
        if (isTypeSupported(candidate.mimeType)) {
          return {
            recorderMimeType: candidate.mimeType,
            uploadMimeType: candidate.uploadMimeType,
            extension: candidate.extension,
          };
        }
      } catch {
        // Continue checking fallback MIME candidates
      }
    }
  }
  return {
    uploadMimeType: 'audio/webm',
    extension: 'weba',
  };
}

export function normalizeRecordedAudioMime(
  rawMimeType: string | undefined,
  fallbackUploadMime = 'audio/webm'
): { uploadMimeType: string; extension: 'weba' | 'ogg' | 'm4a' | 'mp3' | 'wav' } {
  const clean = (rawMimeType || fallbackUploadMime).split(';')[0].trim().toLowerCase();
  if (clean === 'audio/ogg' || clean === 'application/ogg') {
    return { uploadMimeType: 'audio/ogg', extension: 'ogg' };
  }
  if (clean === 'audio/mp4' || clean === 'audio/x-m4a' || clean === 'audio/aac' || clean === 'video/mp4') {
    return { uploadMimeType: 'audio/mp4', extension: 'm4a' };
  }
  if (clean === 'audio/mpeg' || clean === 'audio/mp3') {
    return { uploadMimeType: 'audio/mpeg', extension: 'mp3' };
  }
  if (clean === 'audio/wav' || clean === 'audio/wave' || clean === 'audio/x-wav') {
    return { uploadMimeType: 'audio/wav', extension: 'wav' };
  }
  return { uploadMimeType: 'audio/webm', extension: 'weba' };
}

export function buildRecordedAudioFileName(
  mimeType: string | undefined,
  timestampMs: number = Date.now()
): string {
  const { extension } = normalizeRecordedAudioMime(mimeType);
  const d = new Date(Number.isFinite(timestampMs) ? timestampMs : Date.now());
  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp = [
    d.getUTCFullYear(),
    pad(d.getUTCMonth() + 1),
    pad(d.getUTCDate()),
    '_',
    pad(d.getUTCHours()),
    pad(d.getUTCMinutes()),
    pad(d.getUTCSeconds()),
  ].join('');
  return `audio_${stamp}.${extension}`;
}

export function formatAudioDuration(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds < 0) return '0:00';
  const clamped = Math.floor(totalSeconds);
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export type MicrophoneErrorCode = 'unsupported' | 'permission_denied' | 'no_device' | 'unknown';

export function mapMicrophoneErrorCode(err: unknown): MicrophoneErrorCode {
  if (typeof err !== 'object' || err === null) return 'unknown';
  const name = 'name' in err ? String((err as { name?: unknown }).name ?? '') : '';
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
    return 'permission_denied';
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError' || name === 'NotReadableError') {
    return 'no_device';
  }
  if (name === 'NotSupportedError' || name === 'TypeError') {
    return 'unsupported';
  }
  return 'unknown';
}

export function formatDeletedMessagePreview(language: AppLanguage): string {
  if (language === 'pt') return 'Mensagem apagada';
  if (language === 'en') return 'This message was deleted';
  return 'Diese Nachricht wurde gelöscht';
}

export function formatMessagePreviewText(
  message: Pick<ChatMessage, 'text' | 'attachment' | 'deletedForEveryone'>,
  language: AppLanguage
): string {
  if (message.deletedForEveryone) {
    return formatDeletedMessagePreview(language);
  }
  const cleanText = message.text.trim();
  if (cleanText) {
    return cleanText.slice(0, 400);
  }
  if (message.attachment) {
    return formatAttachmentPreviewLabel(
      message.attachment.kind,
      message.attachment.fileName,
      language
    );
  }
  return '';
}

export function canDeleteMessageForEveryone(
  message: Pick<ChatMessage, 'senderId' | 'deletedForEveryone'>,
  currentUid: string
): boolean {
  if (!currentUid) return false;
  return message.senderId === currentUid && !message.deletedForEveryone;
}

export function filterVisibleMessages(
  messages: ChatMessage[],
  currentUid: string
): ChatMessage[] {
  if (!currentUid) return messages;
  return messages.filter(
    (msg) => !Array.isArray(msg.deletedForUsers) || !msg.deletedForUsers.includes(currentUid)
  );
}

export const CHAT_MEDIA_CHUNK_BYTES = 650_000;

export function uint8ArrayToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64');
  }
  const CHUNK = 0x8000;
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += CHUNK) {
    parts.push(String.fromCharCode(...bytes.subarray(i, i + CHUNK)));
  }
  return btoa(parts.join(''));
}

export function base64ToUint8Array(base64: string): Uint8Array {
  if (typeof Buffer !== 'undefined') {
    const buf = Buffer.from(base64, 'base64');
    return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
  }
  const binary = atob(base64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export function splitBytesIntoBase64Chunks(
  bytes: Uint8Array,
  chunkSize: number = CHAT_MEDIA_CHUNK_BYTES
): string[] {
  if (bytes.length === 0) return [];
  const chunks: string[] = [];
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    chunks.push(uint8ArrayToBase64(bytes.subarray(offset, offset + chunkSize)));
  }
  return chunks;
}

export function reassembleBase64Chunks(chunks: string[]): Uint8Array {
  const decodedParts = chunks.map((c) => base64ToUint8Array(c));
  const totalLen = decodedParts.reduce((sum, part) => sum + part.length, 0);
  const result = new Uint8Array(totalLen);
  let offset = 0;
  for (const part of decodedParts) {
    result.set(part, offset);
    offset += part.length;
  }
  return result;
}

export function buildChatMediaId(
  nowMs: number = Date.now(),
  randomSuffix: string = Math.random().toString(36).slice(2, 8)
): string {
  const cleanStamp = Math.max(0, Math.floor(nowMs)).toString(36);
  const cleanSuffix = randomSuffix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 16) || 'm0';
  return `media_${cleanStamp}_${cleanSuffix}`.slice(0, 128);
}

export function shouldFallbackToFirestoreMediaChunks(
  status: number,
  contentTypeHeader: string,
  responseText: string
): boolean {
  if (status === 0 || status === 404 || status === 405 || status === 501 || status === 502 || status === 503 || status === 504) {
    return true;
  }

  let parsed: Record<string, unknown> | null = null;
  const trimmed = (responseText || '').trim();
  if (trimmed.startsWith('{')) {
    try {
      const candidate = JSON.parse(trimmed) as unknown;
      if (candidate && typeof candidate === 'object' && !Array.isArray(candidate)) {
        parsed = candidate as Record<string, unknown>;
      }
    } catch {
      parsed = null;
    }
  }

  const isJsonHeader = contentTypeHeader.toLowerCase().includes('application/json');

  if (status >= 200 && status < 300) {
    if (!isJsonHeader && !parsed) {
      return true;
    }
    return !(parsed && typeof parsed.attachment === 'object' && parsed.attachment !== null);
  }

  if (status === 400 || status === 401 || status === 403 || status === 413) {
    if (parsed && typeof parsed.code === 'string' && parsed.code.length > 0) {
      return false;
    }
    return true;
  }

  return status >= 500 || !parsed;
}
