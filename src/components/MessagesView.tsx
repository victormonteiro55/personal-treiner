import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Ban,
  CheckCheck,
  ChevronDown,
  Download,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  MessageCircle,
  MessageSquarePlus,
  Mic,
  Paperclip,
  Search,
  Send,
  Square,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { loadChatAttachmentUrl } from '../services/firestoreService';
import type {
  AppLanguage,
  ChatAttachment,
  ChatAttachmentKind,
  ChatMessage,
  UserDirectoryEntry,
  UserRole,
} from '../types/fitness';
import { getIntlLocale } from '../utils/date';
import { formatFirestoreErrorMessage } from '../utils/firestoreErrors';
import {
  AUDIO_RECORDING_MAX_SECONDS,
  type AudioRecordingFormat,
  buildMessageRenderList,
  buildRecordedAudioFileName,
  canDeleteMessageForEveryone,
  filterConversationsAndContacts,
  filterVisibleMessages,
  formatAudioDuration,
  formatChatListTime,
  formatDeletedMessagePreview,
  formatFileSize,
  formatMessagePreviewText,
  getAvatarColorClass,
  getInitials,
  isDirectAttachmentUrl,
  isSafeAttachmentUrl,
  mapMicrophoneErrorCode,
  normalizeRecordedAudioMime,
  pickSupportedAudioRecordingMime,
  validateChatMediaFile,
} from '../utils/messaging';

const MESSAGES_EXTRA_COPY: Record<
  AppLanguage,
  {
    openChatError: string;
    searchError: string;
    sendError: string;
    deleteError: string;
    closeErrorAria: string;
    clearSearchAria: string;
    attachFileMenuAria: string;
  }
> = {
  de: {
    openChatError: 'Unterhaltung konnte nicht geöffnet werden. Bitte prüfen Sie Ihre Berechtigungen.',
    searchError: 'Suche fehlgeschlagen. Bitte versuchen Sie es erneut.',
    sendError: 'Nachricht konnte nicht gesendet werden.',
    deleteError: 'Nachricht konnte nicht gelöscht werden.',
    closeErrorAria: 'Fehlermeldung schließen',
    clearSearchAria: 'Suche leeren',
    attachFileMenuAria: 'Datei anhängen',
  },
  en: {
    openChatError: 'Could not open conversation. Please check your permissions.',
    searchError: 'Search failed. Please try again.',
    sendError: 'Could not send message.',
    deleteError: 'Could not delete message.',
    closeErrorAria: 'Close error message',
    clearSearchAria: 'Clear search',
    attachFileMenuAria: 'Attach file',
  },
  pt: {
    openChatError: 'Não foi possível abrir a conversa. Verifique suas permissões.',
    searchError: 'A busca falhou. Tente novamente.',
    sendError: 'Não foi possível enviar a mensagem.',
    deleteError: 'Não foi possível apagar a mensagem.',
    closeErrorAria: 'Fechar mensagem de erro',
    clearSearchAria: 'Limpar busca',
    attachFileMenuAria: 'Anexar arquivo',
  },
};

const WALLPAPER_SVG_LIGHT = encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160" fill="none" stroke="#64748b" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round" opacity="0.085">
    <path d="M22 24h20a6 6 0 0 1 6 6v10a6 6 0 0 1-6 6H29l-7 6v-6a6 6 0 0 1-6-6V30a6 6 0 0 1 6-6z"/>
    <path d="M104 20v16M98 24v8M110 24v8M124 20v16M118 24v8M130 24v8M110 28h8"/>
    <circle cx="42" cy="108" r="11"/>
    <path d="M42 102v6l4 2M39 94h6"/>
    <path d="M108 98c4-5 12-4 14 2 2 7-7 14-14 19-7-5-16-12-14-19 2-6 10-7 14-2z"/>
    <path d="M68 62l14-6-6 14-3-5-5-3z"/>
    <path d="M132 132l10-10m-14 6l4 4"/>
    <rect x="16" y="132" width="18" height="12" rx="4"/>
    <circle cx="82" cy="134" r="6"/>
  </svg>`
);

const WALLPAPER_SVG_DARK = encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160" fill="none" stroke="#94a3b8" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round" opacity="0.07">
    <path d="M22 24h20a6 6 0 0 1 6 6v10a6 6 0 0 1-6 6H29l-7 6v-6a6 6 0 0 1-6-6V30a6 6 0 0 1 6-6z"/>
    <path d="M104 20v16M98 24v8M110 24v8M124 20v16M118 24v8M130 24v8M110 28h8"/>
    <circle cx="42" cy="108" r="11"/>
    <path d="M42 102v6l4 2M39 94h6"/>
    <path d="M108 98c4-5 12-4 14 2 2 7-7 14-14 19-7-5-16-12-14-19 2-6 10-7 14-2z"/>
    <path d="M68 62l14-6-6 14-3-5-5-3z"/>
    <path d="M132 132l10-10m-14 6l4 4"/>
    <rect x="16" y="132" width="18" height="12" rx="4"/>
    <circle cx="82" cy="134" r="6"/>
  </svg>`
);

const CHAT_WALLPAPER_LIGHT: React.CSSProperties = {
  backgroundColor: '#EAECE8',
  backgroundImage: `url("data:image/svg+xml,${WALLPAPER_SVG_LIGHT}")`,
  backgroundRepeat: 'repeat',
  backgroundSize: '160px 160px',
};

const CHAT_WALLPAPER_DARK: React.CSSProperties = {
  backgroundColor: '#0b131e',
  backgroundImage: `url("data:image/svg+xml,${WALLPAPER_SVG_DARK}")`,
  backgroundRepeat: 'repeat',
  backgroundSize: '160px 160px',
};

interface ChatAttachmentContentProps {
  conversationId: string;
  attachment: ChatAttachment;
  audioLabel: string;
  loadingLabel: string;
  retryLabel: string;
  openFileLabel: string;
  onMediaLoaded: () => void;
  onOpenLightbox: (resolvedUrl: string) => void;
}

const ChatAttachmentContent: React.FC<ChatAttachmentContentProps> = ({
  conversationId,
  attachment,
  audioLabel,
  loadingLabel,
  retryLabel,
  openFileLabel,
  onMediaLoaded,
  onOpenLightbox,
}) => {
  const directUrl =
    attachment.url && isDirectAttachmentUrl(attachment.url) ? attachment.url : null;
  const [resolvedUrl, setResolvedUrl] = useState<string | null>(directUrl);
  const [loading, setLoading] = useState<boolean>(!directUrl);
  const [loadFailed, setLoadFailed] = useState<boolean>(false);
  const [retryCount, setRetryCount] = useState<number>(0);

  useEffect(() => {
    if (directUrl) {
      setResolvedUrl(directUrl);
      setLoading(false);
      setLoadFailed(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setLoadFailed(false);

    loadChatAttachmentUrl(conversationId, attachment)
      .then((url) => {
        if (!cancelled && isSafeAttachmentUrl(url)) {
          setResolvedUrl(url);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setLoadFailed(true);
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
    conversationId,
    directUrl,
    attachment.url,
    attachment.mediaId,
    attachment.chunkCount,
    attachment.mimeType,
    retryCount,
  ]);

  if (loading) {
    return (
      <div className="flex items-center gap-2 px-3 py-2.5 rounded-lg bg-white/80 dark:bg-slate-900/75 border border-slate-200/90 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 min-w-[200px]">
        <div className="w-3.5 h-3.5 rounded-full border-2 border-emerald-600 border-t-transparent animate-spin shrink-0" />
        <span className="truncate">{loadingLabel}</span>
      </div>
    );
  }

  if (loadFailed || !resolvedUrl || !isSafeAttachmentUrl(resolvedUrl)) {
    return (
      <button
        type="button"
        onClick={() => setRetryCount((c) => c + 1)}
        className="flex items-center gap-2 px-3 py-2 rounded-lg bg-white/85 dark:bg-slate-900/80 border border-rose-200 dark:border-rose-800/70 text-xs font-medium text-rose-700 dark:text-rose-300 hover:border-rose-400 transition-colors"
      >
        <span>{retryLabel}</span>
      </button>
    );
  }

  if (attachment.kind === 'image') {
    return (
      <button
        type="button"
        onClick={() => onOpenLightbox(resolvedUrl)}
        className="block w-full overflow-hidden rounded-lg border border-black/10 dark:border-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
        aria-label={`${openFileLabel}: ${attachment.fileName}`}
      >
        <img
          src={resolvedUrl}
          alt={attachment.fileName}
          referrerPolicy="no-referrer"
          onLoad={onMediaLoaded}
          className="w-full max-w-[300px] max-h-64 object-cover bg-slate-100 dark:bg-slate-900"
        />
      </button>
    );
  }

  if (attachment.kind === 'video') {
    return (
      <div className="space-y-1">
        <video
          src={resolvedUrl}
          controls
          playsInline
          preload="metadata"
          aria-label={attachment.fileName}
          onLoadedMetadata={onMediaLoaded}
          className="w-full max-w-[320px] max-h-64 rounded-lg bg-slate-950 border border-black/15 dark:border-white/10"
        />
        <p className="text-[11px] text-slate-600 dark:text-slate-300/90 flex items-center justify-between gap-2">
          <span className="truncate">{attachment.fileName}</span>
          <span className="font-mono-tabular shrink-0">{formatFileSize(attachment.sizeBytes)}</span>
        </p>
      </div>
    );
  }

  if (attachment.kind === 'audio') {
    return (
      <div className="space-y-1.5 min-w-[220px] sm:min-w-[260px] max-w-[320px]">
        <div className="flex items-center gap-2 rounded-xl bg-white/80 dark:bg-slate-900/75 border border-black/10 dark:border-white/10 px-2.5 py-2">
          <div className="w-8 h-8 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0">
            <Mic className="w-4 h-4" aria-hidden="true" />
          </div>
          <audio
            src={resolvedUrl}
            controls
            preload="metadata"
            aria-label={attachment.fileName}
            onLoadedMetadata={onMediaLoaded}
            className="w-full h-8 min-w-[160px]"
          />
        </div>
        <p className="text-[11px] text-slate-600 dark:text-slate-300/90 flex items-center justify-between gap-2 px-0.5">
          <span className="truncate">{audioLabel}</span>
          <span className="font-mono-tabular shrink-0">{formatFileSize(attachment.sizeBytes)}</span>
        </p>
      </div>
    );
  }

  return (
    <a
      href={resolvedUrl}
      target="_blank"
      rel="noopener noreferrer"
      download={attachment.fileName}
      className="flex items-center gap-2.5 px-3 py-2 rounded-lg bg-white/80 dark:bg-slate-900/75 border border-slate-200/90 dark:border-slate-700 hover:border-emerald-500 transition-colors min-w-[200px] max-w-[300px]"
    >
      <div className="w-9 h-9 rounded-md bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
        <FileText className="w-4 h-4" aria-hidden="true" />
      </div>
      <div className="min-w-0 flex-1 text-left">
        <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
          {attachment.fileName}
        </p>
        <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono-tabular">
          PDF · {formatFileSize(attachment.sizeBytes)}
        </p>
      </div>
      <Download className="w-4 h-4 text-slate-500 dark:text-slate-300 shrink-0" aria-hidden="true" />
    </a>
  );
};

export const MessagesView: React.FC = () => {
  const {
    profile,
    t,
    language,
    theme,
    directory,
    conversations,
    activeConversationId,
    setActiveConversationId,
    activeMessages,
    lookupUser,
    openChatWithUser,
    sendMessage,
    deleteMessage,
  } = useApp();

  const chatWallpaperStyle = theme === 'dark' ? CHAT_WALLPAPER_DARK : CHAT_WALLPAPER_LIGHT;

  const copy = MESSAGES_EXTRA_COPY[language];
  const locale = getIntlLocale(language);
  const [searchTerm, setSearchTerm] = useState('');
  const [extraResolvedUser, setExtraResolvedUser] = useState<UserDirectoryEntry | null>(null);
  const [searchingRemote, setSearchingRemote] = useState(false);
  const [openingPeerId, setOpeningPeerId] = useState<string | null>(null);
  const [draftMessage, setDraftMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [chatError, setChatError] = useState<string | null>(null);
  const [deleteTargetMsg, setDeleteTargetMsg] = useState<ChatMessage | null>(null);
  const [deletingMessage, setDeletingMessage] = useState(false);
  const [pendingAttachment, setPendingAttachment] = useState<{
    file: File;
    kind: ChatAttachmentKind;
    safeFileName: string;
    sizeBytes: number;
    previewUrl: string | null;
  } | null>(null);
  const [lightboxImage, setLightboxImage] = useState<(ChatAttachment & { url: string }) | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [mobileAttachMenuOpen, setMobileAttachMenuOpen] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const attachMenuRef = useRef<HTMLDivElement | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const pdfInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const recordActionRef = useRef<'discard' | 'stage' | 'send'>('stage');
  const recordingTimerRef = useRef<number | null>(null);
  const recordingMimeRef = useRef<AudioRecordingFormat>({
    uploadMimeType: 'audio/webm',
    extension: 'weba',
  });
  const sendRecordedAudioRef = useRef<(file: File) => Promise<void>>(async () => {});

  const stopRecordingHardware = () => {
    if (recordingTimerRef.current !== null) {
      window.clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
  };

  const abortActiveRecording = () => {
    recordActionRef.current = 'discard';
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      try {
        recorder.stop();
      } catch {
        stopRecordingHardware();
      }
    } else {
      stopRecordingHardware();
    }
    mediaRecorderRef.current = null;
    recordedChunksRef.current = [];
    setIsRecording(false);
    setRecordingSeconds(0);
  };

  const clearPendingAttachment = () => {
    setPendingAttachment((prev) => {
      if (prev?.previewUrl) {
        URL.revokeObjectURL(prev.previewUrl);
      }
      return null;
    });
    if (photoInputRef.current) photoInputRef.current.value = '';
    if (pdfInputRef.current) pdfInputRef.current.value = '';
    if (videoInputRef.current) videoInputRef.current.value = '';
  };

  // Clear draft attachment, active recording, attach menu, and pending delete modal when switching conversations
  useEffect(() => {
    abortActiveRecording();
    clearPendingAttachment();
    setMobileAttachMenuOpen(false);
    setUploadProgress(null);
    setDeleteTargetMsg(null);
  }, [activeConversationId]);

  useEffect(() => {
    return () => {
      abortActiveRecording();
    };
  }, []);

  // Close mobile attachment popover on outside click or Escape
  useEffect(() => {
    if (!mobileAttachMenuOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (attachMenuRef.current && !attachMenuRef.current.contains(event.target as Node)) {
        setMobileAttachMenuOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileAttachMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleEscape);
    return () => {
      window.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [mobileAttachMenuOpen]);

  // Close image lightbox or delete confirmation modal with Escape key
  useEffect(() => {
    if (!lightboxImage && !deleteTargetMsg) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (lightboxImage) {
          setLightboxImage(null);
        } else if (deleteTargetMsg && !deletingMessage) {
          setDeleteTargetMsg(null);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxImage, deleteTargetMsg, deletingMessage]);

  // Automatic debounced directory lookup when typing an email or unknown exact username
  useEffect(() => {
    const trimmed = searchTerm.trim().toLowerCase();
    if (!trimmed || trimmed.length < 3) {
      setExtraResolvedUser(null);
      setSearchingRemote(false);
      return;
    }

    const alreadyLocal = directory.some(
      (u) =>
        u.displayName.toLowerCase().includes(trimmed) ||
        u.username.toLowerCase().includes(trimmed)
    );
    if (alreadyLocal && !trimmed.includes('@')) {
      setExtraResolvedUser(null);
      return;
    }

    let cancelled = false;
    setSearchingRemote(true);
    const timer = window.setTimeout(async () => {
      try {
        const found = await lookupUser(trimmed);
        if (!cancelled) {
          setExtraResolvedUser(found && found.uid !== profile?.uid ? found : null);
        }
      } catch {
        if (!cancelled) setExtraResolvedUser(null);
      } finally {
        if (!cancelled) setSearchingRemote(false);
      }
    }, 280);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [searchTerm, directory, lookupUser, profile?.uid]);

  // Smoothly scroll to bottom when conversation switches or messages arrive
  useEffect(() => {
    if (!activeConversationId) return;
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [activeConversationId, activeMessages.length]);

  const directoryByUid = useMemo(() => {
    const map = new Map<string, UserDirectoryEntry>();
    for (const entry of directory) {
      map.set(entry.uid, entry);
    }
    return map;
  }, [directory]);

  const { matchingConversations, discoverableUsers } = useMemo(() => {
    if (!profile) {
      return { matchingConversations: [], discoverableUsers: [] };
    }
    return filterConversationsAndContacts({
      currentUid: profile.uid,
      conversations,
      directory,
      extraResolvedUser,
      searchTerm,
    });
  }, [profile, conversations, directory, extraResolvedUser, searchTerm]);

  const activeConversation =
    conversations.find((c) => c.id === activeConversationId) ?? null;

  const visibleMessages = useMemo(
    () => filterVisibleMessages(activeMessages, profile?.uid ?? ''),
    [activeMessages, profile?.uid]
  );

  const groupedMessages = useMemo(
    () => buildMessageRenderList(visibleMessages, language),
    [visibleMessages, language]
  );

  if (!profile) return null;

  const handleOpenPeerChat = async (peer: {
    uid: string;
    displayName: string;
    role: UserRole;
  }) => {
    if (openingPeerId) return;
    setOpeningPeerId(peer.uid);
    setChatError(null);
    try {
      await openChatWithUser(peer);
      setSearchTerm('');
      setExtraResolvedUser(null);
      window.setTimeout(() => inputRef.current?.focus(), 60);
    } catch {
      setChatError(copy.openChatError);
    } finally {
      setOpeningPeerId(null);
    }
  };

  const handleSearchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setChatError(null);
    const trimmed = searchTerm.trim();
    if (!trimmed) return;

    if (matchingConversations.length === 1 && discoverableUsers.length === 0) {
      setActiveConversationId(matchingConversations[0].id);
      setSearchTerm('');
      return;
    }

    if (discoverableUsers.length === 1 && matchingConversations.length === 0) {
      const target = discoverableUsers[0];
      await handleOpenPeerChat({
        uid: target.uid,
        displayName: target.displayName,
        role: target.role,
      });
      return;
    }

    setSearchingRemote(true);
    try {
      const found = await lookupUser(trimmed);
      if (found && found.uid !== profile.uid) {
        setExtraResolvedUser(found);
      }
    } catch {
      setChatError(copy.searchError);
    } finally {
      setSearchingRemote(false);
    }
  };

  const handleFileSelected = (
    event: React.ChangeEvent<HTMLInputElement>,
    expectedKind: ChatAttachmentKind
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setChatError(null);
    const result = validateChatMediaFile(file, expectedKind);
    if (!result.ok) {
      if (result.errorCode === 'too_large') {
        setChatError(t.messages.fileTooLarge);
      } else if (result.errorCode === 'empty') {
        setChatError(t.messages.emptyFileError);
      } else if (result.errorCode === 'unsafe_name') {
        setChatError(t.messages.unsafeFileNameError);
      } else {
        setChatError(t.messages.invalidFileType);
      }
      event.target.value = '';
      return;
    }

    setPendingAttachment((prev) => {
      if (prev?.previewUrl) {
        URL.revokeObjectURL(prev.previewUrl);
      }
      const previewUrl =
        result.kind === 'image' || result.kind === 'video' || result.kind === 'audio'
          ? URL.createObjectURL(file)
          : null;
      return {
        file,
        kind: result.kind,
        safeFileName: result.safeFileName,
        sizeBytes: result.sizeBytes,
        previewUrl,
      };
    });
    window.setTimeout(() => inputRef.current?.focus(), 40);
  };

  const stageValidatedAudioFile = (file: File) => {
    const result = validateChatMediaFile(file, 'audio');
    if (!result.ok) {
      if (result.errorCode === 'too_large') {
        setChatError(t.messages.fileTooLarge);
      } else if (result.errorCode === 'empty') {
        setChatError(t.messages.recordingEmpty);
      } else {
        setChatError(t.messages.invalidFileType);
      }
      return;
    }

    setPendingAttachment((prev) => {
      if (prev?.previewUrl) {
        URL.revokeObjectURL(prev.previewUrl);
      }
      return {
        file,
        kind: 'audio',
        safeFileName: result.safeFileName,
        sizeBytes: result.sizeBytes,
        previewUrl: URL.createObjectURL(file),
      };
    });
  };

  const handleSendRecordedAudio = async (file: File) => {
    if (!activeConversation || sending) return;
    const result = validateChatMediaFile(file, 'audio');
    if (!result.ok) {
      setChatError(
        result.errorCode === 'too_large' ? t.messages.fileTooLarge : t.messages.recordingEmpty
      );
      return;
    }
    setSending(true);
    setUploadProgress(5);
    setChatError(null);
    try {
      await sendMessage({
        text: draftMessage,
        file,
        expectedKind: 'audio',
        onUploadProgress: (pct) => setUploadProgress(pct),
      });
      setDraftMessage('');
      clearPendingAttachment();
      inputRef.current?.focus();
    } catch (err) {
      if (err instanceof Error && err.message.includes('too_large')) {
        setChatError(t.messages.fileTooLarge);
      } else if (err instanceof Error && err.message.includes('invalid_type')) {
        setChatError(t.messages.invalidFileType);
      } else {
        setChatError(formatFirestoreErrorMessage(err, language, copy.sendError));
      }
    } finally {
      setSending(false);
      setUploadProgress(null);
    }
  };

  sendRecordedAudioRef.current = handleSendRecordedAudio;

  const handleStartAudioRecording = async () => {
    if (isRecording || sending || !activeConversation) return;
    setMobileAttachMenuOpen(false);
    setChatError(null);

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== 'function' ||
      typeof MediaRecorder === 'undefined'
    ) {
      setChatError(t.messages.micNotSupported);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const format = pickSupportedAudioRecordingMime((mime) => MediaRecorder.isTypeSupported(mime));
      recordingMimeRef.current = format;

      let recorder: MediaRecorder;
      if (format.recorderMimeType) {
        try {
          recorder = new MediaRecorder(stream, { mimeType: format.recorderMimeType });
        } catch {
          recorder = new MediaRecorder(stream);
        }
      } else {
        recorder = new MediaRecorder(stream);
      }

      mediaStreamRef.current = stream;
      mediaRecorderRef.current = recorder;
      recordedChunksRef.current = [];
      recordActionRef.current = 'stage';

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          recordedChunksRef.current.push(event.data);
        }
      };

      recorder.onerror = () => {
        stopRecordingHardware();
        mediaRecorderRef.current = null;
        recordedChunksRef.current = [];
        setIsRecording(false);
        setRecordingSeconds(0);
        setChatError(t.messages.micNoDevice);
      };

      recorder.onstop = () => {
        const action = recordActionRef.current;
        stopRecordingHardware();
        mediaRecorderRef.current = null;
        setIsRecording(false);
        setRecordingSeconds(0);

        if (action === 'discard') {
          recordedChunksRef.current = [];
          return;
        }

        const normalized = normalizeRecordedAudioMime(
          recorder.mimeType || recordingMimeRef.current.uploadMimeType,
          recordingMimeRef.current.uploadMimeType
        );
        const audioBlob = new Blob(recordedChunksRef.current, { type: normalized.uploadMimeType });
        recordedChunksRef.current = [];

        if (audioBlob.size <= 0) {
          setChatError(t.messages.recordingEmpty);
          return;
        }

        const fileName = buildRecordedAudioFileName(normalized.uploadMimeType, Date.now());
        const audioFile = new File([audioBlob], fileName, { type: normalized.uploadMimeType });

        if (action === 'send') {
          void sendRecordedAudioRef.current(audioFile);
        } else {
          stageValidatedAudioFile(audioFile);
        }
      };

      recorder.start(250);
      setIsRecording(true);
      setRecordingSeconds(0);

      recordingTimerRef.current = window.setInterval(() => {
        setRecordingSeconds((prev) => {
          const next = prev + 1;
          if (next >= AUDIO_RECORDING_MAX_SECONDS) {
            recordActionRef.current = 'stage';
            if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
              mediaRecorderRef.current.stop();
            }
            return AUDIO_RECORDING_MAX_SECONDS;
          }
          return next;
        });
      }, 1000);
    } catch (err) {
      stopRecordingHardware();
      setIsRecording(false);
      setRecordingSeconds(0);
      const code = mapMicrophoneErrorCode(err);
      if (code === 'permission_denied') {
        setChatError(t.messages.micPermissionDenied);
      } else if (code === 'no_device') {
        setChatError(t.messages.micNoDevice);
      } else {
        setChatError(t.messages.micNotSupported);
      }
    }
  };

  const handleFinishAudioRecording = (action: 'stage' | 'send') => {
    const recorder = mediaRecorderRef.current;
    if (!recorder || recorder.state === 'inactive') {
      abortActiveRecording();
      return;
    }
    recordActionRef.current = action;
    recorder.stop();
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((!draftMessage.trim() && !pendingAttachment) || !activeConversation || sending) return;
    setSending(true);
    setUploadProgress(pendingAttachment ? 5 : null);
    setChatError(null);
    try {
      await sendMessage({
        text: draftMessage,
        file: pendingAttachment?.file,
        expectedKind: pendingAttachment?.kind,
        onUploadProgress: (pct) => setUploadProgress(pct),
      });
      setDraftMessage('');
      clearPendingAttachment();
      inputRef.current?.focus();
    } catch (err) {
      if (err instanceof Error && err.message.includes('too_large')) {
        setChatError(t.messages.fileTooLarge);
      } else if (err instanceof Error && err.message.includes('invalid_type')) {
        setChatError(t.messages.invalidFileType);
      } else {
        setChatError(formatFirestoreErrorMessage(err, language, copy.sendError));
      }
    } finally {
      setSending(false);
      setUploadProgress(null);
    }
  };

  const handleConfirmDelete = async (mode: 'everyone' | 'me') => {
    if (!deleteTargetMsg || deletingMessage) return;
    setDeletingMessage(true);
    setChatError(null);
    try {
      await deleteMessage(deleteTargetMsg.id, mode);
      setDeleteTargetMsg(null);
    } catch (err) {
      setChatError(formatFirestoreErrorMessage(err, language, copy.deleteError));
    } finally {
      setDeletingMessage(false);
    }
  };

  const activePeerId = activeConversation
    ? activeConversation.userAId === profile.uid
      ? activeConversation.userBId
      : activeConversation.userAId
    : null;
  const activePeerName = activeConversation
    ? activeConversation.userAId === profile.uid
      ? activeConversation.userBName
      : activeConversation.userAName
    : '';
  const activePeerRole = activeConversation
    ? activeConversation.userAId === profile.uid
      ? activeConversation.userBRole
      : activeConversation.userARole
    : 'athlete';
  const activePeerDir = activePeerId ? directoryByUid.get(activePeerId) : undefined;

  return (
    <div className="space-y-2.5 lg:space-y-3 flex-1 min-h-0 flex flex-col lg:block">
      {chatError && (
        <div
          role="alert"
          className="shrink-0 px-4 py-2.5 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 rounded-lg text-xs text-rose-700 dark:text-rose-300 flex items-center justify-between gap-3"
        >
          <span>{chatError}</span>
          <button
            type="button"
            onClick={() => setChatError(null)}
            className="p-1 text-rose-600 dark:text-rose-400 hover:text-rose-800 dark:hover:text-rose-200"
            aria-label={copy.closeErrorAria}
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Telegram / WhatsApp Split Messenger Frame */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col md:flex-row flex-1 min-h-0 lg:flex-none lg:h-[calc(100vh-12rem)] lg:min-h-[540px] lg:max-h-[820px]">
        {/* Left Sidebar: Telegram-style Search + Chats & Click-to-Chat Contacts */}
        <aside
          aria-label={t.messages.conversations}
          className={`${
            activeConversation ? 'hidden md:flex' : 'flex'
          } w-full md:w-[340px] lg:w-[360px] shrink-0 border-b md:border-b-0 md:border-r border-slate-200 dark:border-slate-800 flex-col bg-white dark:bg-slate-900 flex-1 min-h-0 md:flex-none md:h-full`}
        >
          {/* Sticky Search Header */}
          <form onSubmit={handleSearchSubmit} noValidate className="p-3 border-b border-slate-100 dark:border-slate-800 shrink-0">
            <label htmlFor="chat-user-search" className="sr-only">
              {t.messages.searchPlaceholder}
            </label>
            <div className="flex items-center gap-2 bg-slate-100 dark:bg-slate-800 focus-within:bg-white dark:focus-within:bg-slate-950 border border-transparent focus-within:border-emerald-600/50 focus-within:ring-2 focus-within:ring-emerald-600/15 rounded-full px-3.5 py-2 transition-colors">
              <Search className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
              <input
                id="chat-user-search"
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={t.messages.searchPlaceholder}
                className="w-full bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchTerm('');
                    setExtraResolvedUser(null);
                  }}
                  aria-label={copy.clearSearchAria}
                  className="p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-full shrink-0"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          </form>

          {/* Scrollable Chat & Contact List */}
          <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
            {/* Existing Conversations */}
            {matchingConversations.map((conv) => {
              const isA = conv.userAId === profile.uid;
              const peerId = isA ? conv.userBId : conv.userAId;
              const peerName = isA ? conv.userBName : conv.userAName;
              const peerRole = isA ? conv.userBRole : conv.userARole;
              const unread = isA ? conv.unreadForA : conv.unreadForB;
              const isActive = conv.id === activeConversationId;
              const isMineLast = conv.lastSenderId === profile.uid;
              const timeLabel = formatChatListTime(conv.updatedAt, language);
              const activeLatestVisible =
                isActive && activeMessages.length > 0
                  ? visibleMessages[visibleMessages.length - 1]
                  : undefined;
              const effectiveLastPreview =
                isActive && activeMessages.length > 0
                  ? activeLatestVisible
                    ? formatMessagePreviewText(activeLatestVisible, language)
                    : ''
                  : conv.lastMessage ?? '';
              const isDeletedPreview =
                Boolean(activeLatestVisible?.deletedForEveryone) ||
                effectiveLastPreview === formatDeletedMessagePreview(language);

              return (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => setActiveConversationId(conv.id)}
                  className={`w-full text-left px-3.5 py-2.5 transition-colors flex items-center gap-3 ${
                    isActive
                      ? 'bg-slate-900 dark:bg-emerald-950/60 dark:border-l-2 dark:border-emerald-500 text-white'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/70 text-slate-900 dark:text-slate-100'
                  }`}
                >
                  <div
                    className={`w-11 h-11 rounded-full shrink-0 flex items-center justify-center text-sm font-semibold text-white ${getAvatarColorClass(
                      peerId
                    )}`}
                    aria-hidden="true"
                  >
                    {getInitials(peerName)}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="text-sm font-semibold truncate">{peerName}</p>
                      <span
                        className={`font-mono-tabular text-[11px] shrink-0 ${
                          isActive
                            ? 'text-slate-300'
                            : unread > 0
                              ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                              : 'text-slate-400 dark:text-slate-500'
                        }`}
                      >
                        {timeLabel}
                      </span>
                    </div>

                    <div className="mt-0.5 flex items-center justify-between gap-2">
                      <p
                        className={`text-xs truncate flex items-center gap-1 ${
                          isDeletedPreview ? 'italic' : ''
                        } ${
                          isActive ? 'text-slate-300' : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {isMineLast && effectiveLastPreview && !isDeletedPreview && (
                          <CheckCheck
                            className={`w-3.5 h-3.5 shrink-0 ${
                              isActive ? 'text-emerald-400' : 'text-emerald-600 dark:text-emerald-400'
                            }`}
                            aria-hidden="true"
                          />
                        )}
                        <span className="truncate">
                          {effectiveLastPreview || t.roles[peerRole]}
                        </span>
                      </p>

                      {unread > 0 && (
                        <span
                          className={`min-w-[20px] h-5 px-1.5 rounded-full font-mono-tabular text-[11px] font-bold flex items-center justify-center shrink-0 ${
                            isActive
                              ? 'bg-emerald-500 text-white'
                              : 'bg-emerald-600 text-white'
                          }`}
                        >
                          {unread}
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}

            {/* Click-to-Chat Directory Users (Auto-adds conversation on click) */}
            {discoverableUsers.length > 0 && (
              <div>
                <div className="px-4 py-1.5 bg-slate-50 dark:bg-slate-950/70 border-y border-slate-100 dark:border-slate-800 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  {t.messages.contactsSection}
                </div>
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {discoverableUsers.map((user) => {
                    const isOpening = openingPeerId === user.uid;
                    return (
                      <button
                        key={user.uid}
                        type="button"
                        disabled={Boolean(openingPeerId)}
                        onClick={() =>
                          handleOpenPeerChat({
                            uid: user.uid,
                            displayName: user.displayName,
                            role: user.role,
                          })
                        }
                        className="w-full text-left px-3.5 py-2.5 hover:bg-emerald-50/70 dark:hover:bg-emerald-950/30 disabled:opacity-60 transition-colors flex items-center gap-3"
                      >
                        <div
                          className={`w-11 h-11 rounded-full shrink-0 flex items-center justify-center text-sm font-semibold text-white ${getAvatarColorClass(
                            user.uid
                          )}`}
                          aria-hidden="true"
                        >
                          {getInitials(user.displayName)}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {user.displayName}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                            @{user.username} · {t.roles[user.role]}
                          </p>
                        </div>
                        <MessageSquarePlus
                          className={`w-4 h-4 shrink-0 ${
                            isOpening ? 'text-slate-400' : 'text-emerald-600 dark:text-emerald-400'
                          }`}
                          aria-hidden="true"
                        />
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Empty / Not Found State */}
            {matchingConversations.length === 0 && discoverableUsers.length === 0 && (
              <div className="p-6 text-center space-y-1.5">
                <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  {searchingRemote
                    ? '…'
                    : searchTerm.trim()
                      ? t.messages.userNotFound
                      : t.messages.noConversations}
                </p>
                {!searchTerm.trim() && (
                  <p className="text-xs text-slate-400 dark:text-slate-500 leading-relaxed">
                    {t.messages.startChatHint}
                  </p>
                )}
              </div>
            )}
          </div>
        </aside>

        {/* Right Panel: Active Telegram / WhatsApp Chat Thread */}
        <section
          aria-label={activePeerName || t.messages.title}
          className={`${
            activeConversation ? 'flex' : 'hidden md:flex'
          } flex-1 flex-col h-full min-h-0 min-w-0`}
        >
          {activeConversation && activePeerId ? (
            <>
              {/* Chat Header */}
              <header className="px-4 py-2.5 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => setActiveConversationId(null)}
                    aria-label={t.messages.backToChats}
                    className="md:hidden p-2 -ml-1 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg shrink-0"
                  >
                    <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                  </button>

                  <div
                    className={`w-10 h-10 rounded-full shrink-0 flex items-center justify-center text-sm font-semibold text-white ${getAvatarColorClass(
                      activePeerId
                    )}`}
                    aria-hidden="true"
                  >
                    {getInitials(activePeerName)}
                  </div>

                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                      {activePeerName}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {activePeerDir ? `@${activePeerDir.username} · ` : ''}
                      {t.roles[activePeerRole]}
                    </p>
                  </div>
                </div>
              </header>

              {/* Patterned Wallpaper Message Stream */}
              <div
                style={chatWallpaperStyle}
                className="flex-1 overflow-y-auto px-3.5 sm:px-6 py-4"
              >
                {groupedMessages.length === 0 ? (
                  <div className="h-full flex items-center justify-center">
                    <div className="px-4 py-2.5 bg-white/90 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-600 dark:text-slate-300 shadow-2xs text-center max-w-xs">
                      {t.messages.noMessagesYet}
                    </div>
                  </div>
                ) : (
                  <div className="max-w-3xl mx-auto flex flex-col">
                    {groupedMessages.map(
                      ({
                        message: msg,
                        isFirstInGroup,
                        showDayDivider,
                        dayLabel,
                      }) => {
                        const isMine = msg.senderId === profile.uid;
                        const timeStr = new Date(msg.createdAt).toLocaleTimeString(locale, {
                          hour: '2-digit',
                          minute: '2-digit',
                        });

                        return (
                          <React.Fragment key={msg.id}>
                            {showDayDivider && (
                              <div className="my-3 flex justify-center">
                                <span className="px-3 py-1 rounded-full bg-white/90 dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-700 text-[11px] font-medium text-slate-600 dark:text-slate-300 shadow-2xs">
                                  {dayLabel}
                                </span>
                              </div>
                            )}

                            <div
                              className={`flex ${isMine ? 'justify-end' : 'justify-start'} ${
                                isFirstInGroup && !showDayDivider ? 'mt-3' : 'mt-1'
                              }`}
                            >
                              <div
                                className={`group relative max-w-[84%] sm:max-w-[70%] pl-3.5 pr-8 py-2 rounded-2xl shadow-[0_1px_1px_rgba(15,23,42,0.08)] ${
                                  isMine
                                    ? `bg-[#D9FDD3] dark:bg-emerald-900/70 text-slate-900 dark:text-emerald-50 border border-emerald-200/70 dark:border-emerald-700/60 ${
                                        isFirstInGroup ? 'rounded-tr-sm' : ''
                                      }`
                                    : `bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200/80 dark:border-slate-700 ${
                                        isFirstInGroup ? 'rounded-tl-sm' : ''
                                      }`
                                }`}
                              >
                                <button
                                  type="button"
                                  onClick={() => setDeleteTargetMsg(msg)}
                                  aria-label={`${t.messages.deleteMessage}: ${
                                    msg.deletedForEveryone
                                      ? isMine
                                        ? t.messages.deletedByMe
                                        : t.messages.deletedForEveryone
                                      : msg.text.trim() || msg.attachment?.fileName || timeStr
                                  }`}
                                  title={t.messages.deleteMessage}
                                  className={`absolute top-1.5 right-1.5 p-1 rounded-full transition-opacity focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600/40 ${
                                    isMine
                                      ? 'text-emerald-900/60 hover:text-emerald-950 hover:bg-emerald-900/10 dark:text-emerald-100/70 dark:hover:text-white dark:hover:bg-white/10'
                                      : 'text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-700'
                                  } opacity-75 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100 focus-visible:opacity-100`}
                                >
                                  <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>

                                {msg.deletedForEveryone ? (
                                  <p className="flex items-center gap-1.5 text-[13.5px] italic text-slate-500 dark:text-slate-300/85 leading-relaxed">
                                    <Ban className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                    <span>
                                      {isMine
                                        ? t.messages.deletedByMe
                                        : t.messages.deletedForEveryone}
                                    </span>
                                  </p>
                                ) : (
                                  <>
                                    {msg.attachment &&
                                      (isSafeAttachmentUrl(msg.attachment.url ?? '') ||
                                        Boolean(msg.attachment.mediaId && msg.attachment.chunkCount)) && (
                                        <div className={msg.text.trim() ? 'mb-2' : 'mb-1'}>
                                          <ChatAttachmentContent
                                            conversationId={activeConversation.id}
                                            attachment={msg.attachment}
                                            audioLabel={t.messages.attachAudio}
                                            loadingLabel={t.messages.loadingAttachment}
                                            retryLabel={t.messages.retryAttachment}
                                            openFileLabel={t.messages.openFile}
                                            onMediaLoaded={() =>
                                              messagesEndRef.current?.scrollIntoView({
                                                behavior: 'smooth',
                                                block: 'end',
                                              })
                                            }
                                            onOpenLightbox={(resolvedUrl) =>
                                              setLightboxImage({
                                                ...msg.attachment!,
                                                url: resolvedUrl,
                                              })
                                            }
                                          />
                                        </div>
                                      )}

                                    {msg.text.trim().length > 0 && (
                                      <p className="text-[14px] leading-relaxed whitespace-pre-wrap break-words">
                                        {msg.text}
                                      </p>
                                    )}
                                  </>
                                )}
                                <div className="mt-0.5 flex items-center justify-end gap-1 select-none">
                                  <span className="font-mono-tabular text-[10px] text-slate-500 dark:text-slate-300/80">
                                    {timeStr}
                                  </span>
                                  {isMine && !msg.deletedForEveryone && (
                                    <CheckCheck
                                      className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-300"
                                      aria-hidden="true"
                                    />
                                  )}
                                </div>
                              </div>
                            </div>
                          </React.Fragment>
                        );
                      }
                    )}
                    <div ref={messagesEndRef} />
                  </div>
                )}
              </div>

              {/* Pending Attachment Preview & Upload Bar */}
              {pendingAttachment && (
                <div className="px-3 sm:px-5 py-2 bg-slate-50 dark:bg-slate-900/95 border-t border-slate-200 dark:border-slate-800 shrink-0">
                  <div className="flex items-center justify-between gap-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2">
                    <div className="flex items-center gap-3 min-w-0">
                      {pendingAttachment.kind === 'image' && pendingAttachment.previewUrl ? (
                        <img
                          src={pendingAttachment.previewUrl}
                          alt={pendingAttachment.safeFileName}
                          className="w-11 h-11 rounded-md object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                        />
                      ) : pendingAttachment.kind === 'video' ? (
                        <div className="w-11 h-11 rounded-md bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
                          <Video className="w-5 h-5" aria-hidden="true" />
                        </div>
                      ) : pendingAttachment.kind === 'audio' ? (
                        <div className="w-11 h-11 rounded-full bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
                          <Mic className="w-5 h-5" aria-hidden="true" />
                        </div>
                      ) : (
                        <div className="w-11 h-11 rounded-md bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                          <FileText className="w-5 h-5" aria-hidden="true" />
                        </div>
                      )}

                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {pendingAttachment.safeFileName}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono-tabular">
                          {pendingAttachment.kind === 'image'
                            ? t.messages.attachPhoto
                            : pendingAttachment.kind === 'video'
                              ? t.messages.attachVideo
                              : pendingAttachment.kind === 'audio'
                                ? t.messages.attachAudio
                                : t.messages.attachPdf}{' '}
                          · {formatFileSize(pendingAttachment.sizeBytes)}
                          {sending && uploadProgress !== null
                            ? ` · ${t.messages.uploadingAttachment} ${uploadProgress}%`
                            : ''}
                        </p>
                        {pendingAttachment.kind === 'audio' && pendingAttachment.previewUrl && (
                          <audio
                            src={pendingAttachment.previewUrl}
                            controls
                            preload="metadata"
                            aria-label={pendingAttachment.safeFileName}
                            className="mt-1.5 h-8 w-full max-w-[260px]"
                          />
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={sending}
                      onClick={clearPendingAttachment}
                      aria-label={t.messages.removeAttachment}
                      className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-50 shrink-0"
                    >
                      <X className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                  {sending && uploadProgress !== null && (
                    <div className="mt-1.5 h-1 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-emerald-600 transition-all duration-150"
                        style={{ width: `${uploadProgress}%` }}
                      />
                    </div>
                  )}
                </div>
              )}

              {/* Bottom Telegram / WhatsApp Message Composer */}
              <form
                onSubmit={handleSend}
                className="p-2.5 sm:px-5 sm:py-3 bg-[#F3F5F4] dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex items-center gap-1.5 sm:gap-2 shrink-0"
              >
                <input
                  ref={photoInputRef}
                  data-testid="chat-upload-photo"
                  type="file"
                  accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                  onChange={(e) => handleFileSelected(e, 'image')}
                  className="hidden"
                />
                <input
                  ref={pdfInputRef}
                  data-testid="chat-upload-pdf"
                  type="file"
                  accept="application/pdf,.pdf"
                  onChange={(e) => handleFileSelected(e, 'pdf')}
                  className="hidden"
                />
                <input
                  ref={videoInputRef}
                  data-testid="chat-upload-video"
                  type="file"
                  accept="video/mp4,video/webm,video/quicktime,.mp4,.m4v,.webm,.mov"
                  onChange={(e) => handleFileSelected(e, 'video')}
                  className="hidden"
                />

                {isRecording ? (
                  <>
                    <button
                      type="button"
                      data-testid="chat-cancel-audio"
                      onClick={abortActiveRecording}
                      aria-label={t.messages.cancelRecording}
                      title={t.messages.cancelRecording}
                      className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-rose-600 dark:text-rose-400 hover:border-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 flex items-center justify-center shrink-0 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>

                    <div
                      data-testid="chat-recording-indicator"
                      className="flex-1 min-w-0 flex items-center justify-between gap-2 bg-white dark:bg-slate-950 border border-rose-300 dark:border-rose-800/80 rounded-full px-3.5 sm:px-4 py-2"
                    >
                      <span className="flex items-center gap-2 text-xs sm:text-sm font-medium text-rose-700 dark:text-rose-300 truncate">
                        <span className="w-2.5 h-2.5 rounded-full bg-rose-600 animate-pulse shrink-0" />
                        <span className="truncate">{t.messages.recordingStatus}</span>
                      </span>
                      <span className="font-mono-tabular text-xs sm:text-sm font-semibold text-rose-600 dark:text-rose-400 shrink-0">
                        {formatAudioDuration(recordingSeconds)}
                      </span>
                    </div>

                    <button
                      type="button"
                      data-testid="chat-stop-audio"
                      onClick={() => handleFinishAudioRecording('stage')}
                      aria-label={t.messages.stopRecording}
                      title={t.messages.stopRecording}
                      className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-emerald-500 hover:text-emerald-700 dark:hover:text-emerald-400 flex items-center justify-center shrink-0 transition-colors"
                    >
                      <Square className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      data-testid="chat-send-audio"
                      onClick={() => handleFinishAudioRecording('send')}
                      aria-label={t.messages.sendAudio}
                      title={t.messages.sendAudio}
                      className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white flex items-center justify-center shrink-0 transition-colors"
                    >
                      <Send className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </>
                ) : (
                  <>
                    {/* Mobile compact attachment popover (keeps input + mic + send roomy on 320px-390px screens) */}
                    <div ref={attachMenuRef} className="relative sm:hidden shrink-0">
                      <button
                        type="button"
                        data-testid="chat-attach-menu-toggle"
                        disabled={sending}
                        onClick={() => setMobileAttachMenuOpen((prev) => !prev)}
                        aria-label={copy.attachFileMenuAria}
                        aria-expanded={mobileAttachMenuOpen}
                        aria-haspopup="menu"
                        title={copy.attachFileMenuAria}
                        className={`w-10 h-10 rounded-full border flex items-center justify-center transition-colors disabled:opacity-50 ${
                          mobileAttachMenuOpen
                            ? 'bg-emerald-600 border-emerald-600 text-white'
                            : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-emerald-500 hover:text-emerald-700 dark:hover:text-emerald-400'
                        }`}
                      >
                        <Paperclip className="w-4 h-4" aria-hidden="true" />
                      </button>

                      {mobileAttachMenuOpen && (
                        <div
                          role="menu"
                          aria-label={copy.attachFileMenuAria}
                          className="absolute bottom-full left-0 mb-2 w-40 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-lg py-1.5 z-30"
                        >
                          <button
                            type="button"
                            role="menuitem"
                            disabled={sending}
                            onClick={() => {
                              setMobileAttachMenuOpen(false);
                              photoInputRef.current?.click();
                            }}
                            className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 hover:text-emerald-700 dark:hover:text-emerald-300 flex items-center gap-2.5 transition-colors"
                          >
                            <ImageIcon className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                            <span>{t.messages.attachPhoto}</span>
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            disabled={sending}
                            onClick={() => {
                              setMobileAttachMenuOpen(false);
                              pdfInputRef.current?.click();
                            }}
                            className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-rose-50 dark:hover:bg-rose-950/40 hover:text-rose-700 dark:hover:text-rose-300 flex items-center gap-2.5 transition-colors"
                          >
                            <FileText className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" aria-hidden="true" />
                            <span>{t.messages.attachPdf}</span>
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            disabled={sending}
                            onClick={() => {
                              setMobileAttachMenuOpen(false);
                              videoInputRef.current?.click();
                            }}
                            className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 hover:text-emerald-700 dark:hover:text-emerald-300 flex items-center gap-2.5 transition-colors"
                          >
                            <Video className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                            <span>{t.messages.attachVideo}</span>
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Tablet/Desktop inline attachment buttons */}
                    <div className="hidden sm:flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={sending}
                        onClick={() => photoInputRef.current?.click()}
                        aria-label={t.messages.attachPhoto}
                        title={t.messages.attachPhoto}
                        className="h-10 px-2.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-emerald-500 hover:text-emerald-700 dark:hover:text-emerald-400 disabled:opacity-50 flex items-center gap-1.5 text-xs font-medium whitespace-nowrap transition-colors"
                      >
                        <ImageIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span className="hidden lg:inline">{t.messages.attachPhoto}</span>
                      </button>
                      <button
                        type="button"
                        disabled={sending}
                        onClick={() => pdfInputRef.current?.click()}
                        aria-label={t.messages.attachPdf}
                        title={t.messages.attachPdf}
                        className="h-10 px-2.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-emerald-500 hover:text-emerald-700 dark:hover:text-emerald-400 disabled:opacity-50 flex items-center gap-1.5 text-xs font-medium whitespace-nowrap transition-colors"
                      >
                        <FileText className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span className="hidden lg:inline">{t.messages.attachPdf}</span>
                      </button>
                      <button
                        type="button"
                        disabled={sending}
                        onClick={() => videoInputRef.current?.click()}
                        aria-label={t.messages.attachVideo}
                        title={t.messages.attachVideo}
                        className="h-10 px-2.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-emerald-500 hover:text-emerald-700 dark:hover:text-emerald-400 disabled:opacity-50 flex items-center gap-1.5 text-xs font-medium whitespace-nowrap transition-colors"
                      >
                        <Video className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span className="hidden lg:inline">{t.messages.attachVideo}</span>
                      </button>
                    </div>

                    <label htmlFor="chat-input" className="sr-only">
                      {t.messages.typeMessage}
                    </label>
                    <input
                      ref={inputRef}
                      id="chat-input"
                      type="text"
                      value={draftMessage}
                      onChange={(e) => setDraftMessage(e.target.value)}
                      placeholder={t.messages.typeMessage}
                      className="flex-1 min-w-0 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-full px-3.5 sm:px-4 py-2 sm:py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                    />

                    <button
                      type="button"
                      data-testid="chat-record-audio"
                      disabled={sending}
                      onClick={handleStartAudioRecording}
                      aria-label={t.messages.recordAudio}
                      title={t.messages.recordAudio}
                      className="w-10 h-10 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/70 hover:border-emerald-400 disabled:opacity-50 flex items-center justify-center shrink-0 transition-colors"
                    >
                      <Mic className="w-4 h-4" aria-hidden="true" />
                    </button>

                    <button
                      type="submit"
                      disabled={sending || (!draftMessage.trim() && !pendingAttachment)}
                      aria-label={t.messages.send}
                      className="w-10 h-10 rounded-full bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 dark:disabled:bg-slate-700 text-white flex items-center justify-center shrink-0 transition-colors"
                    >
                      <Send className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </>
                )}
              </form>
            </>
          ) : (
            <div
              style={chatWallpaperStyle}
              className="flex-1 flex items-center justify-center p-8"
            >
              <div className="bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-700 rounded-xl px-6 py-5 max-w-sm text-center space-y-2 shadow-2xs">
                <MessageCircle
                  className="w-8 h-8 text-emerald-600 dark:text-emerald-400 mx-auto"
                  aria-hidden="true"
                />
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {t.messages.emptyCanvasTitle}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  {t.messages.startChatHint}
                </p>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Image Lightbox Modal */}
      {lightboxImage && isSafeAttachmentUrl(lightboxImage.url) && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={lightboxImage.fileName}
          className="fixed inset-0 z-50 bg-black/85 flex flex-col items-center justify-center p-4"
          onClick={() => setLightboxImage(null)}
        >
          <div
            className="max-w-4xl w-full flex flex-col items-center gap-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-full flex items-center justify-between gap-4 text-white">
              <div className="min-w-0">
                <p className="text-sm font-semibold truncate">{lightboxImage.fileName}</p>
                <p className="text-xs text-slate-300 font-mono-tabular">
                  {formatFileSize(lightboxImage.sizeBytes)}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={lightboxImage.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  download={lightboxImage.fileName}
                  className="px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-medium text-white flex items-center gap-1.5 transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.messages.openFile}</span>
                </a>
                <button
                  type="button"
                  onClick={() => setLightboxImage(null)}
                  aria-label={copy.closeErrorAria}
                  className="p-2 rounded-lg bg-white/15 hover:bg-white/25 text-white transition-colors"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <img
              src={lightboxImage.url}
              alt={lightboxImage.fileName}
              referrerPolicy="no-referrer"
              className="max-h-[80vh] w-auto max-w-full rounded-xl object-contain bg-black"
            />
          </div>
        </div>
      )}

      {/* WhatsApp-style Message Deletion Dialog */}
      {deleteTargetMsg && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-message-dialog-title"
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[1px] flex items-center justify-center p-4"
          onClick={() => {
            if (!deletingMessage) setDeleteTargetMsg(null);
          }}
        >
          <div
            className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-1">
              <h3
                id="delete-message-dialog-title"
                className="text-base font-bold text-slate-900 dark:text-slate-100"
              >
                {t.messages.deleteConfirmTitle}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                {t.messages.deleteConfirmHint}
              </p>
            </div>

            {!deleteTargetMsg.deletedForEveryone &&
              (deleteTargetMsg.text.trim() || deleteTargetMsg.attachment) && (
                <div className="px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 truncate">
                  {formatMessagePreviewText(deleteTargetMsg, language)}
                </div>
              )}

            <div className="flex flex-col gap-2">
              {canDeleteMessageForEveryone(deleteTargetMsg, profile.uid) && (
                <button
                  type="button"
                  disabled={deletingMessage}
                  onClick={() => handleConfirmDelete('everyone')}
                  className="w-full px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
                >
                  <Trash2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{t.messages.deleteForEveryone}</span>
                </button>
              )}

              <button
                type="button"
                disabled={deletingMessage}
                onClick={() => handleConfirmDelete('me')}
                className="w-full px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 disabled:opacity-50 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 text-sm font-semibold transition-colors"
              >
                {t.messages.deleteForMe}
              </button>

              <button
                type="button"
                disabled={deletingMessage}
                onClick={() => setDeleteTargetMsg(null)}
                className="w-full px-4 py-2 rounded-xl text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 text-sm font-medium transition-colors"
              >
                {t.common.cancel}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
