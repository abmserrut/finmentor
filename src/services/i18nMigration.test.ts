import {describe, it} from 'node:test';
import assert from 'node:assert/strict';
import {CHALLENGES_CATALOG, CONNECTOR_REGISTRY, LAUNCHPAD_MICRO_MISSIONS} from './connectorRegistry';
import {
  CATEGORY_LABELS,
  OFFLINE_GLOSSARY,
  PAY_CYCLE_LABELS,
  PROFILE_MODE_LABELS,
  REGION_CONFIGS,
  getDebtDisplayLabel,
  getProfileDisplayName,
  getRoleDisplayLabel,
  getSubDisplayName,
  getTxDisplayDescription,
} from './i18nService';
import {getSampleCsvForRegion} from './importerService';
import {generateOfflineMentorResponse} from './mentorService';
import {PERSONA_PRESETS, createBlankState} from './personasData';
import {migrateAppState} from './storageService';
import type {RegionCode} from '../types/finance';

describe('migrateAppState (legacy v1/v2 -> v3)', () => {
  it('returns null for null, primitive, or missing profile payloads', () => {
    assert.equal(migrateAppState(null), null);
    assert.equal(migrateAppState('invalid'), null);
    assert.equal(migrateAppState({}), null);
    assert.equal(migrateAppState({profile: 'bad'}), null);
  });

  it('migrates a legacy v1 profile lacking language/schemaVersion/tourCompleted/gigInputs while preserving edits', () => {
    const anaFirstTxId = PERSONA_PRESETS[0].state.transactions[0].id;
    const legacyState = {
      hasEnteredWorkspace: true,
      activePersonaId: 'ana-pa',
      profile: {
        id: 'ana-pa',
        name: 'Ana Martínez',
        roleLabel: 'Analista administrativa · Panamá',
        mode: 'salaried',
        region: 'es-PA',
        currency: 'USD',
        payCycle: 'quincenal',
        incomePerCycle: 925, // user-edited amount
        liquidSavings: 1800,
      },
      transactions: [
        {
          id: anaFirstTxId,
          date: '2026-03-01',
          description: 'Pago quincenal',
          amount: 925,
          type: 'income',
          category: 'savings',
          wallet: 'personal',
        },
        {
          id: 'tx_custom_user',
          date: '2026-03-04',
          description: 'Ferretería del barrio',
          amount: 27.5,
          type: 'expense',
          category: 'housing_utilities',
          wallet: 'personal',
        },
      ],
      debts: [],
      subscriptions: [],
    };

    const migrated = migrateAppState(legacyState);
    assert.ok(migrated);
    assert.equal(migrated.schemaVersion, 3);
    assert.equal(migrated.profile.language, 'es');
    assert.equal(migrated.profile.incomePerCycle, 925);
    assert.equal(migrated.profile.liquidSavings, 1800);
    assert.equal(migrated.profile.tourCompleted, false);
    assert.ok(migrated.profile.gigInputs);
    assert.deepEqual(migrated.profile.privacySettings, {localOnly: false, aiEnabled: true});
    assert.equal(migrated.profile.showFloatingTutor, true);
    // Preset demo profile attaches localizedName/Role when matching untouched demo name
    assert.ok(migrated.profile.localizedName?.en);
    assert.equal(getProfileDisplayName(migrated.profile, 'en'), 'Ana Martinez');
    // Preset transaction inherits localizedDescription while keeping edited amount
    assert.equal(migrated.transactions[0].amount, 925);
    assert.ok(migrated.transactions[0].localizedDescription?.en);
    // Custom transaction stays untouched in both languages
    assert.equal(getTxDisplayDescription(migrated.transactions[1], 'en'), 'Ferretería del barrio');
  });

  it('does not shadow a user-customized profile name or role during migration', () => {
    const legacyRenamed = {
      hasEnteredWorkspace: true,
      activePersonaId: 'ana-pa',
      profile: {
        id: 'ana-pa',
        name: 'Carlos Personal',
        roleLabel: 'Mi presupuesto real',
        region: 'en-US',
      },
      transactions: [],
      debts: [],
      subscriptions: [],
    };

    const migrated = migrateAppState(legacyRenamed);
    assert.ok(migrated);
    assert.equal(migrated.profile.language, 'en');
    assert.equal(getProfileDisplayName(migrated.profile, 'es'), 'Carlos Personal');
    assert.equal(getRoleDisplayLabel(migrated.profile, 'en'), 'Mi presupuesto real');
  });

  it('starts fresh profiles with the online Tutor enabled and keeps explicit privacy choices', () => {
    for (const state of [
      createBlankState('es-PA', 'es'),
      ...PERSONA_PRESETS.map((preset) => preset.state),
    ]) {
      assert.deepEqual(state.profile.privacySettings, {localOnly: false, aiEnabled: true});
      assert.notEqual(state.profile.showFloatingTutor, false);
    }

    const privateMigration = migrateAppState({
      hasEnteredWorkspace: true,
      activePersonaId: 'custom',
      profile: {
        id: 'custom',
        name: 'Private profile',
        region: 'es-PA',
        privacySettings: {localOnly: true, aiEnabled: false, showFloatingTutor: false},
      },
      transactions: [],
      debts: [],
      subscriptions: [],
    });
    assert.ok(privateMigration);
    assert.deepEqual(privateMigration.profile.privacySettings, {
      localOnly: true,
      aiEnabled: false,
    });
  });

  it('preserves explicit language even when different from region default', () => {
    const migrated = migrateAppState({
      hasEnteredWorkspace: true,
      activePersonaId: 'custom',
      profile: {
        id: 'custom',
        name: 'Elena',
        language: 'en',
        region: 'es-PA',
        currency: 'USD',
      },
      transactions: [],
      debts: [],
      subscriptions: [],
    });
    assert.ok(migrated);
    assert.equal(migrated.profile.region, 'es-PA');
    assert.equal(migrated.profile.language, 'en');
  });

  it('preserves and sanitizes saved profile.payroll settings without altering legacy incomePerCycle', () => {
    const migrated = migrateAppState({
      schemaVersion: 3,
      hasEnteredWorkspace: true,
      activePersonaId: 'custom',
      profile: {
        id: 'custom',
        name: 'Sofía',
        language: 'es',
        region: 'es-PA',
        currency: 'USD',
        payCycle: 'quincenal',
        incomePerCycle: 618.46,
        payroll: {
          inputMode: 'gross',
          grossPerCycle: 750,
          netPerCycle: 618.46,
          includeThirteenthMonth: true,
          socialSecurityPct: 9.75,
          thirteenthSocialSecurityPct: 7.25,
          educationalInsurancePct: 1.25,
          useProgressivePanamaIsr: true,
          flatIncomeTaxPct: 0,
          extraDeductions: [{id: 'e1', label: 'Seguro', type: 'fixed', value: 25}],
        },
      },
      transactions: [],
      debts: [],
      subscriptions: [],
    });
    assert.ok(migrated);
    assert.equal(migrated.schemaVersion, 3);
    assert.equal(migrated.profile.incomePerCycle, 618.46);
    assert.equal(migrated.profile.payroll?.grossPerCycle, 750);
    assert.equal(migrated.profile.payroll?.extraDeductions.length, 1);
  });
});

describe('decoupled language vs. region', () => {
  it('creates blank profile with independent region and language', () => {
    const state = createBlankState('es-PA', 'en');
    assert.equal(state.profile.region, 'es-PA');
    assert.equal(state.profile.currency, 'USD');
    assert.equal(state.profile.language, 'en');
    assert.equal(state.schemaVersion, 3);

    const usSpanish = createBlankState('en-US', 'es');
    assert.equal(usSpanish.profile.region, 'en-US');
    assert.equal(usSpanish.profile.currency, 'USD');
    assert.equal(usSpanish.profile.language, 'es');
  });

  it('honors languageOverride in offline mentor responses regardless of region', () => {
    const enInPanama = generateOfflineMentorResponse(
      {
        mode: 'bank_offer',
        region: 'es-PA',
        profileMode: 'salaried',
        question: 'Evaluate a 72-month car loan',
        anonymizedSummary: {
          monthlyIncome: 1500,
          monthlyEssentials: 900,
          monthlyLeaksAndSubs: 120,
          totalDebt: 2000,
          highestApr: 24,
          emergencyMonths: 1,
          currency: 'USD',
        },
      },
      'en',
    );
    assert.match(enInPanama.answer, /72-month auto loan/i);
    assert.doesNotMatch(enInPanama.answer, /quincena|préstamo/i);

    const esInUS = generateOfflineMentorResponse(
      {
        mode: 'bank_offer',
        region: 'en-US',
        profileMode: 'salaried',
        question: 'Evalúa un préstamo de auto a 72 meses',
        anonymizedSummary: {
          monthlyIncome: 3800,
          monthlyEssentials: 2200,
          monthlyLeaksAndSubs: 250,
          totalDebt: 3000,
          highestApr: 24,
          emergencyMonths: 2,
          currency: 'USD',
        },
      },
      'es',
    );
    assert.match(esInUS.answer, /préstamo de auto a 72 meses/i);
  });

  it('generates sample CSV matching requested language independently of region', () => {
    const paEn = getSampleCsvForRegion('es-PA', 'en');
    assert.match(paEn, /^Date,Description,Account,Amount/i);
    assert.match(paEn, /Semi-monthly Payroll Deposit/i);
    const usEs = getSampleCsvForRegion('en-US', 'es');
    assert.match(usEs, /^Fecha,.*Monto/i);
    assert.doesNotMatch(usEs, /Semi-monthly Payroll Deposit/i);
  });
});

describe('complete bilingual ES/EN dictionary coverage', () => {
  it('provides non-empty es and en copy across all region configs', () => {
    const regions = Object.keys(REGION_CONFIGS) as RegionCode[];
    for (const code of regions) {
      const cfg = REGION_CONFIGS[code];
      assert.ok(cfg.countryLabel.es.trim() && cfg.countryLabel.en.trim(), code);
      assert.ok(cfg.shortLabel.es.trim() && cfg.shortLabel.en.trim(), code);
      assert.ok(cfg.regulatorName.es.trim() && cfg.regulatorName.en.trim(), code);
      assert.ok(cfg.regulatorVerifyHint.es.trim() && cfg.regulatorVerifyHint.en.trim(), code);
      for (const alt of cfg.alternatives) {
        assert.ok(alt.name.es.trim() && alt.name.en.trim(), `${code}:${alt.category}`);
        assert.ok(alt.typicalYield.es.trim() && alt.typicalYield.en.trim());
        assert.ok(alt.feeNote.es.trim() && alt.feeNote.en.trim());
        assert.ok(alt.educationalNote.es.trim() && alt.educationalNote.en.trim());
      }
    }
  });

  it('provides non-empty es and en copy across all personas, challenges, connectors, and labels', () => {
    for (const preset of PERSONA_PRESETS) {
      assert.ok(preset.name.es.trim() && preset.name.en.trim(), preset.id);
      assert.ok(preset.badge.es.trim() && preset.badge.en.trim(), preset.id);
      assert.ok(preset.headline.es.trim() && preset.headline.en.trim(), preset.id);
      assert.ok(getProfileDisplayName(preset.state.profile, 'es').trim());
      assert.ok(getProfileDisplayName(preset.state.profile, 'en').trim());
      for (const tx of preset.state.transactions) {
        assert.ok(getTxDisplayDescription(tx, 'es').trim() && getTxDisplayDescription(tx, 'en').trim());
      }
      for (const d of preset.state.debts) {
        assert.ok(getDebtDisplayLabel(d, 'es').trim() && getDebtDisplayLabel(d, 'en').trim());
      }
      for (const s of preset.state.subscriptions) {
        assert.ok(getSubDisplayName(s, 'es').trim() && getSubDisplayName(s, 'en').trim());
      }
    }

    for (const ch of CHALLENGES_CATALOG) {
      assert.ok(ch.title.es.trim() && ch.title.en.trim(), ch.id);
      assert.ok(ch.description.es.trim() && ch.description.en.trim(), ch.id);
    }

    for (const conn of CONNECTOR_REGISTRY) {
      assert.ok(conn.name.es.trim() && conn.name.en.trim(), conn.id);
      assert.ok(conn.title.es.trim() && conn.title.en.trim(), conn.id);
      assert.ok(conn.summary.es.trim() && conn.summary.en.trim(), conn.id);
      assert.ok(conn.durationLabel.es.trim() && conn.durationLabel.en.trim(), conn.id);
      assert.ok(conn.verifiedNote.es.trim() && conn.verifiedNote.en.trim(), conn.id);
      // Verify Spanish summary wasn't accidentally left duplicated in English
      assert.notEqual(conn.summary.es, conn.summary.en, conn.id);
    }

    for (const m of LAUNCHPAD_MICRO_MISSIONS) {
      assert.ok(m.title.es.trim() && m.title.en.trim(), m.id);
      assert.ok(m.action.es.trim() && m.action.en.trim(), m.id);
    }

    for (const g of OFFLINE_GLOSSARY) {
      assert.ok(g.term.es.trim() && g.term.en.trim(), g.id);
      assert.ok(g.plainExplanation.es.trim() && g.plainExplanation.en.trim(), g.id);
    }

    for (const val of Object.values(PAY_CYCLE_LABELS)) {
      assert.ok(val.es.trim() && val.en.trim());
    }
    for (const val of Object.values(CATEGORY_LABELS)) {
      assert.ok(val.es.trim() && val.en.trim());
    }
    for (const val of Object.values(PROFILE_MODE_LABELS)) {
      assert.ok(val.es.title.trim() && val.en.title.trim());
    }
  });
});
