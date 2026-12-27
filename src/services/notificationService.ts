import type {AppState, LanguageCode, NotificationSettings, UserProfile, WorkspaceTab} from '../types/finance';
import {computeBudgetSummary, computeEnvelopeAlerts, getDefaultBudgetPeriod} from './financeService';
import {CATEGORY_LABELS, formatCurrency} from './i18nService';

export type NotificationCategory = 'budget_limit' | 'risky_spend' | 'budget_tip';
export type NotificationSeverity = 'critical' | 'warning' | 'tip';

export interface BudgetNotification {
  id: string;
  category: NotificationCategory;
  severity: NotificationSeverity;
  title: string;
  body: string;
  targetTab: WorkspaceTab;
  tutorPrompt?: string;
}

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  budgetLimitsEnabled: true,
  riskySpendEnabled: true,
  tipsEnabled: true,
  soundEnabled: false,
  vibrationEnabled: false,
  browserNotificationsEnabled: false,
};

export function resolveNotificationSettings(profile?: Partial<UserProfile>): NotificationSettings {
  return {...DEFAULT_NOTIFICATION_SETTINGS, ...profile?.notificationSettings};
}

function collectEnvelopeAlerts(state: AppState, lang: LanguageCode, period: string): BudgetNotification[] {
  const es = lang === 'es';
  const fmt = (n: number) => formatCurrency(n, state.profile.currency);
  const out: BudgetNotification[] = [];
  for (const e of computeEnvelopeAlerts(state.transactions, state.envelopes ?? [], period)) {
    if (e.alertLevel === 'ok') continue;
    const cat = CATEGORY_LABELS[e.category][lang];
    const over = e.alertLevel === 'exceeded_100';
    out.push({
      id: `env_${e.category}_${e.alertLevel}`,
      category: 'budget_limit',
      severity: over ? 'critical' : 'warning',
      title: over ? (es ? `Tope superado: ${cat}` : `Limit exceeded: ${cat}`) : (es ? `${cat} al ${Math.round(e.pctUsed)}%` : `${cat} at ${Math.round(e.pctUsed)}%`),
      body: es ? `${fmt(e.spent)} de ${fmt(e.monthlyLimit)}.` : `${fmt(e.spent)} of ${fmt(e.monthlyLimit)}.`,
      targetTab: 'overview',
      tutorPrompt: es ? `Cómo ajustar ${cat} este mes` : `How to rebalance ${cat} this month`,
    });
  }
  return out;
}

type Summary = ReturnType<typeof computeBudgetSummary>;

function collectRiskAlerts(state: AppState, s: Summary, lang: LanguageCode): BudgetNotification[] {
  const es = lang === 'es';
  const fmt = (n: number) => formatCurrency(n, state.profile.currency);
  const out: BudgetNotification[] = [];
  if (s.monthlyIncome > 0 && s.netMonthlyCashflow < 0) {
    out.push({id: 'risk_cashflow', category: 'risky_spend', severity: 'critical', title: es ? 'Flujo mensual negativo' : 'Negative cashflow', body: es ? `Déficit de ${fmt(Math.abs(s.netMonthlyCashflow))}.` : `Shortfall of ${fmt(Math.abs(s.netMonthlyCashflow))}.`, targetTab: 'ledger', tutorPrompt: es ? 'Qué recortar primero' : 'What to trim first'});
  }
  if (s.emergencyMonthsCovered !== null && s.emergencyMonthsCovered < 1) {
    out.push({id: 'risk_buffer', category: 'risky_spend', severity: 'warning', title: es ? 'Colchón menor a 1 mes' : 'Buffer under 1 month', body: es ? 'Evita compras grandes sin respaldo.' : 'Avoid large purchases without cushion.', targetTab: 'overview'});
  }
  return out;
}

function collectDebtLeakAlerts(state: AppState, s: Summary, lang: LanguageCode): BudgetNotification[] {
  const es = lang === 'es';
  const fmt = (n: number) => formatCurrency(n, state.profile.currency);
  const out: BudgetNotification[] = [];
  const hi = state.debts.filter((d) => d.balance > 0 && d.apr >= 20).sort((a, b) => b.apr - a.apr)[0];
  if (hi) {
    out.push({id: `risk_apr_${hi.id}`, category: 'risky_spend', severity: 'warning', title: es ? `Deuda al ${hi.apr}%` : `${hi.apr}% APR debt`, body: es ? `Baja ${fmt(hi.balance)} antes de sumar cuotas.` : `Lower ${fmt(hi.balance)} before new debt.`, targetTab: 'simulator', tutorPrompt: es ? 'Cómo bajar mi deuda cara' : 'How to lower high APR debt'});
  }
  const leaks = s.microLeaks + s.onDemandMobility;
  if (s.monthlyIncome > 0 && leaks / s.monthlyIncome >= 0.12) {
    out.push({id: 'risk_leaks', category: 'risky_spend', severity: 'warning', title: es ? 'Fugas y entregas altas' : 'High leaks and delivery', body: es ? `Van ${fmt(leaks)} al mes en fugas y entregas.` : `${fmt(leaks)}/mo in leaks and rides.`, targetTab: 'ledger', tutorPrompt: es ? 'Cómo bajar fugas y entregas' : 'How to trim small leaks'});
  }
  return out;
}

function collectTips(state: AppState, s: Summary, lang: LanguageCode): BudgetNotification[] {
  const es = lang === 'es';
  const fmt = (n: number) => formatCurrency(n, state.profile.currency);
  const out: BudgetNotification[] = [];
  if (s.onDemandMobility > s.essentialCommute && s.onDemandMobility > 0) {
    out.push({id: 'tip_commute', category: 'budget_tip', severity: 'tip', title: es ? 'Equilibra transporte' : 'Balance commute', body: es ? `Viajes por app: ${fmt(s.onDemandMobility)}.` : `On-demand rides: ${fmt(s.onDemandMobility)}.`, targetTab: 'overview', tutorPrompt: es ? 'Equilibrar transporte diario y gasolina' : 'Balance transit and fuel'});
  }
  if (state.subscriptions.filter((x) => x.activeInRotation).length >= 2 && s.activeSubscriptionsMonthly > 0) {
    out.push({id: 'tip_subs', category: 'budget_tip', severity: 'tip', title: es ? 'Rota suscripciones' : 'Rotate subscriptions', body: es ? `Activas: ${fmt(s.activeSubscriptionsMonthly)}/mes.` : `Active: ${fmt(s.activeSubscriptionsMonthly)}/mo.`, targetTab: 'ledger', tutorPrompt: es ? 'Cómo rotar suscripciones' : 'How to rotate subscriptions'});
  }
  return out;
}

export function buildBudgetNotifications(state: AppState, lang: LanguageCode): BudgetNotification[] {
  const es = lang === 'es';
  const prefs = resolveNotificationSettings(state.profile);
  const period = getDefaultBudgetPeriod(state.transactions);
  const s = computeBudgetSummary(state.profile, state.transactions, state.subscriptions, period);
  const items: BudgetNotification[] = [];
  if (prefs.budgetLimitsEnabled) items.push(...collectEnvelopeAlerts(state, lang, period));
  if (prefs.riskySpendEnabled) items.push(...collectRiskAlerts(state, s, lang), ...collectDebtLeakAlerts(state, s, lang));
  if (prefs.tipsEnabled) {
    items.push(...collectTips(state, s, lang), {id: 'tip_plan', category: 'budget_tip', severity: 'tip', title: es ? 'Evalúa antes de gastar' : 'Check before spending', body: es ? 'Consulta cómo encaja un gasto o inversión.' : 'Check how a new expense or investment fits.', targetTab: 'teacher', tutorPrompt: es ? 'Cómo estirar mi presupuesto actual' : 'How to stretch my current budget'});
  }
  return items;
}

export type BrowserNotifyStatus = NotificationPermission | 'unsupported';

export function getBrowserNotificationPermission(): BrowserNotifyStatus {
  return typeof Notification === 'undefined' ? 'unsupported' : Notification.permission;
}

export async function requestBrowserNotificationPermission(): Promise<BrowserNotifyStatus> {
  if (typeof Notification === 'undefined') return 'unsupported';
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export function dispatchBrowserNotification(title: string, body: string): boolean {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return false;
  try {
    new Notification(title, {body});
    return true;
  } catch {
    return false;
  }
}

export function playNotificationChime(): void {
  if (typeof window === 'undefined' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  const Ctx = window.AudioContext ?? (window as Window & {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
  if (!Ctx) return;
  try {
    const ctx = new Ctx();
    const t = ctx.currentTime;
    [587.33, 880].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = f;
      g.gain.setValueAtTime(0.035, t + i * 0.09);
      g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.09 + 0.16);
      osc.connect(g);
      g.connect(ctx.destination);
      if (i === 1) osc.onended = () => void ctx.close().catch(() => {});
      osc.start(t + i * 0.09);
      osc.stop(t + i * 0.09 + 0.17);
    });
  } catch {
    // ignore browser audio restrictions
  }
}
export function triggerNotificationVibration(): void {
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') navigator.vibrate([70, 45, 70]);
  } catch { /* ignore */ }
}
