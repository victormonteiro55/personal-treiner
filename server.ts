import express from 'express';
import crypto from 'crypto';
import fs from 'fs';
import http from 'http';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  extractBearerToken,
  isConversationParticipant,
  parseSingleByteRange,
  prepareValidatedChatUpload,
  resolveConfinedChatMediaPath,
} from './src/utils/chatMediaServer.ts';
import {
  parseAiFrequencySuggestion,
  validateFrequencyRequestPayload,
} from './src/utils/frequencyAnalytics.ts';
import { resolveAttachmentMimeType } from './src/utils/storageSecurity.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';
const DEFAULT_CHAT_MEDIA_ROOT = path.resolve(__dirname, '.data', 'chat-media');

async function ensureWritableChatMediaRoot(): Promise<string> {
  const candidates = [
    process.env.CHAT_MEDIA_DIR?.trim() ? path.resolve(process.env.CHAT_MEDIA_DIR.trim()) : null,
    DEFAULT_CHAT_MEDIA_ROOT,
    path.resolve(os.tmpdir(), 'formwerk-chat-media'),
  ].filter((v): v is string => Boolean(v));

  for (const dir of candidates) {
    try {
      await fs.promises.mkdir(dir, { recursive: true });
      await fs.promises.access(dir, fs.constants.W_OK);
      return dir;
    } catch {
      // Try next writable fallback directory
    }
  }
  return path.resolve(os.tmpdir(), 'formwerk-chat-media');
}

interface FirebaseWebConfig {
  apiKey?: string;
  projectId?: string;
}

function readFirebaseConfig(): FirebaseWebConfig {
  try {
    const raw = fs.readFileSync(path.resolve(__dirname, 'firebase-applet-config.json'), 'utf-8');
    return JSON.parse(raw) as FirebaseWebConfig;
  } catch {
    return {};
  }
}

interface VerifiedFirebaseUser {
  uid: string;
  email?: string;
  emailVerified: boolean;
  expiresAtMs: number;
}

const verifiedTokenCache = new Map<string, VerifiedFirebaseUser>();

function decodeJwtExpirationMs(idToken: string): number {
  try {
    const payloadPart = idToken.split('.')[1];
    if (!payloadPart) return Date.now() + 60_000;
    const json = JSON.parse(Buffer.from(payloadPart, 'base64url').toString('utf-8')) as {
      exp?: number;
    };
    return typeof json.exp === 'number' ? json.exp * 1000 : Date.now() + 60_000;
  } catch {
    return Date.now() + 60_000;
  }
}

async function verifyFirebaseBearerToken(
  authHeader: string | string[] | undefined,
  firebaseApiKey: string | undefined
): Promise<VerifiedFirebaseUser | null> {
  const token = extractBearerToken(authHeader);
  if (!token || !firebaseApiKey) {
    return null;
  }

  const now = Date.now();
  const cacheKey = crypto.createHash('sha256').update(token).digest('hex');
  const cached = verifiedTokenCache.get(cacheKey);
  if (cached && cached.expiresAtMs > now + 5_000) {
    return cached;
  }
  verifiedTokenCache.delete(cacheKey);

  try {
    const lookupRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseApiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: token }),
      }
    );
    if (!lookupRes.ok) {
      return null;
    }
    const payload = (await lookupRes.json()) as {
      users?: Array<{
        localId?: string;
        email?: string;
        emailVerified?: boolean;
        disabled?: boolean;
      }>;
    };
    const account = payload.users?.[0];
    if (!account?.localId || account.disabled) {
      return null;
    }

    const tokenExpMs = decodeJwtExpirationMs(token);
    if (tokenExpMs <= now) {
      return null;
    }

    const verified: VerifiedFirebaseUser = {
      uid: account.localId,
      email: account.email,
      emailVerified: Boolean(account.emailVerified),
      expiresAtMs: Math.min(tokenExpMs, now + 5 * 60_000),
    };

    if (verifiedTokenCache.size >= 500) {
      const oldestKey = verifiedTokenCache.keys().next().value;
      if (oldestKey) verifiedTokenCache.delete(oldestKey);
    }
    verifiedTokenCache.set(cacheKey, verified);
    return verified;
  } catch {
    return null;
  }
}

const LANGUAGE_INSTRUCTIONS: Record<'de' | 'en' | 'pt', string> = {
  de: 'Respond strictly in natural, concise German. Use German weekday abbreviations (Mo, Di, Mi, Do, Fr, Sa, So).',
  en: 'Respond strictly in natural, concise English. Use English weekday abbreviations (Mon, Tue, Wed, Thu, Fri, Sat, Sun).',
  pt: 'Respond strictly in natural, concise Portuguese. Use Portuguese weekday abbreviations (Seg, Ter, Qua, Qui, Sex, Sáb, Dom).',
};

function createGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function extractUpstreamError(err: unknown): {
  status: number;
  code: string;
  message: string;
} {
  let rawStatus =
    typeof err === 'object' && err !== null && 'status' in err
      ? Number((err as { status?: unknown }).status)
      : 500;
  let message =
    err instanceof Error && err.message
      ? err.message
      : 'Failed to generate AI workout frequency suggestion.';

  // @google/genai often sets err.message to a JSON string like {"error":{"code":503,"message":"...","status":"UNAVAILABLE"}}
  if (message.trim().startsWith('{')) {
    try {
      const parsed = JSON.parse(message) as {
        error?: { code?: number; message?: string; status?: string };
      };
      if (parsed?.error) {
        if (typeof parsed.error.code === 'number') {
          rawStatus = parsed.error.code;
        }
        if (typeof parsed.error.message === 'string' && parsed.error.message.trim()) {
          message = parsed.error.message.trim();
        }
      }
    } catch {
      // Keep original string if not valid JSON
    }
  }

  const status = rawStatus >= 400 && rawStatus < 600 ? rawStatus : 500;
  const code =
    status === 429 || status === 502 || status === 503 || status === 504
      ? 'AI_UNAVAILABLE'
      : 'AI_REQUEST_FAILED';
  return { status, code, message };
}

async function generateWithTimeout<T>(fn: () => Promise<T>, timeoutMs = 15000): Promise<T> {
  return await new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      const err = new Error('AI request timed out. Please try again.') as Error & {
        status?: number;
      };
      err.status = 504;
      reject(err);
    }, timeoutMs);
    fn()
      .then((res) => {
        clearTimeout(timer);
        resolve(res);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  const firebaseConfig = readFirebaseConfig();

  const chatMediaRoot = await ensureWritableChatMediaRoot();

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'formwerk-server' });
  });

  app.post(
    '/api/chat-media/:conversationId',
    express.raw({ type: '*/*', limit: '51mb' }),
    async (req, res) => {
      const authUser = await verifyFirebaseBearerToken(
        req.headers.authorization,
        firebaseConfig.apiKey
      );
      if (!authUser) {
        res.status(401).json({ code: 'UNAUTHORIZED', error: 'Authentication required.' });
        return;
      }

      const bodyBuffer = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
      const prepared = prepareValidatedChatUpload({
        conversationId: req.params.conversationId,
        uid: authUser.uid,
        rawFileName: req.headers['x-file-name'],
        contentType:
          typeof req.headers['content-type'] === 'string' ? req.headers['content-type'] : '',
        expectedKind: req.headers['x-attachment-kind'],
        byteLength: bodyBuffer.length,
        uniqueSuffix: crypto.randomBytes(3).toString('hex'),
      });

      if (!prepared.ok) {
        res.status(prepared.status).json({ code: prepared.errorCode, error: prepared.message });
        return;
      }

      const targetPath = resolveConfinedChatMediaPath(
        chatMediaRoot,
        req.params.conversationId,
        authUser.uid,
        prepared.storedFileName
      );
      if (!targetPath) {
        res.status(400).json({ code: 'INVALID_PATH', error: 'Invalid media destination.' });
        return;
      }

      try {
        await fs.promises.mkdir(path.dirname(targetPath), { recursive: true });
        await fs.promises.writeFile(targetPath, bodyBuffer);
        res.status(201).json({
          attachment: {
            kind: prepared.kind,
            url: prepared.apiUrl,
            fileName: prepared.displayFileName.slice(0, 140),
            mimeType: prepared.mimeType,
            sizeBytes: prepared.sizeBytes,
            storagePath: prepared.storagePath,
          },
        });
      } catch (err) {
        console.error('[Chat Media Upload Error]', err);
        res.status(500).json({ code: 'UPLOAD_FAILED', error: 'Could not store media file.' });
      }
    }
  );

  app.use(
    '/api/chat-media',
    (
      err: unknown,
      _req: express.Request,
      res: express.Response,
      next: express.NextFunction
    ) => {
      if (
        typeof err === 'object' &&
        err !== null &&
        'type' in err &&
        (err as { type?: string }).type === 'entity.too.large'
      ) {
        res.status(413).json({
          code: 'TOO_LARGE',
          error: 'Chat attachment exceeds the 50 MB maximum limit.',
        });
        return;
      }
      next(err);
    }
  );

  app.get('/api/chat-media/:conversationId/:senderId/:fileName', async (req, res) => {
    const authUser = await verifyFirebaseBearerToken(
      req.headers.authorization,
      firebaseConfig.apiKey
    );
    if (!authUser) {
      res.status(401).json({ code: 'UNAUTHORIZED', error: 'Authentication required.' });
      return;
    }

    const { conversationId, senderId, fileName } = req.params;
    if (!isConversationParticipant(conversationId, authUser.uid)) {
      res.status(403).json({ code: 'FORBIDDEN', error: 'Not a conversation participant.' });
      return;
    }

    const targetPath = resolveConfinedChatMediaPath(
      chatMediaRoot,
      conversationId,
      senderId,
      fileName
    );
    if (!targetPath) {
      res.status(400).json({ code: 'INVALID_PATH', error: 'Invalid media path.' });
      return;
    }

    const safeMime = resolveAttachmentMimeType(fileName, '');
    if (!safeMime) {
      res.status(400).json({ code: 'INVALID_TYPE', error: 'Unsupported media file type.' });
      return;
    }

    let stat: fs.Stats;
    try {
      stat = await fs.promises.stat(targetPath);
      if (!stat.isFile()) {
        res.status(404).json({ code: 'NOT_FOUND', error: 'Attachment not found.' });
        return;
      }
    } catch {
      res.status(404).json({ code: 'NOT_FOUND', error: 'Attachment not found.' });
      return;
    }

    const range = parseSingleByteRange(req.headers.range, stat.size);
    res.setHeader('Content-Type', safeMime);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', 'sandbox');
    res.setHeader('Cache-Control', 'private, max-age=3600');
    res.setHeader('Accept-Ranges', 'bytes');

    if (range.hasRange) {
      if (!range.ok) {
        res.status(416).setHeader('Content-Range', `bytes */${stat.size}`).end();
        return;
      }
      res.status(206);
      res.setHeader('Content-Range', `bytes ${range.start}-${range.end}/${stat.size}`);
      res.setHeader('Content-Length', String(range.end - range.start + 1));
      fs.createReadStream(targetPath, { start: range.start, end: range.end }).pipe(res);
      return;
    }

    res.status(200);
    res.setHeader('Content-Length', String(stat.size));
    fs.createReadStream(targetPath).pipe(res);
  });

  app.delete('/api/chat-media/:conversationId/:senderId/:fileName', async (req, res) => {
    const authUser = await verifyFirebaseBearerToken(
      req.headers.authorization,
      firebaseConfig.apiKey
    );
    if (!authUser) {
      res.status(401).json({ code: 'UNAUTHORIZED', error: 'Authentication required.' });
      return;
    }

    const { conversationId, senderId, fileName } = req.params;
    if (
      authUser.uid !== senderId ||
      !isConversationParticipant(conversationId, authUser.uid)
    ) {
      res.status(403).json({ code: 'FORBIDDEN', error: 'Only the sender can delete this file.' });
      return;
    }

    const targetPath = resolveConfinedChatMediaPath(
      chatMediaRoot,
      conversationId,
      senderId,
      fileName
    );
    if (!targetPath) {
      res.status(400).json({ code: 'INVALID_PATH', error: 'Invalid media path.' });
      return;
    }

    try {
      await fs.promises.unlink(targetPath);
    } catch {
      // Ignore already-missing files during cleanup
    }
    res.json({ ok: true });
  });

  app.use(express.json({ limit: '256kb' }));

  app.post('/api/ai/suggest-frequency', async (req, res) => {
    const validated = validateFrequencyRequestPayload(req.body);
    if (!validated.ok) {
      res.status(400).json({ error: validated.error });
      return;
    }

    const ai = createGeminiClient();
    if (!ai) {
      res.status(503).json({
        code: 'MISSING_GEMINI_KEY',
        error:
          'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const { language, performance } = validated.data;
    const prompt = [
      'Analyze this athlete historical performance summary and recommend the optimal weekly training frequency (1 to 7 sessions per week).',
      'Balance stimulus, progressive overload, plan adherence, and recovery spacing.',
      '',
      `Athlete: ${performance.athleteName}`,
      `Goal: ${performance.goal ?? 'General strength & conditioning'}`,
      `Current target sessions/week: ${performance.currentTargetSessionsPerWeek ?? 'Not specified'}`,
      `Observed sessions/week (last 28 days): ${performance.observedSessionsPerWeek}`,
      `Unique training days logged (total / last 28d): ${performance.uniqueTrainingDays} / ${performance.uniqueTrainingDaysLast28d}`,
      `Workout adherence: ${performance.completedWorkoutsCount} completed, ${performance.inProgressWorkoutsCount} in progress, ${performance.plannedWorkoutsCount} planned (${performance.completionRatePercent}% completion rate)`,
      `Total logged volume: ${performance.totalVolumeKg} kg (avg ${performance.avgVolumePerSessionKg} kg/session)`,
      `Recent volume trend: ${performance.recentVolumeTrendPercent !== null ? `${performance.recentVolumeTrendPercent}%` : 'Insufficient history'}`,
      `Average days between logged sessions: ${performance.avgDaysBetweenSessions !== null ? `${performance.avgDaysBetweenSessions} days` : 'Insufficient history'}`,
      `Muscle groups trained: ${performance.muscleGroupsTrained.map((m) => `${m.muscleGroup} (${m.sessions}x)`).join(', ') || 'None logged yet'}`,
      `Top exercises: ${performance.topExercises.map((e) => `${e.name} (${e.sessionsCount}x, peak ${e.peakLoadKg} kg, est 1RM ${e.peakEstimated1RmKg} kg)`).join('; ') || 'None logged yet'}`,
    ].join('\n');

    try {
      const response = await generateWithTimeout(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: prompt,
          config: {
            systemInstruction:
              `You are an evidence-based strength and conditioning coach inside FormWerk. ${LANGUAGE_INSTRUCTIONS[language]} ` +
              'Keep headline under 90 chars, rationale 2-3 clear data-backed sentences, recoveryNotes 1-2 sentences, and focusDistribution 2-5 concise session labels.',
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                recommendedSessionsPerWeek: {
                  type: Type.INTEGER,
                  description: 'Optimal number of training sessions per week between 1 and 7.',
                },
                confidence: {
                  type: Type.STRING,
                  description: "Confidence level based on available historical data: 'high', 'medium', or 'low'.",
                },
                recommendedDays: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: 'Recommended weekdays matching the suggested weekly frequency.',
                },
                headline: {
                  type: Type.STRING,
                  description: 'Short actionable headline summarizing the recommendation.',
                },
                rationale: {
                  type: Type.STRING,
                  description: 'Concise explanation referencing adherence, volume trend, recovery gap, and strength data.',
                },
                recoveryNotes: {
                  type: Type.STRING,
                  description: 'Recovery and load-management guidance for the suggested frequency.',
                },
                focusDistribution: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: 'Short suggested weekly split or focus per session.',
                },
              },
              required: [
                'recommendedSessionsPerWeek',
                'confidence',
                'recommendedDays',
                'headline',
                'rationale',
                'recoveryNotes',
                'focusDistribution',
              ],
            },
          },
        })
      );

      const text = response.text;
      if (!text) {
        res.status(502).json({ error: 'Gemini returned an empty recommendation.' });
        return;
      }

      const suggestion = parseAiFrequencySuggestion(text);
      res.json({ suggestion, model: 'gemini-4-hydrogen' });
    } catch (err: unknown) {
      const parsed = extractUpstreamError(err);
      console.error('[AI Frequency Suggestion Error]', parsed.status, parsed.message);
      res.status(parsed.status).json({ code: parsed.code, error: parsed.message });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ...(hmrDisabled
          ? { hmr: false as const, ws: false as const }
          : { ws: { server: httpServer } }),
      },
      plugins: hmrDisabled
        ? [
            {
              name: 'disable-vite-client-ws-when-hmr-off',
              transform(code, id) {
                if (id.includes('/vite/dist/client/client.mjs')) {
                  return code.replace(
                    'transport.connect(createHMRHandler(handleMessage));',
                    '/* HMR disabled via DISABLE_HMR=true */'
                  );
                }
              },
            },
          ]
        : [],
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`FormWerk server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start FormWerk server:', err);
  process.exit(1);
});
