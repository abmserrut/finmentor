import {stripPii} from './importerService';
import {describe, it} from 'node:test';
import assert from 'node:assert/strict';
import {
  LOCAL_MENTOR_TIMEOUT_MS,
  MAX_TUTOR_HISTORY_CONTENT_CHARS,
  MAX_TUTOR_HISTORY_TURNS,
  TUTOR_API_TIMEOUT_MS,
  TUTOR_MODE_TABS,
  askFinMentor,
  buildTutorApiRequest,
  generateOfflineMentorResponse,
  mapTutorApiResponse,
  mapTutorWarningFlag,
  redactPromptPii,
  sanitizeTutorHistory,
  getContextualTutorPrompts,
  resolveTutorRequestTimeoutMs,
  type TutorHistoryTurn,
} from './mentorService';
import {COUNTRY_PRESET_ORDER} from './payrollService';
import type {
  AnnualPaymentsCount,
  LanguageCode,
  MentorRequest,
  MentorResponse,
  WorkspaceTab,
} from '../types/finance';

const PANAMA_LEAK_PATTERN =
  /\bcss\b|seguro educativo|educational insurance|13 partidas|d[eé]cimo tercer|13th-month|panam[aá]/i;

const ALL_TABS: WorkspaceTab[] = [
  'overview',
  'ledger',
  'simulator',
  'teacher',
  'learn',
  'hub',
  'about',
  'privacy',
];

function makeRequest(
  question: string,
  overrides: Partial<MentorRequest> = {},
): MentorRequest {
  return {
    mode: 'concept_teacher',
    region: 'es-419',
    profileMode: 'salaried',
    question,
    anonymizedSummary: {
      monthlyIncome: 18000,
      monthlyEssentials: 10500,
      monthlyLeaksAndSubs: 1600,
      totalDebt: 24000,
      highestApr: 28,
      emergencyMonths: 1.5,
      currency: 'MXN',
    },
    ...overrides,
  };
}

describe('mentorService: contextual prompts & offline guides (Phase 3)', () => {
  it('exposes the 3 concise bilingual Tutor mode tabs', () => {
    assert.deepEqual(
      TUTOR_MODE_TABS.map((t) => t.id),
      ['concept_teacher', 'bank_offer', 'habit_coach'],
    );
    assert.equal(TUTOR_MODE_TABS[0].es, 'Explicar concepto');
    assert.equal(TUTOR_MODE_TABS[1].es, 'Revisar oferta bancaria');
    assert.equal(TUTOR_MODE_TABS[2].es, 'Siguiente paso');
  });

  it('provides Learn prompts and context in both languages', () => {
    const spanish = getContextualTutorPrompts('learn', 'PA', 13);
    const english = getContextualTutorPrompts('learn', 'US', 12, 'habit_coach');
    assert.equal(spanish.length, 3);
    assert.ok(spanish.every((prompt) => prompt.es && prompt.en));
    assert.match(spanish[0].es, /concepto financiero/i);
    assert.match(english[2].en, /practical tips/i);
  });

  it('never leaks Panama payroll terminology in contextual prompts outside PA', () => {
    const nonPanama = COUNTRY_PRESET_ORDER.filter((c) => c !== 'PA');
    const counts: AnnualPaymentsCount[] = [12, 13, 14];

    for (const tab of ALL_TABS) {
      for (const country of nonPanama) {
        for (const count of counts) {
          const prompts = getContextualTutorPrompts(tab, country, count);
          assert.ok(prompts.length >= 3, `Expected at least 3 prompts for ${tab}/${country}`);
          const combined = prompts.map((p) => `${p.es} | ${p.en}`).join(' || ');
          assert.doesNotMatch(
            combined,
            PANAMA_LEAK_PATTERN,
            `Panama leakage in contextual prompt for ${tab}/${country}/${count}: ${combined}`,
          );
        }
      }
    }
  });

  it('returns three screen-aware prompts for each active mode without Panama leakage', () => {
    const nonPanama = COUNTRY_PRESET_ORDER.filter((country) => country !== 'PA');
    const counts: AnnualPaymentsCount[] = [12, 13, 14];

    for (const tab of ALL_TABS) {
      for (const country of nonPanama) {
        for (const count of counts) {
          const promptsByMode = TUTOR_MODE_TABS.map(({id: mode}) =>
            getContextualTutorPrompts(tab, country, count, mode),
          );
          const modeText = promptsByMode.map((prompts, index) => {
            assert.equal(prompts.length, 3);
            assert.ok(prompts.every((prompt) => prompt.mode === TUTOR_MODE_TABS[index].id));
            const text = prompts.map((prompt) => `${prompt.es} ${prompt.en}`).join(' ');
            assert.doesNotMatch(
              text,
              PANAMA_LEAK_PATTERN,
              `Panama leakage in ${tab}/${country}/${count}/${TUTOR_MODE_TABS[index].id}`,
            );
            return text;
          });

          assert.equal(new Set(modeText).size, 3, `Modes should differ for ${tab}/${country}/${count}`);
        }
      }
    }

    const overview12 = getContextualTutorPrompts('overview', 'US', 12, 'concept_teacher');
    const overview14 = getContextualTutorPrompts('overview', 'US', 14, 'concept_teacher');
    assert.notEqual(overview12[0].es, overview14[0].es);

    const overviewMx = getContextualTutorPrompts('overview', 'MX', 12, 'concept_teacher');
    assert.notEqual(overview12[0].es, overviewMx[0].es);

    const paPrompts = getContextualTutorPrompts('overview', 'PA', 13, 'concept_teacher');
    assert.match(paPrompts.map((prompt) => prompt.es).join(' '), /décimo tercer mes/i);

    const ledger = getContextualTutorPrompts('ledger', 'US', 12, 'concept_teacher');
    const simulator = getContextualTutorPrompts('simulator', 'US', 12, 'concept_teacher');
    assert.notEqual(ledger[0].es, simulator[0].es);
  });

  it('preserves mixed-mode prompts when the optional mode is omitted', () => {
    const prompts = getContextualTutorPrompts('overview', 'US', 12);
    assert.equal(prompts.length, 3);
    assert.ok(new Set(prompts.map((prompt) => prompt.mode)).size > 1);
  });

  it('adapts overview prompts to the active country and annual pay schedule', () => {
    const paEs = getContextualTutorPrompts('overview', 'PA', 13).map((p) => p.es).join(' ');
    assert.match(paEs, /CSS/i);
    assert.match(paEs, /décimo tercer mes/i);

    const mxEs = getContextualTutorPrompts('overview', 'MX', 13).map((p) => p.es).join(' ');
    assert.match(mxEs, /IMSS.*e ISR/i);
    assert.match(mxEs, /aguinaldo/i);

    const coEs = getContextualTutorPrompts('overview', 'CO', 13).map((p) => p.es).join(' ');
    assert.match(coEs, /salud.*y Retenci[oó]n/i);
    assert.match(coEs, /prima/i);

    const brEs = getContextualTutorPrompts('overview', 'BR', 13).map((p) => p.es).join(' ');
    assert.match(brEs, /INSS.*e IRRF/i);
    assert.match(brEs, /13\.º salario/i);

    const esEs = getContextualTutorPrompts('overview', 'ES', 14).map((p) => p.es).join(' ');
    assert.match(esEs, /Seguridad Social e IRPF/i);
    assert.match(esEs, /14 pagas/i);

    const usEn = getContextualTutorPrompts('overview', 'US', 12).map((p) => p.en).join(' ');
    assert.match(usEn, /FICA/i);
  });

  it('tailors prompts by screen for ledger, simulator, and privacy', () => {
    const ledger = getContextualTutorPrompts('ledger', 'ES', 14).map((p) => p.es).join(' ');
    assert.match(ledger, /duplicados/i);
    assert.match(ledger, /Excel/i);

    const simulator = getContextualTutorPrompts('simulator', 'ES', 14).map((p) => p.es).join(' ');
    assert.match(simulator, /bola de nieve|avalancha/i);

    const privacy = getContextualTutorPrompts('privacy', 'ES', 14).map((p) => p.es).join(' ');
    assert.match(privacy, /estafa/i);
    assert.match(privacy, /equipo/i);
  });

  it('returns specific bilingual offline responses for contextual topics without Panama leakage', () => {
    const langs: LanguageCode[] = ['es', 'en'];
    for (const lang of langs) {
      const debtRes = generateOfflineMentorResponse(
        makeRequest(lang === 'es' ? '¿Bola de nieve o avalancha?' : 'Snowball or avalanche?'),
        lang,
      );
      assert.match(debtRes.answer, lang === 'es' ? /avalancha/i : /avalanche/i);
      assert.doesNotMatch(debtRes.answer, PANAMA_LEAK_PATTERN);

      const excelRes = generateOfflineMentorResponse(
        makeRequest(
          lang === 'es'
            ? '¿Cómo evitar duplicados en Excel o CSV?'
            : 'How do I avoid duplicates in Excel or CSV?',
        ),
        lang,
      );
      assert.match(excelRes.answer, /\.xlsx/i);

      const scamRes = generateOfflineMentorResponse(
        makeRequest(lang === 'es' ? '¿Cómo detectar una estafa?' : 'How to spot a loan scam?'),
        lang,
      );
      assert.ok(scamRes.warningFlag && scamRes.warningFlag.length > 10);

      const privacyRes = generateOfflineMentorResponse(
        makeRequest(
          lang === 'es'
            ? '¿Qué se guarda solo en mi equipo?'
            : 'What stays on my device?',
        ),
        lang,
      );
      assert.match(privacyRes.mathHighlight, /0/);

      const mxPayrollRes = generateOfflineMentorResponse(
        makeRequest(
          lang === 'es'
            ? '¿Cómo afectan IMSS y mi aguinaldo a mi salario neto?'
            : 'How do IMSS and aguinaldo affect my take-home pay?',
        ),
        lang,
      );
      const joined = `${mxPayrollRes.answer} ${mxPayrollRes.mathHighlight} ${mxPayrollRes.keyTakeaways.join(' ')}`;
      assert.doesNotMatch(joined, PANAMA_LEAK_PATTERN);
    }
  });

  it('blocks every fetch request when localOnly is enabled', async () => {
    const originalFetch = globalThis.fetch;
    let calls = 0;
    globalThis.fetch = (async () => {
      calls += 1;
      return new Response('{}', {status: 200});
    }) as typeof fetch;

    try {
      const result = await askFinMentor(makeRequest('Explain my next step'), true, 'es', true);
      assert.equal(calls, 0);
      assert.equal(result.source, 'offline_deterministic');
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('redacts PII before sending a question online', async () => {
    const originalFetch = globalThis.fetch;
    let calls = 0;
    let sentBody = '';
    globalThis.fetch = (async (_url: unknown, init?: RequestInit) => {
      calls += 1;
      sentBody = String(init?.body ?? '');
      return new Response(
        JSON.stringify({
          answer: 'Ok',
          keyTakeaways: ['One'],
          mathHighlight: '0',
          source: 'gemini_api',
        }),
        {status: 200, headers: {'Content-Type': 'application/json'}},
      );
    }) as typeof fetch;

    try {
      const piiPrompt = 'Mi correo es ana@test.com, tel +507 6123-4567 y cuenta pa12abcd1234567890';
      const onlineRes = await askFinMentor(makeRequest(piiPrompt), true, 'es', false);
      assert.equal(calls, 1);
      assert.equal(onlineRes.source, 'gemini_api');
      assert.doesNotMatch(sentBody, /ana@test\.com|6123-4567|pa12abcd1234567890/i);
      assert.match(sentBody, /\[EMAIL\]/);
      assert.match(sentBody, /\[CUENTA\]/);

      const cleaned = redactPromptPii('Cuenta ES9121000418450200051332 y card 4111 1111 1111 1111');
      assert.equal(cleaned.redactedCount, 2);
      assert.equal(cleaned.cleaned, 'Cuenta [CUENTA] y card [TARJETA]');
      assert.equal(stripPii('iban pa12abcd1234567890').redacted, 1);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('uses profile payCycle in mode-specific prompts instead of defaulting bi-weekly to 12', () => {
    const usBiweekly = getContextualTutorPrompts('overview', 'US', 12, 'concept_teacher', 'biweekly');
    assert.match(usBiweekly[0].en, /bi-weekly pay \(26 pays per year\) in United States/);
    assert.doesNotMatch(usBiweekly[0].en, /12 payments per year/);
    assert.match(usBiweekly[0].es, /26 pagos al año/);

    const paQuincenal = getContextualTutorPrompts('teacher', 'PA', 13, 'concept_teacher', 'quincenal');
    assert.match(paQuincenal[0].en, /semi-monthly pay \(24 pays per year plus the 13th-month bonus\)/);
    assert.match(paQuincenal[0].es, /24 pagos al año y décimo tercer mes/);
  });

  it('uses natural Tutor quick-question copy without self-referential fallback text', () => {
    const teacherModes = ['concept_teacher', 'bank_offer', 'habit_coach'] as const;
    for (const mode of teacherModes) {
      const prompts = getContextualTutorPrompts('teacher', 'PA', 13, mode, 'quincenal');
      for (const prompt of prompts) {
        assert.doesNotMatch(prompt.es, /mi pregunta para el Tutor/i);
        assert.doesNotMatch(prompt.en, /my question for the Tutor/i);
        assert.doesNotMatch(prompt.es, /mi conversación anterior/i);
        assert.doesNotMatch(prompt.en, /my earlier conversation/i);
        assert.ok(prompt.es.length > 20);
        assert.ok(prompt.en.length > 20);
      }
    }
  });
});

describe('mentorService: FastAPI tutor adapter', () => {
  const fallback: MentorResponse = {
    answer: 'Offline answer',
    keyTakeaways: ['Fallback one', 'Fallback two'],
    mathHighlight: 'Fallback math highlight',
    warningFlag: 'Fallback warning',
    source: 'offline_deterministic',
  };

  it('builds the camelCase /api/v1/tutor/ask request payload', () => {
    const payload = buildTutorApiRequest(makeRequest('How do I save?', {region: 'es-419'}), 'en');
    assert.deepEqual(payload, {
      question: 'How do I save?',
      lang: 'en',
      region: 'es-419',
      localOnly: false,
      useLocalLlm: false,
    });
  });

  it('includes sanitized, redacted, capped conversation history in the tutor payload', () => {
    const longReply = 'Explicacion larga '.repeat(300);
    const history: TutorHistoryTurn[] = [
      {role: 'user', content: 'Mi correo es ana@example.com'},
      {role: 'assistant', content: '### Resumen\n\n**Guarda** una reserva.'},
      {role: 'user', content: '   '},
      {role: 'tool' as unknown as 'user', content: 'turno invalido'},
      ...Array.from({length: 10}, (_, index) => ({
        role: (index % 2 === 0 ? 'user' : 'assistant') as 'user' | 'assistant',
        content: index === 9 ? longReply : `Turno ${index + 1}`,
      })),
    ];

    const sanitized = sanitizeTutorHistory(history);
    assert.equal(sanitized.length, MAX_TUTOR_HISTORY_TURNS);
    assert.deepEqual(sanitized[0], {role: 'user', content: 'Turno 1'});
    assert.equal(sanitized[sanitized.length - 1].content.length, MAX_TUTOR_HISTORY_CONTENT_CHARS);
    assert.ok(sanitized.every((turn) => turn.role === 'user' || turn.role === 'assistant'));

    const payload = buildTutorApiRequest(
      makeRequest('How do I save?', {region: 'es-419'}),
      'en',
      [
        {role: 'user', content: 'Mi correo es ana@example.com'},
        {role: 'assistant', content: '### Resumen\n\n**Guarda** una reserva.'},
      ],
    );
    assert.deepEqual(payload.history, [
      {role: 'user', content: 'Mi correo es [EMAIL]'},
      {role: 'assistant', content: 'Resumen\n\nGuarda una reserva.'},
    ]);
    assert.doesNotMatch(JSON.stringify(payload), /ana@example\.com|###|\*\*/);
  });

  it('uses a 60s timeout for the external Tutor API and keeps 18s for local calls', async () => {
    assert.equal(TUTOR_API_TIMEOUT_MS, 60_000);
    assert.equal(LOCAL_MENTOR_TIMEOUT_MS, 18_000);
    assert.equal(resolveTutorRequestTimeoutMs(true), 60_000);
    assert.equal(resolveTutorRequestTimeoutMs(false), 18_000);

    const originalSetTimeout = globalThis.setTimeout;
    const originalFetch = globalThis.fetch;
    const delays: number[] = [];
    globalThis.setTimeout = ((_callback: (...args: unknown[]) => void, delay?: number) => {
      delays.push(Number(delay));
      return 0 as unknown as ReturnType<typeof setTimeout>;
    }) as typeof setTimeout;
    globalThis.fetch = (async () =>
      new Response(
        JSON.stringify({
          answer: 'Ok',
          keyTakeaways: [],
          mathHighlight: '',
          source: 'gemini_api',
        }),
        {status: 200, headers: {'Content-Type': 'application/json'}},
      )) as typeof fetch;

    try {
      await askFinMentor(makeRequest('Explain my next step'), true, 'es', false);
      assert.deepEqual(delays, [18_000]);
    } finally {
      globalThis.setTimeout = originalSetTimeout;
      globalThis.fetch = originalFetch;
    }
  });

  it('maps offline_rag citations as structured sources and localizes warning flags', () => {
    const mapped = mapTutorApiResponse(
      {
        answer: 'Grounded answer',
        source: 'offline_rag',
        citations: [
          {
            id: 'css-rates',
            title: 'CSS employee contribution rates',
            version: '2026-01',
            effectiveDate: '2026-01-01',
            sourceTitle: 'Official payroll guide',
            score: 0.92,
          },
          {id: 'isr', title: 'Income tax brackets'},
        ],
        toolResults: [],
        warningFlag: 'offline_mode',
        disclaimer: 'Educational guidance only',
      },
      fallback,
      'es',
    );

    assert.equal(mapped.answer, 'Grounded answer');
    assert.equal(mapped.source, 'offline_deterministic');
    assert.deepEqual(mapped.keyTakeaways, []);
    assert.deepEqual(mapped.citations, [
      {
        id: 'css-rates',
        title: 'CSS employee contribution rates',
        version: '2026-01',
        effectiveDate: '2026-01-01',
        sourceTitle: 'Official payroll guide',
        score: 0.92,
      },
      {id: 'isr', title: 'Income tax brackets'},
    ]);
    assert.equal(mapped.mathHighlight, '');
    assert.match(mapped.warningFlag ?? '', /Modo sin conexión/i);
    assert.doesNotMatch(mapped.warningFlag ?? '', /offline_mode/);
  });

  it('translates snake_case warning flags and keeps human-readable warnings', () => {
    assert.match(mapTutorWarningFlag('cloud_provider_unavailable', 'es') ?? '', /no está configurado/i);
    assert.match(mapTutorWarningFlag('cloud_provider_unavailable', 'en') ?? '', /not configured/i);
    assert.match(mapTutorWarningFlag('provider_fallback_offline', 'es') ?? '', /no respondió/i);
    assert.match(mapTutorWarningFlag('tool_calls_truncated', 'en') ?? '', /shortened/i);
    assert.match(mapTutorWarningFlag('some_future_flag', 'en') ?? '', /built-in offline guide/i);
    assert.match(mapTutorWarningFlag('offline', 'en') ?? '', /built-in offline guide/i);
    assert.equal(
      mapTutorWarningFlag('Watch out for hidden fees.', 'en'),
      'Watch out for hidden fees.',
    );
    assert.equal(mapTutorWarningFlag(null, 'en'), undefined);
    assert.equal(mapTutorWarningFlag('', 'es'), undefined);
  });

  it('localizes raw backend error flags on failed online calls', async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({error: 'cloud_provider_unavailable'}), {
        status: 503,
        headers: {'Content-Type': 'application/json'},
      })) as typeof fetch;

    try {
      const result = await askFinMentor(makeRequest('Explain my next step'), true, 'es', false);
      assert.equal(result.source, 'offline_deterministic');
      assert.match(result.warningFlag ?? '', /no está configurado/i);
      assert.doesNotMatch(result.warningFlag ?? '', /cloud_provider_unavailable/);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('maps cloud sources to gemini_api and never injects fallback highlights or takeaways', () => {
    const gemini = mapTutorApiResponse(
      {
        answer: '### Respuesta\n\n**Cloud** answer with `code`.',
        source: 'gemini',
        citations: [],
        toolResults: [],
        warningFlag: null,
      },
      fallback,
      'en',
    );
    assert.equal(gemini.source, 'gemini_api');
    assert.equal(gemini.answer, 'Respuesta\n\nCloud answer with code.');
    assert.doesNotMatch(gemini.answer, /###|\*\*|`/);
    assert.deepEqual(gemini.keyTakeaways, []);
    assert.equal(gemini.mathHighlight, '');
    assert.equal(gemini.warningFlag, undefined);

    const groq = mapTutorApiResponse({answer: 'Groq answer', source: 'groq'}, fallback, 'en');
    assert.equal(groq.source, 'gemini_api');
    assert.deepEqual(groq.keyTakeaways, []);
    assert.equal(groq.mathHighlight, '');

    const emptyAnswer = mapTutorApiResponse({answer: '   ', source: 'gemini'}, fallback, 'en');
    assert.equal(emptyAnswer.answer, fallback.answer);
    assert.deepEqual(emptyAnswer.keyTakeaways, []);
    assert.equal(emptyAnswer.mathHighlight, '');
  });

  it('uses a concise tool result summary for mathHighlight when available', () => {
    const mapped = mapTutorApiResponse(
      {
        answer: 'Payroll answer',
        source: 'gemini',
        citations: [{id: 'payroll', title: 'Payroll guide'}],
        toolResults: [{name: 'compute_payroll', ok: true, output: {netMonthly: '$1,250.00'}}],
      },
      fallback,
      'en',
    );
    assert.equal(mapped.mathHighlight, 'Net monthly pay: $1,250.00');
    assert.deepEqual(mapped.keyTakeaways, []);
    assert.deepEqual(mapped.citations, [{id: 'payroll', title: 'Payroll guide'}]);
  });
});

describe('mentorService: F-06 redaction & F-09 word boundaries', () => {
  it('uses Luhn validation so budget numbers stay intact while cards and accounts are fully masked', () => {
    const budget = redactPromptPii('Amounts: 1200 1300 1400 1500');
    assert.equal(budget.cleaned, 'Amounts: 1200 1300 1400 1500');
    assert.equal(budget.redactedCount, 0);

    const card = redactPromptPii('Card 4111 1111 1111 1111');
    assert.equal(card.cleaned, 'Card [TARJETA]');
    assert.equal(card.redactedCount, 1);

    const account = redactPromptPii('Acct 123456789012');
    assert.equal(account.cleaned, 'Acct [CUENTA]');
    assert.equal(account.redactedCount, 1);
  });

  it('does not trigger the 72-month car-loan guide on substring collisions', () => {
    for (const q of ['health care budget', 'automate my savings', 'cargo de la luz']) {
      const res = generateOfflineMentorResponse(makeRequest(q), 'en');
      assert.doesNotMatch(res.answer, /72-month auto loan|72 meses/i);
    }
    const carEn = generateOfflineMentorResponse(makeRequest('car loan 72 months'), 'en');
    assert.match(carEn.answer, /72-month auto loan/i);
    const carEs = generateOfflineMentorResponse(makeRequest('préstamo de auto a 72 meses'), 'es');
    assert.match(carEs.answer, /72 meses/i);
  });
});

describe('mentorService: PR D3 offline language detection & glossary precision', () => {
  it('replies in Spanish to a Spanish mortgage question even when profile language is English', () => {
    const res = generateOfflineMentorResponse(
      makeRequest(
        'cuando es realmente recomendable para una persona meterse en una hipoteca? en que etapa de la vida y bajo que condiciones economicas debe hacerse?',
      ),
      'en',
    );
    assert.match(res.answer, /hipoteca/i);
    assert.doesNotMatch(res.answer, /grocery|Essential Grocery Basket/i);
  });

  it('replies in English to an English mortgage question even when profile language is Spanish', () => {
    const res = generateOfflineMentorResponse(
      makeRequest('When should I consider getting a mortgage to buy a house?'),
      'es',
    );
    assert.match(res.answer, /mortgage/i);
    assert.doesNotMatch(res.answer, /canasta|hipoteca/i);
  });

  it('handles short greetings and check-ins without falling back to subscriptions or grocery advice', () => {
    const checkEs = generateOfflineMentorResponse(makeRequest('estas?'), 'en');
    assert.match(checkEs.answer, /modo local/i);
    assert.equal(checkEs.mathHighlight, '');
    assert.deepEqual(checkEs.keyTakeaways, []);

    const checkEn = generateOfflineMentorResponse(makeRequest('are you there?'), 'es');
    assert.match(checkEn.answer, /local mode/i);
    assert.equal(checkEn.mathHighlight, '');
  });

  it('does not trigger glossary entries on filler words while preserving real topic matches', () => {
    const filler = generateOfflineMentorResponse(makeRequest('una persona realmente necesita revisar esto'), 'es');
    assert.doesNotMatch(filler.answer, /canasta básica/i);

    const grocery = generateOfflineMentorResponse(makeRequest('qué es la canasta básica'), 'es');
    assert.match(grocery.keyTakeaways.join(' '), /canasta básica/i);

    const compound = generateOfflineMentorResponse(makeRequest('explain compound interest'), 'en');
    assert.match(compound.keyTakeaways.join(' '), /Compound Interest/i);
  });
});
