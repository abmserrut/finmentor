import React, {useState} from 'react';
import {Bell, BookOpenCheck, Calculator, LineChart, Plus, ReceiptText, Shield, Target, Users} from 'lucide-react';
import type {AppState, CountryPresetCode, MonthlyPriority, NotificationSettings, PayCycle, ProfileMode, WorkspaceTab} from '../types/finance';
import {computeBudgetSummary, getDefaultBudgetPeriod} from '../services/financeService';
import {PAY_CYCLE_LABELS, PROFILE_MODE_LABELS, UI_COPY, formatCurrency, getProfileDisplayName, getRoleDisplayLabel} from '../services/i18nService';
import {COUNTRY_PAYROLL_PRESETS, COUNTRY_PRESET_ORDER, getProfileCountryCode} from '../services/payrollService';
import {playNotificationChime, requestBrowserNotificationPermission, resolveNotificationSettings, triggerNotificationVibration} from '../services/notificationService';
import {ProfileAvatarPicker} from './ProfileAvatar';

interface ProfileViewProps {
  state: AppState;
  onUpdateProfile: (patch: Partial<AppState['profile']>) => void;
  onChangeCountry: (country: CountryPresetCode) => void;
  onOpenPayroll: () => void;
  onOpenQuickLog: () => void;
  onOpenTour: () => void;
  onSwitchPersona: () => void;
  onNavigate: (tab: WorkspaceTab) => void;
  showFloatingTutor: boolean;
  onSetFloatingTutorVisible: (visible: boolean) => void;
  hasManualSetupDraft: boolean;
  hasGuidedSetupDraft: boolean;
  onResumeManualSetup: () => void;
  onResumeGuidedSetup: () => void;
}

const PRIORITIES: Record<MonthlyPriority, {es: string; en: string}> = {
  emergency_buffer: {es: 'Colchón de emergencia', en: 'Emergency cushion'},
  debt_control: {es: 'Bajar deudas caras', en: 'Reduce high APR debt'},
  category_envelopes: {es: 'Controlar sobres', en: 'Track envelopes'},
  hybrid_commute: {es: 'Transporte y gasolina', en: 'Hybrid commute'},
};

export const ProfileView: React.FC<ProfileViewProps> = ({
  state,
  onUpdateProfile,
  onChangeCountry,
  onOpenPayroll,
  onOpenQuickLog,
  onOpenTour,
  onSwitchPersona,
  onNavigate,
  showFloatingTutor,
  onSetFloatingTutorVisible,
  hasManualSetupDraft,
  hasGuidedSetupDraft,
  onResumeManualSetup,
  onResumeGuidedSetup,
}) => {
  const {profile, transactions, subscriptions} = state;
  const lang = profile.language;
  const es = lang === 'es';
  const curr = profile.currency;
  const country = getProfileCountryCode(profile);
  const prefs = resolveNotificationSettings(profile);
  const period = getDefaultBudgetPeriod(transactions);
  const summary = computeBudgetSummary(profile, transactions, subscriptions, period);
  const [osStatus, setOsStatus] = useState<string | null>(null);

  const setPref = (patch: Partial<NotificationSettings>) => {
    onUpdateProfile({notificationSettings: {...prefs, ...patch}});
  };
  const toggleOs = async () => {
    const res = await requestBrowserNotificationPermission();
    setPref({browserNotificationsEnabled: res === 'granted' ? !prefs.browserNotificationsEnabled : false});
    setOsStatus(res === 'unsupported' ? (es ? 'No compatible aquí.' : 'Not supported here.') : res === 'denied' ? (es ? 'Bloqueado en navegador.' : 'Blocked in browser.') : null);
  };

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
        <h1 className="font-display text-2xl font-bold tracking-tight">{es ? 'Mi perfil y presupuesto' : 'My profile & budget'}</h1>
        <p className="mt-1 text-xs text-[var(--text-secondary)]">{getProfileDisplayName(profile, lang)} · {getRoleDisplayLabel(profile, lang)}</p>
        <div className="mt-4">
          <ProfileAvatarPicker inputId="profile-page-avatar" name={getProfileDisplayName(profile, lang)} avatarDataUrl={profile.avatarDataUrl} lang={lang} onChange={(avatarDataUrl) => onUpdateProfile({avatarDataUrl})} />
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="pf-name" className="block text-xs font-medium text-[var(--text-secondary)]">{es ? 'Nombre' : 'Display name'}</label>
            <input id="pf-name" type="text" maxLength={60} value={profile.name} onChange={(e) => onUpdateProfile({name: e.target.value, localizedName: undefined})} className="mt-1 min-h-[42px] w-full rounded-xl border border-[var(--border-control)] bg-[var(--bg-canvas)] px-3 text-sm" />
          </div>
          <div>
            <label htmlFor="pf-role" className="block text-xs font-medium text-[var(--text-secondary)]">{es ? 'Etiqueta o actividad' : 'Role or subtitle'}</label>
            <input id="pf-role" type="text" maxLength={80} value={profile.roleLabel} onChange={(e) => onUpdateProfile({roleLabel: e.target.value, localizedRole: undefined})} className="mt-1 min-h-[42px] w-full rounded-xl border border-[var(--border-control)] bg-[var(--bg-canvas)] px-3 text-sm" />
          </div>
          <div>
            <label htmlFor="pf-mode" className="text-xs font-medium text-[var(--text-secondary)]">{es ? 'Tipo de perfil' : 'Profile mode'}</label>
            <select id="pf-mode" value={profile.mode} onChange={(e) => onUpdateProfile({mode: e.target.value as ProfileMode})} className="mt-1 min-h-[42px] w-full rounded-lg border border-[var(--border-control)] bg-[var(--bg-canvas)] px-3 text-sm">
              {(Object.keys(PROFILE_MODE_LABELS) as ProfileMode[]).map((m) => <option key={m} value={m}>{PROFILE_MODE_LABELS[m][lang].title}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="pf-prio" className="text-xs font-medium text-[var(--text-secondary)]">{es ? 'Prioridad del mes' : 'Monthly priority'}</label>
            <select id="pf-prio" value={profile.monthlyPriority ?? 'emergency_buffer'} onChange={(e) => onUpdateProfile({monthlyPriority: e.target.value as MonthlyPriority})} className="mt-1 min-h-[42px] w-full rounded-lg border border-[var(--border-control)] bg-[var(--bg-canvas)] px-3 text-sm">
              {(Object.keys(PRIORITIES) as MonthlyPriority[]).map((k) => <option key={k} value={k}>{PRIORITIES[k][lang]}</option>)}
            </select>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold">{es ? 'Presupuesto y ciclo de pago' : 'Budget & pay schedule'}</h2>
            <p className="text-xs text-[var(--text-secondary)]">{es ? 'Ajusta tu salario, ahorro base y país de referencia.' : 'Tune your paycheck, starter savings, and reference country.'}</p>
          </div>
          <button type="button" onClick={onOpenPayroll} className="fm-btn-gradient fm-gradient-border inline-flex min-h-[40px] items-center gap-2 rounded-xl px-4 text-xs font-semibold">
            <Calculator className="h-4 w-4" aria-hidden="true" />
            <span>{es ? 'Editar salario' : 'Edit paycheck'}</span>
          </button>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="pf-country" className="text-xs text-[var(--text-secondary)]">{es ? 'País' : 'Country'}</label>
            <select id="pf-country" value={country} onChange={(e) => onChangeCountry(e.target.value as CountryPresetCode)} className="mt-1 min-h-[42px] w-full rounded-lg border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5 text-sm">
              {COUNTRY_PRESET_ORDER.map((c) => <option key={c} value={c}>{COUNTRY_PAYROLL_PRESETS[c].shortLabel[lang]}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="pf-cycle" className="text-xs text-[var(--text-secondary)]">{es ? 'Ciclo de pago' : 'Pay cycle'}</label>
            <select id="pf-cycle" value={profile.payCycle} onChange={(e) => onUpdateProfile({payCycle: e.target.value as PayCycle})} className="mt-1 min-h-[42px] w-full rounded-lg border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5 text-sm">
              {(Object.keys(PAY_CYCLE_LABELS) as PayCycle[]).map((c) => <option key={c} value={c}>{PAY_CYCLE_LABELS[c][lang]}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="pf-savings" className="text-xs text-[var(--text-secondary)]">
              {es ? 'Ahorro disponible' : 'Liquid savings'} ({curr})
            </label>
            <input
              id="pf-savings"
              type="number"
              inputMode="decimal"
              min="0"
              step="10"
              value={profile.liquidSavings}
              onChange={(e) => onUpdateProfile({liquidSavings: Math.max(0, Number(e.target.value) || 0)})}
              className="mt-1 min-h-[42px] w-full rounded-lg border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5 font-mono text-sm tabular-nums"
            />
          </div>
          <div>
            <label htmlFor="pf-house" className="text-xs text-[var(--text-secondary)]">
              {es ? 'Personas en hogar' : 'Household size'}
            </label>
            <input
              id="pf-house"
              type="number"
              min="1"
              max="20"
              step="1"
              value={profile.householdSize}
              onChange={(e) => onUpdateProfile({householdSize: Math.max(1, Math.round(Number(e.target.value) || 1))})}
              className="mt-1 min-h-[42px] w-full rounded-lg border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5 font-mono text-sm tabular-nums"
            />
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5">
            <p className="text-[11px] text-[var(--text-secondary)]">{es ? 'Ingreso mensual' : 'Monthly income'}</p>
            <p className="mt-1 font-mono text-lg font-bold tabular-nums text-[var(--accent-emerald)]">
              {formatCurrency(summary.monthlyIncome, curr)}
            </p>
          </div>
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5">
            <p className="text-[11px] text-[var(--text-secondary)]">{es ? 'Esenciales al mes' : 'Monthly essentials'}</p>
            <p className="mt-1 font-mono text-lg font-bold tabular-nums">
              {formatCurrency(summary.essentialsTotal, curr)}
            </p>
          </div>
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5">
            <p className="text-[11px] text-[var(--text-secondary)]">
              {es ? 'Flujo neto y respaldo' : 'Net flow & cushion'}
            </p>
            <p className={`mt-1 font-mono text-lg font-bold tabular-nums ${summary.netMonthlyCashflow < 0 ? 'text-[var(--fm-deuda)]' : 'text-[var(--fm-positivo)]'}`}>
              {formatCurrency(summary.netMonthlyCashflow, curr)} · {summary.emergencyMonthsCovered.toFixed(1)}m
            </p>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
        <div className="flex items-center gap-2">
          <Bell className="h-4 w-4 text-[var(--accent-emerald)]" aria-hidden="true" />
          <h2 className="font-display text-lg font-bold">
            {es ? 'Notificaciones, sonido y vibración' : 'Notifications, sound & vibration'}
          </h2>
        </div>
        <p className="mt-1 text-xs text-[var(--text-secondary)]">
          {es
            ? 'Elige qué alertas ver en la campanita. Las alertas del sistema siguen el sonido y modo no molestar de tu equipo.'
            : 'Choose which alerts appear in the bell. Native OS alerts follow your device sound and focus settings.'}
        </p>

        <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {(
            [
              ['budgetLimitsEnabled', es ? 'Límites de sobres (80% / 100%)' : 'Envelope limits (80% / 100%)'],
              ['riskySpendEnabled', es ? 'Compras riesgosas y deuda cara' : 'Risky spend & high APR'],
              ['tipsEnabled', es ? 'Tips para estirar tu dinero' : 'Money-stretching tips'],
            ] as const
          ).map(([key, label]) => {
            const on = prefs[key];
            return (
              <button
                key={key}
                type="button"
                aria-pressed={on}
                onClick={() => setPref({[key]: !on})}
                className={`fm-gradient-border flex min-h-[44px] items-center justify-between gap-2 rounded-xl border px-3.5 text-left text-xs font-semibold ${
                  on
                    ? 'border-[var(--accent-emerald)] bg-[var(--accent-emerald-soft)]/50 text-[var(--text-primary)]'
                    : 'border-[var(--border-control)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
                }`}
              >
                <span>{label}</span>
                <span>{on ? (es ? 'Activo' : 'On') : (es ? 'Pausa' : 'Off')}</span>
              </button>
            );
          })}

          <button
            type="button"
            aria-pressed={prefs.soundEnabled}
            onClick={() => {
              const v = !prefs.soundEnabled;
              if (v) playNotificationChime();
              setPref({soundEnabled: v});
            }}
            className={`fm-gradient-border flex min-h-[44px] items-center justify-between gap-2 rounded-xl border px-3.5 text-left text-xs font-semibold ${
              prefs.soundEnabled
                ? 'border-[var(--accent-emerald)] bg-[var(--accent-emerald-soft)]/50 text-[var(--text-primary)]'
                : 'border-[var(--border-control)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
            }`}
          >
            <span>{es ? 'Sonido suave' : 'Soft chime'}</span>
            <span>{prefs.soundEnabled ? (es ? 'Activo' : 'On') : (es ? 'Pausa' : 'Off')}</span>
          </button>

          <button
            type="button"
            aria-pressed={prefs.vibrationEnabled}
            onClick={() => {
              const v = !prefs.vibrationEnabled;
              if (v) triggerNotificationVibration();
              setPref({vibrationEnabled: v});
            }}
            className={`fm-gradient-border flex min-h-[44px] items-center justify-between gap-2 rounded-xl border px-3.5 text-left text-xs font-semibold ${
              prefs.vibrationEnabled
                ? 'border-[var(--accent-emerald)] bg-[var(--accent-emerald-soft)]/50 text-[var(--text-primary)]'
                : 'border-[var(--border-control)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
            }`}
          >
            <span>{es ? 'Vibración háptica' : 'Haptic vibration'}</span>
            <span>{prefs.vibrationEnabled ? (es ? 'Activo' : 'On') : (es ? 'Pausa' : 'Off')}</span>
          </button>

          <button
            type="button"
            aria-pressed={prefs.browserNotificationsEnabled}
            onClick={() => void toggleOs()}
            className={`fm-gradient-border flex min-h-[44px] items-center justify-between gap-2 rounded-xl border px-3.5 text-left text-xs font-semibold ${
              prefs.browserNotificationsEnabled
                ? 'border-[var(--accent-emerald)] bg-[var(--accent-emerald-soft)]/50 text-[var(--text-primary)]'
                : 'border-[var(--border-control)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
            }`}
          >
            <span>{es ? 'Avisos del dispositivo' : 'Device alerts'}</span>
            <span>{prefs.browserNotificationsEnabled ? (es ? 'Activo' : 'On') : (es ? 'Pausa' : 'Off')}</span>
          </button>
        </div>
        {osStatus && <p className="mt-2 text-xs text-[var(--fm-cautela)]">{osStatus}</p>}
      </section>

      <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
        <h2 className="font-display text-lg font-bold">
          {es ? 'Herramientas y accesos rápidos' : 'Tools & quick access'}
        </h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {(
            [
              ['overview', es ? 'Sobres y metas' : 'Envelopes & goals', Target],
              ['ledger', es ? 'Movimientos e importación' : 'Activity & import', ReceiptText],
              ['simulator', es ? 'Simulador y deudas' : 'Simulator & debt', LineChart],
              ['teacher', es ? 'Tutor y glosario' : 'Tutor & glossary', BookOpenCheck],
              ['privacy', es ? 'Bóveda de privacidad' : 'Privacy vault', Shield],
            ] as const
          ).map(([tab, label, Icon]) => (
            <button
              key={tab}
              type="button"
              onClick={() => onNavigate(tab)}
              className="fm-btn-secondary fm-gradient-border flex min-h-[48px] items-center gap-3 rounded-xl px-4 text-left text-xs font-semibold"
            >
              <Icon className="h-4 w-4 shrink-0 text-[var(--accent-emerald)]" aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
          <button
            type="button"
            onClick={onOpenQuickLog}
            className="fm-btn-secondary fm-gradient-border flex min-h-[48px] items-center gap-3 rounded-xl px-4 text-left text-xs font-semibold"
          >
            <Plus className="h-4 w-4 shrink-0 text-[var(--accent-emerald)]" aria-hidden="true" />
            <span>{es ? 'Registrar movimiento' : 'Quick log entry'}</span>
          </button>
          {hasManualSetupDraft && (
            <button
              type="button"
              onClick={onResumeManualSetup}
              className="fm-btn-secondary fm-gradient-border flex min-h-[48px] items-center gap-3 rounded-xl px-4 text-left text-xs font-semibold"
            >
              <Calculator className="h-4 w-4 shrink-0 text-[var(--accent-emerald)]" aria-hidden="true" />
              <span>{UI_COPY[lang].setup.resumeManual}</span>
            </button>
          )}
          {hasGuidedSetupDraft && (
            <button
              type="button"
              onClick={onResumeGuidedSetup}
              className="fm-btn-secondary fm-gradient-border flex min-h-[48px] items-center gap-3 rounded-xl px-4 text-left text-xs font-semibold"
            >
              <BookOpenCheck className="h-4 w-4 shrink-0 text-[var(--accent-emerald)]" aria-hidden="true" />
              <span>{UI_COPY[lang].setup.resumeGuided}</span>
            </button>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-hairline)] pt-4">
          <span className="text-xs font-medium text-[var(--text-primary)]">
            {UI_COPY[lang].floatingTutor.show}
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={showFloatingTutor}
            aria-label={UI_COPY[lang].floatingTutor.show}
            onClick={() => onSetFloatingTutorVisible(!showFloatingTutor)}
            className={`inline-flex min-h-[40px] min-w-[72px] items-center justify-center rounded-full border px-3 text-xs font-semibold transition-colors ${
              showFloatingTutor
                ? 'border-[var(--accent-emerald)] bg-[var(--accent-emerald-soft)] text-[var(--accent-positive)]'
                : 'border-[var(--border-control)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
            }`}
          >
            {showFloatingTutor ? UI_COPY[lang].floatingTutor.enabled : UI_COPY[lang].floatingTutor.disabled}
          </button>
        </div>

        <div className="mt-4 flex flex-wrap gap-2 border-t border-[var(--border-hairline)] pt-4">
          <button
            type="button"
            onClick={onOpenTour}
            className="fm-btn-secondary inline-flex min-h-[40px] items-center rounded-xl px-3.5 text-xs font-semibold"
          >
            {es ? 'Ver guía rápida' : 'Open quick tour'}
          </button>
          <button
            type="button"
            onClick={onSwitchPersona}
            className="fm-btn-secondary inline-flex min-h-[40px] items-center gap-2 rounded-xl px-3.5 text-xs font-semibold"
          >
            <Users className="h-4 w-4 text-[var(--accent-emerald)]" aria-hidden="true" />
            <span>{es ? 'Cambiar o crear perfil' : 'Switch or create profile'}</span>
          </button>
        </div>
      </section>
    </div>
  );
};
