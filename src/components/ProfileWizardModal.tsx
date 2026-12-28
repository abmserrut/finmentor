import React, {useEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {CheckCircle2, ChevronLeft, ChevronRight, SlidersHorizontal, X} from 'lucide-react';
import type {
  AnnualPaymentsCount,
  AppState,
  CountryPresetCode,
  CurrencyCode,
  LanguageCode,
  PayCycle,
  PayrollInputMode,
  ProfileMode,
  Transaction,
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
  type PayrollConfig,
  buildPayrollSettings,
  computePayrollBreakdown,
  getCountryPayrollPreset,
  getCountryPayrollUiCopy,
  getDefaultPayrollConfigForCountry,
  getEffectiveAnnualPayments,
  roundCents,
  sanitizePayrollConfig,
} from '../services/payrollService';
import {toLocalIsoDate} from '../services/dateService';
import {clearSetupDraft, readSetupDraft, saveSetupDraft, sanitizeAvatarDataUrl} from '../services/storageService';
import {ProfileAvatar, ProfileAvatarPicker} from './ProfileAvatar';
import {useDialog} from '../hooks/useDialog';

type WizardModeChoice = ProfileMode | 'custom_other';

interface ProfileWizardModalProps {
  isOpen: boolean;
  initialLanguage: LanguageCode;
  initialCountry: CountryPresetCode;
  onClose: () => void;
  onComplete: (newState: AppState) => void;
}

const MODE_ORDER: WizardModeChoice[] = [
  'salaried',
  'household',
  'freelancer',
  'student',
  'senior',
  'launchpad',
  'custom_other',
];

export const ProfileWizardModal: React.FC<ProfileWizardModalProps> = ({
  isOpen,
  initialLanguage,
  initialCountry,
  onClose,
  onComplete,
}) => {
  const lang = initialLanguage;
  const cycles = Object.keys(PAY_CYCLE_LABELS) as PayCycle[];

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [name, setName] = useState('');
  const [avatarDataUrl, setAvatarDataUrl] = useState<string | undefined>(undefined);
  const [countryCode, setCountryCode] = useState<CountryPresetCode>(initialCountry);
  const [currency, setCurrency] = useState<CurrencyCode>(
    getCountryPayrollPreset(initialCountry).defaultCurrency,
  );
  const [modeChoice, setModeChoice] = useState<WizardModeChoice>('salaried');
  const [customRole, setCustomRole] = useState('');
  const [householdSize, setHouseholdSize] = useState('1');
  const [age, setAge] = useState('30');

  // Step 2: Income / Payroll or Cash Reserve
  const [payCycle, setPayCycle] = useState<PayCycle>(
    getCountryPayrollPreset(initialCountry).defaultPayCycle,
  );
  const [inputMode, setInputMode] = useState<PayrollInputMode>('gross');
  const [salaryStr, setSalaryStr] = useState('');
  const [savingsStr, setSavingsStr] = useState('');
  const [taxReservePctStr, setTaxReservePctStr] = useState('15');
  const [showRatesEditor, setShowRatesEditor] = useState(false);
  const [payrollConfig, setPayrollConfig] = useState<PayrollConfig>(() =>
    getDefaultPayrollConfigForCountry(initialCountry),
  );

  // Step 3: Optional fixed monthly bills (including Hybrid Commute)
  const [housingStr, setHousingStr] = useState('');
  const [groceriesStr, setGroceriesStr] = useState('');
  const [transitStr, setTransitStr] = useState('');
  const [weekendFuelStr, setWeekendFuelStr] = useState('');
  const isRestoringDraftRef = useRef(false);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  useDialog({dialogRef, isOpen, onClose});

  useEffect(() => {
    if (!isOpen) return;
    isRestoringDraftRef.current = true;
    const draft = readSetupDraft('manual');
    const savedCountry = COUNTRY_PRESET_ORDER.includes(draft?.countryCode as CountryPresetCode)
      ? (draft?.countryCode as CountryPresetCode)
      : initialCountry;
    const initialPreset = getCountryPayrollPreset(savedCountry);
    const savedStep: 1 | 2 | 3 = draft?.step === 2 || draft?.step === 3 ? draft.step : 1;
    const savedMode = MODE_ORDER.includes(draft?.modeChoice as WizardModeChoice)
      ? (draft?.modeChoice as WizardModeChoice)
      : 'salaried';
    const savedCurrency = SUPPORTED_CURRENCIES.find((option) => option.code === draft?.currency)?.code
      ?? initialPreset.defaultCurrency;
    const savedPayCycle = cycles.includes(draft?.payCycle as PayCycle)
      ? (draft?.payCycle as PayCycle)
      : initialPreset.defaultPayCycle;
    const savedPayrollConfig = draft?.payrollConfig && typeof draft.payrollConfig === 'object'
      ? sanitizePayrollConfig(
          draft.payrollConfig as Partial<PayrollConfig>,
          initialPreset.region,
          savedCountry,
        )
      : getDefaultPayrollConfigForCountry(savedCountry);

    setStep(savedStep);
    setName(typeof draft?.name === 'string' ? draft.name : '');
    setAvatarDataUrl(sanitizeAvatarDataUrl(draft?.avatarDataUrl));
    setCountryCode(savedCountry);
    setCurrency(savedCurrency);
    setModeChoice(savedMode);
    setCustomRole(typeof draft?.customRole === 'string' ? draft.customRole : '');
    setHouseholdSize(typeof draft?.householdSize === 'string' ? draft.householdSize : '1');
    setAge(typeof draft?.age === 'string' ? draft.age : '30');
    setPayCycle(savedPayCycle);
    setInputMode(draft?.inputMode === 'net' ? 'net' : 'gross');
    setSalaryStr(typeof draft?.salaryStr === 'string' ? draft.salaryStr : '');
    setSavingsStr(typeof draft?.savingsStr === 'string' ? draft.savingsStr : '');
    setTaxReservePctStr(typeof draft?.taxReservePctStr === 'string' ? draft.taxReservePctStr : '15');
    setShowRatesEditor(Boolean(draft?.showRatesEditor));
    setPayrollConfig(savedPayrollConfig);
    setHousingStr(typeof draft?.housingStr === 'string' ? draft.housingStr : '');
    setGroceriesStr(typeof draft?.groceriesStr === 'string' ? draft.groceriesStr : '');
    setTransitStr(typeof draft?.transitStr === 'string' ? draft.transitStr : '');
    setWeekendFuelStr(typeof draft?.weekendFuelStr === 'string' ? draft.weekendFuelStr : '');
  }, [isOpen, initialCountry]);

  useEffect(() => {
    if (!isOpen) return;
    if (isRestoringDraftRef.current) {
      isRestoringDraftRef.current = false;
      return;
    }
    saveSetupDraft('manual', {
      step,
      name,
      avatarDataUrl,
      countryCode,
      currency,
      modeChoice,
      customRole,
      householdSize,
      age,
      payCycle,
      inputMode,
      salaryStr,
      savingsStr,
      taxReservePctStr,
      showRatesEditor,
      payrollConfig,
      housingStr,
      groceriesStr,
      transitStr,
      weekendFuelStr,
    });
  }, [
    isOpen,
    step,
    name,
    avatarDataUrl,
    countryCode,
    currency,
    modeChoice,
    customRole,
    householdSize,
    age,
    payCycle,
    inputMode,
    salaryStr,
    savingsStr,
    taxReservePctStr,
    showRatesEditor,
    payrollConfig,
    housingStr,
    groceriesStr,
    transitStr,
    weekendFuelStr,
  ]);

  if (!isOpen) return null;

  const preset = getCountryPayrollPreset(countryCode);
  const curr = currency;
  const annualPayments = getEffectiveAnnualPayments(payrollConfig);
  const isZeroIncome = modeChoice === 'launchpad';
  const isFreelancer = modeChoice === 'freelancer';
  const parsedAmount = Math.max(0, Number.parseFloat(salaryStr) || 0);
  const parsedSavings = Math.max(0, Number.parseFloat(savingsStr) || 0);
  const parsedTaxReserve = Math.max(0, Math.min(60, Number.parseFloat(taxReservePctStr) || 0));

  const payrollPreview = computePayrollBreakdown(parsedAmount, inputMode, payCycle, payrollConfig);
  const payrollCopy = getCountryPayrollUiCopy(
    countryCode,
    annualPayments,
    lang,
    formatCurrency(payrollPreview.annualTaxableBase, curr),
  );

  const monthlyAvailable = isZeroIncome
    ? 0
    : isFreelancer
      ? roundCents(
          parsedAmount *
            (payCycle === 'quincenal'
              ? 2
              : payCycle === 'biweekly'
                ? 26 / 12
                : payCycle === 'monthly_14'
                  ? 14 / 12
                  : 1),
        )
      : payrollPreview.netMonthly;

  const housingVal = Math.max(0, Number.parseFloat(housingStr) || 0);
  const groceriesVal = Math.max(0, Number.parseFloat(groceriesStr) || 0);
  const transitVal = Math.max(0, Number.parseFloat(transitStr) || 0);
  const fuelVal = Math.max(0, Number.parseFloat(weekendFuelStr) || 0);
  const starterTotal = roundCents(housingVal + groceriesVal + transitVal + fuelVal);
  const estimatedRemaining = roundCents(monthlyAvailable - starterTotal);
  const estimatedRunwayWeeks =
    starterTotal > 0 ? parsedSavings / (starterTotal / 4.33) : parsedSavings > 0 ? 12 : 0;

  const handleCountryChange = (nextCountry: CountryPresetCode) => {
    const nextPreset = getCountryPayrollPreset(nextCountry);
    setCountryCode(nextCountry);
    if (!nextPreset.allowCustomCurrency) {
      setCurrency(nextPreset.defaultCurrency);
    }
    setPayCycle(nextPreset.defaultPayCycle);
    setPayrollConfig(getDefaultPayrollConfigForCountry(nextCountry));
  };

  const handleAnnualPaymentsChange = (nextCount: AnnualPaymentsCount) => {
    setPayrollConfig((prev) => ({
      ...prev,
      annualPaymentsCount: nextCount,
      includeThirteenthMonth: nextCount === 13,
    }));
    if (countryCode === 'ES') {
      setPayCycle(nextCount === 14 ? 'monthly_14' : 'monthly_12');
    }
  };

  const handleFinish = () => {
    const resolvedMode: ProfileMode = modeChoice === 'custom_other' ? 'salaried' : modeChoice;
    const trimmedName = name.trim();
    const finalName =
      trimmedName || (lang === 'es' ? 'Mi perfil personal' : 'My personal profile');
    const defaultRole =
      modeChoice === 'custom_other'
        ? customRole.trim() ||
          (lang === 'es' ? 'Perfil personalizado' : 'Custom profile')
        : `${PROFILE_MODE_LABELS[resolvedMode][lang].title} · ${preset.shortLabel[lang]}`;

    const today = toLocalIsoDate();
    const stamp = Date.now();
    const transactions: Transaction[] = [];

    if (housingVal > 0) {
      transactions.push({
        id: `wiz_housing_${stamp}`,
        date: today,
        description: lang === 'es' ? 'Vivienda y servicios base' : 'Base housing & utilities',
        amount: roundCents(housingVal),
        type: 'expense',
        category: 'housing_utilities',
        wallet: 'personal',
        isRecurring: true,
      });
    }
    if (groceriesVal > 0) {
      transactions.push({
        id: `wiz_grocery_${stamp}`,
        date: today,
        description: lang === 'es' ? 'Supermercado / canasta básica' : 'Essential groceries',
        amount: roundCents(groceriesVal),
        type: 'expense',
        category: 'essentials_grocery',
        wallet: 'personal',
      });
    }
    if (transitVal > 0) {
      transactions.push({
        id: `wiz_transit_${stamp}`,
        date: today,
        description: lang === 'es' ? 'Transporte diario (Metro / bus)' : 'Daily transit (Metro / bus)',
        amount: roundCents(transitVal),
        type: 'expense',
        category: 'commute_essential',
        wallet: 'personal',
      });
    }
    if (fuelVal > 0) {
      transactions.push({
        id: `wiz_fuel_${stamp}`,
        date: today,
        description: lang === 'es' ? 'Gasolina ocasional / fin de semana' : 'Occasional / weekend fuel',
        amount: roundCents(fuelVal),
        type: 'expense',
        category: 'commute_essential',
        wallet: 'personal',
      });
    }

    const usesPayroll = !isZeroIncome && !isFreelancer && parsedAmount > 0;
    const builtPayroll = usesPayroll
      ? buildPayrollSettings(parsedAmount, inputMode, payCycle, {
          ...payrollConfig,
          countryCode,
          annualPaymentsCount: annualPayments,
          includeThirteenthMonth: annualPayments === 13,
        }).settings
      : undefined;

    const finalIncomePerCycle = isZeroIncome
      ? 0
      : isFreelancer
        ? roundCents(parsedAmount)
        : builtPayroll
          ? builtPayroll.netPerCycle
          : 0;

    const newState: AppState = {
      schemaVersion: 3,
      hasEnteredWorkspace: true,
      activePersonaId: 'custom',
      profile: {
        id: `custom_${stamp}`,
        name: finalName,
        ...(avatarDataUrl ? {avatarDataUrl} : {}),
        roleLabel: defaultRole,
        language: lang,
        mode: resolvedMode,
        region: preset.region,
        countryCode,
        currency: curr,
        payCycle,
        householdSize: Math.max(1, Math.min(12, Number.parseInt(householdSize, 10) || 1)),
        age: Math.max(15, Math.min(100, Number.parseInt(age, 10) || 30)),
        incomePerCycle: finalIncomePerCycle,
        ...(builtPayroll ? {payroll: builtPayroll} : {}),
        liquidSavings: roundCents(parsedSavings),
        businessTaxReserveRate: isFreelancer ? parsedTaxReserve : 0,
        gigInputs: {
          grossMonthly: isFreelancer ? monthlyAvailable : 0,
          fuelMonthly: 0,
          maintenanceMonthly: 0,
          platformFeePct: 20,
        },
        privacySettings: {localOnly: false, aiEnabled: true},
        showFloatingTutor: true,
        tourCompleted: false,
      },
      transactions,
      debts: [],
      subscriptions: [],
      challengeProgress: {},
      challengeChecklists: {},
      completedMicroMissions: [],
      lastUpdatedIso: new Date().toISOString(),
    };

    clearSetupDraft('manual');
    onComplete(newState);
  };

  const stepTitles = {
    1: lang === 'es' ? 'Cuéntanos sobre tu situación' : 'Tell us about your situation',
    2: isZeroIncome
      ? lang === 'es'
        ? 'Tu reserva disponible hoy'
        : 'Your available cash today'
      : lang === 'es'
        ? 'Tu ingreso base y deducciones'
        : 'Your base income & deductions',
    3: lang === 'es' ? 'Tus primeros gastos fijos (opcional)' : 'Your main fixed bills (optional)',
  };

  return createPortal((
    <div
      ref={dialogRef}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="wizard-modal-title"
    >
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto overscroll-contain rounded-t-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 pb-safe shadow-2xl sm:rounded-2xl sm:p-6">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-medium text-[var(--accent-emerald)]">
              {lang === 'es' ? `Paso ${step} de 3 · Crear mi perfil` : `Step ${step} of 3 · Create my profile`}
            </p>
            <h2 id="wizard-modal-title" className="mt-0.5 font-display text-lg font-bold sm:text-xl">
              {stepTitles[step]}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={UI_COPY[lang].setup.exit}
            className="inline-flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-lg border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Step Indicator */}
        <div className="mt-3 flex gap-2" aria-hidden="true">
          {[1, 2, 3].map((idx) => (
            <div
              key={idx}
              className={`h-1.5 flex-1 rounded-full transition-colors ${
                idx <= step ? 'bg-[var(--accent-emerald)]' : 'bg-[var(--bg-subtle)]'
              }`}
            />
          ))}
        </div>

        <p className="mt-3 text-[11px] leading-relaxed text-[var(--text-muted)]">
          {UI_COPY[lang].setup.savedNote}
        </p>

        {/* STEP 1: Profile Mode & Basics */}
        {step === 1 && (
          <div className="mt-5 space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="wiz-name" className="block text-xs font-medium text-[var(--text-secondary)]">
                  {lang === 'es' ? '¿Cómo te llamamos? (opcional)' : 'What should we call you? (optional)'}
                </label>
                <input
                  id="wiz-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={lang === 'es' ? 'Ej. Laura o Mi hogar' : 'e.g. Alex or Our household'}
                  className="mt-1 min-h-[42px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-sm"
                />
              </div>
              <div>
                <label htmlFor="wiz-region" className="block text-xs font-medium text-[var(--text-secondary)]">
                  {lang === 'es' ? 'País y moneda' : 'Country & currency'}
                </label>
                <select
                  id="wiz-region"
                  value={countryCode}
                  onChange={(e) => handleCountryChange(e.target.value as CountryPresetCode)}
                  className="mt-1 min-h-[42px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-xs font-medium"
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
            </div>

            {preset.allowCustomCurrency && (
              <div className="grid grid-cols-1 gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="wiz-custom-currency" className="block text-xs font-medium text-[var(--text-secondary)]">
                    {lang === 'es' ? 'Elige tu moneda' : 'Choose your currency'}
                  </label>
                  <select
                    id="wiz-custom-currency"
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                    className="mt-1 min-h-[40px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 text-xs font-medium"
                  >
                    {SUPPORTED_CURRENCIES.map((opt) => (
                      <option key={opt.code} value={opt.code}>
                        {opt.label[lang]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="wiz-custom-annual" className="block text-xs font-medium text-[var(--text-secondary)]">
                    {lang === 'es' ? 'Pagas al año' : 'Annual payments'}
                  </label>
                  <select
                    id="wiz-custom-annual"
                    value={annualPayments}
                    onChange={(e) =>
                      handleAnnualPaymentsChange(Number(e.target.value) as AnnualPaymentsCount)
                    }
                    className="mt-1 min-h-[40px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 text-xs font-medium"
                  >
                    <option value={12}>{lang === 'es' ? '12 pagas al año' : '12 payments/year'}</option>
                    <option value={13}>{lang === 'es' ? '13 pagas al año' : '13 payments/year'}</option>
                    <option value={14}>{lang === 'es' ? '14 pagas al año' : '14 payments/year'}</option>
                  </select>
                </div>
              </div>
            )}

            <ProfileAvatarPicker
              inputId="wiz-avatar"
              name={name}
              avatarDataUrl={avatarDataUrl}
              lang={lang}
              onChange={setAvatarDataUrl}
            />

            <div>
              <p className="text-xs font-medium text-[var(--text-secondary)]">
                {lang === 'es' ? 'Elige la opción que mejor se parezca a ti' : 'Pick the option that best matches you'}
              </p>
              <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {MODE_ORDER.map((choice) => {
                  const selected = modeChoice === choice;
                  const title =
                    choice === 'custom_other'
                      ? lang === 'es'
                        ? 'Otro / Personalizado'
                        : 'Other / Custom'
                      : PROFILE_MODE_LABELS[choice][lang].title;
                  const subtitle =
                    choice === 'custom_other'
                      ? lang === 'es'
                        ? 'Define tu propia situación en tus palabras'
                        : 'Describe your situation in your own words'
                      : PROFILE_MODE_LABELS[choice][lang].subtitle;
                  return (
                    <button
                      key={choice}
                      type="button"
                      onClick={() => setModeChoice(choice)}
                      aria-pressed={selected}
                      className={`rounded-xl border p-3 text-left transition-colors ${
                        selected
                          ? 'border-[var(--accent-emerald)] bg-[var(--accent-emerald-soft)]/55'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--accent-emerald)]/60'
                      }`}
                    >
                      <p className="text-xs font-semibold text-[var(--text-primary)]">{title}</p>
                      <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">{subtitle}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {modeChoice === 'custom_other' && (
              <div>
                <label htmlFor="wiz-custom-role" className="block text-xs font-medium text-[var(--text-secondary)]">
                  {lang === 'es' ? '¿Cómo describirías tu perfil?' : 'How would you describe your profile?'}
                </label>
                <input
                  id="wiz-custom-role"
                  type="text"
                  value={customRole}
                  onChange={(e) => setCustomRole(e.target.value)}
                  placeholder={
                    lang === 'es'
                      ? 'Ej. Medio tiempo + emprendimiento de fin de semana'
                      : 'e.g. Part-time job + weekend side business'
                  }
                  className="mt-1 min-h-[42px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-sm"
                />
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="wiz-household" className="block text-xs font-medium text-[var(--text-secondary)]">
                  {lang === 'es' ? 'Personas en casa' : 'People in household'}
                </label>
                <input
                  id="wiz-household"
                  type="number"
                  min="1"
                  max="12"
                  value={householdSize}
                  onChange={(e) => setHouseholdSize(e.target.value)}
                  className="mt-1 min-h-[42px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 font-mono text-sm tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="wiz-age" className="block text-xs font-medium text-[var(--text-secondary)]">
                  {lang === 'es' ? 'Tu edad (opcional)' : 'Your age (optional)'}
                </label>
                <input
                  id="wiz-age"
                  type="number"
                  min="15"
                  max="100"
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  className="mt-1 min-h-[42px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 font-mono text-sm tabular-nums"
                />
              </div>
            </div>
          </div>
        )}

        {/* STEP 2: Income & Deductions OR Zero-Income Reserve */}
        {step === 2 && (
          <div className="mt-5 space-y-4">
            {isZeroIncome ? (
              <div className="space-y-4">
                <p className="rounded-xl border border-[var(--accent-emerald)]/30 bg-[var(--accent-emerald-soft)]/50 p-4 text-xs leading-relaxed text-[var(--text-primary)]">
                  {lang === 'es'
                    ? 'Empezar sin ingresos fijos no tiene nada de malo. Aquí nos enfocaremos en cuidar el efectivo que tienes hoy, calcular cuántas semanas te cubre y mostrarte recursos gratuitos para arrancar. Cuando recibas un ingreso, podrás agregarlo en cualquier momento.'
                    : 'Starting without steady income is completely okay. We will focus on stretching the cash you have today, counting how many weeks it covers, and sharing free resources. Whenever income arrives, you can add it anytime.'}
                </p>
                <div>
                  <label htmlFor="wiz-savings" className="block text-xs font-medium text-[var(--text-secondary)]">
                    {lang === 'es'
                      ? `Efectivo o reserva disponible hoy (${curr})`
                      : `Cash or buffer available today (${curr})`}
                  </label>
                  <input
                    id="wiz-savings"
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="10"
                    value={savingsStr}
                    onChange={(e) => setSavingsStr(e.target.value)}
                    placeholder="0.00"
                    className="mt-1 min-h-[44px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 font-mono text-sm font-semibold tabular-nums"
                  />
                </div>
              </div>
            ) : isFreelancer ? (
              <div className="space-y-4">
                <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                  {lang === 'es'
                    ? 'Como independiente o dueño de negocio, te ayudamos a separar tus ingresos de un apartado para impuestos y tus gastos de trabajo.'
                    : 'As a freelancer or small-business owner, we help keep your personal money separate from taxes and work expenses.'}
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="wiz-cycle" className="block text-xs font-medium text-[var(--text-secondary)]">
                      {lang === 'es' ? 'Frecuencia aproximada de cobro' : 'Typical pay frequency'}
                    </label>
                    <select
                      id="wiz-cycle"
                      value={payCycle}
                      onChange={(e) => setPayCycle(e.target.value as PayCycle)}
                      className="mt-1 min-h-[42px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-xs font-medium"
                    >
                      {cycles.map((c) => (
                        <option key={c} value={c}>
                          {PAY_CYCLE_LABELS[c][lang]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="wiz-salary" className="block text-xs font-medium text-[var(--text-secondary)]">
                      {lang === 'es' ? `Ingreso estimado por pago (${curr})` : `Estimated income per pay (${curr})`}
                    </label>
                    <input
                      id="wiz-salary"
                      type="number"
                      inputMode="decimal"
                      min="0"
                      step="0.01"
                      value={salaryStr}
                      onChange={(e) => setSalaryStr(e.target.value)}
                      placeholder="0.00"
                      className="mt-1 min-h-[42px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 font-mono text-sm tabular-nums"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="wiz-tax-res" className="block text-xs font-medium text-[var(--text-secondary)]">
                      {lang === 'es' ? 'Apartado sugerido para impuestos (%)' : 'Suggested tax reserve (%)'}
                    </label>
                    <input
                      id="wiz-tax-res"
                      type="number"
                      inputMode="decimal"
                      min="0"
                      max="60"
                      value={taxReservePctStr}
                      onChange={(e) => setTaxReservePctStr(e.target.value)}
                      className="mt-1 min-h-[42px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 font-mono text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label htmlFor="wiz-savings" className="block text-xs font-medium text-[var(--text-secondary)]">
                      {lang === 'es' ? `Ahorro disponible hoy (${curr})` : `Savings available today (${curr})`}
                    </label>
                    <input
                      id="wiz-savings"
                      type="number"
                      inputMode="decimal"
                      min="0"
                      step="10"
                      value={savingsStr}
                      onChange={(e) => setSavingsStr(e.target.value)}
                      placeholder="0.00"
                      className="mt-1 min-h-[42px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 font-mono text-sm tabular-nums"
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div
                  role="group"
                  aria-label={lang === 'es' ? 'Tipo de monto salarial' : 'Salary entry type'}
                  className="grid grid-cols-2 gap-1 rounded-xl bg-[var(--bg-subtle)] p-1"
                >
                  <button
                    type="button"
                    onClick={() => setInputMode('gross')}
                    aria-pressed={inputMode === 'gross'}
                    className={`min-h-[38px] rounded-lg px-2 text-xs font-semibold transition-colors ${
                      inputMode === 'gross'
                        ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {lang === 'es' ? 'Salario bruto (antes de descuentos)' : 'Gross pay (before taxes)'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setInputMode('net')}
                    aria-pressed={inputMode === 'net'}
                    className={`min-h-[38px] rounded-lg px-2 text-xs font-semibold transition-colors ${
                      inputMode === 'net'
                        ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {lang === 'es' ? 'Salario neto (lo que recibes)' : 'Net pay (take-home)'}
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="wiz-cycle" className="block text-xs font-medium text-[var(--text-secondary)]">
                      {lang === 'es' ? '¿Cada cuánto cobras?' : 'How often are you paid?'}
                    </label>
                    <select
                      id="wiz-cycle"
                      value={payCycle}
                      onChange={(e) => setPayCycle(e.target.value as PayCycle)}
                      className="mt-1 min-h-[42px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-xs font-medium"
                    >
                      {cycles.map((c) => (
                        <option key={c} value={c}>
                          {PAY_CYCLE_LABELS[c][lang]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="wiz-salary" className="block text-xs font-medium text-[var(--text-secondary)]">
                      {inputMode === 'gross'
                        ? lang === 'es'
                          ? `Salario bruto por pago (${curr})`
                          : `Gross pay per cycle (${curr})`
                        : lang === 'es'
                          ? `Salario neto por pago (${curr})`
                          : `Take-home pay per cycle (${curr})`}
                    </label>
                    <input
                      id="wiz-salary"
                      type="number"
                      inputMode="decimal"
                      min="0"
                      step="0.01"
                      value={salaryStr}
                      onChange={(e) => setSalaryStr(e.target.value)}
                      placeholder="0.00"
                      className="mt-1 min-h-[42px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 font-mono text-sm font-semibold tabular-nums"
                    />
                  </div>
                </div>

                <div className="rounded-xl border border-[var(--accent-emerald)]/30 bg-[var(--accent-emerald-soft)]/45 p-3.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-[var(--text-primary)]">
                      {lang === 'es'
                        ? 'Disponible estimado después de deducciones'
                        : 'Estimated take-home after deductions'}
                    </span>
                    <span className="font-mono text-base font-bold tabular-nums text-[var(--accent-emerald)]">
                      {formatCurrency(payrollPreview.netMonthly, curr)}
                      {lang === 'es' ? '/mes' : '/mo'}
                    </span>
                  </div>
                  {parsedAmount > 0 && (
                    <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
                      {lang === 'es'
                        ? `Bruto: ${formatCurrency(payrollPreview.grossMonthly, curr)}/mes · Deducciones estimadas: -${formatCurrency(payrollPreview.totalDeductionsMonthly, curr)}/mes · Por pago recibes aprox. ${formatCurrency(payrollPreview.netPerCycle, curr)}.`
                        : `Gross: ${formatCurrency(payrollPreview.grossMonthly, curr)}/mo · Estimated deductions: -${formatCurrency(payrollPreview.totalDeductionsMonthly, curr)}/mo · Approx. ${formatCurrency(payrollPreview.netPerCycle, curr)} per pay.`}
                    </p>
                  )}
                  <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                    {payrollCopy.disclaimer} {payrollCopy.annualBaseNote}
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowRatesEditor((s) => !s)}
                    className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--accent-emerald)] hover:underline"
                  >
                    <SlidersHorizontal className="h-3 w-3" aria-hidden="true" />
                    <span>
                      {showRatesEditor
                        ? lang === 'es'
                          ? 'Ocultar ajuste de tasas'
                          : 'Hide rate settings'
                        : lang === 'es'
                          ? 'Ajustar porcentajes y pagas anuales'
                          : 'Adjust deduction rates & annual pay'}
                    </span>
                  </button>

                  {showRatesEditor && (
                    <div className="mt-3 space-y-2.5 border-t border-[var(--border-hairline)] pt-3">
                      <div
                        className={`grid grid-cols-1 gap-2.5 ${payrollCopy.secondaryDeduction ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}
                      >
                        <div>
                          <label htmlFor="wiz-ss" className="block text-[11px] text-[var(--text-secondary)]">
                            {payrollCopy.primaryDeduction} (%)
                          </label>
                          <input
                            id="wiz-ss"
                            type="number"
                            inputMode="decimal"
                            min="0"
                            max="100"
                            step="0.01"
                            value={payrollConfig.socialSecurityPct}
                            onChange={(e) =>
                              setPayrollConfig((prev) => ({
                                ...prev,
                                socialSecurityPct: Math.max(0, Math.min(100, Number(e.target.value) || 0)),
                              }))
                            }
                            className="mt-1 min-h-[36px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 font-mono text-xs tabular-nums"
                          />
                        </div>
                        {payrollCopy.secondaryDeduction && (
                          <div>
                            <label htmlFor="wiz-se" className="block text-[11px] text-[var(--text-secondary)]">
                              {payrollCopy.secondaryDeduction} (%)
                            </label>
                            <input
                              id="wiz-se"
                              type="number"
                              inputMode="decimal"
                              min="0"
                              max="100"
                              step="0.01"
                              value={payrollConfig.educationalInsurancePct}
                              onChange={(e) =>
                                setPayrollConfig((prev) => ({
                                  ...prev,
                                  educationalInsurancePct: Math.max(
                                    0,
                                    Math.min(100, Number(e.target.value) || 0),
                                  ),
                                }))
                              }
                              className="mt-1 min-h-[36px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 font-mono text-xs tabular-nums"
                            />
                          </div>
                        )}
                        {!(preset.supportsProgressivePanamaIsr && payrollConfig.useProgressivePanamaIsr) && (
                          <div>
                            <label htmlFor="wiz-tax" className="block text-[11px] text-[var(--text-secondary)]">
                              {payrollCopy.incomeTax} (%)
                            </label>
                            <input
                              id="wiz-tax"
                              type="number"
                              inputMode="decimal"
                              min="0"
                              max="100"
                              step="0.1"
                              value={payrollConfig.flatIncomeTaxPct}
                              onChange={(e) =>
                                setPayrollConfig((prev) => ({
                                  ...prev,
                                  flatIncomeTaxPct: Math.max(
                                    0,
                                    Math.min(100, Number(e.target.value) || 0),
                                  ),
                                }))
                              }
                              className="mt-1 min-h-[36px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 font-mono text-xs tabular-nums"
                            />
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {payrollCopy.annualPaymentsOptions.map((opt) => {
                          const active = annualPayments === opt.count;
                          return (
                            <button
                              key={opt.count}
                              type="button"
                              onClick={() => handleAnnualPaymentsChange(opt.count)}
                              aria-pressed={active}
                              className={`min-h-[32px] rounded-lg border px-2.5 text-[11px] transition-colors ${
                                active
                                  ? 'border-[var(--accent-emerald)] bg-[var(--bg-surface)] font-semibold text-[var(--accent-emerald)]'
                                  : 'border-[var(--border-hairline)] bg-[var(--bg-surface)]/70 text-[var(--text-secondary)]'
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                <div>
                  <label htmlFor="wiz-savings" className="block text-xs font-medium text-[var(--text-secondary)]">
                    {lang === 'es'
                      ? `Ahorro o efectivo disponible hoy (${curr}, opcional)`
                      : `Savings or cash available today (${curr}, optional)`}
                  </label>
                  <input
                    id="wiz-savings"
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="10"
                    value={savingsStr}
                    onChange={(e) => setSavingsStr(e.target.value)}
                    placeholder="0.00"
                    className="mt-1 min-h-[42px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 font-mono text-sm tabular-nums"
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {/* STEP 3: Optional Fixed Monthly Bills */}
        {step === 3 && (
          <div className="mt-5 space-y-4">
            <div className="flex min-w-0 items-center gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3">
              <ProfileAvatar
                name={name.trim() || (lang === 'es' ? 'Mi perfil personal' : 'My personal profile')}
                avatarDataUrl={avatarDataUrl}
                size="md"
                alt={name.trim() || (lang === 'es' ? 'Mi perfil personal' : 'My personal profile')}
              />
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
                  {name.trim() || (lang === 'es' ? 'Mi perfil personal' : 'My personal profile')}
                </p>
                <p className="truncate text-[11px] text-[var(--text-secondary)]">
                  {modeChoice === 'custom_other'
                    ? customRole.trim() ||
                      (lang === 'es' ? 'Perfil personalizado' : 'Custom profile')
                    : PROFILE_MODE_LABELS[modeChoice][lang].title}
                </p>
              </div>
            </div>

            <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
              {lang === 'es'
                ? 'Agrega montos aproximados al mes para empezar con tu presupuesto armado. Si prefieres cargar un archivo de Excel o registrarlos después, deja los campos vacíos.'
                : 'Enter rough monthly amounts to prefill your budget. Leave any field blank if you prefer to upload an Excel file or add bills later.'}
            </p>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="wiz-housing" className="block text-xs font-medium text-[var(--text-secondary)]">
                  {lang === 'es' ? `Vivienda y servicios (${curr}/mes)` : `Housing & utilities (${curr}/mo)`}
                </label>
                <input
                  id="wiz-housing"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="1"
                  value={housingStr}
                  onChange={(e) => setHousingStr(e.target.value)}
                  placeholder="0.00"
                  className="mt-1 min-h-[42px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 font-mono text-sm tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="wiz-grocery" className="block text-xs font-medium text-[var(--text-secondary)]">
                  {lang === 'es' ? `Supermercado / canasta básica (${curr}/mes)` : `Groceries (${curr}/mo)`}
                </label>
                <input
                  id="wiz-grocery"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="1"
                  value={groceriesStr}
                  onChange={(e) => setGroceriesStr(e.target.value)}
                  placeholder="0.00"
                  className="mt-1 min-h-[42px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 font-mono text-sm tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="wiz-transit" className="block text-xs font-medium text-[var(--text-secondary)]">
                  {lang === 'es' ? `Metro / bus diario (${curr}/mes)` : `Daily transit pass (${curr}/mo)`}
                </label>
                <input
                  id="wiz-transit"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="1"
                  value={transitStr}
                  onChange={(e) => setTransitStr(e.target.value)}
                  placeholder="0.00"
                  className="mt-1 min-h-[42px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 font-mono text-sm tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="wiz-fuel" className="block text-xs font-medium text-[var(--text-secondary)]">
                  {lang === 'es' ? `Gasolina ocasional / finde (${curr}/mes)` : `Occasional / weekend fuel (${curr}/mo)`}
                </label>
                <input
                  id="wiz-fuel"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="1"
                  value={weekendFuelStr}
                  onChange={(e) => setWeekendFuelStr(e.target.value)}
                  placeholder="0.00"
                  className="mt-1 min-h-[42px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 font-mono text-sm tabular-nums"
                />
              </div>
            </div>

            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 text-xs">
              {isZeroIncome ? (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[var(--text-secondary)]">
                    {lang === 'es' ? 'Semanas estimadas de respaldo' : 'Estimated weeks of cushion'}
                  </span>
                  <span className="font-mono text-base font-bold tabular-nums text-[var(--accent-emerald)]">
                    {starterTotal > 0
                      ? `${estimatedRunwayWeeks.toFixed(1)} ${lang === 'es' ? 'semanas' : 'weeks'}`
                      : formatCurrency(parsedSavings, curr)}
                  </span>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <div className="flex justify-between">
                    <span className="text-[var(--text-secondary)]">
                      {lang === 'es' ? 'Neto disponible al mes' : 'Monthly available pay'}
                    </span>
                    <span className="font-mono font-semibold tabular-nums">
                      {formatCurrency(monthlyAvailable, curr)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--text-secondary)]">
                      {lang === 'es' ? 'Gastos básicos iniciales' : 'Starter essential bills'}
                    </span>
                    <span className="font-mono tabular-nums">
                      -{formatCurrency(starterTotal, curr)}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-[var(--border-hairline)] pt-2 font-semibold">
                    <span>
                      {lang === 'es'
                        ? 'Libre para salud, ocio, deudas y ahorro'
                        : 'Left for health, fun, debt & savings'}
                    </span>
                    <span
                      className={`font-mono tabular-nums ${
                        estimatedRemaining >= 0
                          ? 'text-[var(--accent-emerald)]'
                          : 'text-[var(--accent-terracotta)]'
                      }`}
                    >
                      {formatCurrency(estimatedRemaining, curr)}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Footer Controls */}
        <div className="mt-6 flex items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-4">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
              className="inline-flex min-h-[42px] items-center gap-1 rounded-xl border border-[var(--border-hairline)] px-3.5 py-2 text-xs font-medium hover:bg-[var(--bg-subtle)]"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              <span>{lang === 'es' ? 'Anterior' : 'Back'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] rounded-xl px-3 py-2 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              {UI_COPY[lang].setup.exitButton}
            </button>
          )}

          {step < 3 ? (
            <button
              type="button"
              disabled={step === 2 && !isZeroIncome && !isFreelancer && !payrollPreview.isReachable}
              onClick={() => setStep((s) => (s === 1 ? 2 : 3))}
              className="fm-btn-gradient inline-flex min-h-[42px] items-center gap-1 rounded-xl px-5 py-2 text-xs font-semibold disabled:opacity-50"
            >
              <span>{lang === 'es' ? 'Siguiente' : 'Next'}</span>
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleFinish}
              className="fm-btn-gradient inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-5 py-2 text-xs font-semibold"
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>{lang === 'es' ? 'Crear mi perfil' : 'Create my profile'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  ), document.body);
};
