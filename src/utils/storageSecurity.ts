export const STORAGE_LIMITS = {
  PROFILE_PHOTO_MAX_BYTES: 5 * 1024 * 1024,
  IMAGE_MAX_BYTES: 10 * 1024 * 1024,
  PDF_MAX_BYTES: 15 * 1024 * 1024,
  VIDEO_MAX_BYTES: 50 * 1024 * 1024,
  CHAT_FILE_MAX_BYTES: 50 * 1024 * 1024,
  CHAT_VIDEO_MAX_BYTES: 50 * 1024 * 1024,
  CHAT_AUDIO_MAX_BYTES: 50 * 1024 * 1024,
} as const;

export const ALLOWED_IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export const ALLOWED_DOCUMENT_MIME_TYPES = ['application/pdf'] as const;

export const ALLOWED_VIDEO_MIME_TYPES = [
  'video/mp4',
  'video/webm',
  'video/quicktime',
] as const;

export const ALLOWED_AUDIO_MIME_TYPES = [
  'audio/webm',
  'audio/ogg',
  'audio/mp4',
  'audio/mpeg',
  'audio/wav',
] as const;

export type ProfilePhotoVisibility = 'private' | 'connections' | 'directory';
export type StorageArea =
  | 'profile_photo'
  | 'user_private'
  | 'coaching_from_trainer'
  | 'coaching_from_athlete'
  | 'trainer_template'
  | 'conversation_attachment';

const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;
const SAFE_FILENAME_REGEX = /^[a-zA-Z0-9][a-zA-Z0-9._-]{2,127}$/;
const IMAGE_EXT_REGEX = /\.(jpg|jpeg|png|webp)$/i;
const PDF_EXT_REGEX = /\.pdf$/i;
const VIDEO_EXT_REGEX = /\.(mp4|m4v|webm|mov)$/i;
const AUDIO_EXT_REGEX = /\.(weba|webm|ogg|oga|m4a|mp3|wav)$/i;

const EXT_TO_MIME: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  pdf: 'application/pdf',
  mp4: 'video/mp4',
  m4v: 'video/mp4',
  webm: 'video/webm',
  mov: 'video/quicktime',
  weba: 'audio/webm',
  ogg: 'audio/ogg',
  oga: 'audio/ogg',
  m4a: 'audio/mp4',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
};

export function isValidStorageId(id: string): boolean {
  return typeof id === 'string' && SAFE_ID_REGEX.test(id);
}

export function sanitizeStorageFileName(rawName: string): string | null {
  if (typeof rawName !== 'string') return null;
  const trimmed = rawName.trim();
  if (!trimmed || trimmed.includes('..') || trimmed.includes('/') || trimmed.includes('\\')) {
    return null;
  }

  const ascii = trimmed.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  let normalized = ascii
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^[^a-zA-Z0-9]+/, '');

  if (!normalized || normalized.startsWith('.')) {
    normalized = `file${normalized.startsWith('.') ? '' : '_'}${normalized}`;
  }

  if (normalized.length > 127) {
    const dotIdx = normalized.lastIndexOf('.');
    if (dotIdx > 0 && dotIdx < normalized.length - 1) {
      const ext = normalized.slice(dotIdx);
      const stem = normalized.slice(0, dotIdx).slice(0, Math.max(1, 127 - ext.length));
      normalized = `${stem}${ext}`;
    } else {
      normalized = normalized.slice(0, 127);
    }
  }

  if (!SAFE_FILENAME_REGEX.test(normalized) || normalized.includes('..')) {
    return null;
  }
  return normalized;
}

export function buildUniqueChatStorageFileName(rawName: string, nowMs: number = Date.now()): string | null {
  const sanitized = sanitizeStorageFileName(rawName);
  if (!sanitized) return null;
  const prefix = `${Math.max(0, Math.floor(nowMs))}_`;
  const maxBaseLen = 127 - prefix.length;
  const dotIdx = sanitized.lastIndexOf('.');
  if (dotIdx > 0 && dotIdx < sanitized.length - 1) {
    const ext = sanitized.slice(dotIdx);
    const stem = sanitized.slice(0, dotIdx).slice(0, Math.max(1, maxBaseLen - ext.length));
    const candidate = `${prefix}${stem}${ext}`;
    return SAFE_FILENAME_REGEX.test(candidate) ? candidate : null;
  }
  const candidate = `${prefix}${sanitized.slice(0, maxBaseLen)}`;
  return SAFE_FILENAME_REGEX.test(candidate) ? candidate : null;
}

export function resolveAttachmentMimeType(fileName: string, declaredMimeType: string): string | null {
  const cleanMime = declaredMimeType.split(';')[0].trim().toLowerCase();
  const dotIdx = fileName.lastIndexOf('.');
  if (dotIdx <= 0 || dotIdx === fileName.length - 1) return null;
  const ext = fileName.slice(dotIdx + 1).toLowerCase();
  const expectedMime = EXT_TO_MIME[ext];
  if (!expectedMime) return null;

  if (!cleanMime || cleanMime === 'application/octet-stream') {
    return expectedMime;
  }

  if (ext === 'jpg' || ext === 'jpeg') {
    return cleanMime === 'image/jpeg' || cleanMime === 'image/jpg' || cleanMime === 'image/pjpeg'
      ? 'image/jpeg'
      : null;
  }

  if (ext === 'pdf') {
    return cleanMime === 'application/pdf' || cleanMime === 'application/x-pdf'
      ? 'application/pdf'
      : null;
  }

  if (ext === 'mov') {
    return cleanMime === 'video/quicktime' || cleanMime === 'video/mp4'
      ? 'video/quicktime'
      : null;
  }

  if (ext === 'm4v') {
    return cleanMime === 'video/mp4' || cleanMime === 'video/x-m4v' ? 'video/mp4' : null;
  }

  if (ext === 'webm') {
    return cleanMime === 'audio/webm' ? 'audio/webm' : cleanMime === 'video/webm' ? 'video/webm' : null;
  }

  if (ext === 'm4a') {
    return cleanMime === 'audio/mp4' || cleanMime === 'audio/x-m4a' || cleanMime === 'audio/aac' || cleanMime === 'video/mp4'
      ? 'audio/mp4'
      : null;
  }

  if (ext === 'mp3') {
    return cleanMime === 'audio/mpeg' || cleanMime === 'audio/mp3' ? 'audio/mpeg' : null;
  }

  if (ext === 'wav') {
    return cleanMime === 'audio/wav' || cleanMime === 'audio/wave' || cleanMime === 'audio/x-wav'
      ? 'audio/wav'
      : null;
  }

  if (ext === 'ogg' || ext === 'oga') {
    return cleanMime === 'audio/ogg' || cleanMime === 'application/ogg' ? 'audio/ogg' : null;
  }

  return cleanMime === expectedMime ? expectedMime : null;
}

export function validateStorageUpload(params: {
  area: StorageArea;
  fileName: string;
  contentType: string;
  sizeBytes: number;
}): { valid: boolean; reason?: string } {
  const { area, fileName, contentType, sizeBytes } = params;

  if (!fileName || !SAFE_FILENAME_REGEX.test(fileName) || fileName.includes('..')) {
    return { valid: false, reason: 'Invalid or unsafe filename.' };
  }
  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) {
    return { valid: false, reason: 'Empty or invalid file size.' };
  }

  const isImage =
    (ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(contentType) &&
    IMAGE_EXT_REGEX.test(fileName);
  const isPdf =
    (ALLOWED_DOCUMENT_MIME_TYPES as readonly string[]).includes(contentType) &&
    PDF_EXT_REGEX.test(fileName);
  const isVideo =
    (ALLOWED_VIDEO_MIME_TYPES as readonly string[]).includes(contentType) &&
    VIDEO_EXT_REGEX.test(fileName);
  const isAudio =
    (ALLOWED_AUDIO_MIME_TYPES as readonly string[]).includes(contentType) &&
    AUDIO_EXT_REGEX.test(fileName);

  if (area === 'profile_photo') {
    if (!isImage) {
      return { valid: false, reason: 'Profile photos must be JPEG, PNG, or WebP images.' };
    }
    if (sizeBytes > STORAGE_LIMITS.PROFILE_PHOTO_MAX_BYTES) {
      return { valid: false, reason: 'Profile photo exceeds 5 MB limit.' };
    }
    return { valid: true };
  }

  if (area === 'conversation_attachment') {
    if (!isImage && !isPdf && !isVideo && !isAudio) {
      return {
        valid: false,
        reason: 'Only JPEG/PNG/WebP images, PDFs, MP4/WebM/MOV videos, and voice/audio files are allowed.',
      };
    }
    const maxBytes = isVideo
      ? STORAGE_LIMITS.CHAT_VIDEO_MAX_BYTES
      : isAudio
        ? STORAGE_LIMITS.CHAT_AUDIO_MAX_BYTES
        : STORAGE_LIMITS.CHAT_FILE_MAX_BYTES;
    if (sizeBytes > maxBytes) {
      return { valid: false, reason: `File exceeds maximum allowed size (${maxBytes} bytes).` };
    }
    return { valid: true };
  }

  if (!isImage && !isPdf) {
    return { valid: false, reason: 'Only JPEG, PNG, WebP images and PDF files are allowed.' };
  }

  const maxBytes = isPdf ? STORAGE_LIMITS.PDF_MAX_BYTES : STORAGE_LIMITS.IMAGE_MAX_BYTES;

  if (sizeBytes > maxBytes) {
    return { valid: false, reason: `File exceeds maximum allowed size (${maxBytes} bytes).` };
  }

  return { valid: true };
}

export function buildStorageObjectPath(params: {
  area: StorageArea;
  uid?: string;
  trainerId?: string;
  athleteId?: string;
  conversationId?: string;
  senderId?: string;
  fileName: string;
}): string {
  const safeFile = sanitizeStorageFileName(params.fileName);
  if (!safeFile) {
    throw new Error('Unsafe storage file name.');
  }

  switch (params.area) {
    case 'profile_photo': {
      if (!params.uid || !isValidStorageId(params.uid)) throw new Error('Invalid uid.');
      return `users/${params.uid}/profile/${safeFile}`;
    }
    case 'user_private': {
      if (!params.uid || !isValidStorageId(params.uid)) throw new Error('Invalid uid.');
      return `users/${params.uid}/private/${safeFile}`;
    }
    case 'coaching_from_trainer': {
      if (!params.trainerId || !isValidStorageId(params.trainerId)) throw new Error('Invalid trainerId.');
      if (!params.athleteId || !isValidStorageId(params.athleteId)) throw new Error('Invalid athleteId.');
      if (params.trainerId === params.athleteId) throw new Error('Trainer and athlete must differ.');
      return `coaching/${params.trainerId}/${params.athleteId}/from-trainer/${safeFile}`;
    }
    case 'coaching_from_athlete': {
      if (!params.trainerId || !isValidStorageId(params.trainerId)) throw new Error('Invalid trainerId.');
      if (!params.athleteId || !isValidStorageId(params.athleteId)) throw new Error('Invalid athleteId.');
      if (params.trainerId === params.athleteId) throw new Error('Trainer and athlete must differ.');
      return `coaching/${params.trainerId}/${params.athleteId}/from-athlete/${safeFile}`;
    }
    case 'trainer_template': {
      if (!params.trainerId || !isValidStorageId(params.trainerId)) throw new Error('Invalid trainerId.');
      return `trainers/${params.trainerId}/templates/${safeFile}`;
    }
    case 'conversation_attachment': {
      if (!params.conversationId || !isValidStorageId(params.conversationId)) {
        throw new Error('Invalid conversationId.');
      }
      if (!params.senderId || !isValidStorageId(params.senderId)) {
        throw new Error('Invalid senderId.');
      }
      const parts = params.conversationId.split('_');
      if (parts.length !== 2 || !parts.includes(params.senderId)) {
        throw new Error('Sender is not part of canonical conversationId.');
      }
      return `conversations/${params.conversationId}/${params.senderId}/${safeFile}`;
    }
  }
}
