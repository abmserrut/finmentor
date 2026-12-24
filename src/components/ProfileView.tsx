import React, {useState} from 'react';
import {
  Bell,
  BookOpenCheck,
  Calculator,
  LineChart,
  Moon,
  Plus,
  ReceiptText,
  Shield,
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
  hasManualSetupDraft: boolean;
  hasGuidedSetupDraft: boolean;
  onResumeManualSetup: () => void;
  onResumeGuidedSetup: () => void;
  isDark: boolean;
  onToggleTheme: () => void;
  onChangeLanguage: (lang: LanguageCode) => void;
}

type ProfileSection = 'account' | 'preferences' | 'about';
const PROFILE_SECTIONS: ProfileSection[] = ['account', 'preferences', 'about'];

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
  hasManualSetupDraft,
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
  const [activeSection, setActiveSection] = useState<ProfileSection>('account');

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

  const sectionLabels: Record<ProfileSection, string> = {
    account: es ? 'Cuenta' : 'Account',
    preferences: es ? 'Preferencias' : 'Preferences',
    about: es ? 'Acerca y comentarios' : 'About and feedback',
  };

  const handleSectionKeyDown = (
    event: React.KeyboardEvent<HTMLButtonElement>,
    current: ProfileSection,
  ) => {
    const currentIndex = PROFILE_SECTIONS.indexOf(current);
    const direction = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (direction === 0) return;
    event.preventDefault();
    const nextIndex = (currentIndex + direction + PROFILE_SECTIONS.length) % PROFILE_SECTIONS.length;
    const next = PROFILE_SECTIONS[nextIndex];
    setActiveSection(next);
    document.getElementById(`profile-tab-${next}`)?.focus();
  };

  const accessItems: {tab: WorkspaceTab; label: string; Icon: typeof Target}[] = [
    {tab: 'simulator', label: es ? 'Simulador' : 'Simulator', Icon: LineChart},
    {tab: 'ledger', label: es ? 'Movimientos' : 'Activity', Icon: ReceiptText},
    {tab: 'hub', label: es ? 'Retos' : 'Challenges', Icon: Target},
    {tab: 'learn', label: es ? 'Aprende' : 'Learn', Icon: BookOpenCheck},
  ];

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
    <div className="min-w-0 space-y-5">
      <header>
        <h1 className="font-display text-2xl font-bold tracking-tight">
          {es ? 'Mi perfil y ajustes' : 'My profile and settings'}
        </h1>
        <p className="mt-1 text-xs text-[var(--text-secondary)]">
          {es ? 'Encuentra aquí los datos de tu espacio y tus preferencias.' : 'Manage your workspace details and preferences here.'}
        </p>
      </header>

      <div role="tablist" aria-label={es ? 'Secciones del perfil' : 'Profile sections'} className="grid grid-cols-3 gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1 sm:gap-2">
        {PROFILE_SECTIONS.map((section) => (
          <button
            key={section}
            id={`profile-tab-${section}`}
            type="button"
            role="tab"
            aria-selected={activeSection === section}
            aria-controls={`profile-panel-${section}`}
            tabIndex={activeSection === section ? 0 : -1}
            onKeyDown={(event) => handleSectionKeyDown(event, section)}
            onClick={() => setActiveSection(section)}
            className={`min-h-[42px] min-w-0 rounded-lg px-1.5 text-[11px] font-semibold leading-tight sm:px-3 sm:text-xs ${
              activeSection === section
                ? 'bg-[var(--accent-emerald)] text-[var(--btn-primary-text)]'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-canvas)]'
            }`}
          >
            {sectionLabels[section]}
          </button>
        ))}
      </div>

      {activeSection === 'account' && (
        <div id="profile-panel-account" role="tabpanel" aria-labelledby="profile-tab-account" className="min-w-0 space-y-4">
          <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-5">
            <ProfileAvatarPicker
              inputId="profile-page-avatar"
              name={(() => {
                const raw = getProfileDisplayName(profile, lang);
                if (lang === 'es' && raw === 'My personal profile') return 'Mi perfil personal';
                if (lang === 'en' && raw === 'Mi perfil personal') return 'My personal profile';
                return raw;
              })()}
              subtitle={(() => {
                let raw = getRoleDisplayLabel(profile, lang);
                if (lang === 'es') {
                  raw = raw
                    .replace('Retiree / Older adult', 'Jubilado / Adulto mayor')
                    .replace('Salaried employee', 'Asalariado')
                    .replace('Freelancer / Gig / Business', 'Independiente / Conductor / Negocio')
                    .replace('Student', 'Estudiante')
                    .replace('Family / Household', 'Familia / Hogar')
                    .replace('Fresh start', 'Nuevo comienzo')
                    .replace('Panama', 'Panamá');
                }
                return raw;
              })()}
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
                  value={profile.name}
                  onChange={(event) => onUpdateProfile({name: event.target.value, localizedName: undefined})}
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-[var(--border-control)] bg-[var(--bg-canvas)] px-3 text-sm"
                />
              </div>
              <div>
                <label htmlFor="pf-role" className="block text-xs font-medium text-[var(--text-secondary)]">
                  {es ? 'Etiqueta o actividad' : 'Role or subtitle'}
                </label>
                <input
                  id="pf-role"
                  type="text"
                  maxLength={80}
                  value={profile.localizedRole?.[lang] ?? profile.roleLabel}
                  onChange={(event) => onUpdateProfile({roleLabel: event.target.value, localizedRole: undefined})}
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-[var(--border-control)] bg-[var(--bg-canvas)] px-3 text-sm"
                />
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
              <SummaryCard label={es ? 'Ingreso mensual' : 'Monthly income'} value={formatCurrency(summary.monthlyIncome, curr)} accent />
              <SummaryCard label={es ? 'Esenciales al mes' : 'Monthly essentials'} value={formatCurrency(summary.essentialsTotal, curr)} />
              <SummaryCard
                label={es ? 'Flujo neto y respaldo' : 'Net flow and cushion'}
                value={`${formatCurrency(summary.netMonthlyCashflow, curr)} · ${summary.emergencyMonthsCovered.toFixed(1)}m`}
                negative={summary.netMonthlyCashflow < 0}
              />
            </div>
          </section>

          <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-5">
            <h2 className="font-display text-lg font-bold">{es ? 'Accesos rápidos' : 'Quick access'}</h2>
            <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {accessItems.map(({tab, label, Icon}) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => onNavigate(tab)}
                  className="fm-btn-secondary fm-gradient-border flex min-h-[46px] items-center gap-2.5 rounded-xl px-3 text-left text-xs font-semibold"
                >
                  <Icon className="h-4 w-4 shrink-0 text-[var(--accent-emerald)]" aria-hidden="true" />
                  <span>{label}</span>
                </button>
              ))}
              <button
                type="button"
                onClick={onOpenQuickLog}
                className="fm-btn-secondary fm-gradient-border flex min-h-[46px] items-center gap-2.5 rounded-xl px-3 text-left text-xs font-semibold"
              >
                <Plus className="h-4 w-4 shrink-0 text-[var(--accent-emerald)]" aria-hidden="true" />
                <span>{es ? 'Registrar movimiento' : 'Add activity'}</span>
              </button>
              {hasManualSetupDraft && (
                <button type="button" onClick={onResumeManualSetup} className="fm-btn-secondary fm-gradient-border flex min-h-[46px] items-center gap-2.5 rounded-xl px-3 text-left text-xs font-semibold">
                  <Calculator className="h-4 w-4 shrink-0 text-[var(--accent-emerald)]" aria-hidden="true" />
                  <span>{UI_COPY[lang].setup.resumeManual}</span>
                </button>
              )}
              {hasGuidedSetupDraft && (
                <button type="button" onClick={onResumeGuidedSetup} className="fm-btn-secondary fm-gradient-border flex min-h-[46px] items-center gap-2.5 rounded-xl px-3 text-left text-xs font-semibold">
                  <BookOpenCheck className="h-4 w-4 shrink-0 text-[var(--accent-emerald)]" aria-hidden="true" />
                  <span>{UI_COPY[lang].setup.resumeGuided}</span>
                </button>
              )}
            </div>
            <div className="mt-3 border-t border-[var(--border-hairline)] pt-3">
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
          <MediaAttachmentsPanel
            scope="profile"
            lang={lang}
            region={profile.region}
            defaultExpanded={false}
            title={es ? 'Mis archivos y notas de perfil' : 'My profile files and notes'}
          />
        </div>
      )}

      {activeSection === 'preferences' && (
        <div id="profile-panel-preferences" role="tabpanel" aria-labelledby="profile-tab-preferences" className="space-y-4">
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
              <PWAInstallButton label={UI_COPY[lang].actions.installApp} lang={lang} />
              <button
                type="button"
                onClick={onOpenTour}
                className="inline-flex h-9 items-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--accent-emerald)] hover:bg-[var(--bg-subtle)]"
              >
                {es ? 'Guía rápida' : 'Quick tour'}
              </button>
              <button
                type="button"
                onClick={() => onNavigate('privacy')}
                className="inline-flex h-9 items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--accent-emerald)] hover:bg-[var(--bg-subtle)]"
              >
                <Shield className="h-4 w-4 shrink-0 text-[var(--accent-emerald)]" aria-hidden="true" />
                {es ? 'Privacidad y datos' : 'Privacy and data'}
              </button>
            </div>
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
        </div>
      )}

      {activeSection === 'about' && (
        <div id="profile-panel-about" role="tabpanel" aria-labelledby="profile-tab-about" className="space-y-4">
          <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-5">
            <h2 className="font-display text-lg font-bold">{es ? 'Acerca de FinMentor' : 'About FinMentor'}</h2>
            <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
              {es
                ? 'FinMentor te ayuda a entender tus decisiones de dinero con herramientas claras, respetuosas y pensadas para tu vida diaria.'
                : 'FinMentor helps you understand money choices with clear, respectful tools built for everyday life.'}
            </p>
            <p className="mt-3 rounded-xl bg-[var(--bg-canvas)] p-3 text-xs leading-relaxed text-[var(--text-secondary)]">
              {UI_COPY[lang].disclaimer}
            </p>
            <button
              type="button"
              onClick={() => onNavigate('about')}
              className="fm-btn-secondary fm-gradient-border mt-3 inline-flex min-h-[40px] items-center rounded-xl px-3.5 text-xs font-semibold"
            >
              {es ? 'Ver misión y privacidad completa' : 'Read the full mission and privacy details'}
            </button>
          </section>
          <FeedbackCard lang={lang} localOnly={profile.privacySettings.localOnly} />
        </div>
      )}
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
