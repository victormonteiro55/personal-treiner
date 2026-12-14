import path from 'path';
import type { ChatAttachmentKind } from '../types/fitness.ts';
import { validateChatMediaFile } from './messaging.ts';
import {
  buildUniqueChatStorageFileName,
  isValidStorageId,
  resolveAttachmentMimeType,
  sanitizeStorageFileName,
} from './storageSecurity.ts';

const BEARER_TOKEN_REGEX = /^Bearer\s+([A-Za-z0-9_-]{20,8192}\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/;

export function extractBearerToken(headerValue?: string | string[]): string | null {
  const raw = Array.isArray(headerValue) ? headerValue[0] : headerValue;
  if (typeof raw !== 'string') return null;
  const match = raw.trim().match(BEARER_TOKEN_REGEX);
  return match ? match[1] : null;
}

export function isConversationParticipant(conversationId: string, uid: string): boolean {
  if (!isValidStorageId(conversationId) || !isValidStorageId(uid)) {
    return false;
  }
  const parts = conversationId.split('_');
  return parts.length === 2 && parts[0] !== parts[1] && parts.includes(uid);
}

export function decodeHeaderFileName(rawHeader?: string | string[]): string | null {
  const raw = Array.isArray(rawHeader) ? rawHeader[0] : rawHeader;
  if (typeof raw !== 'string' || !raw.trim()) return null;
  let decoded = raw.trim();
  try {
    decoded = decodeURIComponent(decoded);
  } catch {
    // Keep original trimmed value if not percent-encoded
  }
  return sanitizeStorageFileName(decoded);
}

export function resolveConfinedChatMediaPath(
  rootDir: string,
  conversationId: string,
  senderId: string,
  fileName: string
): string | null {
  if (!isValidStorageId(conversationId) || !isValidStorageId(senderId)) {
    return null;
  }
  if (!isConversationParticipant(conversationId, senderId)) {
    return null;
  }
  const safeFile = sanitizeStorageFileName(fileName);
  if (!safeFile || safeFile !== fileName) {
    return null;
  }

  const baseDir = path.resolve(rootDir);
  const targetPath = path.resolve(baseDir, conversationId, senderId, safeFile);
  if (!targetPath.startsWith(baseDir + path.sep)) {
    return null;
  }
  return targetPath;
}

export type ByteRangeParseResult =
  | { hasRange: false }
  | { hasRange: true; ok: true; start: number; end: number }
  | { hasRange: true; ok: false };

export function parseSingleByteRange(
  rangeHeader: string | undefined,
  totalSize: number
): ByteRangeParseResult {
  if (!rangeHeader) {
    return { hasRange: false };
  }
  if (!Number.isInteger(totalSize) || totalSize <= 0) {
    return { hasRange: true, ok: false };
  }
  const match = rangeHeader.trim().match(/^bytes=(\d*)-(\d*)$/i);
  if (!match) {
    return { hasRange: true, ok: false };
  }
  const [, rawStart, rawEnd] = match;
  if (!rawStart && !rawEnd) {
    return { hasRange: true, ok: false };
  }

  let start: number;
  let end: number;
  if (!rawStart) {
    const suffixLength = Number(rawEnd);
    if (!Number.isInteger(suffixLength) || suffixLength <= 0) {
      return { hasRange: true, ok: false };
    }
    start = Math.max(0, totalSize - suffixLength);
    end = totalSize - 1;
  } else {
    start = Number(rawStart);
    end = rawEnd ? Number(rawEnd) : totalSize - 1;
    if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || start >= totalSize) {
      return { hasRange: true, ok: false };
    }
    end = Math.min(end, totalSize - 1);
    if (end < start) {
      return { hasRange: true, ok: false };
    }
  }

  return { hasRange: true, ok: true, start, end };
}

export type ValidatedChatUploadPrep =
  | {
      ok: true;
      kind: ChatAttachmentKind;
      mimeType: string;
      displayFileName: string;
      storedFileName: string;
      sizeBytes: number;
      apiUrl: string;
      storagePath: string;
    }
  | {
      ok: false;
      status: 400 | 403 | 413;
      errorCode: string;
      message: string;
    };

export function prepareValidatedChatUpload(params: {
  conversationId: string;
  uid: string;
  rawFileName?: string | string[];
  contentType?: string;
  expectedKind?: string | string[];
  byteLength: number;
  nowMs?: number;
  uniqueSuffix?: string;
}): ValidatedChatUploadPrep {
  if (!isConversationParticipant(params.conversationId, params.uid)) {
    return {
      ok: false,
      status: 403,
      errorCode: 'FORBIDDEN',
      message: 'Only conversation participants can upload attachments.',
    };
  }

  const safeFileName = decodeHeaderFileName(params.rawFileName);
  if (!safeFileName) {
    return {
      ok: false,
      status: 400,
      errorCode: 'UNSAFE_FILE_NAME',
      message: 'Missing or unsafe file name.',
    };
  }

  const rawKind = Array.isArray(params.expectedKind) ? params.expectedKind[0] : params.expectedKind;
  const expectedKind: ChatAttachmentKind | undefined =
    rawKind === 'image' || rawKind === 'pdf' || rawKind === 'video' || rawKind === 'audio'
      ? rawKind
      : undefined;

  const mimeType = resolveAttachmentMimeType(safeFileName, params.contentType ?? '');
  if (!mimeType) {
    return {
      ok: false,
      status: 400,
      errorCode: 'INVALID_TYPE',
      message: 'Unsupported file type.',
    };
  }

  const validation = validateChatMediaFile(
    { name: safeFileName, type: mimeType, size: params.byteLength },
    expectedKind
  );
  if (!validation.ok) {
    return {
      ok: false,
      status: validation.errorCode === 'too_large' ? 413 : 400,
      errorCode: validation.errorCode.toUpperCase(),
      message: `Invalid chat attachment (${validation.errorCode}).`,
    };
  }

  const storageInputName =
    validation.kind === 'audio' &&
    validation.mimeType === 'audio/webm' &&
    validation.safeFileName.toLowerCase().endsWith('.webm')
      ? `${validation.safeFileName.slice(0, -5)}.weba`
      : validation.safeFileName;

  const baseUnique = buildUniqueChatStorageFileName(storageInputName, params.nowMs);
  if (!baseUnique) {
    return {
      ok: false,
      status: 400,
      errorCode: 'UNSAFE_FILE_NAME',
      message: 'Could not generate safe storage file name.',
    };
  }

  const suffix = params.uniqueSuffix ? `${params.uniqueSuffix.replace(/[^a-zA-Z0-9]/g, '').slice(0, 6)}_` : '';
  const candidateName = suffix ? `${suffix}${baseUnique}` : baseUnique;
  const storedFileName =
    candidateName.length <= 127
      ? sanitizeStorageFileName(candidateName) ?? baseUnique
      : baseUnique;

  return {
    ok: true,
    kind: validation.kind,
    mimeType: validation.mimeType,
    displayFileName: validation.safeFileName,
    storedFileName,
    sizeBytes: validation.sizeBytes,
    apiUrl: `/api/chat-media/${params.conversationId}/${params.uid}/${storedFileName}`,
    storagePath: `conversations/${params.conversationId}/${params.uid}/${storedFileName}`,
  };
}
