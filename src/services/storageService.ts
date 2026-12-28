import type {
  AppState,
  CategoryEnvelope,
  CountryPresetCode,
  CurrencyCode,
  LanguageCode,
  MonthlyPriority,
  PayrollSettings,
  DebtAccount,
  PayCycle,
  ProfileMode,
  RegionCode,
  SavingsGoal,
  SubscriptionItem,
  Transaction,
  TransactionCategory,
  UserProfile,
} from '../types/finance';
import {REGION_CONFIGS, getLanguage} from './i18nService';
import {
  isValidCountryPreset,
  isValidCurrencyCode,
  resolveCountryFromRegion,
  roundCents,
  sanitizePayrollConfig,
} from './payrollService';
import {PERSONA_PRESETS} from './personasData';
import {CHALLENGES_CATALOG} from './connectorRegistry';
import {normalizeDateInput, toLocalIsoDate} from './dateService';
import {clearTutorSession} from './tutorSessionService';
import {clearFeedbackNotes} from './feedbackService';
import {clearAllMediaAttachments} from './mediaVaultService';
import {clearAllTutorNotes} from './tutorNotesVaultService';

import {markWorkspacePresent, WORKSPACE_FLAG_KEY} from '../navigation';

const DB_NAME = 'finmentor_offline_db';
const DB_VERSION = 1;
const STORE_NAME = 'app_state_store';
const STATE_KEY = 'primary_state';
const FALLBACK_LS_KEY = 'finmentor_state_v1';
const SNAPSHOT_KEY = 'snapshots_v1';
const FALLBACK_SNAP_KEY = 'finmentor_snapshots_v1';
const SETUP_DRAFT_KEYS = {
  manual: 'finmentor_setup_manual_draft_v1',
  guided: 'finmentor_setup_guided_draft_v1',
} as const;
export const MAX_SNAPSHOTS = 5;
export const MAX_BACKUP_BYTES = 5 * 1024 * 1024;
export const MAX_CHALLENGE_CHECKLIST_STEPS = 10;

export type SetupDraftKind = keyof typeof SETUP_DRAFT_KEYS;

export function readSetupDraft(kind: SetupDraftKind): Record<string, unknown> | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(SETUP_DRAFT_KEYS[kind]);
    if (!raw || raw.length > 256_000) return null;
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

export function hasSetupDraft(kind: SetupDraftKind): boolean {
  try {
    return typeof window !== 'undefined' && Boolean(window.localStorage?.getItem(SETUP_DRAFT_KEYS[kind]));
  } catch {
    return false;
  }
}

export function saveSetupDraft(kind: SetupDraftKind, draft: Record<string, unknown>): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(SETUP_DRAFT_KEYS[kind], JSON.stringify(draft));
    }
  } catch {
    // Draft saving is best effort so setup remains usable when local storage is unavailable.
  }
}

export function clearSetupDraft(kind: SetupDraftKind): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(SETUP_DRAFT_KEYS[kind]);
    }
  } catch {
    // Ignore unavailable local storage.
  }
}

const VALID_REGIONS: RegionCode[] = ['es-PA', 'es-419', 'en-US', 'es-ES', 'en-EU'];
const VALID_PRIORITIES: MonthlyPriority[] = [
  'emergency_buffer',
  'debt_control',
  'category_envelopes',
  'hybrid_commute',
];
export const MAX_AVATAR_DATA_URL_LENGTH = 160_000;
const AVATAR_DATA_URL_PREFIXES = [
  'data:image/png;base64,',
  'data:image/jpeg;base64,',
  'data:image/webp;base64,',
] as const;
const AVATAR_BASE64_PATTERN = /^[A-Za-z0-9+/]+={0,2}$/;

/**
 * Accepts only local raster photos. HTTP URLs, SVG data URLs, oversized
 * payloads, and any other data URL type are dropped completely.
 */
export function sanitizeAvatarDataUrl(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > MAX_AVATAR_DATA_URL_LENGTH) return undefined;
  const prefix = AVATAR_DATA_URL_PREFIXES.find((candidate) => trimmed.startsWith(candidate));
  if (!prefix) return undefined;
  const payload = trimmed.slice(prefix.length);
  if (!payload || !AVATAR_BASE64_PATTERN.test(payload)) return undefined;
  return trimmed;
}

function withSanitizedAvatar(profile: UserProfile): UserProfile {
  const avatarDataUrl = sanitizeAvatarDataUrl(profile.avatarDataUrl);
  if (avatarDataUrl) return {...profile, avatarDataUrl};
  const next = {...profile};
  delete next.avatarDataUrl;
  return next;
}

function isValidRegion(value: unknown): value is RegionCode {
  return typeof value === 'string' && VALID_REGIONS.includes(value as RegionCode);
}

function isValidLanguage(value: unknown): value is LanguageCode {
  return value === 'es' || value === 'en';
}

export type SnapshotReason = 'persona_switch' | 'start_blank' | 'before_restore' | 'manual';
export interface StateSnapshot {
  id: string;
  createdAtIso: string;
  reason: SnapshotReason;
  personaName: string;
  currency: CurrencyCode;
  transactionCount: number;
  state: AppState;
}
export class StoragePersistenceError extends Error {
  constructor(readonly code: 'save_failed' | 'wipe_failed' | 'snapshot_failed', msg: string) {
    super(msg);
    this.name = 'StoragePersistenceError';
  }
}

export type BackupErrorCode =
  | 'empty'
  | 'too_large'
  | 'invalid_json'
  | 'unsupported_schema'
  | 'invalid_state';

export type BackupParseResult =
  | {ok: true; state: AppState; exportedAt?: string}
  | {ok: false; errorCode: BackupErrorCode};

export interface StorageLoadResult {
  state: AppState | null;
  errorCode?: 'corrupt_data' | 'storage_unavailable';
}

const VALID_MODES: ProfileMode[] = ['salaried', 'household', 'student', 'senior', 'freelancer', 'launchpad'];
const VALID_CYCLES: PayCycle[] = ['quincenal', 'biweekly', 'monthly_12', 'monthly_14'];
const VALID_TX_CATS: TransactionCategory[] = [
  'housing_utilities', 'essentials_grocery', 'commute_essential', 'commute_ondemand',
  'health_wellness', 'fun_fund', 'subscriptions', 'micro_leak', 'debt_payment', 'business_expense', 'savings',
];
const VALID_DEBT_CATS = ['credit_card', 'auto_loan', 'mortgage', 'personal_loan'] as const;
const VALID_SUB_CATS = ['streaming', 'music', 'gaming', 'ai_app'] as const;
const nonNeg = (v: unknown, fb = 0) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : fb);
function sanitizeTx(raw: unknown): Transaction | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Partial<Transaction>;
  if (typeof o.id !== 'string' || !o.id || typeof o.description !== 'string') return null;
  if (typeof o.amount !== 'number' || !Number.isFinite(o.amount) || o.amount < 0) return null;
  const cat = VALID_TX_CATS.find((c) => c === o.category) ?? 'micro_leak';
  return {
    ...o,
    id: o.id,
    date:
      typeof o.date === 'string'
        ? normalizeDateInput(o.date) ?? toLocalIsoDate()
        : toLocalIsoDate(),
    description: o.description,
    amount: o.amount,
    type: o.type === 'income' ? 'income' : 'expense',
    incomeKind:
      o.type === 'income' && (o.incomeKind === 'salary' || o.incomeKind === 'extra')
        ? o.incomeKind
        : undefined,
    category: cat,
    wallet: o.wallet === 'business' ? 'business' : 'personal',
    debtId:
      cat === 'debt_payment' &&
      o.type !== 'income' &&
      typeof o.debtId === 'string' &&
      o.debtId.trim().length > 0
        ? o.debtId
        : undefined,
    debtPaymentApplied:
      cat === 'debt_payment' &&
      o.type !== 'income' &&
      typeof o.debtId === 'string' &&
      o.debtId.trim().length > 0 &&
      typeof o.debtPaymentApplied === 'number' &&
      Number.isFinite(o.debtPaymentApplied) &&
      o.debtPaymentApplied >= 0
        ? Math.min(roundCents(o.debtPaymentApplied), roundCents(o.amount))
        : undefined,
  };
}
function sanitizeDebt(raw: unknown): DebtAccount | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Partial<DebtAccount>;
  if (typeof o.id !== 'string' || !o.id || typeof o.label !== 'string') return null;
  const cat = VALID_DEBT_CATS.find((c) => c === o.category) ?? 'credit_card';
  return {...o, id: o.id, label: o.label, category: cat, balance: nonNeg(o.balance), apr: nonNeg(o.apr), minPayment: nonNeg(o.minPayment)};
}
function sanitizeSub(raw: unknown): SubscriptionItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Partial<SubscriptionItem>;
  if (typeof o.id !== 'string' || !o.id || typeof o.name !== 'string') return null;
  const cat = VALID_SUB_CATS.find((c) => c === o.category) ?? 'streaming';
  return {...o, id: o.id, name: o.name, category: cat, monthlyCost: nonNeg(o.monthlyCost), activeInRotation: Boolean(o.activeInRotation)};
}
function sanitizeEnvelope(raw: unknown): CategoryEnvelope | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Partial<CategoryEnvelope>;
  if (
    !VALID_TX_CATS.includes(o.category as TransactionCategory) ||
    typeof o.monthlyLimit !== 'number' ||
    !Number.isFinite(o.monthlyLimit) ||
    o.monthlyLimit < 0
  ) {
    return null;
  }
  return {category: o.category as TransactionCategory, monthlyLimit: o.monthlyLimit};
}
function sanitizeSavingsGoal(raw: unknown): SavingsGoal | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Partial<SavingsGoal>;
  const id = typeof o.id === 'string' ? o.id.trim().slice(0, 120) : '';
  const title = typeof o.title === 'string' ? o.title.trim().slice(0, 120) : '';
  if (
    !id ||
    !title ||
    typeof o.targetAmount !== 'number' ||
    !Number.isFinite(o.targetAmount) ||
    o.targetAmount < 0 ||
    typeof o.currentAmount !== 'number' ||
    !Number.isFinite(o.currentAmount) ||
    o.currentAmount < 0
  ) {
    return null;
  }
  const deadline =
    typeof o.deadline === 'string' ? normalizeDateInput(o.deadline) ?? undefined : undefined;
  return {
    id,
    title,
    targetAmount: o.targetAmount,
    currentAmount: o.currentAmount,
    ...(deadline ? {deadline} : {}),
  };
}
function sanitizeDismissedRecurringKeys(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return Array.from(
    new Set(
      raw
        .filter((key): key is string => typeof key === 'string')
        .map((key) => key.trim().toLowerCase().replace(/\s+/g, ' ').slice(0, 256))
        .filter((key) => key.length > 0),
    ),
  );
}

const CHALLENGE_KEY_PATTERN = /^[a-zA-Z0-9_-]{1,64}$/;
const UNSAFE_CHALLENGE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function isSafeChallengeKey(key: string): boolean {
  return CHALLENGE_KEY_PATTERN.test(key) && !UNSAFE_CHALLENGE_KEYS.has(key);
}

export function sanitizeChallengeProgress(raw: unknown): Record<string, number> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  return Object.fromEntries(
    Object.entries(raw).filter(
      ([key, value]) =>
        isSafeChallengeKey(key) &&
        typeof value === 'number' &&
        Number.isFinite(value) &&
        value >= 0,
    ),
  );
}

export function sanitizeChallengeChecklists(raw: unknown): Record<string, boolean[]> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const result: Record<string, boolean[]> = {};
  for (const [rawKey, rawSteps] of Object.entries(raw)) {
    const key = rawKey.trim();
    if (!isSafeChallengeKey(key) || !Array.isArray(rawSteps)) continue;
    const steps = rawSteps
      .slice(0, MAX_CHALLENGE_CHECKLIST_STEPS)
      .map((value) => value === true);
    if (steps.length > 0) result[key] = steps;
  }
  return result;
}

export function migrateChallengeChecklists(
  rawChecklists: unknown,
  legacyProgress: Record<string, number>,
): Record<string, boolean[]> {
  const checklists = sanitizeChallengeChecklists(rawChecklists);
  const knownTotals = new Map(
    CHALLENGES_CATALOG.map((challenge) => [
      challenge.id,
      Math.max(1, challenge.steps.length || challenge.stepsTotal),
    ]),
  );
  for (const [id, rawCount] of Object.entries(legacyProgress)) {
    if (Object.prototype.hasOwnProperty.call(checklists, id)) continue;
    const count = Math.max(0, Math.floor(rawCount));
    if (count <= 0) continue;
    const knownTotal = knownTotals.get(id);
    const length = Math.min(
      MAX_CHALLENGE_CHECKLIST_STEPS,
      Math.max(1, knownTotal ?? count),
    );
    checklists[id] = Array.from({length}, (_, index) => index < count);
  }
  return checklists;
}

/**
 * Pure, safe state migration so profiles saved under earlier versions upgrade
 * automatically without losing user-entered amounts, transactions, or settings.
 */
export function migrateAppState(raw: unknown): AppState | null {
  if (!raw || typeof raw !== 'object') return null;
  const record = raw as Partial<AppState> & {profile?: Partial<AppState['profile']>};
  if (!record.profile || typeof record.profile !== 'object') return null;

  const region: RegionCode = isValidRegion(record.profile.region) ? record.profile.region : 'es-PA';
  const language: LanguageCode = isValidLanguage(record.profile.language)
    ? record.profile.language
    : getLanguage(region);

  const regionCfg = REGION_CONFIGS[region];
  const matchedPreset = PERSONA_PRESETS.find((p) => p.id === record.activePersonaId)?.state;

  const migratedTxs = (Array.isArray(record.transactions) ? record.transactions : [])
    .map(sanitizeTx)
    .filter((t): t is Transaction => t !== null)
    .map((tx) => {
      const pt = matchedPreset?.transactions.find((x) => x.id === tx.id);
      return pt?.localizedDescription && !tx.localizedDescription
        ? {...tx, localizedDescription: pt.localizedDescription}
        : tx;
    });

  const migratedDebts = (Array.isArray(record.debts) ? record.debts : [])
    .map(sanitizeDebt)
    .filter((d): d is DebtAccount => d !== null)
    .map((d) => {
      const pd = matchedPreset?.debts.find((x) => x.id === d.id);
      return pd?.localizedLabel && !d.localizedLabel ? {...d, localizedLabel: pd.localizedLabel} : d;
    });
  const migratedSubs = (Array.isArray(record.subscriptions) ? record.subscriptions : [])
    .map(sanitizeSub)
    .filter((x): x is SubscriptionItem => x !== null)
    .map((sub) => {
      const ps = matchedPreset?.subscriptions.find((x) => x.id === sub.id);
      return ps?.localizedName && !sub.localizedName ? {...sub, localizedName: ps.localizedName} : sub;
    });

  const currency: CurrencyCode = isValidCurrencyCode(record.profile.currency)
    ? record.profile.currency
    : regionCfg.currency;
  const countryCode: CountryPresetCode = isValidCountryPreset(record.profile.countryCode)
    ? record.profile.countryCode
    : resolveCountryFromRegion(region, currency);
  const avatarDataUrl = sanitizeAvatarDataUrl(record.profile.avatarDataUrl);
  const monthlyPriority = VALID_PRIORITIES.find(
    (priority) => priority === record.profile?.monthlyPriority,
  );

  let migratedPayroll: PayrollSettings | undefined;
  if (record.profile.payroll && typeof record.profile.payroll === 'object') {
    const rawPay = record.profile.payroll as Partial<PayrollSettings>;
    const payCountry = isValidCountryPreset(rawPay.countryCode) ? rawPay.countryCode : countryCode;
    const cfg = sanitizePayrollConfig(rawPay, region, payCountry);
    migratedPayroll = {
      ...cfg,
      inputMode: rawPay.inputMode === 'net' ? 'net' : 'gross',
      grossPerCycle: roundCents(Math.max(0, Number(rawPay.grossPerCycle) || 0)),
      netPerCycle: roundCents(Math.max(0, Number(rawPay.netPerCycle) || 0)),
    };
  }

  return {
    schemaVersion: 3,
    hasEnteredWorkspace: Boolean(record.hasEnteredWorkspace),
    activePersonaId: typeof record.activePersonaId === 'string' ? record.activePersonaId : 'custom',
    profile: {
      id: typeof record.profile.id === 'string' ? record.profile.id : 'custom',
      name:
        typeof record.profile.name === 'string' && record.profile.name.trim()
          ? record.profile.name
          : language === 'es'
            ? 'Mi perfil FinMentor'
            : 'My FinMentor profile',
      ...(avatarDataUrl ? {avatarDataUrl} : {}),
      localizedName:
        record.profile.localizedName ??
        (!record.profile.name || record.profile.name === matchedPreset?.profile.name
          ? matchedPreset?.profile.localizedName
          : undefined),
      roleLabel:
        typeof record.profile.roleLabel === 'string'
          ? record.profile.roleLabel
          : language === 'es'
            ? 'Perfil personal'
            : 'Personal profile',
      localizedRole:
        record.profile.localizedRole ??
        (!record.profile.roleLabel || record.profile.roleLabel === matchedPreset?.profile.roleLabel
          ? matchedPreset?.profile.localizedRole
          : undefined),
      language,
      mode: VALID_MODES.find((m) => m === record.profile?.mode) ?? 'salaried',
      region,
      countryCode,
      currency,
      payCycle: VALID_CYCLES.find((c) => c === record.profile?.payCycle) ?? regionCfg.defaultPayCycle,
      ...(monthlyPriority ? {monthlyPriority} : {}),
      householdSize:
        typeof record.profile.householdSize === 'number' &&
        Number.isFinite(record.profile.householdSize) &&
        record.profile.householdSize >= 1
          ? record.profile.householdSize
          : 1,
      age:
        typeof record.profile.age === 'number' &&
        Number.isFinite(record.profile.age) &&
        record.profile.age > 0
          ? record.profile.age
          : 30,
      incomePerCycle: nonNeg(record.profile.incomePerCycle),
      ...(migratedPayroll ? {payroll: migratedPayroll} : {}),
      liquidSavings: nonNeg(record.profile.liquidSavings),
      businessTaxReserveRate: nonNeg(record.profile.businessTaxReserveRate),
      gigInputs: {
        grossMonthly: nonNeg(record.profile.gigInputs?.grossMonthly),
        fuelMonthly: nonNeg(record.profile.gigInputs?.fuelMonthly),
        maintenanceMonthly: nonNeg(record.profile.gigInputs?.maintenanceMonthly),
        platformFeePct: Math.min(100, nonNeg(record.profile.gigInputs?.platformFeePct)),
      },
      privacySettings: {
        localOnly: record.profile.privacySettings?.localOnly ?? false,
        aiEnabled: record.profile.privacySettings?.aiEnabled ?? true,
      },
      tourCompleted: Boolean(record.profile.tourCompleted),
      showFloatingTutor: record.profile.showFloatingTutor !== false,
      ...(record.profile.notificationSettings && typeof record.profile.notificationSettings === 'object'
        ? {
            notificationSettings: {
              budgetLimitsEnabled: record.profile.notificationSettings.budgetLimitsEnabled !== false,
              riskySpendEnabled: record.profile.notificationSettings.riskySpendEnabled !== false,
              tipsEnabled: record.profile.notificationSettings.tipsEnabled !== false,
              soundEnabled: Boolean(record.profile.notificationSettings.soundEnabled),
              vibrationEnabled: Boolean(record.profile.notificationSettings.vibrationEnabled),
              browserNotificationsEnabled: Boolean(record.profile.notificationSettings.browserNotificationsEnabled),
            },
          }
        : {}),
    },
    transactions: migratedTxs,
    debts: migratedDebts,
    subscriptions: migratedSubs,
    ...(Array.isArray(record.envelopes)
      ? {
          envelopes: record.envelopes
            .map(sanitizeEnvelope)
            .filter((envelope): envelope is CategoryEnvelope => envelope !== null),
        }
      : {}),
    ...(Array.isArray(record.savingsGoals)
      ? {
          savingsGoals: record.savingsGoals
            .map(sanitizeSavingsGoal)
            .filter((goal): goal is SavingsGoal => goal !== null),
        }
      : {}),
    ...(Array.isArray(record.dismissedRecurringKeys)
      ? {dismissedRecurringKeys: sanitizeDismissedRecurringKeys(record.dismissedRecurringKeys)}
      : {}),
    challengeProgress: sanitizeChallengeProgress(record.challengeProgress),
    challengeChecklists: migrateChallengeChecklists(
      record.challengeChecklists,
      sanitizeChallengeProgress(record.challengeProgress),
    ),
    completedMicroMissions: Array.isArray(record.completedMicroMissions)
      ? record.completedMicroMissions.filter((x): x is string => typeof x === 'string' && x.length > 0)
      : [],
    lastUpdatedIso:
      typeof record.lastUpdatedIso === 'string'
        ? record.lastUpdatedIso
        : new Date().toISOString(),
  };
}

export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
      return await navigator.storage.persist();
    }
  } catch { /* unsupported */ }
  return false;
}

const parseVer = (v: unknown) => (typeof v === 'number' ? v : Number.parseFloat(String(v)));
const validVer = (v: unknown) => v === undefined || (Number.isFinite(parseVer(v)) && parseVer(v) >= 1 && parseVer(v) <= 3);

function unwrapBackupJson(raw: string): {ok: true; rec: Record<string, unknown>} | {ok: false; errorCode: BackupErrorCode} {
  if (!raw?.trim()) return {ok: false, errorCode: 'empty'};
  if (new TextEncoder().encode(raw).length > MAX_BACKUP_BYTES) return {ok: false, errorCode: 'too_large'};
  let p: unknown;
  try { p = JSON.parse(raw); } catch { return {ok: false, errorCode: 'invalid_json'}; }
  if (!p || typeof p !== 'object' || Array.isArray(p)) return {ok: false, errorCode: 'invalid_state'};
  return {ok: true, rec: p as Record<string, unknown>};
}

export function parseBackupJson(rawText: string): BackupParseResult {
  const res = unwrapBackupJson(rawText);
  if (!res.ok) return res;
  const r = res.rec;
  const c = 'data' in r ? r.data : r;
  const iv = c && typeof c === 'object' ? (c as Record<string, unknown>).schemaVersion : undefined;
  if (!validVer(r.schemaVersion) || !validVer(iv)) return {ok: false, errorCode: 'unsupported_schema'};
  const state = migrateAppState(c);
  return state
    ? {ok: true, state, exportedAt: typeof r.exportedAt === 'string' ? r.exportedAt : undefined}
    : {ok: false, errorCode: 'invalid_state'};
}

function hasIndexedDb(): boolean {
  return typeof window !== 'undefined' && typeof window.indexedDB !== 'undefined';
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = window.indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open offline storage'));
  });
}

async function idbGet(key: string): Promise<unknown> {
  const db = await openDatabase();
  try {
    return await new Promise<unknown>((res, rej) => {
      const r = db.transaction(STORE_NAME, 'readonly').objectStore(STORE_NAME).get(key);
      r.onsuccess = () => res(r.result ?? null);
      r.onerror = () => rej(r.error);
    });
  } finally { db.close(); }
}

async function idbPut(key: string, val: unknown): Promise<void> {
  const db = await openDatabase();
  try {
    await new Promise<void>((res, rej) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(val, key);
      tx.oncomplete = () => res();
      tx.onerror = () => rej(tx.error);
    });
  } finally { db.close(); }
}

async function idbClear(): Promise<void> {
  const db = await openDatabase();
  try {
    await new Promise<void>((res, rej) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => res();
      tx.onerror = () => rej(tx.error);
    });
  } finally { db.close(); }
}

function readLocalStorageStatus(): StorageLoadResult {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return {state: null};
    const raw = window.localStorage.getItem(FALLBACK_LS_KEY);
    if (!raw) return {state: null};
    try {
      const m = migrateAppState(JSON.parse(raw));
      return m ? {state: m} : {state: null, errorCode: 'corrupt_data'};
    } catch { return {state: null, errorCode: 'corrupt_data'}; }
  } catch { return {state: null, errorCode: 'storage_unavailable'}; }
}

function writeLocalStorageStrict(key: string, val: unknown): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    window.localStorage.setItem(key, JSON.stringify(val));
    return true;
  } catch { return false; }
}

const VALID_SNAP_REASONS: SnapshotReason[] = ['persona_switch', 'start_blank', 'before_restore', 'manual'];

function oneSnapshot(x: unknown): StateSnapshot | null {
  if (!x || typeof x !== 'object') return null;
  const o = x as Partial<StateSnapshot>;
  const st = migrateAppState(o.state);
  if (typeof o.id !== 'string' || !o.id || !st) return null;
  return {
    id: o.id,
    createdAtIso: typeof o.createdAtIso === 'string' ? o.createdAtIso : new Date().toISOString(),
    reason: VALID_SNAP_REASONS.find((r) => r === o.reason) ?? 'manual',
    personaName: typeof o.personaName === 'string' ? o.personaName : st.profile.name,
    currency: isValidCurrencyCode(o.currency) ? o.currency : st.profile.currency,
    transactionCount: nonNeg(o.transactionCount, st.transactions.length),
    state: st,
  };
}

const sanitizeSnapshots = (raw: unknown): StateSnapshot[] =>
  Array.isArray(raw) ? raw.map(oneSnapshot).filter((x): x is StateSnapshot => x !== null).slice(0, MAX_SNAPSHOTS) : [];

async function readSnapshotsList(): Promise<StateSnapshot[]> {
  if (hasIndexedDb()) {
    try {
      const res = await idbGet(SNAPSHOT_KEY);
      if (res) return sanitizeSnapshots(res);
    } catch { /* fallback */ }
  }
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(FALLBACK_SNAP_KEY);
    return raw ? sanitizeSnapshots(JSON.parse(raw)) : [];
  } catch { return []; }
}

let persistenceRequested = false;

async function writeSnapshotsList(list: StateSnapshot[]): Promise<void> {
  if (hasIndexedDb()) {
    try {
      await idbPut(SNAPSHOT_KEY, list);
      writeLocalStorageStrict(FALLBACK_SNAP_KEY, list);
      return;
    } catch { /* fallback */ }
  }
  if (!writeLocalStorageStrict(FALLBACK_SNAP_KEY, list)) {
    throw new StoragePersistenceError('snapshot_failed', 'Could not persist local snapshot.');
  }
}

async function readIdbStateStatus(): Promise<StorageLoadResult & {failed?: boolean}> {
  if (!hasIndexedDb()) return {state: null};
  try {
    const r = await idbGet(STATE_KEY);
    if (r == null) return {state: null};
    const m = migrateAppState(r);
    if (!m) return {state: null, errorCode: 'corrupt_data'};
    if ((r as {schemaVersion?: number}).schemaVersion !== 3) idbPut(STATE_KEY, m).catch(() => {});
    return {state: m};
  } catch { return {state: null, failed: true}; }
}

export interface FinanceStorageRepository {
  loadState(): Promise<AppState | null>;
  loadStateWithStatus(): Promise<StorageLoadResult>;
  saveState(state: AppState): Promise<void>;
  clearAll(): Promise<void>;
  wipeAll(): Promise<void>;
  exportJson(state: AppState): string;
  queueOfflineTransaction(state: AppState, tx: Transaction): Promise<AppState>;
  saveSnapshot(state: AppState, reason: SnapshotReason): Promise<StateSnapshot>;
  listSnapshots(): Promise<StateSnapshot[]>;
  restoreSnapshot(id: string): Promise<AppState | null>;
  clearSnapshots(): Promise<void>;
}

export const storageRepository: FinanceStorageRepository = {
  async loadStateWithStatus(): Promise<StorageLoadResult> {
    const idb = await readIdbStateStatus();
    if (idb.state || idb.errorCode) return {state: idb.state, errorCode: idb.errorCode};
    const ls = readLocalStorageStatus();
    if (ls.state) {
      if (hasIndexedDb() && !idb.failed) idbPut(STATE_KEY, ls.state).catch(() => {});
      return ls;
    }
    if (ls.errorCode) return ls;
    return idb.failed && (typeof window === 'undefined' || !window.localStorage)
      ? {state: null, errorCode: 'storage_unavailable'}
      : {state: null};
  },

  async loadState(): Promise<AppState | null> {
    return (await this.loadStateWithStatus()).state;
  },

  async saveState(state: AppState): Promise<void> {
    if (!persistenceRequested) {
      persistenceRequested = true;
      void requestPersistentStorage();
    }
    const safeChallengeProgress = sanitizeChallengeProgress(state.challengeProgress);
    const nextState: AppState = {
      ...state,
      schemaVersion: 3,
      profile: {
        ...withSanitizedAvatar(state.profile),
        showFloatingTutor: state.profile.showFloatingTutor !== false,
      },
      challengeProgress: safeChallengeProgress,
      challengeChecklists: migrateChallengeChecklists(
        state.challengeChecklists,
        safeChallengeProgress,
      ),
      lastUpdatedIso: new Date().toISOString(),
    };
    if (hasIndexedDb()) {
      try {
        await idbPut(STATE_KEY, nextState);
        writeLocalStorageStrict(FALLBACK_LS_KEY, nextState);
    markWorkspacePresent();
        return;
      } catch { /* fallback */ }
    }
    if (!writeLocalStorageStrict(FALLBACK_LS_KEY, nextState)) {
      throw new StoragePersistenceError('save_failed', 'Failed to persist workspace locally.');
    }
  },

  async wipeAll(): Promise<void> {
    let failed = false;
    if (hasIndexedDb()) {
      try { await idbClear(); } catch { failed = true; }
    }
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(FALLBACK_LS_KEY);
        window.localStorage.removeItem(WORKSPACE_FLAG_KEY);
        window.localStorage.removeItem(FALLBACK_SNAP_KEY);
        window.localStorage.removeItem(SETUP_DRAFT_KEYS.manual);
        window.localStorage.removeItem(SETUP_DRAFT_KEYS.guided);
        window.localStorage.removeItem('finmentor_theme');
        window.localStorage.removeItem('finmentor_language');
      }
    } catch { failed = true; }
    try { await clearAllMediaAttachments(); } catch { failed = true; }
    try { await clearAllTutorNotes(); } catch { failed = true; }
    clearTutorSession();
    clearFeedbackNotes();
    if (failed) throw new StoragePersistenceError('wipe_failed', 'Failed to wipe local storage.');
  },

  async clearAll(): Promise<void> {
    await this.wipeAll();
  },

  exportJson(state: AppState): string {
    const safeChallengeProgress = sanitizeChallengeProgress(state.challengeProgress);
    const sanitized = {
      exportedAt: new Date().toISOString(),
      schemaVersion: '3.0',
      note: 'FinMentor backup copy. No raw bank files or bank credentials are stored.',
      data: {
        ...state,
        profile: withSanitizedAvatar(state.profile),
        challengeProgress: safeChallengeProgress,
        challengeChecklists: migrateChallengeChecklists(
          state.challengeChecklists,
          safeChallengeProgress,
        ),
      },
    };
    return JSON.stringify(sanitized, null, 2);
  },

  async queueOfflineTransaction(state: AppState, tx: Transaction): Promise<AppState> {
    const isOffline = typeof navigator !== 'undefined' ? !navigator.onLine : false;
    const queuedTx: Transaction = {
      ...tx,
      syncPending: isOffline && !state.profile.privacySettings.localOnly,
    };
    const nextState: AppState = {
      ...state,
      schemaVersion: 3,
      transactions: [queuedTx, ...state.transactions],
      lastUpdatedIso: new Date().toISOString(),
    };
    await this.saveState(nextState);
    return nextState;
  },
  async saveSnapshot(state: AppState, reason: SnapshotReason): Promise<StateSnapshot> {
    const clean = migrateAppState(JSON.parse(JSON.stringify(state))) ?? state;
    const snap: StateSnapshot = {
      id: `snap_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      createdAtIso: new Date().toISOString(),
      reason,
      personaName: clean.profile.name,
      currency: clean.profile.currency,
      transactionCount: clean.transactions.length,
      state: clean,
    };
    const next = [snap, ...(await readSnapshotsList())].slice(0, MAX_SNAPSHOTS);
    await writeSnapshotsList(next);
    return snap;
  },
  async listSnapshots(): Promise<StateSnapshot[]> {
    return readSnapshotsList();
  },
  async restoreSnapshot(id: string): Promise<AppState | null> {
    const found = (await readSnapshotsList()).find((x) => x.id === id);
    return found ? migrateAppState(JSON.parse(JSON.stringify(found.state))) : null;
  },
  async clearSnapshots(): Promise<void> {
    await writeSnapshotsList([]);
  },
};
