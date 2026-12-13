import type {
  AppState,
  CountryPresetCode,
  CurrencyCode,
  LanguageCode,
  PayrollSettings,
  RegionCode,
  Transaction,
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

const DB_NAME = 'finmentor_offline_db';
const DB_VERSION = 1;
const STORE_NAME = 'app_state_store';
const STATE_KEY = 'primary_state';
const FALLBACK_LS_KEY = 'finmentor_state_v1';

const VALID_REGIONS: RegionCode[] = ['es-PA', 'es-419', 'en-US', 'es-ES', 'en-EU'];

function isValidRegion(value: unknown): value is RegionCode {
  return typeof value === 'string' && VALID_REGIONS.includes(value as RegionCode);
}

function isValidLanguage(value: unknown): value is LanguageCode {
  return value === 'es' || value === 'en';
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

  const rawTxs = Array.isArray(record.transactions) ? record.transactions : [];
  const migratedTxs = rawTxs.map((tx) => {
    const presetTx = matchedPreset?.transactions.find((pt) => pt.id === tx.id);
    if (presetTx?.localizedDescription && !tx.localizedDescription) {
      return {...tx, localizedDescription: presetTx.localizedDescription};
    }
    return tx;
  });

  const rawDebts = Array.isArray(record.debts) ? record.debts : [];
  const migratedDebts = rawDebts.map((debt) => {
    const presetDebt = matchedPreset?.debts.find((pd) => pd.id === debt.id);
    if (presetDebt?.localizedLabel && !debt.localizedLabel) {
      return {...debt, localizedLabel: presetDebt.localizedLabel};
    }
    return debt;
  });

  const rawSubs = Array.isArray(record.subscriptions) ? record.subscriptions : [];
  const migratedSubs = rawSubs.map((sub) => {
    const presetSub = matchedPreset?.subscriptions.find((ps) => ps.id === sub.id);
    if (presetSub?.localizedName && !sub.localizedName) {
      return {...sub, localizedName: presetSub.localizedName};
    }
    return sub;
  });

  const currency: CurrencyCode = isValidCurrencyCode(record.profile.currency)
    ? record.profile.currency
    : regionCfg.currency;
  const countryCode: CountryPresetCode = isValidCountryPreset(record.profile.countryCode)
    ? record.profile.countryCode
    : resolveCountryFromRegion(region, currency);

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
      mode: record.profile.mode ?? 'salaried',
      region,
      countryCode,
      currency,
      payCycle: record.profile.payCycle ?? regionCfg.defaultPayCycle,
      householdSize:
        typeof record.profile.householdSize === 'number' && record.profile.householdSize >= 1
          ? record.profile.householdSize
          : 1,
      age:
        typeof record.profile.age === 'number' && record.profile.age > 0 ? record.profile.age : 30,
      incomePerCycle:
        typeof record.profile.incomePerCycle === 'number' && record.profile.incomePerCycle >= 0
          ? record.profile.incomePerCycle
          : 0,
      ...(migratedPayroll ? {payroll: migratedPayroll} : {}),
      liquidSavings:
        typeof record.profile.liquidSavings === 'number' && record.profile.liquidSavings >= 0
          ? record.profile.liquidSavings
          : 0,
      businessTaxReserveRate:
        typeof record.profile.businessTaxReserveRate === 'number'
          ? record.profile.businessTaxReserveRate
          : 0,
      gigInputs: {
        grossMonthly: record.profile.gigInputs?.grossMonthly ?? 0,
        fuelMonthly: record.profile.gigInputs?.fuelMonthly ?? 0,
        maintenanceMonthly: record.profile.gigInputs?.maintenanceMonthly ?? 0,
        platformFeePct: record.profile.gigInputs?.platformFeePct ?? 0,
      },
      privacySettings: {
        localOnly: record.profile.privacySettings?.localOnly ?? true,
        aiEnabled: record.profile.privacySettings?.aiEnabled ?? true,
      },
      tourCompleted: Boolean(record.profile.tourCompleted),
    },
    transactions: migratedTxs,
    debts: migratedDebts,
    subscriptions: migratedSubs,
    challengeProgress:
      record.challengeProgress && typeof record.challengeProgress === 'object'
        ? record.challengeProgress
        : {},
    completedMicroMissions: Array.isArray(record.completedMicroMissions)
      ? record.completedMicroMissions
      : [],
    lastUpdatedIso:
      typeof record.lastUpdatedIso === 'string'
        ? record.lastUpdatedIso
        : new Date().toISOString(),
  };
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

function readLocalStorageFallback(): AppState | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(FALLBACK_LS_KEY);
    if (!raw) return null;
    return migrateAppState(JSON.parse(raw));
  } catch {
    return null;
  }
}

function writeLocalStorageFallback(state: AppState): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(FALLBACK_LS_KEY, JSON.stringify(state));
    }
  } catch {
    // Ignored when browser fallback quota is reached
  }
}

export interface FinanceStorageRepository {
  loadState(): Promise<AppState | null>;
  saveState(state: AppState): Promise<void>;
  wipeAll(): Promise<void>;
  exportJson(state: AppState): string;
  queueOfflineTransaction(state: AppState, tx: Transaction): Promise<AppState>;
}

export const storageRepository: FinanceStorageRepository = {
  async loadState(): Promise<AppState | null> {
    if (hasIndexedDb()) {
      try {
        const db = await openDatabase();
        const result = await new Promise<unknown>((resolve, reject) => {
          const tx = db.transaction(STORE_NAME, 'readonly');
          const store = tx.objectStore(STORE_NAME);
          const getReq = store.get(STATE_KEY);
          getReq.onsuccess = () => resolve(getReq.result ?? null);
          getReq.onerror = () => reject(getReq.error);
        });
        db.close();
        if (result) {
          return migrateAppState(result);
        }
      } catch {
        // Fall back safely
      }
    }
    return readLocalStorageFallback();
  },

  async saveState(state: AppState): Promise<void> {
    const nextState: AppState = {
      ...state,
      schemaVersion: 3,
      lastUpdatedIso: new Date().toISOString(),
    };

    if (hasIndexedDb()) {
      try {
        const db = await openDatabase();
        await new Promise<void>((resolve, reject) => {
          const tx = db.transaction(STORE_NAME, 'readwrite');
          const store = tx.objectStore(STORE_NAME);
          store.put(nextState, STATE_KEY);
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
        });
        db.close();
        return;
      } catch {
        // Fall through to fallback
      }
    }
    writeLocalStorageFallback(nextState);
  },

  async wipeAll(): Promise<void> {
    if (hasIndexedDb()) {
      try {
        const db = await openDatabase();
        await new Promise<void>((resolve, reject) => {
          const tx = db.transaction(STORE_NAME, 'readwrite');
          tx.objectStore(STORE_NAME).clear();
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
        });
        db.close();
      } catch {
        // Ignore clear error
      }
    }
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(FALLBACK_LS_KEY);
        window.localStorage.removeItem('finmentor_theme');
        window.localStorage.removeItem('finmentor_language');
      }
    } catch {
      // Ignore storage error
    }
  },

  exportJson(state: AppState): string {
    const sanitized = {
      exportedAt: new Date().toISOString(),
      schemaVersion: '3.0',
      note: 'FinMentor backup copy. No raw bank files or bank credentials are stored.',
      data: state,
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
};
