import type {
  AppState,
  LanguageCode,
  MentorCitation,
  MentorMode,
  MentorResponse,
  WorkspaceTab,
} from '../types/finance';
import {buildAnonymizedSummary, computeBudgetSummary, getDefaultBudgetPeriod} from './financeService';
import {formatCurrency} from './i18nService';

const TUTOR_SESSION_KEY = 'finmentor_tutor_session_v1';
const MAX_SESSION_LENGTH = 1_000_000;
export const MAX_TUTOR_EXCHANGES = 25;
export const MAX_TUTOR_NOTES = 40;

const MODES: MentorMode[] = ['concept_teacher', 'bank_offer', 'habit_coach'];
const CONTEXT_TABS: WorkspaceTab[] = [
  'overview',
  'ledger',
  'simulator',
  'teacher',
  'learn',
  'hub',
  'about',
  'profile',
  'privacy',
];

export interface TutorExchange {
  id: string;
  mode: MentorMode;
  question: string;
  response: MentorResponse;
  createdAtIso: string;
  contextTab: WorkspaceTab;
}

export interface TutorSavedNote {
  id: string;
  title: string;
  body: string;
  kind: 'note' | 'plan';
  createdAtIso: string;
  updatedAtIso?: string;
  pinned?: boolean;
}

export interface TutorSession {
  exchanges: TutorExchange[];
  activeMode: MentorMode;
  notes: TutorSavedNote[];
}

export function createEmptyTutorSession(): TutorSession {
  return {exchanges: [], activeMode: 'concept_teacher', notes: []};
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

function cleanText(value: unknown, limit: number): string | null {
  if (typeof value !== 'string') return null;
  const text = value.trim().slice(0, limit);
  return text || null;
}

function cleanId(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const id = value.trim().slice(0, 100);
  return /^[A-Za-z0-9_-]+$/.test(id) ? id : null;
}

function cleanTimestamp(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > 50) return null;
  const time = Date.parse(value);
  return Number.isFinite(time) ? new Date(time).toISOString() : null;
}

function cleanCitation(value: unknown): MentorCitation | null {
  if (!isRecord(value)) return null;
  const title = cleanText(value.title, 300) ?? cleanText(value.sourceTitle, 300);
  if (!title) return null;
  const id = cleanText(value.id, 100);
  const version = cleanText(value.version, 80);
  const effectiveDate = cleanText(value.effectiveDate, 80);
  const sourceTitle = cleanText(value.sourceTitle, 300);
  const score =
    typeof value.score === 'number' && Number.isFinite(value.score) ? value.score : undefined;
  return {
    title,
    ...(id ? {id} : {}),
    ...(version ? {version} : {}),
    ...(effectiveDate ? {effectiveDate} : {}),
    ...(sourceTitle ? {sourceTitle} : {}),
    ...(score !== undefined ? {score} : {}),
  };
}

function cleanResponse(value: unknown): MentorResponse | null {
  if (!isRecord(value)) return null;
  const answer = cleanText(value.answer, 12_000);
  const mathHighlight = typeof value.mathHighlight === 'string'
    ? value.mathHighlight.trim().slice(0, 2_000)
    : null;
  const source = value.source === 'gemini_api' || value.source === 'offline_deterministic'
    ? value.source
    : null;
  if (!answer || mathHighlight === null || !source) return null;

  const keyTakeaways = Array.isArray(value.keyTakeaways)
    ? value.keyTakeaways
        .slice(0, 12)
        .map((item) => cleanText(item, 500))
        .filter((item): item is string => item !== null)
    : [];
  const citations = Array.isArray(value.citations)
    ? value.citations
        .slice(0, 12)
        .map(cleanCitation)
        .filter((item): item is MentorCitation => item !== null)
    : [];
  const warningFlag = cleanText(value.warningFlag, 2_000);
  return {
    answer,
    keyTakeaways,
    mathHighlight,
    ...(warningFlag ? {warningFlag} : {}),
    ...(citations.length > 0 ? {citations} : {}),
    source,
  };
}

function cleanExchange(value: unknown): TutorExchange | null {
  if (!isRecord(value)) return null;
  const id = cleanId(value.id);
  const question = cleanText(value.question, 4_000);
  const response = cleanResponse(value.response);
  const createdAtIso = cleanTimestamp(value.createdAtIso);
  const mode = MODES.find((item) => item === value.mode);
  const contextTab = CONTEXT_TABS.find((item) => item === value.contextTab);
  if (!id || !question || !response || !createdAtIso || !mode || !contextTab) return null;
  return {id, mode, question, response, createdAtIso, contextTab};
}

export function sanitizeTutorNote(value: unknown): TutorSavedNote | null {
  if (!isRecord(value)) return null;
  const id = cleanId(value.id);
  const title = cleanText(value.title, 120);
  const body = cleanText(value.body, 6_000);
  const createdAtIso = cleanTimestamp(value.createdAtIso);
  const kind = value.kind === 'note' || value.kind === 'plan' ? value.kind : null;
  if (!id || !title || !body || !createdAtIso || !kind) return null;
  const updatedAtIso = cleanTimestamp(value.updatedAtIso);
  return {
    id,
    title,
    body,
    createdAtIso,
    kind,
    ...(updatedAtIso ? {updatedAtIso} : {}),
    ...(value.pinned === true ? {pinned: true} : {}),
  };
}

function uniqueById<T extends {id: string}>(items: T[]): T[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    if (seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
}

export function sanitizeTutorSession(value: unknown): TutorSession {
  if (!isRecord(value)) return createEmptyTutorSession();
  const exchanges = Array.isArray(value.exchanges)
    ? uniqueById(value.exchanges.map(cleanExchange).filter((item): item is TutorExchange => item !== null))
        .slice(0, MAX_TUTOR_EXCHANGES)
    : [];
  const notes = Array.isArray(value.notes)
    ? uniqueById(value.notes.map(sanitizeTutorNote).filter((item): item is TutorSavedNote => item !== null))
        .slice(0, MAX_TUTOR_NOTES)
    : [];
  const activeMode = MODES.find((item) => item === value.activeMode) ?? 'concept_teacher';
  return {exchanges, activeMode, notes};
}

export function readTutorSession(): TutorSession {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return createEmptyTutorSession();
    const raw = window.localStorage.getItem(TUTOR_SESSION_KEY);
    if (!raw || raw.length > MAX_SESSION_LENGTH) return createEmptyTutorSession();
    return sanitizeTutorSession(JSON.parse(raw) as unknown);
  } catch {
    return createEmptyTutorSession();
  }
}

export function saveTutorSession(value: TutorSession): TutorSession {
  const session = sanitizeTutorSession(value);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const serialized = JSON.stringify(session);
      if (serialized.length <= MAX_SESSION_LENGTH) {
        window.localStorage.setItem(TUTOR_SESSION_KEY, serialized);
      }
    }
  } catch {
    // Tutor history is optional and must not interrupt the conversation.
  }
  return session;
}

export function clearTutorSession(): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(TUTOR_SESSION_KEY);
    }
  } catch {
    // Ignore unavailable local storage.
  }
}

export function buildTutorSituationSummary(state: AppState, lang: LanguageCode): string {
  const month = getDefaultBudgetPeriod(state.transactions);
  const anonymized = buildAnonymizedSummary(
    state.profile,
    state.transactions,
    state.debts,
    state.subscriptions,
    month,
  );
  const budget = computeBudgetSummary(state.profile, state.transactions, state.subscriptions, month);
  const money = (amount: number) => formatCurrency(amount, anonymized.currency);
  if (lang === 'es') {
    return [
      'Resumen aproximado de tu situación',
      `Ingreso mensual estimado: ${money(anonymized.monthlyIncome)}`,
      `Gastos esenciales del periodo: ${money(budget.essentialsTotal)}`,
      `Disponible estimado después de gastos: ${money(budget.netMonthlyCashflow)}`,
      `Deuda total estimada: ${money(anonymized.totalDebt)}`,
      `Ahorro líquido: ${money(state.profile.liquidSavings)}`,
      anonymized.emergencyMonths === null
        ? 'Cobertura aproximada del fondo de emergencia: aún sin gastos esenciales registrados'
        : `Cobertura aproximada del fondo de emergencia: ${anonymized.emergencyMonths} meses`,
      `Gastos pequeños y suscripciones al mes: ${money(anonymized.monthlyLeaksAndSubs)}`,
      'Las cifras son aproximadas y no incluyen información personal.',
    ].join('\n');
  }
  return [
    'Approximate overview of your situation',
    `Estimated monthly income: ${money(anonymized.monthlyIncome)}`,
    `Essential costs for the period: ${money(budget.essentialsTotal)}`,
    `Estimated amount left after costs: ${money(budget.netMonthlyCashflow)}`,
    `Estimated total debt: ${money(anonymized.totalDebt)}`,
    `Liquid savings: ${money(state.profile.liquidSavings)}`,
    anonymized.emergencyMonths === null
      ? 'Approximate emergency fund coverage: no essential expenses logged yet'
      : `Approximate emergency fund coverage: ${anonymized.emergencyMonths} months`,
    `Small expenses and subscriptions per month: ${money(anonymized.monthlyLeaksAndSubs)}`,
    'Figures are estimates and contain no personal details.',
  ].join('\n');
}
