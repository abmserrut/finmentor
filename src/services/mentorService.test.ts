import {stripPii} from './importerService';
import {describe, it} from 'node:test';
import assert from 'node:assert/strict';
import {
  TUTOR_MODE_TABS,
  askFinMentor,
  buildTutorApiRequest,
  generateOfflineMentorResponse,
  mapTutorApiResponse,
  redactPromptPii,
  getContextualTutorPrompts,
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

      const cleaned = redactPromptPii('Cuenta ES9121000418450200051332 y card 4111 2222 3333 4444');
      assert.equal(cleaned.redactedCount, 2);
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

  it('maps offline_rag responses with citations and warningFlag passthrough', () => {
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
    assert.deepEqual(mapped.keyTakeaways, ['CSS employee contribution rates', 'Income tax brackets']);
    assert.equal(mapped.mathHighlight, 'Fallback math highlight');
    assert.equal(mapped.warningFlag, 'offline_mode');
  });

  it('maps cloud sources to gemini_api and falls back when citations are empty', () => {
    const gemini = mapTutorApiResponse(
      {
        answer: 'Cloud answer',
        source: 'gemini',
        citations: [],
        toolResults: [],
        warningFlag: null,
      },
      fallback,
      'en',
    );
    assert.equal(gemini.source, 'gemini_api');
    assert.equal(gemini.answer, 'Cloud answer');
    assert.deepEqual(gemini.keyTakeaways, fallback.keyTakeaways);
    assert.equal(gemini.mathHighlight, fallback.mathHighlight);
    assert.equal(gemini.warningFlag, undefined);

    const groq = mapTutorApiResponse({answer: 'Groq answer', source: 'groq'}, fallback, 'en');
    assert.equal(groq.source, 'gemini_api');
    assert.deepEqual(groq.keyTakeaways, fallback.keyTakeaways);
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
    assert.deepEqual(mapped.keyTakeaways, ['Payroll guide']);
  });
});
