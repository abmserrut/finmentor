import 'dotenv/config';
import cors from 'cors';
import express, {type Express, type NextFunction, type Request, type Response} from 'express';
import {rateLimit} from 'express-rate-limit';
import fs from 'fs';
import helmet from 'helmet';
import path from 'path';
import {fileURLToPath} from 'url';
import {GoogleGenAI, Type} from '@google/genai';
import {z} from 'zod';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const DEFAULT_GEMINI_MODEL = 'gemini-4-hydrogen';
export const ALLOWED_GEMINI_MODELS = new Set<string>([
  'gemini-4-hydrogen',
  'gemini-2.5-flash',
  'gemini-2.5-pro',
]);
const AI_REQUEST_TIMEOUT_MS = 15_000;

const VALID_MODES = ['concept_teacher', 'bank_offer', 'habit_coach'] as const;
const VALID_REGIONS = ['es-PA', 'es-419', 'en-US', 'es-ES', 'en-EU'] as const;
const VALID_PROFILE_MODES = [
  'salaried',
  'household',
  'student',
  'senior',
  'freelancer',
  'launchpad',
] as const;
const VALID_CURRENCIES = [
  'USD',
  'EUR',
  'MXN',
  'COP',
  'BRL',
  'ARS',
  'UYU',
  'CLP',
  'PEN',
  'GBP',
] as const;

const AnonymizedSummarySchema = z.object({
  monthlyIncome: z.number().finite().min(0).max(1e9),
  monthlyEssentials: z.number().finite().min(0).max(1e9),
  monthlyLeaksAndSubs: z.number().finite().min(0).max(1e9),
  totalDebt: z.number().finite().min(0).max(1e9),
  highestApr: z.number().finite().min(0).max(1000),
  emergencyMonths: z.number().finite().min(0).max(1200).nullable(),
  currency: z.enum(VALID_CURRENCIES),
});

export const MentorRequestSchema = z.object({
  mode: z.enum(VALID_MODES),
  region: z.enum(VALID_REGIONS),
  profileMode: z.enum(VALID_PROFILE_MODES),
  question: z.string().trim().min(1).max(600),
  anonymizedSummary: AnonymizedSummarySchema.nullish(),
});

const MentorAiOutputSchema = z.object({
  answer: z.string().trim().min(1),
  keyTakeaways: z.array(z.string().trim().min(1)).max(6),
  mathHighlight: z.string().trim().min(1),
  warningFlag: z.string().optional(),
});

export class CorsOriginError extends Error {
  readonly status = 403;
  constructor() {
    super('Origin not allowed.');
    this.name = 'CorsOriginError';
  }
}

export function resolvePort(rawPort = process.env.PORT): number {
  const candidate = Number(rawPort);
  if (Number.isInteger(candidate) && candidate >= 1 && candidate <= 65535) {
    return candidate;
  }
  return 3000;
}

export function resolveGeminiModel(rawModel = process.env.GEMINI_MODEL): string | null {
  const trimmed = rawModel?.trim();
  if (!trimmed) return DEFAULT_GEMINI_MODEL;
  return ALLOWED_GEMINI_MODELS.has(trimmed) ? trimmed : null;
}

export function resolveAllowedOrigins(
  rawOrigins = process.env.ALLOWED_ORIGINS,
  port = resolvePort(),
  nodeEnv = process.env.NODE_ENV,
): Set<string> {
  const allowed = new Set<string>();
  const trimmed = rawOrigins?.trim() ?? '';

  if (trimmed) {
    for (const part of trimmed.split(',')) {
      const candidate = part.trim();
      if (!candidate || candidate === '*') continue;
      try {
        const parsed = new URL(candidate);
        if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
          allowed.add(parsed.origin);
        }
      } catch {
        // ignore malformed origin entries
      }
    }
    return allowed;
  }

  if (nodeEnv !== 'production') {
    for (const devPort of [3000, 5173, port]) {
      allowed.add(`http://localhost:${devPort}`);
      allowed.add(`http://127.0.0.1:${devPort}`);
    }
  }

  return allowed;
}

/**
 * Defense-in-depth PII redaction on the server in case a client bypasses frontend sanitization.
 */
export function sanitizePromptText(input: string): string {
  return input
    .replace(/\b[A-Z]{2}\d{2}[A-Z0-9]{10,24}\b/gi, '[ACCOUNT]')
    .replace(/\b(?:\d[ -]*?){10,19}\b/g, '[CARD]')
    .replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, '[EMAIL]')
    .replace(
      /(?:\+?\d{1,3}[\s.-]?)?(?:\(\d{2,4}\)[\s.-]?|\b\d{3,4}[\s.-])\d{3,4}[\s.-]\d{4}\b/g,
      '[PHONE]',
    );
}

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({apiKey});
}

function getGenericMentorError(region: string, kind: 'unavailable' | 'timeout' | 'failed'): string {
  const isEs = region.startsWith('es');
  if (kind === 'unavailable') {
    return isEs
      ? 'El tutor en línea no está disponible en este momento; mostrando la guía exacta sin conexión.'
      : 'The online tutor is unavailable right now; showing the exact offline guide.';
  }
  if (kind === 'timeout') {
    return isEs
      ? 'El tutor en línea tardó demasiado en responder; mostrando la guía exacta sin conexión.'
      : 'The online tutor took too long to respond; showing the exact offline guide.';
  }
  return isEs
    ? 'No pudimos completar la consulta en línea en este momento; mostrando la guía exacta sin conexión.'
    : 'Could not complete the online request right now; showing the exact offline guide.';
}

export interface CreateServerAppOptions {
  port?: number;
  allowedOrigins?: string[];
  rateLimitWindowMs?: number;
  apiRateLimitMax?: number;
  mentorRateLimitMax?: number;
  enableFrontend?: boolean;
}

export async function createServerApp(options: CreateServerAppOptions = {}): Promise<Express> {
  const app = express();
  const port = options.port ?? resolvePort();
  const isProduction = process.env.NODE_ENV === 'production';
  const enableFrontend = options.enableFrontend ?? process.env.NODE_ENV !== 'test';

  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: isProduction
        ? {
            directives: {
              defaultSrc: ["'self'"],
              scriptSrc: ["'self'"],
              styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
              fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
              imgSrc: ["'self'", 'data:', 'blob:'],
              mediaSrc: ["'self'", 'blob:'],
              connectSrc: ["'self'"],
              workerSrc: ["'self'", 'blob:'],
              manifestSrc: ["'self'"],
              objectSrc: ["'none'"],
              baseUri: ["'self'"],
              frameAncestors: ["'none'"],
            },
          }
        : false,
    }),
  );

  const hasExplicitAllowedOrigins =
    options.allowedOrigins !== undefined || Boolean(process.env.ALLOWED_ORIGINS?.trim());
  const allowedOrigins = options.allowedOrigins
    ? new Set(
        options.allowedOrigins
          .map((o) => o.trim())
          .filter((o) => o && o !== '*'),
      )
    : resolveAllowedOrigins(process.env.ALLOWED_ORIGINS, port, process.env.NODE_ENV);

  const corsBaseOptions = {
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type'],
  };

  app.use(
    cors<Request>((req, callback) => {
      const origin = req.get('origin');
      if (!origin) {
        callback(null, {...corsBaseOptions, origin: false});
        return;
      }
      if (allowedOrigins.has(origin)) {
        callback(null, {...corsBaseOptions, origin: true});
        return;
      }
      if (!hasExplicitAllowedOrigins) {
        try {
          const parsedOrigin = new URL(origin);
          const reqHost = req.get('host');
          if (
            reqHost &&
            parsedOrigin.host === reqHost &&
            parsedOrigin.protocol === `${req.protocol}:`
          ) {
            callback(null, {...corsBaseOptions, origin: true});
            return;
          }
        } catch {
          // malformed Origin header falls through to rejection
        }
      }
      callback(new CorsOriginError());
    }),
  );

  app.use(express.json({limit: '32kb'}));

  const windowMs = options.rateLimitWindowMs ?? 60_000;
  const apiLimiter = rateLimit({
    windowMs,
    max: options.apiRateLimitMax ?? 120,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({
        error: 'Too many API requests. Please wait a minute and try again.',
      });
    },
  });

  const mentorLimiter = rateLimit({
    windowMs,
    max: options.mentorRateLimitMax ?? 20,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (req, res) => {
      const rawRegion = (req.body as {region?: unknown} | undefined)?.region;
      const isEs = typeof rawRegion === 'string' && rawRegion.startsWith('es');
      res.status(429).json({
        error: isEs
          ? 'Demasiadas consultas al tutor. Espera un minuto e inténtalo de nuevo.'
          : 'Too many tutor requests. Please wait a minute and try again.',
      });
    },
  });

  app.use('/api', apiLimiter);

  app.get('/api/health', (_req, res) => {
    res.json({status: 'ok', service: 'finmentor-api'});
  });

  app.post('/api/mentor', mentorLimiter, async (req, res) => {
    const parsedReq = MentorRequestSchema.safeParse(req.body);
    if (!parsedReq.success) {
      res.status(400).json({error: 'Please enter a valid tutor request (1-600 characters).'});
      return;
    }

    const {mode, region, profileMode, question, anonymizedSummary} = parsedReq.data;
    const model = resolveGeminiModel();
    if (!model) {
      console.warn('[finmentor-api] mentor_config_rejected code=unsupported_model');
      res.status(503).json({error: getGenericMentorError(region, 'unavailable')});
      return;
    }

    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({error: getGenericMentorError(region, 'unavailable')});
      return;
    }

    const sanitizedQuestion = sanitizePromptText(question);
    const langInstruction = region.startsWith('es')
      ? `Match the exact language of the user's question (Spanish or English). If Spanish, use clear, warm everyday Spanish tailored for region ${region}.`
      : `Match the exact language of the user's question (English or Spanish). If English, use clear, warm everyday English tailored for region ${region}.`;

    const systemInstruction = [
      "You are FinMentor Teacher and Devil's Advocate, an empowering, bank-free financial literacy coach for everyday beginners, families, freelancers, seniors, and job-seekers.",
      langInstruction,
      'Strict rules:',
      '- Never promote specific banks, lenders, or speculative tokens, and never give regulated investment or tax advice.',
      '- Explain concepts simply without Wall Street jargon.',
      "- In bank_offer mode, act as an honest Devil's Advocate highlighting total repayment cost, hidden APR/fees, and protective questions to ask before signing.",
      '- In launchpad profileMode, never shame zero income; focus on runway weeks, essential triage, free public/NGO resources, and avoiding predatory loans.',
      '- Never invent or claim access to personal bank accounts or PII. Only reference the anonymized numeric summary provided.',
    ].join('\n');

    const promptText = JSON.stringify({
      mode,
      region,
      profileMode,
      question: sanitizedQuestion,
      anonymizedSummary: anonymizedSummary ?? null,
    });

    try {
      let responseText = '';
      let lastErr: unknown = null;

      for (let attempt = 0; attempt < 2; attempt += 1) {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => {
          controller.abort(new Error('AI_REQUEST_TIMEOUT'));
        }, AI_REQUEST_TIMEOUT_MS);

        try {
          const response = await ai.models.generateContent({
            model,
            contents: promptText,
            config: {
              abortSignal: controller.signal,
              systemInstruction,
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  answer: {
                    type: Type.STRING,
                    description: 'Plain-language educational answer (2-4 concise sentences).',
                  },
                  keyTakeaways: {
                    type: Type.ARRAY,
                    items: {type: Type.STRING},
                    description: '2 to 3 practical bullet takeaways.',
                  },
                  mathHighlight: {
                    type: Type.STRING,
                    description: 'One concrete numeric rule-of-thumb or calculation highlight.',
                  },
                  warningFlag: {
                    type: Type.STRING,
                    description: 'Optional trap, fee, or scam warning if relevant (empty string if none).',
                  },
                },
                required: ['answer', 'keyTakeaways', 'mathHighlight'],
              },
            },
          });
          responseText = (response.text ?? '').trim();
          lastErr = null;
          break;
        } catch (err) {
          lastErr = err;
          if (controller.signal.aborted) {
            throw new Error('AI_REQUEST_TIMEOUT');
          }
          const msg = err instanceof Error ? err.message : '';
          if (/503|UNAVAILABLE/i.test(msg) && attempt === 0) {
            await new Promise((r) => setTimeout(r, 600));
            continue;
          }
          throw err;
        } finally {
          clearTimeout(timeoutId);
        }
      }

      if (lastErr) {
        throw lastErr;
      }

      if (!responseText) {
        console.error('[finmentor-api] mentor_error status=502 code=empty_response');
        res.status(502).json({error: getGenericMentorError(region, 'failed')});
        return;
      }

      const rawJson: unknown = JSON.parse(responseText);
      const parsedOut = MentorAiOutputSchema.safeParse(rawJson);
      if (!parsedOut.success) {
        console.error('[finmentor-api] mentor_error status=502 code=invalid_ai_schema');
        res.status(502).json({error: getGenericMentorError(region, 'failed')});
        return;
      }

      res.json({
        answer: parsedOut.data.answer,
        keyTakeaways: parsedOut.data.keyTakeaways.slice(0, 4),
        mathHighlight: parsedOut.data.mathHighlight,
        warningFlag:
          parsedOut.data.warningFlag && parsedOut.data.warningFlag.trim()
            ? parsedOut.data.warningFlag
            : undefined,
        source: 'gemini_api',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      const isTimeout = msg === 'AI_REQUEST_TIMEOUT' || (err instanceof Error && err.name === 'AbortError');
      const isUnavailable = !isTimeout && /503|UNAVAILABLE|high demand/i.test(msg);
      const statusCode = isTimeout ? 504 : isUnavailable ? 503 : 502;
      const errCode = isTimeout ? 'timeout' : isUnavailable ? 'upstream_unavailable' : 'upstream_failed';

      // Log strictly status and generic code. Never log API keys, questions, or financial summaries.
      console.error(`[finmentor-api] mentor_error status=${statusCode} code=${errCode}`);
      res.status(statusCode).json({
        error: getGenericMentorError(
          region,
          isTimeout ? 'timeout' : isUnavailable ? 'unavailable' : 'failed',
        ),
      });
    }
  });

  if (enableFrontend) {
    if (!isProduction) {
      const {createServer: createViteServer} = await import('vite');
      const vite = await createViteServer({
        server: {middlewareMode: true},
        appType: 'spa',
      });
      app.use(vite.middlewares);
    } else {
      const distDir = fs.existsSync(path.resolve(__dirname, 'dist'))
        ? path.resolve(__dirname, 'dist')
        : path.resolve(__dirname, '..', 'dist');
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        const indexPath = path.join(distDir, 'index.html');
        if (fs.existsSync(indexPath)) {
          res.sendFile(indexPath);
        } else {
          res.status(404).send('Build output not found.');
        }
      });
    }
  }

  app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
    if (err instanceof CorsOriginError) {
      res.status(403).json({error: 'Origin not allowed.'});
      return;
    }
    if (
      err instanceof SyntaxError &&
      'status' in err &&
      (err as {status?: number}).status === 400
    ) {
      const message = req.acceptsLanguages('es', 'en') === 'es'
        ? 'La solicitud no es válida. Revisa la información e inténtalo de nuevo.'
        : 'The request is not valid. Check the information and try again.';
      res.status(400).json({error: message});
      return;
    }
    if (err && typeof err === 'object' && 'type' in err && (err as {type?: string}).type === 'entity.too.large') {
      const message = req.acceptsLanguages('es', 'en') === 'es'
        ? 'La solicitud supera el límite permitido de 32 KB.'
        : 'The request is larger than the 32 KB limit.';
      res.status(413).json({error: message});
      return;
    }
    console.error('[finmentor-api] unhandled_error status=500');
    if (res.headersSent) {
      next(err);
      return;
    }
    res.status(500).json({error: 'Internal server error.'});
  });

  return app;
}

export async function startServer(options: CreateServerAppOptions = {}) {
  const port = options.port ?? resolvePort();
  const host = process.env.HOST?.trim() || '127.0.0.1';
  const app = await createServerApp({...options, port});
  return app.listen(port, host, () => {
    console.log(`FinMentor server running on http://${host}:${port}`);
  });
}

function isMainEntrypoint(): boolean {
  const entry = process.argv[1];
  if (!entry) return false;
  try {
    return fs.realpathSync(path.resolve(entry)) === fs.realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (isMainEntrypoint()) {
  void startServer();
}
