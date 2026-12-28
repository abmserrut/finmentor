import {describe, it, afterEach} from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_AVATAR_DATA_URL_LENGTH,
  MAX_BACKUP_BYTES,
  MAX_CHALLENGE_CHECKLIST_STEPS,
  MAX_SNAPSHOTS,
  StoragePersistenceError,
  migrateAppState,
  migrateChallengeChecklists,
  clearSetupDraft,
  hasSetupDraft,
  parseBackupJson,
  readSetupDraft,
  requestPersistentStorage,
  sanitizeAvatarDataUrl,
  sanitizeChallengeChecklists,
  sanitizeChallengeProgress,
  saveSetupDraft,
  storageRepository,
} from './storageService';
import {PERSONA_PRESETS} from './personasData';
import type {AppState} from '../types/finance';

const baseState = (): AppState => structuredClone(PERSONA_PRESETS[0].state);
const g = globalThis as Record<string, unknown>;
const origNav = Object.getOwnPropertyDescriptor(globalThis, 'navigator');

afterEach(() => {
  delete g.window;
  if (origNav) Object.defineProperty(globalThis, 'navigator', origNav);
});

function fakeWindow(opts: {failSet?: boolean; failRemove?: boolean; initial?: Record<string, string>} = {}) {
  const store = new Map<string, string>(Object.entries(opts.initial ?? {}));
  g.window = {
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        if (opts.failSet) throw new Error('QuotaExceededError');
        store.set(k, v);
      },
      removeItem: (k: string) => {
        if (opts.failRemove) throw new Error('SecurityError');
        store.delete(k);
      },
    },
  };
  return store;
}

describe('storageService: hardening, backup & snapshots', () => {
  it('normalizes the floating Tutor preference to visible unless explicitly hidden', () => {
    const legacy = baseState() as unknown as Record<string, unknown>;
    delete (legacy.profile as Record<string, unknown>).showFloatingTutor;
    assert.equal(migrateAppState(legacy)?.profile.showFloatingTutor, true);

    const hidden = baseState() as unknown as Record<string, unknown>;
    (hidden.profile as Record<string, unknown>).showFloatingTutor = false;
    assert.equal(migrateAppState(hidden)?.profile.showFloatingTutor, false);

    const malformed = baseState() as unknown as Record<string, unknown>;
    (malformed.profile as Record<string, unknown>).showFloatingTutor = 'false';
    assert.equal(migrateAppState(malformed)?.profile.showFloatingTutor, true);
  });

  it('saves, reads, reports, and clears setup drafts', () => {
    fakeWindow();
    assert.equal(hasSetupDraft('guided'), false);
    assert.equal(readSetupDraft('guided'), null);

    const draft = {step: 3, name: 'Alex', currency: 'USD'};
    saveSetupDraft('guided', draft);
    assert.equal(hasSetupDraft('guided'), true);
    assert.deepEqual(readSetupDraft('guided'), draft);

    clearSetupDraft('guided');
    assert.equal(hasSetupDraft('guided'), false);
    assert.equal(readSetupDraft('guided'), null);
  });

  it('sanitizes invalid modes, cycles, and NaN/Infinity fields', () => {
    const raw = baseState() as unknown as Record<string, unknown>;
    const prof = raw.profile as Record<string, unknown>;
    Object.assign(prof, {
      mode: 'unknown',
      payCycle: 'weekly',
      incomePerCycle: Number.NaN,
      gigInputs: {grossMonthly: -5, fuelMonthly: 20, maintenanceMonthly: Infinity, platformFeePct: 140},
    });
    const m = migrateAppState(raw)!;
    assert.equal(m.profile.mode, 'salaried');
    assert.equal(m.profile.incomePerCycle, 0);
    assert.deepEqual(m.profile.gigInputs, {grossMonthly: 0, fuelMonthly: 20, maintenanceMonthly: 0, platformFeePct: 100});
  });

  it('filters corrupt array items, challenges, and missions', () => {
    const raw = baseState() as unknown as Record<string, unknown>;
    raw.transactions = [{id: 'bad', amount: -1, description: 'x'}, {id: 'ok', amount: 15, description: 'Bus', category: 'bad'}];
    raw.challengeProgress = {a: 2, b: -1, c: Number.NaN};
    raw.completedMicroMissions = ['m1', '', 42];
    const m = migrateAppState(raw)!;
    assert.deepEqual(m.transactions.map((t) => [t.id, t.category]), [['ok', 'micro_leak']]);
    assert.deepEqual(m.challengeProgress, {a: 2});
    assert.deepEqual(m.challengeChecklists, {
      chal_ant_15: [true, false, false],
      chal_stream_rotate: [true, false],
      a: [true, true],
    });
    assert.deepEqual(m.completedMicroMissions, ['m1']);
  });

  it('sanitizes manual challenge checklists and caps step count', () => {
    assert.deepEqual(sanitizeChallengeProgress({chal_ant_15: 2, bad: -1, nan: Number.NaN}), {
      chal_ant_15: 2,
    });
    assert.deepEqual(
      sanitizeChallengeChecklists({
        ['__proto__']: [true],
        constructor: [true],
        prototype: [true],
        'bad key': [true],
        empty: [],
        mixed: [true, 'true', 1, false, null],
        long: Array.from({length: MAX_CHALLENGE_CHECKLIST_STEPS + 4}, (_, index) => index % 2 === 0),
        notArray: {0: true},
      }),
      {
        mixed: [true, false, false, false, false],
        long: Array.from({length: MAX_CHALLENGE_CHECKLIST_STEPS}, (_, index) => index % 2 === 0),
      },
    );
    assert.deepEqual(
      sanitizeChallengeProgress({
        ['__proto__']: 2,
        ['constructor']: 1,
        valid_id: 2,
      }),
      {valid_id: 2},
    );
  });

  it('migrates legacy numeric challenge progress into checklist steps safely', () => {
    const migrated = migrateChallengeChecklists(undefined, {
      chal_ant_15: 2,
      chal_stream_rotate: 9,
      custom_id: 3,
      ignored: 0,
    });
    assert.deepEqual(migrated.chal_ant_15, [true, true, false]);
    assert.deepEqual(migrated.chal_stream_rotate, [true, true]);
    assert.deepEqual(migrated.custom_id, [true, true, true]);
    assert.equal('ignored' in migrated, false);

    const preserved = migrateChallengeChecklists(
      {chal_ant_15: [false, true, true, false]},
      {chal_ant_15: 0},
    );
    assert.deepEqual(preserved.chal_ant_15, [false, true, true, false]);

    const raw = baseState() as unknown as Record<string, unknown>;
    delete raw.challengeChecklists;
    raw.challengeProgress = {chal_ant_15: 2, bad: -5, nan: Number.NaN};
    raw.challengeChecklists = undefined;
    const state = migrateAppState(raw)!;
    assert.deepEqual(state.challengeProgress, {chal_ant_15: 2});
    assert.deepEqual(state.challengeChecklists, {chal_ant_15: [true, true, false]});

    const withSaved = baseState() as unknown as Record<string, unknown>;
    withSaved.challengeProgress = {chal_ant_15: 0};
    withSaved.challengeChecklists = {
      chal_ant_15: [false, true, false],
      'invalid key': [true],
      short: [true, 'yes'],
    };
    const migratedSaved = migrateAppState(withSaved)!;
    assert.deepEqual(migratedSaved.challengeChecklists, {
      chal_ant_15: [false, true, false],
      short: [true, false],
    });
  });

  it('sanitizes challenge progress and checklists before saving and exporting', async () => {
    const store = fakeWindow();
    const state = baseState();
    state.challengeProgress = {
      chal_ant_15: 1,
      bad: -1,
      ['__proto__']: 2,
    } as Record<string, number>;
    state.challengeChecklists = {
      chal_ant_15: [true, 'yes', false] as unknown as boolean[],
      ['__proto__']: [true],
      ['bad key']: [true],
    };
    await storageRepository.saveState(state);
    const persisted = JSON.parse(store.get('finmentor_state_v1') ?? '{}') as AppState;
    assert.deepEqual(persisted.challengeProgress, {chal_ant_15: 1});
    assert.deepEqual(persisted.challengeChecklists, {chal_ant_15: [true, false, false]});

    const exported = JSON.parse(storageRepository.exportJson(state)) as {
      data?: AppState;
    };
    assert.deepEqual(exported.data?.challengeProgress, {chal_ant_15: 1});
    assert.deepEqual(exported.data?.challengeChecklists, {
      chal_ant_15: [true, false, false],
    });
  });

  it('sanitizes optional envelopes, savings goals, and dismissed recurring keys', () => {
    const raw = baseState() as unknown as Record<string, unknown>;
    raw.envelopes = [
      {category: 'fun_fund', monthlyLimit: 120},
      {category: 'not-a-category', monthlyLimit: 20},
      {category: 'micro_leak', monthlyLimit: -1},
      {category: 'subscriptions', monthlyLimit: Number.POSITIVE_INFINITY},
    ];
    raw.savingsGoals = [
      {
        id: '  goal-1  ',
        title: '  Emergency fund  ',
        targetAmount: 1000,
        currentAmount: 250,
        deadline: '2026-12-31',
      },
      {id: 'bad-amount', title: 'Bad amount', targetAmount: Number.NaN, currentAmount: 0},
      {id: 'missing-title', title: ' ', targetAmount: 100, currentAmount: 0},
      {id: 'bad-deadline', title: 'Valid goal', targetAmount: 50, currentAmount: 5, deadline: 'not a date'},
    ];
    raw.dismissedRecurringKeys = [
      '  NETFLIX  |  SUBSCRIPTIONS ',
      'netflix | subscriptions',
      '',
      42,
      'x'.repeat(300),
    ];

    const migrated = migrateAppState(raw)!;
    assert.deepEqual(migrated.envelopes, [{category: 'fun_fund', monthlyLimit: 120}]);
    assert.deepEqual(migrated.savingsGoals, [
      {
        id: 'goal-1',
        title: 'Emergency fund',
        targetAmount: 1000,
        currentAmount: 250,
        deadline: '2026-12-31',
      },
      {id: 'bad-deadline', title: 'Valid goal', targetAmount: 50, currentAmount: 5},
    ]);
    assert.deepEqual(migrated.dismissedRecurringKeys, [
      'netflix | subscriptions',
      'x'.repeat(256),
    ]);
    const backup = parseBackupJson(JSON.stringify({schemaVersion: 3, data: raw}));
    assert.equal(backup.ok, true);
    if (backup.ok) assert.deepEqual(backup.state.envelopes, migrated.envelopes);

    const legacy = migrateAppState(baseState())!;
    assert.equal('envelopes' in legacy, false);
    assert.equal('savingsGoals' in legacy, false);
    assert.equal('dismissedRecurringKeys' in legacy, false);
  });

  it('accepts only local raster avatar data URLs and strips unsafe variants', () => {
    const validPng = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUg==';
    const validJpeg = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';
    const validWebp = 'data:image/webp;base64,UklGRiIAAABXRUJQVlA4T==';
    assert.equal(sanitizeAvatarDataUrl(validPng), validPng);
    assert.equal(sanitizeAvatarDataUrl(validJpeg), validJpeg);
    assert.equal(sanitizeAvatarDataUrl(validWebp), validWebp);

    const withAvatar = (avatarDataUrl: unknown): Record<string, unknown> => {
      const raw = baseState() as unknown as Record<string, unknown>;
      const profile = raw.profile as Record<string, unknown>;
      profile.avatarDataUrl = avatarDataUrl;
      return raw;
    };

    assert.equal(migrateAppState(withAvatar(validPng))?.profile.avatarDataUrl, validPng);
    assert.equal(migrateAppState(withAvatar(validJpeg))?.profile.avatarDataUrl, validJpeg);
    assert.equal(migrateAppState(withAvatar(validWebp))?.profile.avatarDataUrl, validWebp);

    const unsafeValues = [
      'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciLz4=',
      'https://tracker.example.com/avatar.png',
      'data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==',
      `data:image/png;base64,${'A'.repeat(MAX_AVATAR_DATA_URL_LENGTH)}`,
    ];
    for (const unsafe of unsafeValues) {
      assert.equal(sanitizeAvatarDataUrl(unsafe), undefined);
      assert.equal('avatarDataUrl' in migrateAppState(withAvatar(unsafe))!.profile, false);
    }

    const backup = parseBackupJson(JSON.stringify({schemaVersion: 3, data: withAvatar(validWebp)}));
    assert.equal(backup.ok, true);
    if (backup.ok) assert.equal(backup.state.profile.avatarDataUrl, validWebp);
  });

  it('drops unsafe avatar payloads before saving and exporting', async () => {
    const store = fakeWindow();
    const unsafeState = baseState() as unknown as AppState;
    unsafeState.profile.avatarDataUrl = 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=';
    await storageRepository.saveState(unsafeState);
    const persisted = JSON.parse(store.get('finmentor_state_v1') ?? '{}') as {
      profile?: {avatarDataUrl?: string};
    };
    assert.equal(persisted.profile?.avatarDataUrl, undefined);

    const exported = JSON.parse(storageRepository.exportJson(unsafeState)) as {
      data?: {profile?: {avatarDataUrl?: string}};
    };
    assert.equal(exported.data?.profile?.avatarDataUrl, undefined);
  });

  it('preserves valid linked debt payments and strips malformed optional link metadata', () => {
    const raw = baseState() as unknown as Record<string, unknown>;
    raw.transactions = [
      {
        id: 'linked',
        date: '2026-12-13',
        description: 'Debt payment',
        amount: 25,
        type: 'expense',
        category: 'debt_payment',
        wallet: 'personal',
        debtId: 'debt-1',
        debtPaymentApplied: 20,
      },
      {
        id: 'legacy',
        date: '2026-12-13',
        description: 'Legacy payment',
        amount: 5,
        type: 'expense',
        category: 'debt_payment',
        wallet: 'personal',
      },
      {
        id: 'invalid-link',
        date: '2026-12-13',
        description: 'Invalid link',
        amount: 5,
        type: 'expense',
        category: 'micro_leak',
        wallet: 'personal',
        debtId: 42,
        debtPaymentApplied: -1,
      },
    ];

    const migrated = migrateAppState(raw)!;
    assert.equal(migrated.transactions[0].debtId, 'debt-1');
    assert.equal(migrated.transactions[0].debtPaymentApplied, 20);
    assert.equal(migrated.transactions[1].debtId, undefined);
    assert.equal(migrated.transactions[1].debtPaymentApplied, undefined);
    assert.equal(migrated.transactions[2].debtId, undefined);
    assert.equal(migrated.transactions[2].debtPaymentApplied, undefined);
  });

  it('validates exported JSON backups and rejects corrupt or oversized inputs', () => {
    const sample = baseState();
    const okRes = parseBackupJson(storageRepository.exportJson(sample));
    assert.equal(okRes.ok, true);
    if (okRes.ok) assert.equal(okRes.state.profile.id, sample.profile.id);
    assert.deepEqual(parseBackupJson('   '), {ok: false, errorCode: 'empty'});
    assert.deepEqual(parseBackupJson('x'.repeat(MAX_BACKUP_BYTES + 1)), {ok: false, errorCode: 'too_large'});
    assert.deepEqual(parseBackupJson('{bad'), {ok: false, errorCode: 'invalid_json'});
    assert.deepEqual(parseBackupJson(JSON.stringify({schemaVersion: '9.0', data: sample})), {
      ok: false, errorCode: 'unsupported_schema',
    });
    assert.deepEqual(parseBackupJson('{}'), {ok: false, errorCode: 'invalid_state'});
  });

  it('propagates corrupt_data, save_failed, and wipe_failed errors', async () => {
    fakeWindow({initial: {finmentor_state_v1: '{corrupt'}});
    assert.deepEqual(await storageRepository.loadStateWithStatus(), {state: null, errorCode: 'corrupt_data'});
    fakeWindow({failSet: true});
    await assert.rejects(
      () => storageRepository.saveState(baseState()),
      (e: unknown) => e instanceof StoragePersistenceError && e.code === 'save_failed',
    );
    fakeWindow({failRemove: true});
    await assert.rejects(
      () => storageRepository.wipeAll(),
      (e: unknown) => e instanceof StoragePersistenceError && e.code === 'wipe_failed',
    );
  });

  it('rotates snapshots up to MAX_SNAPSHOTS and restores cleanly', async () => {
    fakeWindow();
    let lastId = '';
    for (let i = 0; i < MAX_SNAPSHOTS + 2; i += 1) {
      const st = baseState();
      st.profile.name = `U${i}`;
      lastId = (await storageRepository.saveSnapshot(st, 'manual')).id;
    }
    const list = await storageRepository.listSnapshots();
    assert.equal(list.length, MAX_SNAPSHOTS);
    assert.equal(list[0].personaName, `U${MAX_SNAPSHOTS + 1}`);
    assert.equal((await storageRepository.restoreSnapshot(lastId))?.profile.name, `U${MAX_SNAPSHOTS + 1}`);
    assert.equal(await storageRepository.restoreSnapshot('none'), null);
    await storageRepository.clearSnapshots();
    assert.equal((await storageRepository.listSnapshots()).length, 0);
  });

  it('requests navigator.storage.persist safely', async () => {
    Object.defineProperty(globalThis, 'navigator', {
      value: {storage: {persist: async () => true}},
      configurable: true,
    });
    assert.equal(await requestPersistentStorage(), true);
    Object.defineProperty(globalThis, 'navigator', {
      value: {storage: {persist: async () => { throw new Error('blocked'); }}},
      configurable: true,
    });
    assert.equal(await requestPersistentStorage(), false);
  });
});
