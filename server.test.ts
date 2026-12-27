import {describe, it} from 'node:test';
import assert from 'node:assert/strict';
import type {AddressInfo} from 'node:net';
import type {Server} from 'node:http';
import {
  DEFAULT_GEMINI_MODEL,
  createServerApp,
  resolveGeminiModel,
  resolvePort,
  sanitizePromptText,
  type CreateServerAppOptions,
} from './server';

async function startTestServer(
  options: CreateServerAppOptions = {},
): Promise<{baseUrl: string; close: () => Promise<void>}> {
  const app = await createServerApp({enableFrontend: false, ...options});
  const server = await new Promise<Server>((resolve) => {
    const srv = app.listen(0, '127.0.0.1', () => resolve(srv));
  });
  const addr = server.address() as AddressInfo;
  return {
    baseUrl: `http://127.0.0.1:${addr.port}`,
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      }),
  };
}

const VALID_BODY = {
  mode: 'concept_teacher',
  region: 'es-PA',
  profileMode: 'salaried',
  question: 'How does compound interest work on credit card debt?',
  anonymizedSummary: {
    monthlyIncome: 1500,
    monthlyEssentials: 850,
    monthlyLeaksAndSubs: 95,
    totalDebt: 2400,
    highestApr: 24,
    emergencyMonths: 1.5,
    currency: 'USD',
  },
};

describe('server.ts: production hardening & security controls', () => {
  it('GET /api/health returns 200, hides x-powered-by, and sets security headers', async (t) => {
    const srv = await startTestServer();
    t.after(() => srv.close());

    const res = await fetch(`${srv.baseUrl}/api/health`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('x-powered-by'), null);
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.deepEqual(await res.json(), {status: 'ok', service: 'finmentor-api'});
  });

  it('POST /api/mentor rejects invalid payloads with clean 400 errors', async (t) => {
    const srv = await startTestServer();
    t.after(() => srv.close());

    const badMode = await fetch(`${srv.baseUrl}/api/mentor`, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({...VALID_BODY, mode: 'unknown_mode'}),
    });
    assert.equal(badMode.status, 400);
    const badModeJson = (await badMode.json()) as {error?: string; issues?: unknown};
    assert.ok(badModeJson.error);
    assert.equal(badModeJson.issues, undefined);

    const emptyQuestion = await fetch(`${srv.baseUrl}/api/mentor`, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({...VALID_BODY, question: '   '}),
    });
    assert.equal(emptyQuestion.status, 400);

    const oversizedQuestion = await fetch(`${srv.baseUrl}/api/mentor`, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({...VALID_BODY, question: 'a'.repeat(601)}),
    });
    assert.equal(oversizedQuestion.status, 400);

    const badJson = await fetch(`${srv.baseUrl}/api/mentor`, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: '{invalid-json',
    });
    assert.equal(badJson.status, 400);
  });

  it('POST /api/mentor returns generic 503 without leaking env details when GEMINI_API_KEY is absent', async (t) => {
    const prevKey = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    const srv = await startTestServer();
    t.after(async () => {
      if (prevKey === undefined) delete process.env.GEMINI_API_KEY;
      else process.env.GEMINI_API_KEY = prevKey;
      await srv.close();
    });

    const res = await fetch(`${srv.baseUrl}/api/mentor`, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify(VALID_BODY),
    });
    assert.equal(res.status, 503);
    const body = (await res.json()) as {error: string};
    assert.ok(body.error.length > 0);
    assert.equal(/GEMINI_API_KEY|stack|MY_GEMINI_API_KEY/i.test(body.error), false);

    const nullCoverageRes = await fetch(`${srv.baseUrl}/api/mentor`, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({
        ...VALID_BODY,
        anonymizedSummary: {
          ...VALID_BODY.anonymizedSummary,
          emergencyMonths: null,
        },
      }),
    });
    assert.equal(nullCoverageRes.status, 503);
  });

  it('POST /api/mentor enforces rate limiting (429) when exceeding configured threshold', async (t) => {
    const prevKey = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    const srv = await startTestServer({mentorRateLimitMax: 2, rateLimitWindowMs: 60_000});
    t.after(async () => {
      if (prevKey === undefined) delete process.env.GEMINI_API_KEY;
      else process.env.GEMINI_API_KEY = prevKey;
      await srv.close();
    });

    const reqInit = {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify(VALID_BODY),
    };
    assert.equal((await fetch(`${srv.baseUrl}/api/mentor`, reqInit)).status, 503);
    assert.equal((await fetch(`${srv.baseUrl}/api/mentor`, reqInit)).status, 503);

    const limited = await fetch(`${srv.baseUrl}/api/mentor`, reqInit);
    assert.equal(limited.status, 429);
    const body = (await limited.json()) as {error: string};
    assert.ok(body.error.length > 0);
  });

  it('rejects unauthorized CORS origins with 403 and no wildcard header, while allowing allowlisted origins', async (t) => {
    const srv = await startTestServer({allowedOrigins: ['https://app.finmentor.test']});
    t.after(() => srv.close());

    const blocked = await fetch(`${srv.baseUrl}/api/health`, {
      headers: {Origin: 'https://evil.example'},
    });
    assert.equal(blocked.status, 403);
    assert.equal(blocked.headers.get('access-control-allow-origin'), null);

    const allowed = await fetch(`${srv.baseUrl}/api/health`, {
      headers: {Origin: 'https://app.finmentor.test'},
    });
    assert.equal(allowed.status, 200);
    assert.equal(allowed.headers.get('access-control-allow-origin'), 'https://app.finmentor.test');
    assert.notEqual(allowed.headers.get('access-control-allow-origin'), '*');
  });

  it('allows same-origin POST /api/mentor in NODE_ENV=production with empty ALLOWED_ORIGINS while blocking cross-origin', async (t) => {
    const prevEnv = process.env.NODE_ENV;
    const prevOrigins = process.env.ALLOWED_ORIGINS;
    const prevKey = process.env.GEMINI_API_KEY;
    process.env.NODE_ENV = 'production';
    process.env.ALLOWED_ORIGINS = '';
    delete process.env.GEMINI_API_KEY;

    const srv = await startTestServer();
    t.after(async () => {
      if (prevEnv === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = prevEnv;
      if (prevOrigins === undefined) delete process.env.ALLOWED_ORIGINS;
      else process.env.ALLOWED_ORIGINS = prevOrigins;
      if (prevKey === undefined) delete process.env.GEMINI_API_KEY;
      else process.env.GEMINI_API_KEY = prevKey;
      await srv.close();
    });

    const sameOriginRes = await fetch(`${srv.baseUrl}/api/mentor`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: srv.baseUrl,
      },
      body: JSON.stringify(VALID_BODY),
    });
    assert.equal(sameOriginRes.status, 503);
    assert.equal(sameOriginRes.headers.get('access-control-allow-origin'), srv.baseUrl);
    assert.match(sameOriginRes.headers.get('content-security-policy') ?? '', /media-src 'self' blob:/);

    const crossOriginRes = await fetch(`${srv.baseUrl}/api/mentor`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'https://evil.example',
      },
      body: JSON.stringify(VALID_BODY),
    });
    assert.equal(crossOriginRes.status, 403);
    assert.equal(crossOriginRes.headers.get('access-control-allow-origin'), null);
  });

  it('validates port bounds, Gemini model allowlist, and server-side PII sanitization', () => {
    assert.equal(resolvePort(undefined), 3000);
    assert.equal(resolvePort('8080'), 8080);
    assert.equal(resolvePort('0'), 3000);
    assert.equal(resolvePort('70000'), 3000);
    assert.equal(resolvePort('abc'), 3000);

    assert.equal(resolveGeminiModel(undefined), DEFAULT_GEMINI_MODEL);
    assert.equal(resolveGeminiModel('gemini-2.5-flash'), 'gemini-2.5-flash');
    assert.equal(resolveGeminiModel('gemini-2.5-pro'), 'gemini-2.5-pro');
    assert.equal(resolveGeminiModel('unapproved-model'), null);

    const cleaned = sanitizePromptText(
      'My IBAN is de89370400440532013000, email user@example.com, phone +507 6123-4567',
    );
    assert.equal(cleaned.includes('de89370400440532013000'), false);
    assert.equal(cleaned.includes('user@example.com'), false);
    assert.equal(cleaned.includes('6123-4567'), false);
  });
});
