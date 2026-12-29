import React, {useState} from 'react';
import {
  Bell,
  BookOpenCheck,
  Calculator,
  Moon,
  Plus,
  Sun,
  Target,
  Users,
} from 'lucide-react';
import type {
  AppState,
  CountryPresetCode,
  CurrencyCode,
  LanguageCode,
  MonthlyPriority,
  NotificationSettings,
  PayCycle,
  ProfileMode,
  WorkspaceTab,
} from '../types/finance';
import {computeBudgetSummary, getDefaultBudgetPeriod} from '../services/financeService';
import {
  PAY_CYCLE_LABELS,
  PROFILE_MODE_LABELS,
  UI_COPY,
  formatCurrency,
  getProfileDisplayName,
  getRoleDisplayLabel,
} from '../services/i18nService';
import {COUNTRY_PAYROLL_PRESETS, COUNTRY_PRESET_ORDER, SUPPORTED_CURRENCIES, getProfileCountryCode} from '../services/payrollService';
import {
  playNotificationChime,
  requestBrowserNotificationPermission,
  resolveNotificationSettings,
  triggerNotificationVibration,
} from '../services/notificationService';
import {ProfileAvatarPicker} from './ProfileAvatar';
import {PWAInstallButton} from './BrandLogo';
import {FeedbackCard} from './FeedbackCard';
import {MediaAttachmentsPanel} from './MediaAttachmentsPanel';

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
  hasGuidedSetupDraft: boolean;
  onResumeManualSetup: () => void;
  onResumeGuidedSetup: () => void;
  isDark: boolean;
  onToggleTheme: () => void;
  onChangeLanguage: (lang: LanguageCode) => void;
}

const PRIORITIES: Record<MonthlyPriority, {es: string; en: string}> = {
  emergency_buffer: {es: 'Colchón de emergencia', en: 'Emergency cushion'},
  debt_control: {es: 'Bajar deudas caras', en: 'Reduce high APR debt'},
  category_envelopes: {es: 'Controlar presupuestos por categoría', en: 'Track category budgets'},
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
  hasGuidedSetupDraft,
  onResumeManualSetup,
  onResumeGuidedSetup,
  isDark,
  onToggleTheme,
  onChangeLanguage,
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
    const result = await requestBrowserNotificationPermission();
    setPref({browserNotificationsEnabled: result === 'granted' ? !prefs.browserNotificationsEnabled : false});
    setOsStatus(
      result === 'unsupported'
        ? es ? 'No es compatible aquí.' : 'Not supported here.'
        : result === 'denied'
          ? es ? 'Bloqueado en el navegador.' : 'Blocked in the browser.'
          : null,
    );
  };

  const notificationChoices: {key: keyof NotificationSettings; label: string}[] = [
    {key: 'budgetLimitsEnabled', label: es ? 'Límites por categoría (80% / 100%)' : 'Category limits (80% / 100%)'},
    {key: 'riskySpendEnabled', label: es ? 'Compras riesgosas y deuda cara' : 'Risky spending and high APR'},
    {key: 'tipsEnabled', label: es ? 'Consejos para estirar tu dinero' : 'Tips to stretch your money'},
    {key: 'soundEnabled', label: es ? 'Sonido suave' : 'Soft chime'},
    {key: 'vibrationEnabled', label: es ? 'Vibración háptica' : 'Haptic vibration'},
    {key: 'browserNotificationsEnabled', label: es ? 'Avisos del dispositivo' : 'Device alerts'},
  ];

  const toggleNotification = (key: keyof NotificationSettings) => {
    const next = !prefs[key];
    if (key === 'soundEnabled' && next) playNotificationChime();
    if (key === 'vibrationEnabled' && next) triggerNotificationVibration();
    if (key === 'browserNotificationsEnabled') {
      void toggleOs();
      return;
    }
    setPref({[key]: next});
  };

  return (
    <div className="min-w-0 space-y-4">
      <header>
        <h1 className="font-display text-2xl font-bold tracking-tight">
          {es ? 'Mi perfil y ajustes' : 'My profile and settings'}
        </h1>
        <p className="mt-1 text-xs text-[var(--text-secondary)]">
          {es ? 'Datos de tu espacio, plan guiado, idioma y preferencias.' : 'Your workspace details, guided setup, language, and preferences.'}
        </p>
      </header>

      <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-5">
            <ProfileAvatarPicker
              inputId="profile-page-avatar"
              name={getProfileDisplayName(profile, lang)}
              subtitle={getRoleDisplayLabel(profile, lang)}
              avatarDataUrl={profile.avatarDataUrl}
              lang={lang}
              onChange={(avatarDataUrl) => onUpdateProfile({avatarDataUrl})}
            />
            <div className="mt-5 grid gap-3 border-t border-[var(--border-hairline)] pt-4 sm:grid-cols-2">
              <div>
                <label htmlFor="pf-name" className="block text-xs font-medium text-[var(--text-secondary)]">
                  {es ? 'Nombre' : 'Display name'}
                </label>
                <input
                  id="pf-name"
                  type="text"
                  maxLength={60}
                  value={getProfileDisplayName(profile, lang)}
                  placeholder={es ? 'Mi perfil personal' : 'My personal profile'}
                  onChange={(event) => onUpdateProfile({name: event.target.value, localizedName: undefined})}
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-[var(--border-control)] bg-[var(--bg-canvas)] px-3 text-sm"
                />
                <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                  {es ? 'Se muestra en el idioma seleccionado.' : 'Shown in the selected language.'}
                </p>
              </div>
              <div>
                <label htmlFor="pf-role" className="block text-xs font-medium text-[var(--text-secondary)]">
                  {es ? 'Etiqueta o actividad' : 'Role or subtitle'}
                </label>
                <input
                  id="pf-role"
                  type="text"
                  maxLength={80}
                  value={getRoleDisplayLabel(profile, lang)}
                  placeholder={es ? 'Perfil personalizado' : 'Custom profile'}
                  onChange={(event) => onUpdateProfile({roleLabel: event.target.value, localizedRole: undefined})}
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-[var(--border-control)] bg-[var(--bg-canvas)] px-3 text-sm"
                />
                <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                  {es ? 'Los valores incluidos se traducen automáticamente.' : 'Built-in values are translated automatically.'}
                </p>
              </div>
              <div>
                <label htmlFor="pf-mode" className="text-xs font-medium text-[var(--text-secondary)]">
                  {es ? 'Modo de uso' : 'Profile mode'}
                </label>
                <select
                  id="pf-mode"
                  value={profile.mode}
                  onChange={(event) => onUpdateProfile({mode: event.target.value as ProfileMode})}
                  className="mt-1 min-h-[42px] w-full rounded-lg border border-[var(--border-control)] bg-[var(--bg-canvas)] px-3 text-sm"
                >
                  {(Object.keys(PROFILE_MODE_LABELS) as ProfileMode[]).map((mode) => (
                    <option key={mode} value={mode}>{PROFILE_MODE_LABELS[mode][lang].title}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="pf-prio" className="text-xs font-medium text-[var(--text-secondary)]">
                  {es ? 'Prioridad del mes' : 'Monthly priority'}
                </label>
                <select
                  id="pf-prio"
                  value={profile.monthlyPriority ?? 'emergency_buffer'}
                  onChange={(event) => onUpdateProfile({monthlyPriority: event.target.value as MonthlyPriority})}
                  className="mt-1 min-h-[42px] w-full rounded-lg border border-[var(--border-control)] bg-[var(--bg-canvas)] px-3 text-sm"
                >
                  {(Object.keys(PRIORITIES) as MonthlyPriority[]).map((priority) => (
                    <option key={priority} value={priority}>{PRIORITIES[priority][lang]}</option>
                  ))}
                </select>
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold">{es ? 'País y presupuesto' : 'Country and budget'}</h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  {es ? 'Ajusta tu moneda, salario, ahorro y ciclo de pago.' : 'Set your currency, pay, savings, and pay schedule.'}
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenPayroll}
                className="fm-btn-gradient fm-gradient-border inline-flex min-h-[40px] items-center gap-2 rounded-xl px-4 text-xs font-semibold"
              >
                <Calculator className="h-4 w-4" aria-hidden="true" />
                <span>{es ? 'Editar salario' : 'Edit paycheck'}</span>
              </button>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label htmlFor="pf-country" className="text-xs text-[var(--text-secondary)]">{es ? 'País' : 'Country'}</label>
                <select
                  id="pf-country"
                  value={country}
                  onChange={(event) => onChangeCountry(event.target.value as CountryPresetCode)}
                  className="mt-1 min-h-[42px] w-full rounded-lg border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5 text-sm"
                >
                  {COUNTRY_PRESET_ORDER.map((code) => (
                    <option key={code} value={code}>{COUNTRY_PAYROLL_PRESETS[code].shortLabel[lang]}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="pf-currency" className="text-xs text-[var(--text-secondary)]">{es ? 'Moneda' : 'Currency'}</label>
                <select
                  id="pf-currency"
                  value={curr}
                  onChange={(event) => onUpdateProfile({currency: event.target.value as CurrencyCode})}
                  className="mt-1 min-h-[42px] w-full rounded-lg border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5 text-sm"
                >
                  {SUPPORTED_CURRENCIES.map((option) => (
                    <option key={option.code} value={option.code}>{option.label[lang]}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="pf-cycle" className="text-xs text-[var(--text-secondary)]">{es ? 'Ciclo de pago' : 'Pay cycle'}</label>
                <select
                  id="pf-cycle"
                  value={profile.payCycle}
                  onChange={(event) => onUpdateProfile({payCycle: event.target.value as PayCycle})}
                  className="mt-1 min-h-[42px] w-full rounded-lg border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5 text-sm"
                >
                  {(Object.keys(PAY_CYCLE_LABELS) as PayCycle[]).map((cycle) => (
                    <option key={cycle} value={cycle}>{PAY_CYCLE_LABELS[cycle][lang]}</option>
                  ))}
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
                  onChange={(event) => onUpdateProfile({liquidSavings: Math.max(0, Number(event.target.value) || 0)})}
                  className="mt-1 min-h-[42px] w-full rounded-lg border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5 font-mono text-sm tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="pf-house" className="text-xs text-[var(--text-secondary)]">
                  {es ? 'Personas en el hogar' : 'Household size'}
                </label>
                <input
                  id="pf-house"
                  type="number"
                  inputMode="numeric"
                  min="1"
                  max="20"
                  step="1"
                  value={profile.householdSize}
                  onChange={(event) => onUpdateProfile({householdSize: Math.max(1, Math.round(Number(event.target.value) || 1))})}
                  className="mt-1 min-h-[42px] w-full rounded-lg border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5 font-mono text-sm tabular-nums"
                />
              </div>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <SummaryCard label={es ? 'Ingreso mensual' : 'Monthly income'} value={summary.monthlyIncome > 0 ? formatCurrency(summary.monthlyIncome, curr) : es ? 'Sin configurar' : 'Not set'} accent />
              <SummaryCard label={es ? 'Esenciales al mes' : 'Monthly essentials'} value={summary.essentialsTotal > 0 ? formatCurrency(summary.essentialsTotal, curr) : es ? 'Sin registrar' : 'None logged'} />
              <SummaryCard
                label={es ? 'Disponible al mes y respaldo' : 'Monthly balance and cushion'}
                value={`${formatCurrency(summary.netMonthlyCashflow, curr)} · ${summary.emergencyMonthsCovered === null ? (es ? 'Sin datos' : 'No data') : `${summary.emergencyMonthsCovered.toFixed(1)}m`}`}
                negative={summary.netMonthlyCashflow < 0}
              />
            </div>
          </section>

          <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold">{es ? 'Tu plan' : 'Your plan'}</h2>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                  {es ? 'Registra un movimiento o ajusta tu configuración paso a paso.' : 'Log activity or adjust your setup step by step.'}
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenQuickLog}
                className="fm-btn-secondary fm-gradient-border inline-flex min-h-[42px] items-center gap-2 rounded-xl px-3.5 text-xs font-semibold"
              >
                <Plus className="h-4 w-4 shrink-0 text-[var(--accent-emerald)]" aria-hidden="true" />
                <span>{es ? 'Registrar movimiento' : 'Add activity'}</span>
              </button>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onResumeManualSetup}
                className="fm-btn-secondary fm-gradient-border inline-flex min-h-[44px] items-center gap-2 rounded-xl px-4 text-xs font-semibold"
              >
                <Calculator className="h-4 w-4 shrink-0 text-[var(--accent-emerald)]" aria-hidden="true" />
                <span>{UI_COPY[lang].setup.fullManual}</span>
              </button>
              {hasGuidedSetupDraft && (
                <button
                  type="button"
                  onClick={onResumeGuidedSetup}
                  className="fm-btn-secondary fm-gradient-border inline-flex min-h-[44px] items-center gap-2 rounded-xl px-4 text-xs font-semibold"
                >
                  <BookOpenCheck className="h-4 w-4 shrink-0 text-[var(--accent-emerald)]" aria-hidden="true" />
                  <span>{UI_COPY[lang].setup.resumeGuided}</span>
                </button>
              )}
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-3">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                <button
                  type="button"
                  onClick={() => onNavigate('hub')}
                  className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)] underline decoration-[var(--border-control)] underline-offset-4 transition-colors hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)]"
                >
                  <Target className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{es ? 'Retos' : 'Challenges'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('learn')}
                  className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)] underline decoration-[var(--border-control)] underline-offset-4 transition-colors hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)]"
                >
                  <BookOpenCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{es ? 'Aprende y glosario' : 'Learn and glossary'}</span>
                </button>
              </div>
              <button
                type="button"
                onClick={onSwitchPersona}
                className="fm-btn-secondary fm-gradient-border inline-flex min-h-[40px] items-center gap-2 rounded-xl px-3.5 text-xs font-semibold"
              >
                <Users className="h-4 w-4 text-[var(--accent-emerald)]" aria-hidden="true" />
                <span>{es ? 'Cambiar de espacio' : 'Switch workspace'}</span>
              </button>
            </div>
          </section>

          <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-5">
            <h2 className="font-display text-lg font-bold">{es ? 'Idioma y apariencia' : 'Language and appearance'}</h2>
            <div className="mt-3 flex flex-wrap items-end gap-4">
              <div>
                <p className="text-xs font-medium text-[var(--text-secondary)]">{es ? 'Idioma' : 'Language'}</p>
                <div role="group" aria-label={UI_COPY[lang].actions.languageGroupLabel} className="mt-1.5 inline-grid grid-cols-2 gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-1">
                  {(['es', 'en'] as const).map((code) => (
                    <button
                      key={code}
                      type="button"
                      onClick={() => onChangeLanguage(code)}
                      aria-pressed={lang === code}
                      className={`inline-flex h-9 min-w-[64px] items-center justify-center rounded-lg px-3.5 text-xs font-semibold transition-colors ${lang === code ? 'bg-[var(--accent-emerald)] text-[var(--btn-primary-text)] shadow-sm' : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'}`}
                    >
                      {code.toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <p className="text-xs font-medium text-[var(--text-secondary)]">{es ? 'Tema' : 'Theme'}</p>
                <div role="group" aria-label={es ? 'Tema de la aplicación' : 'App theme'} className="mt-1.5 inline-grid grid-cols-2 gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-1">
                  {[
                    {id: 'light', active: !isDark, label: es ? 'Claro' : 'Light', icon: <Sun className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />},
                    {id: 'dark', active: isDark, label: es ? 'Oscuro' : 'Dark', icon: <Moon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />},
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => { if (!opt.active) onToggleTheme(); }}
                      aria-pressed={opt.active}
                      className={`inline-flex h-9 min-w-[84px] items-center justify-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold transition-colors ${opt.active ? 'bg-[var(--accent-emerald)] text-[var(--btn-primary-text)] shadow-sm' : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'}`}
                    >
                      {opt.icon}
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <PWAInstallButton
                label={UI_COPY[lang].actions.installApp}
                lang={lang}
                variant="settings"
                alwaysShow
              />
              <button
                type="button"
                onClick={onOpenTour}
                className="inline-flex h-9 items-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--accent-emerald)] hover:bg-[var(--bg-subtle)]"
              >
                {es ? 'Guía rápida' : 'Quick tour'}
              </button>
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-[var(--text-secondary)]">
              {es
                ? 'Ábrela desde tu pantalla de inicio y sigue funcionando sin conexión.'
                : 'Open it from your home screen and keep working offline.'}
            </p>
          </section>

          <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold">{es ? 'Acceso flotante de Tutor' : 'Floating Tutor access'}</h2>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">{UI_COPY[lang].floatingTutor.availableOutsideTutor}</p>
              </div>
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
          </section>

          <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-5">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-[var(--accent-emerald)]" aria-hidden="true" />
              <h2 className="font-display text-lg font-bold">
                {es ? 'Avisos, sonido y vibración' : 'Alerts, sound, and vibration'}
              </h2>
            </div>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              {es
                ? 'Elige qué avisos ver en la campanita. Los avisos del dispositivo siguen los ajustes de tu equipo.'
                : 'Choose which alerts appear in the bell. Device alerts follow your device settings.'}
            </p>
            <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {notificationChoices.map(({key, label}) => {
                const enabled = prefs[key];
                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={enabled}
                    onClick={() => toggleNotification(key)}
                    className={`fm-gradient-border flex min-h-[44px] items-center justify-between gap-2 rounded-xl border px-3.5 text-left text-xs font-semibold ${
                      enabled
                        ? 'border-[var(--accent-emerald)] bg-[var(--accent-emerald-soft)]/50 text-[var(--text-primary)]'
                        : 'border-[var(--border-control)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
                    }`}
                  >
                    <span>{label}</span>
                    <span>{enabled ? es ? 'Activo' : 'On' : es ? 'Pausa' : 'Off'}</span>
                  </button>
                );
              })}
            </div>
            {osStatus && <p role="status" className="mt-2 text-xs text-[var(--fm-cautela)]">{osStatus}</p>}
          </section>

          <MediaAttachmentsPanel
            scope="profile"
            lang={lang}
            region={profile.region}
            defaultExpanded={false}
            title={es ? 'Mis archivos y notas de perfil' : 'My profile files and notes'}
          />
          <FeedbackCard lang={lang} localOnly={profile.privacySettings.localOnly} />
    </div>
  );
};

const SummaryCard: React.FC<{label: string; value: string; accent?: boolean; negative?: boolean}> = ({label, value, accent, negative}) => (
  <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5">
    <p className="text-[11px] text-[var(--text-secondary)]">{label}</p>
    <p className={`mt-1 font-mono text-lg font-bold tabular-nums ${accent ? 'text-[var(--accent-emerald)]' : negative ? 'text-[var(--fm-deuda)]' : 'text-[var(--text-primary)]'}`}>
      {value}
    </p>
  </div>
);
