import React, {useEffect, useMemo, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {
  Banknote,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Globe2,
  Pencil,
  ShieldCheck,
  Sparkles,
  Target,
  UserRound,
  Wallet,
  X,
} from 'lucide-react';
import type {
  AppState,
  CountryPresetCode,
  CurrencyCode,
  LanguageCode,
  MonthlyPriority,
  PayCycle,
  PayrollInputMode,
  ProfileMode,
} from '../types/finance';
import {
  PAY_CYCLE_LABELS,
  PROFILE_MODE_LABELS,
  formatCurrency,
  UI_COPY,
} from '../services/i18nService';
import {
  COUNTRY_PAYROLL_PRESETS,
  COUNTRY_PRESET_ORDER,
  SUPPORTED_CURRENCIES,
  buildPayrollSettings,
  getCountryPayrollPreset,
  getDefaultPayrollConfigForCountry,
  roundCents,
} from '../services/payrollService';
import {clearSetupDraft, readSetupDraft, saveSetupDraft, sanitizeAvatarDataUrl} from '../services/storageService';
import {TutorCompassIcon} from './BrandLogo';
import {ProfileAvatar, ProfileAvatarPicker} from './ProfileAvatar';
import {useDialog} from '../hooks/useDialog';

const GUIDED_MODE_ORDER: ProfileMode[] = [
  'salaried',
  'household',
  'freelancer',
  'student',
  'senior',
  'launchpad',
];

const PRIORITY_ORDER: MonthlyPriority[] = [
  'emergency_buffer',
  'debt_control',
  'category_envelopes',
  'hybrid_commute',
];

const PRIORITY_COPY: Record<MonthlyPriority, {es: string; en: string}> = {
  emergency_buffer: {
    es: 'Colchón de emergencia',
    en: 'Emergency cushion',
  },
  debt_control: {
    es: 'Bajar deudas con intereses',
    en: 'Pay down interest-bearing debt',
  },
  category_envelopes: {
    es: 'Presupuestos por categoría',
    en: 'Category budgets',
  },
  hybrid_commute: {
    es: 'Transporte y combustible',
    en: 'Commute and fuel',
  },
};

type GuidedStep = 1 | 2 | 3 | 4;

interface GuidedOnboardingWizardProps {
  isOpen: boolean;
  initialLanguage: LanguageCode;
  initialCountry: CountryPresetCode;
  onClose: () => void;
  onComplete: (newState: AppState) => void;
}

function parseAmount(value: string): number {
  const parsed = Number.parseFloat(value.replace(',', '.'));
  return Number.isFinite(parsed) && parsed > 0 ? roundCents(parsed) : 0;
}

export const GuidedOnboardingWizard: React.FC<GuidedOnboardingWizardProps> = ({
  isOpen,
  initialLanguage,
  initialCountry,
  onClose,
  onComplete,
}) => {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  useDialog({dialogRef, isOpen, onClose});
  const [step, setStep] = useState<GuidedStep>(1);
  const [lang, setLang] = useState<LanguageCode>(initialLanguage);
  const [name, setName] = useState('');
  const [avatarDataUrl, setAvatarDataUrl] = useState<string | undefined>(undefined);
  const [mode, setMode] = useState<ProfileMode>('salaried');
  const [countryCode, setCountryCode] = useState<CountryPresetCode>(initialCountry);
  const [currency, setCurrency] = useState<CurrencyCode>(
    getCountryPayrollPreset(initialCountry).defaultCurrency,
  );
  const [payCycle, setPayCycle] = useState<PayCycle>(
    getCountryPayrollPreset(initialCountry).defaultPayCycle,
  );
  const [inputMode, setInputMode] = useState<PayrollInputMode>('net');
  const [amountStr, setAmountStr] = useState('');
  const [savingsStr, setSavingsStr] = useState('');
  const [priority, setPriority] = useState<MonthlyPriority>('emergency_buffer');
  const isRestoringDraftRef = useRef(false);

  useEffect(() => {
    if (!isOpen) return;
    isRestoringDraftRef.current = true;
    const draft = readSetupDraft('guided');
    const savedCountry = COUNTRY_PRESET_ORDER.includes(draft?.countryCode as CountryPresetCode)
      ? (draft?.countryCode as CountryPresetCode)
      : initialCountry;
    const preset = getCountryPayrollPreset(savedCountry);
    const savedStep: GuidedStep = draft?.step === 2 || draft?.step === 3 || draft?.step === 4
      ? draft.step
      : 1;
    const savedLanguage: LanguageCode = draft?.lang === 'en' ? 'en' : draft?.lang === 'es' ? 'es' : initialLanguage;
    const savedMode = GUIDED_MODE_ORDER.includes(draft?.mode as ProfileMode)
      ? (draft?.mode as ProfileMode)
      : 'salaried';
    const savedCurrency = SUPPORTED_CURRENCIES.find((option) => option.code === draft?.currency)?.code
      ?? preset.defaultCurrency;
    const savedPayCycle = (Object.keys(PAY_CYCLE_LABELS) as PayCycle[]).includes(draft?.payCycle as PayCycle)
      ? (draft?.payCycle as PayCycle)
      : preset.defaultPayCycle;
    const savedPriority = PRIORITY_ORDER.includes(draft?.priority as MonthlyPriority)
      ? (draft?.priority as MonthlyPriority)
      : 'emergency_buffer';
    setStep(savedStep);
    setLang(savedLanguage);
    setName(typeof draft?.name === 'string' ? draft.name : '');
    setAvatarDataUrl(sanitizeAvatarDataUrl(draft?.avatarDataUrl));
    setMode(savedMode);
    setCountryCode(savedCountry);
    setCurrency(savedCurrency);
    setPayCycle(savedPayCycle);
    setInputMode(draft?.inputMode === 'gross' ? 'gross' : 'net');
    setAmountStr(typeof draft?.amountStr === 'string' ? draft.amountStr : '');
    setSavingsStr(typeof draft?.savingsStr === 'string' ? draft.savingsStr : '');
    setPriority(savedPriority);
  }, [isOpen, initialLanguage, initialCountry]);

  useEffect(() => {
    if (!isOpen) return;
    if (isRestoringDraftRef.current) {
      isRestoringDraftRef.current = false;
      return;
    }
    saveSetupDraft('guided', {
      step,
      lang,
      name,
      avatarDataUrl,
      mode,
      countryCode,
      currency,
      payCycle,
      inputMode,
      amountStr,
      savingsStr,
      priority,
    });
  }, [
    isOpen,
    step,
    lang,
    name,
    avatarDataUrl,
    mode,
    countryCode,
    currency,
    payCycle,
    inputMode,
    amountStr,
    savingsStr,
    priority,
  ]);

  const preset = getCountryPayrollPreset(countryCode);
  const cycles = Object.keys(PAY_CYCLE_LABELS) as PayCycle[];
  const amount = parseAmount(amountStr);
  const savings = parseAmount(savingsStr);

  const preview = useMemo(() => {
    if (amount <= 0) return null;
    const config = getDefaultPayrollConfigForCountry(countryCode);
    return buildPayrollSettings(amount, inputMode, payCycle, config);
  }, [amount, inputMode, payCycle, countryCode]);

  const netPerCycle = preview ? preview.settings.netPerCycle : roundCents(amount);

  const handleCountryChange = (next: CountryPresetCode) => {
    const nextPreset = getCountryPayrollPreset(next);
    setCountryCode(next);
    setCurrency(nextPreset.defaultCurrency);
    setPayCycle(nextPreset.defaultPayCycle);
  };

  const displayName =
    name.trim() || (lang === 'es' ? 'Mi perfil personal' : 'My personal profile');

  const handleConfirm = () => {
    const stamp = Date.now();
    const finalName = displayName;
    const roleLabel = `${PROFILE_MODE_LABELS[mode][lang].title} · ${preset.shortLabel[lang]}`;
    const builtPayroll = preview?.settings;

    const newState: AppState = {
      schemaVersion: 3,
      hasEnteredWorkspace: true,
      activePersonaId: 'custom',
      profile: {
        id: `guided_${stamp}`,
        name: finalName,
        ...(avatarDataUrl ? {avatarDataUrl} : {}),
        roleLabel,
        language: lang,
        mode,
        region: preset.region,
        countryCode,
        currency,
        payCycle,
        monthlyPriority: priority,
        householdSize: 1,
        age: 30,
        incomePerCycle: netPerCycle,
        ...(builtPayroll ? {payroll: builtPayroll} : {}),
        liquidSavings: savings,
        businessTaxReserveRate: 0,
        gigInputs: {
          grossMonthly: 0,
          fuelMonthly: 0,
          maintenanceMonthly: 0,
          platformFeePct: 20,
        },
        privacySettings: {localOnly: false, aiEnabled: true},
        showFloatingTutor: true,
        tourCompleted: false,
      },
      transactions: [],
      debts: [],
      subscriptions: [],
      challengeProgress: {},
      challengeChecklists: {},
      completedMicroMissions: [],
      lastUpdatedIso: new Date().toISOString(),
    };

    clearSetupDraft('guided');
    onComplete(newState);
  };

  if (!isOpen) return null;

  const stepTitles: Record<GuidedStep, string> = {
    1: lang === 'es' ? 'Quién eres y cómo te llamamos' : 'Who you are and what to call you',
    2: lang === 'es' ? 'Dónde vives y cómo te pagan' : 'Where you live and how you get paid',
    3: lang === 'es' ? 'Tu ingreso y tu prioridad' : 'Your income and top priority',
    4: lang === 'es' ? 'Revisa y confirma tu perfil' : 'Review and confirm your profile',
  };

  const tutorNotes: Record<GuidedStep, string> = {
    1:
      lang === 'es'
        ? 'Empecemos por lo básico. Puedes usar tu nombre, un apodo o el nombre de tu hogar.'
        : 'Let us start with the basics. You can use your name, a nickname, or your household name.',
    2:
      lang === 'es'
        ? 'El país ajusta las deducciones de referencia y la moneda de tus cálculos.'
        : 'Your country sets reference deductions, and your currency drives every calculation.',
    3:
      lang === 'es'
        ? 'Ingresa lo que recibes por pago. Si no estás seguro, elige un aproximado y ajústalo después.'
        : 'Enter what you receive per pay. If you are unsure, pick an estimate and adjust it later.',
    4:
      lang === 'es'
        ? 'Revisa cada dato paso a paso. Nada se guarda hasta que confirmes.'
        : 'Review every detail at your own pace. Nothing is saved until you confirm.',
  };

  return createPortal((
    <div
      ref={dialogRef}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="guided-wizard-title"
    >
      <div className="fm-guided-wizard-shell flex max-h-[90vh] max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-2xl sm:rounded-2xl">
        <header className="shrink-0 px-4 pt-4 sm:px-6 sm:pt-6">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-start gap-2.5">
              <TutorCompassIcon size={24} className="mt-0.5 text-[var(--accent-emerald)]" />
              <div className="min-w-0">
                <p className="text-xs font-medium text-[var(--accent-emerald)]">
                  {lang === 'es'
                    ? `Guía del Tutor · Paso ${step} de 4`
                    : `Tutor guide · Step ${step} of 4`}
                </p>
                <h2
                  id="guided-wizard-title"
                  className="mt-0.5 font-display text-lg font-bold sm:text-xl"
                >
                  {stepTitles[step]}
                </h2>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={UI_COPY[lang].setup.exit}
              className="inline-flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-lg border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-3 flex gap-2" aria-hidden="true">
            {[1, 2, 3, 4].map((index) => (
              <div
                key={index}
                className={`h-1.5 flex-1 rounded-full transition-colors ${
                  index <= step ? 'bg-[var(--accent-emerald)]' : 'bg-[var(--bg-subtle)]'
                }`}
              />
            ))}
          </div>
        </header>

        <div className="fm-dialog-scroll-area min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-4 pt-1 sm:px-6">
          <p className="mt-3 text-[11px] leading-relaxed text-[var(--text-muted)]">
            {UI_COPY[lang].setup.savedNote}
          </p>

          <p className="mt-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 text-xs leading-relaxed text-[var(--text-secondary)]">
            {tutorNotes[step]}
          </p>

          {step === 1 && (
            <div className="mt-4 space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-[var(--text-secondary)]">
                  {lang === 'es' ? 'Idioma de la app' : 'App language'}
                </span>
                <div
                  role="group"
                  aria-label={lang === 'es' ? 'Idioma de la app' : 'App language'}
                  className="inline-flex min-h-[40px] items-center rounded-lg border border-[var(--border-control)] bg-[var(--bg-canvas)] p-0.5"
                >
                  {(['es', 'en'] as const).map((code) => (
                    <button
                      key={code}
                      type="button"
                      onClick={() => setLang(code)}
                      aria-pressed={lang === code}
                      className={`min-h-[38px] rounded-md px-3 text-xs font-semibold uppercase transition-colors ${
                        lang === code
                          ? 'bg-[var(--accent-emerald)] text-[var(--btn-primary-text)]'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {code.toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label
                  htmlFor="guided-name"
                  className="block text-xs font-medium text-[var(--text-secondary)]"
                >
                  {lang === 'es' ? 'Tu nombre o apodo (opcional)' : 'Your name or nickname (optional)'}
                </label>
                <input
                  id="guided-name"
                  type="text"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder={lang === 'es' ? 'Ej. Laura o Mi hogar' : 'e.g. Alex or Our household'}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-sm"
                />
              </div>

              <ProfileAvatarPicker
                inputId="guided-avatar"
                name={displayName}
                avatarDataUrl={avatarDataUrl}
                lang={lang}
                onChange={setAvatarDataUrl}
              />

              <div>
                <p className="text-xs font-medium text-[var(--text-secondary)]">
                  {lang === 'es'
                    ? 'Elige la situación que más se parezca a la tuya'
                    : 'Choose the situation closest to yours'}
                </p>
                <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {GUIDED_MODE_ORDER.map((choice) => {
                    const selected = mode === choice;
                    return (
                      <button
                        key={choice}
                        type="button"
                        onClick={() => setMode(choice)}
                        aria-pressed={selected}
                        className={`min-h-[52px] rounded-xl border p-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-[var(--accent-emerald)] ${
                          selected
                            ? 'border-[var(--accent-emerald)] bg-[var(--accent-emerald-soft)]/55'
                            : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--accent-emerald)]/60'
                        }`}
                      >
                        <p className="text-xs font-semibold text-[var(--text-primary)]">
                          {PROFILE_MODE_LABELS[choice][lang].title}
                        </p>
                        <p className="mt-0.5 text-[11px] leading-snug text-[var(--text-secondary)]">
                          {PROFILE_MODE_LABELS[choice][lang].subtitle}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="mt-4 space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="guided-country"
                    className="block text-xs font-medium text-[var(--text-secondary)]"
                  >
                    {lang === 'es' ? 'País' : 'Country'}
                  </label>
                  <select
                    id="guided-country"
                    value={countryCode}
                    onChange={(event) =>
                      handleCountryChange(event.target.value as CountryPresetCode)
                    }
                    className="mt-1 min-h-[44px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-xs font-medium"
                  >
                    {COUNTRY_PRESET_ORDER.map((code) => {
                      const item = COUNTRY_PAYROLL_PRESETS[code];
                      return (
                        <option key={code} value={code}>
                          {item.allowCustomCurrency
                            ? item.countryLabel[lang]
                            : `${item.countryLabel[lang]} · ${item.defaultCurrency}`}
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="guided-cycle"
                    className="block text-xs font-medium text-[var(--text-secondary)]"
                  >
                    {lang === 'es' ? 'Frecuencia de pago' : 'Pay cycle'}
                  </label>
                  <select
                    id="guided-cycle"
                    value={payCycle}
                    onChange={(event) => setPayCycle(event.target.value as PayCycle)}
                    className="mt-1 min-h-[44px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-xs font-medium"
                  >
                    {cycles.map((cycle) => (
                      <option key={cycle} value={cycle}>
                        {PAY_CYCLE_LABELS[cycle][lang]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {preset.allowCustomCurrency && (
                <div>
                  <label
                    htmlFor="guided-currency"
                    className="block text-xs font-medium text-[var(--text-secondary)]"
                  >
                    {lang === 'es' ? 'Moneda' : 'Currency'}
                  </label>
                  <select
                    id="guided-currency"
                    value={currency}
                    onChange={(event) => setCurrency(event.target.value as CurrencyCode)}
                    className="mt-1 min-h-[44px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-xs font-medium"
                  >
                    {SUPPORTED_CURRENCIES.map((option) => (
                      <option key={option.code} value={option.code}>
                        {option.label[lang]}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="flex items-start gap-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3">
                <Globe2
                  className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-emerald)]"
                  aria-hidden="true"
                />
                <p className="text-[11px] leading-relaxed text-[var(--text-secondary)]">
                  {lang === 'es'
                    ? `Usaremos las referencias de ${preset.countryLabel.es} y la moneda ${currency}. Puedes cambiarlas cuando quieras.`
                    : `We will use ${preset.countryLabel.en} reference rates and ${currency}. You can change them anytime.`}
                </p>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="mt-4 space-y-4">
              <div>
                <p className="text-xs font-medium text-[var(--text-secondary)]">
                  {lang === 'es' ? 'El monto que ingresas es' : 'The amount you enter is'}
                </p>
                <div className="mt-1.5 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setInputMode('net')}
                    aria-pressed={inputMode === 'net'}
                    className={`min-h-[44px] rounded-xl border px-3 text-xs font-semibold transition-colors ${
                      inputMode === 'net'
                        ? 'border-[var(--accent-emerald)] bg-[var(--accent-emerald-soft)]/55 text-[var(--text-primary)]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {lang === 'es' ? 'Neto (lo que recibes)' : 'Net (take-home)'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setInputMode('gross')}
                    aria-pressed={inputMode === 'gross'}
                    className={`min-h-[44px] rounded-xl border px-3 text-xs font-semibold transition-colors ${
                      inputMode === 'gross'
                        ? 'border-[var(--accent-emerald)] bg-[var(--accent-emerald-soft)]/55 text-[var(--text-primary)]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {lang === 'es' ? 'Bruto (antes de deducciones)' : 'Gross (before deductions)'}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="guided-amount"
                    className="block text-xs font-medium text-[var(--text-secondary)]"
                  >
                    {lang === 'es'
                      ? `Ingreso por pago (${currency})`
                      : `Income per pay (${currency})`}
                  </label>
                  <input
                    id="guided-amount"
                    type="number"
                    min="0"
                    step="0.01"
                    inputMode="decimal"
                    value={amountStr}
                    onChange={(event) => setAmountStr(event.target.value)}
                    placeholder="0.00"
                    className="mt-1 min-h-[44px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 font-mono text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label
                    htmlFor="guided-savings"
                    className="block text-xs font-medium text-[var(--text-secondary)]"
                  >
                    {lang === 'es'
                      ? `Colchón de ahorros hoy (${currency})`
                      : `Savings cushion today (${currency})`}
                  </label>
                  <input
                    id="guided-savings"
                    type="number"
                    min="0"
                    step="0.01"
                    inputMode="decimal"
                    value={savingsStr}
                    onChange={(event) => setSavingsStr(event.target.value)}
                    placeholder="0.00"
                    className="mt-1 min-h-[44px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 font-mono text-sm tabular-nums"
                  />
                </div>
              </div>

              {preview && (
                <p className="rounded-xl border border-[var(--accent-emerald)]/30 bg-[var(--accent-emerald-soft)]/45 p-3 text-[11px] leading-relaxed text-[var(--text-primary)]">
                  {lang === 'es'
                    ? `Referencia: unos ${formatCurrency(preview.settings.netPerCycle, currency)} netos por pago después de deducciones estimadas.`
                    : `Reference: about ${formatCurrency(preview.settings.netPerCycle, currency)} net per pay after estimated deductions.`}
                </p>
              )}

              <div>
                <label
                  htmlFor="guided-priority"
                  className="block text-xs font-medium text-[var(--text-secondary)]"
                >
                  {lang === 'es' ? 'Tu prioridad para este mes' : 'Your top priority this month'}
                </label>
                <select
                  id="guided-priority"
                  value={priority}
                  onChange={(event) => setPriority(event.target.value as MonthlyPriority)}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-xs font-medium"
                >
                  {PRIORITY_ORDER.map((option) => (
                    <option key={option} value={option}>
                      {PRIORITY_COPY[option][lang]}
                    </option>
                  ))}
                </select>
              </div>

              {amount <= 0 && (
                <p className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                  {lang === 'es'
                    ? 'Si hoy no tienes ingresos, deja el monto en cero. El perfil se enfocará en estirar tu colchón y ordenar el siguiente paso.'
                    : 'If you have no income today, leave the amount at zero. Your profile will focus on stretching your cushion and planning the next step.'}
                </p>
              )}
            </div>
          )}

          {step === 4 && (
            <div className="mt-4 space-y-4">
              <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
                <div className="flex min-w-0 items-center gap-3">
                  <ProfileAvatar
                    name={displayName}
                    avatarDataUrl={avatarDataUrl}
                    size="lg"
                    alt={displayName}
                  />
                  <div className="min-w-0">
                    <p className="truncate font-display text-base font-semibold text-[var(--text-primary)]">
                      {displayName}
                    </p>
                    <p className="text-xs text-[var(--text-secondary)]">
                      {PROFILE_MODE_LABELS[mode][lang].title}
                    </p>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {[
                    {
                      key: 'profile',
                      icon: UserRound,
                      label: lang === 'es' ? 'Perfil' : 'Profile',
                      value: `${PROFILE_MODE_LABELS[mode][lang].title} · ${lang === 'es' ? 'Español' : 'English'}`,
                      target: 1 as GuidedStep,
                    },
                    {
                      key: 'place',
                      icon: Globe2,
                      label: lang === 'es' ? 'País y moneda' : 'Country and currency',
                      value: `${preset.countryLabel[lang]} · ${currency}`,
                      target: 2 as GuidedStep,
                    },
                    {
                      key: 'cycle',
                      icon: Wallet,
                      label: lang === 'es' ? 'Frecuencia de pago' : 'Pay cycle',
                      value: PAY_CYCLE_LABELS[payCycle][lang],
                      target: 2 as GuidedStep,
                    },
                    {
                      key: 'income',
                      icon: Banknote,
                      label: lang === 'es' ? 'Ingreso por pago' : 'Income per pay',
                      value:
                        amount > 0
                          ? `${formatCurrency(amount, currency)} · ${
                              inputMode === 'net'
                                ? lang === 'es'
                                  ? 'neto'
                                  : 'net'
                                : lang === 'es'
                                  ? 'bruto'
                                  : 'gross'
                            }`
                          : lang === 'es'
                            ? 'Sin ingresos por ahora'
                            : 'No income for now',
                      target: 3 as GuidedStep,
                    },
                    {
                      key: 'savings',
                      icon: ShieldCheck,
                      label: lang === 'es' ? 'Colchón de ahorros' : 'Savings cushion',
                      value: formatCurrency(savings, currency),
                      target: 3 as GuidedStep,
                    },
                    {
                      key: 'priority',
                      icon: Target,
                      label: lang === 'es' ? 'Prioridad' : 'Priority',
                      value: PRIORITY_COPY[priority][lang],
                      target: 3 as GuidedStep,
                    },
                  ].map((row) => {
                    const Icon = row.icon;
                    return (
                      <div
                        key={row.key}
                        className="flex min-w-0 items-start justify-between gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3"
                      >
                        <div className="flex min-w-0 items-start gap-2">
                          <Icon
                            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent-emerald)]"
                            aria-hidden="true"
                          />
                          <div className="min-w-0">
                            <p className="text-[11px] font-medium text-[var(--text-secondary)]">
                              {row.label}
                            </p>
                            <p className="mt-0.5 break-words text-xs font-semibold text-[var(--text-primary)]">
                              {row.value}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setStep(row.target)}
                          className="inline-flex min-h-[40px] shrink-0 items-center gap-1 rounded-lg px-2 text-[11px] font-semibold text-[var(--accent-emerald)] hover:bg-[var(--accent-emerald-soft)]/50"
                        >
                          <Pencil className="h-3 w-3" aria-hidden="true" />
                          <span>{lang === 'es' ? 'Editar' : 'Edit'}</span>
                        </button>
                      </div>
                    );
                  })}
                </div>

                {preview && (
                  <p className="mt-3 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                    {lang === 'es'
                      ? `Con deducciones de referencia, tu neto estimado es ${formatCurrency(netPerCycle, currency)} por pago. Podrás ajustarlo después.`
                      : `With reference deductions, your estimated net is ${formatCurrency(netPerCycle, currency)} per pay. You can adjust it later.`}
                  </p>
                )}
              </div>

              <div className="flex items-start gap-2.5 rounded-xl border border-[var(--accent-emerald)]/30 bg-[var(--accent-emerald-soft)]/40 p-3">
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-emerald)]"
                  aria-hidden="true"
                />
                <p className="text-[11px] leading-relaxed text-[var(--text-primary)]">
                  {lang === 'es'
                    ? 'Todo se guarda solo en este dispositivo. Al confirmar abrirás tu resumen, sin cargar datos bancarios.'
                    : 'Everything is stored only on this device. Confirming opens your overview, with no bank data involved.'}
                </p>
              </div>
            </div>
          )}

        </div>

        <footer className="shrink-0 border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-6 sm:py-5">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <button
              type="button"
              onClick={() => (step === 1 ? onClose() : setStep((step - 1) as GuidedStep))}
              className="fm-btn-secondary inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              <span>{step === 1 ? UI_COPY[lang].setup.exitButton : lang === 'es' ? 'Atrás' : 'Back'}</span>
            </button>

            {step < 4 ? (
              <button
                type="button"
                onClick={() => setStep((step + 1) as GuidedStep)}
                className="fm-btn-gradient inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-5 py-2 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)]"
              >
                <span>{lang === 'es' ? 'Continuar con el Tutor' : 'Continue with the Tutor'}</span>
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleConfirm}
                className="fm-btn-gradient inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-5 py-2 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)]"
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                <span>{lang === 'es' ? 'Confirmar y ver mi resumen' : 'Confirm and see my overview'}</span>
              </button>
            )}
          </div>
        </footer>
      </div>
    </div>
  ), document.body);
};
