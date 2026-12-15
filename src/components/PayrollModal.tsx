import React, {useEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {AlertTriangle, Calculator, Plus, RotateCcw, Trash2, X} from 'lucide-react';
import type {
  AnnualPaymentsCount,
  CountryPresetCode,
  CurrencyCode,
  PayCycle,
  PayrollExtraDeduction,
  PayrollInputMode,
  PayrollSettings,
  UserProfile,
} from '../types/finance';
import {PAY_CYCLE_LABELS, formatCurrency} from '../services/i18nService';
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
  getProfileCountryCode,
} from '../services/payrollService';
import {useDialog} from '../hooks/useDialog';

export interface PayrollModalSavePayload {
  countryCode: CountryPresetCode;
  currency: CurrencyCode;
  payCycle: PayCycle;
  payroll: PayrollSettings;
}

interface PayrollModalProps {
  isOpen: boolean;
  profile: UserProfile;
  onClose: () => void;
  onSave: (update: PayrollModalSavePayload) => void;
}

export const PayrollModal: React.FC<PayrollModalProps> = ({
  isOpen,
  profile,
  onClose,
  onSave,
}) => {
  const lang = profile.language;
  const cycles = Object.keys(PAY_CYCLE_LABELS) as PayCycle[];

  const [countryCode, setCountryCode] = useState<CountryPresetCode>(() =>
    getProfileCountryCode(profile),
  );
  const [currency, setCurrency] = useState<CurrencyCode>(profile.currency);
  const [payCycle, setPayCycle] = useState<PayCycle>(profile.payCycle);
  const [inputMode, setInputMode] = useState<PayrollInputMode>('gross');
  const [amountStr, setAmountStr] = useState<string>('');
  const [config, setConfig] = useState<PayrollConfig>(() =>
    getDefaultPayrollConfigForCountry(getProfileCountryCode(profile)),
  );
  const [presetHint, setPresetHint] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  useDialog({dialogRef, isOpen, onClose});

  useEffect(() => {
    if (!isOpen) return;
    const activeCountry = getProfileCountryCode(profile);
    const saved = profile.payroll;
    setCountryCode(activeCountry);
    setCurrency(profile.currency);
    setPayCycle(profile.payCycle);
    setPresetHint(null);

    if (saved) {
      const savedCountry = saved.countryCode ?? activeCountry;
      setInputMode(saved.inputMode);
      const val = saved.inputMode === 'gross' ? saved.grossPerCycle : saved.netPerCycle;
      setAmountStr(val > 0 ? String(val) : '0');
      const preset = getCountryPayrollPreset(activeCountry);
      const annual = getEffectiveAnnualPayments(saved);
      setConfig({
        countryCode: activeCountry,
        annualPaymentsCount: annual,
        includeThirteenthMonth: annual === 13,
        socialSecurityPct: saved.socialSecurityPct,
        thirteenthSocialSecurityPct: preset.supportsProgressivePanamaIsr
          ? saved.thirteenthSocialSecurityPct
          : 0,
        educationalInsurancePct: saved.educationalInsurancePct,
        useProgressivePanamaIsr: preset.supportsProgressivePanamaIsr
          ? saved.useProgressivePanamaIsr
          : false,
        flatIncomeTaxPct:
          !preset.supportsProgressivePanamaIsr && saved.useProgressivePanamaIsr && saved.flatIncomeTaxPct === 0
            ? preset.defaults.flatIncomeTaxPct
            : saved.flatIncomeTaxPct,
        extraDeductions: saved.extraDeductions.map((d) => ({...d})),
      });
      if (savedCountry !== activeCountry) {
        setPresetHint(
          lang === 'es'
            ? `Conservamos tus porcentajes anteriores. Pulsa «Restablecer tasas referenciales» si quieres cargar la plantilla base de ${preset.countryLabel.es}.`
            : `We kept your previous rates. Tap "Reset reference rates" if you want to load the starter template for ${preset.countryLabel.en}.`,
        );
      }
    } else {
      const defaults = getDefaultPayrollConfigForCountry(activeCountry);
      setInputMode('net');
      setAmountStr(profile.incomePerCycle > 0 ? String(profile.incomePerCycle) : '');
      setConfig(defaults);
    }
  }, [isOpen, profile, lang]);

  if (!isOpen) return null;

  const preset = getCountryPayrollPreset(countryCode);
  const isPanama = preset.supportsProgressivePanamaIsr;
  const annualPayments = getEffectiveAnnualPayments(config);
  const numericAmount = Math.max(0, Number.parseFloat(amountStr) || 0);
  const breakdown = computePayrollBreakdown(numericAmount, inputMode, payCycle, config);
  const displayNetPerCycle =
    inputMode === 'net' && breakdown.isReachable
      ? Math.round((numericAmount + Number.EPSILON) * 100) / 100
      : breakdown.netPerCycle;
  const uiCopy = getCountryPayrollUiCopy(
    countryCode,
    annualPayments,
    lang,
    formatCurrency(breakdown.annualTaxableBase, currency),
  );

  const handleCountryChange = (nextCountry: CountryPresetCode) => {
    const nextPreset = getCountryPayrollPreset(nextCountry);
    setCountryCode(nextCountry);
    if (!nextPreset.allowCustomCurrency) {
      setCurrency(nextPreset.defaultCurrency);
      setPayCycle(nextPreset.defaultPayCycle);
    }
    const nextDefaults = getDefaultPayrollConfigForCountry(nextCountry);
    setConfig((prev) => ({
      ...nextDefaults,
      // Always preserve the user's own personal extra deductions
      extraDeductions: prev.extraDeductions,
    }));
    setPresetHint(null);
  };

  const handleAnnualPaymentsChange = (nextCount: AnnualPaymentsCount) => {
    setConfig((prev) => ({
      ...prev,
      annualPaymentsCount: nextCount,
      includeThirteenthMonth: nextCount === 13,
    }));
    if (countryCode === 'ES') {
      setPayCycle(nextCount === 14 ? 'monthly_14' : 'monthly_12');
    }
  };

  const handleModeSwitch = (nextMode: PayrollInputMode) => {
    if (nextMode === inputMode) return;
    if (nextMode === 'net') {
      setAmountStr(breakdown.netPerCycle > 0 ? String(breakdown.netPerCycle) : '0');
    } else {
      setAmountStr(breakdown.grossPerCycle > 0 ? String(breakdown.grossPerCycle) : '0');
    }
    setInputMode(nextMode);
  };

  const handleResetDefaults = () => {
    const defaults = getDefaultPayrollConfigForCountry(countryCode);
    setConfig((prev) => ({...defaults, extraDeductions: prev.extraDeductions}));
    setPresetHint(null);
  };

  const handleAddExtra = () => {
    const next: PayrollExtraDeduction = {
      id: `ded_${Date.now()}_${config.extraDeductions.length + 1}`,
      label: '',
      type: 'fixed',
      value: 0,
    };
    setConfig((prev) => ({
      ...prev,
      extraDeductions: [...prev.extraDeductions, next],
    }));
  };

  const handleUpdateExtra = (id: string, patch: Partial<PayrollExtraDeduction>) => {
    setConfig((prev) => ({
      ...prev,
      extraDeductions: prev.extraDeductions.map((item) =>
        item.id === id ? {...item, ...patch} : item,
      ),
    }));
  };

  const handleRemoveExtra = (id: string) => {
    setConfig((prev) => ({
      ...prev,
      extraDeductions: prev.extraDeductions.filter((item) => item.id !== id),
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const {settings} = buildPayrollSettings(numericAmount, inputMode, payCycle, {
      ...config,
      countryCode,
      annualPaymentsCount: annualPayments,
      includeThirteenthMonth: annualPayments === 13,
    });
    onSave({
      countryCode,
      currency,
      payCycle,
      payroll: settings,
    });
    onClose();
  };

  const cycleUnitLabel =
    payCycle === 'quincenal'
      ? lang === 'es'
        ? 'por quincena'
        : 'per half-month'
      : payCycle === 'biweekly'
        ? lang === 'es'
          ? 'cada 2 semanas'
          : 'bi-weekly'
        : lang === 'es'
          ? 'por mes'
          : 'per month';

  const hasSecondaryField = uiCopy.secondaryDeduction !== null;
  const hasThirdField = isPanama ? config.useProgressivePanamaIsr : true;
  const rateColClass =
    hasSecondaryField && hasThirdField
      ? 'sm:grid-cols-3'
      : hasSecondaryField || hasThirdField
        ? 'sm:grid-cols-2'
        : 'sm:grid-cols-1';

  return createPortal((
    <div
      ref={dialogRef}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="payroll-modal-title"
    >
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto overscroll-contain rounded-t-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 pb-safe shadow-2xl sm:rounded-2xl sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--accent-emerald)]">
              <Calculator className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">
                {lang === 'es'
                  ? `Cálculo de salario · ${uiCopy.countryLabel}`
                  : `Take-home pay calculator · ${uiCopy.countryLabel}`}
              </span>
            </div>
            <h2 id="payroll-modal-title" className="mt-0.5 font-display text-lg font-bold sm:text-xl">
              {lang === 'es'
                ? 'Configura tu salario base y deducciones'
                : 'Set up your base salary & deductions'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={lang === 'es' ? 'Cerrar calculadora de salario' : 'Close salary calculator'}
            className="inline-flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-lg border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Honest Referential Disclaimer */}
        <p className="mt-3 rounded-xl border border-[var(--accent-ochre)]/35 bg-[var(--accent-ochre-soft)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--text-primary)]">
          {uiCopy.disclaimer}
        </p>

        {presetHint && (
          <p className="mt-2 rounded-xl border border-[var(--accent-emerald)]/35 bg-[var(--accent-emerald-soft)]/55 px-3.5 py-2 text-xs text-[var(--text-primary)]">
            {presetHint}
          </p>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-5">
          {/* Country preset (+ optional custom currency) */}
          <div className={`grid grid-cols-1 gap-3 ${preset.allowCustomCurrency ? 'sm:grid-cols-2' : ''}`}>
            <div>
              <label htmlFor="pm-country" className="block text-xs font-medium text-[var(--text-secondary)]">
                {lang === 'es' ? 'Plantilla de país' : 'Country template'}
              </label>
              <select
                id="pm-country"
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
                        : `${item.countryLabel[lang]} (${item.defaultCurrency})`}
                    </option>
                  );
                })}
              </select>
            </div>

            {preset.allowCustomCurrency && (
              <div>
                <label htmlFor="pm-currency" className="block text-xs font-medium text-[var(--text-secondary)]">
                  {lang === 'es' ? 'Moneda' : 'Currency'}
                </label>
                <select
                  id="pm-currency"
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                  className="mt-1 min-h-[42px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-xs font-medium"
                >
                  {SUPPORTED_CURRENCIES.map((opt) => (
                    <option key={opt.code} value={opt.code}>
                      {opt.label[lang]}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Gross vs Net Toggle */}
          <div
            role="group"
            aria-label={lang === 'es' ? 'Cómo deseas ingresar tu salario' : 'How to enter your salary'}
            className="grid grid-cols-2 gap-1 rounded-xl bg-[var(--bg-subtle)] p-1"
          >
            <button
              type="button"
              onClick={() => handleModeSwitch('gross')}
              aria-pressed={inputMode === 'gross'}
              className={`min-h-[40px] rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors ${
                inputMode === 'gross'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              {lang === 'es' ? 'Sé mi salario bruto' : 'I know my gross pay'}
            </button>
            <button
              type="button"
              onClick={() => handleModeSwitch('net')}
              aria-pressed={inputMode === 'net'}
              className={`min-h-[40px] rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors ${
                inputMode === 'net'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              {lang === 'es' ? 'Sé lo que recibo neto' : 'I know my take-home'}
            </button>
          </div>

          {/* Pay Cycle & Primary Salary Input */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="pm-cycle" className="block text-xs font-medium text-[var(--text-secondary)]">
                {lang === 'es' ? '¿Cada cuánto cobras?' : 'How often are you paid?'}
              </label>
              <select
                id="pm-cycle"
                value={payCycle}
                onChange={(e) => setPayCycle(e.target.value as PayCycle)}
                className="mt-1 min-h-[44px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-xs font-medium"
              >
                {cycles.map((c) => (
                  <option key={c} value={c}>
                    {PAY_CYCLE_LABELS[c][lang]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="pm-amount" className="block text-xs font-medium text-[var(--text-secondary)]">
                {inputMode === 'gross'
                  ? lang === 'es'
                    ? `Salario bruto ${cycleUnitLabel} (${currency})`
                    : `Gross pay ${cycleUnitLabel} (${currency})`
                  : lang === 'es'
                    ? `Monto neto que recibes ${cycleUnitLabel} (${currency})`
                    : `Net take-home ${cycleUnitLabel} (${currency})`}
              </label>
              <input
                id="pm-amount"
                type="number"
                inputMode="decimal"
                min="0"
                step="0.01"
                value={amountStr}
                onChange={(e) => setAmountStr(e.target.value)}
                placeholder="0.00"
                className="mt-1 min-h-[44px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 font-mono text-sm font-semibold tabular-nums focus-visible:outline-2 focus-visible:outline-[var(--accent-emerald)]"
              />
            </div>
          </div>

          {/* Editable Deduction Rates */}
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-[var(--text-primary)]">
                {lang === 'es' ? 'Deducciones estimadas (editables)' : 'Estimated deductions (editable)'}
              </h3>
              <button
                type="button"
                onClick={handleResetDefaults}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--accent-emerald)] hover:underline"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                <span>
                  {lang === 'es' ? 'Restablecer tasas referenciales' : 'Reset reference rates'}
                </span>
              </button>
            </div>

            <div className={`mt-3 grid grid-cols-1 gap-3 ${rateColClass}`}>
              <div>
                <label htmlFor="pm-ss" className="block text-[11px] text-[var(--text-secondary)]">
                  {uiCopy.primaryDeduction} (%)
                </label>
                <input
                  id="pm-ss"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  max="100"
                  step="0.01"
                  value={config.socialSecurityPct}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      socialSecurityPct: Math.max(0, Math.min(100, Number(e.target.value) || 0)),
                    }))
                  }
                  className="mt-1 min-h-[38px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 font-mono text-xs tabular-nums"
                />
              </div>

              {uiCopy.secondaryDeduction && (
                <div>
                  <label htmlFor="pm-se" className="block text-[11px] text-[var(--text-secondary)]">
                    {uiCopy.secondaryDeduction} (%)
                  </label>
                  <input
                    id="pm-se"
                    type="number"
                    inputMode="decimal"
                    min="0"
                    max="100"
                    step="0.01"
                    value={config.educationalInsurancePct}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        educationalInsurancePct: Math.max(
                          0,
                          Math.min(100, Number(e.target.value) || 0),
                        ),
                      }))
                    }
                    className="mt-1 min-h-[38px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 font-mono text-xs tabular-nums"
                  />
                </div>
              )}

              {isPanama && config.useProgressivePanamaIsr ? (
                uiCopy.extraPayDeductionLabel && (
                  <div>
                    <label htmlFor="pm-css13" className="block text-[11px] text-[var(--text-secondary)]">
                      {uiCopy.extraPayDeductionLabel} (%)
                    </label>
                    <input
                      id="pm-css13"
                      type="number"
                      inputMode="decimal"
                      min="0"
                      max="100"
                      step="0.01"
                      value={config.thirteenthSocialSecurityPct}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          thirteenthSocialSecurityPct: Math.max(
                            0,
                            Math.min(100, Number(e.target.value) || 0),
                          ),
                        }))
                      }
                      className="mt-1 min-h-[38px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 font-mono text-xs tabular-nums"
                    />
                  </div>
                )
              ) : (
                <div>
                  <label htmlFor="pm-flattax" className="block text-[11px] text-[var(--text-secondary)]">
                    {uiCopy.incomeTax} (%)
                  </label>
                  <input
                    id="pm-flattax"
                    type="number"
                    inputMode="decimal"
                    min="0"
                    max="100"
                    step="0.1"
                    value={config.flatIncomeTaxPct}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        flatIncomeTaxPct: Math.max(0, Math.min(100, Number(e.target.value) || 0)),
                      }))
                    }
                    className="mt-1 min-h-[38px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 font-mono text-xs tabular-nums"
                  />
                </div>
              )}
            </div>

            {isPanama ? (
              <div className="mt-3 flex flex-col gap-2 text-xs text-[var(--text-secondary)]">
                <label className="flex cursor-pointer items-start gap-2">
                  <input
                    type="checkbox"
                    checked={config.useProgressivePanamaIsr}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        useProgressivePanamaIsr: e.target.checked,
                        annualPaymentsCount: e.target.checked ? 13 : getEffectiveAnnualPayments(prev),
                        includeThirteenthMonth: e.target.checked
                          ? true
                          : getEffectiveAnnualPayments(prev) === 13,
                      }))
                    }
                    className="mt-0.5 h-4 w-4 accent-[var(--accent-emerald)]"
                  />
                  <span>
                    {lang === 'es'
                      ? 'Usar tramos progresivos de Panamá (0% hasta 11,000 · 15% hasta 50,000 · 25% arriba de 50,000)'
                      : 'Use Panama progressive income tax tiers (0% up to 11,000 · 15% up to 50,000 · 25% over 50,000)'}
                  </span>
                </label>

                <label className="flex cursor-pointer items-start gap-2">
                  <input
                    type="checkbox"
                    checked={annualPayments === 13}
                    onChange={(e) => handleAnnualPaymentsChange(e.target.checked ? 13 : 12)}
                    className="mt-0.5 h-4 w-4 accent-[var(--accent-emerald)]"
                  />
                  <span>
                    {lang === 'es'
                      ? 'Incluir décimo tercer mes (exento de Seguro Educativo)'
                      : 'Include 13th-month bonus (exempt from Educational Insurance)'}
                  </span>
                </label>
              </div>
            ) : (
              <div className="mt-3">
                <p className="text-[11px] font-medium text-[var(--text-secondary)]">
                  {lang === 'es' ? 'Pagas al año' : 'Annual payments'}
                </p>
                <div
                  role="group"
                  aria-label={lang === 'es' ? 'Número de pagas al año' : 'Annual payments count'}
                  className="mt-1.5 flex flex-wrap gap-1.5"
                >
                  {uiCopy.annualPaymentsOptions.map((opt) => {
                    const active = annualPayments === opt.count;
                    return (
                      <button
                        key={opt.count}
                        type="button"
                        onClick={() => handleAnnualPaymentsChange(opt.count)}
                        aria-pressed={active}
                        className={`min-h-[34px] rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                          active
                            ? 'border-[var(--accent-emerald)] bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)] font-semibold'
                            : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--accent-emerald)]/60'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <p className="mt-2.5 text-[11px] text-[var(--text-muted)]">{uiCopy.annualBaseNote}</p>
          </div>

          {/* Custom Extra Deductions */}
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-semibold text-[var(--text-primary)]">
                  {lang === 'es' ? 'Otras deducciones personales' : 'Other personal deductions'}
                </h3>
                <p className="text-[11px] text-[var(--text-muted)]">
                  {lang === 'es'
                    ? 'Ej. seguro privado, ahorro voluntario, préstamo descontado o sindicato (monto mensual o %).'
                    : 'e.g., private health plan, retirement savings, payroll loan, or union dues (monthly amount or % of gross).'}
                </p>
              </div>
              <button
                type="button"
                onClick={handleAddExtra}
                className="inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 text-xs font-semibold text-[var(--accent-emerald)] hover:border-[var(--accent-emerald)]"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{lang === 'es' ? 'Agregar' : 'Add'}</span>
              </button>
            </div>

            {config.extraDeductions.length > 0 && (
              <div className="mt-3 space-y-2">
                {config.extraDeductions.map((ded) => (
                  <div key={ded.id} className="grid grid-cols-12 items-center gap-2">
                    <input
                      type="text"
                      value={ded.label}
                      onChange={(e) => handleUpdateExtra(ded.id, {label: e.target.value})}
                      aria-label={lang === 'es' ? 'Nombre del descuento' : 'Deduction label'}
                      placeholder={lang === 'es' ? 'Ej. Seguro privado' : 'e.g. Health plan'}
                      className="col-span-5 min-h-[38px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 text-xs"
                    />
                    <select
                      value={ded.type}
                      onChange={(e) =>
                        handleUpdateExtra(ded.id, {type: e.target.value as 'fixed' | 'percent'})
                      }
                      aria-label={lang === 'es' ? 'Tipo de descuento' : 'Deduction type'}
                      className="col-span-3 min-h-[38px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-1.5 text-xs"
                    >
                      <option value="fixed">{lang === 'es' ? `${currency}/mes` : `${currency}/mo`}</option>
                      <option value="percent">% {lang === 'es' ? 'bruto' : 'gross'}</option>
                    </select>
                    <input
                      type="number"
                      inputMode="decimal"
                      min="0"
                      max={ded.type === 'percent' ? 100 : undefined}
                      step="0.01"
                      value={ded.value}
                      onChange={(e) =>
                        handleUpdateExtra(ded.id, {
                          value: Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                      aria-label={lang === 'es' ? 'Valor del descuento' : 'Deduction value'}
                      className="col-span-3 min-h-[38px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 font-mono text-xs tabular-nums"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemoveExtra(ded.id)}
                      aria-label={lang === 'es' ? 'Quitar descuento' : 'Remove deduction'}
                      className="col-span-1 inline-flex min-h-[36px] items-center justify-center rounded-md text-[var(--text-muted)] hover:text-[var(--accent-terracotta)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Alerts for capped deductions or unreachable net */}
          {!breakdown.isReachable && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-[var(--accent-terracotta)]/40 bg-[var(--accent-terracotta-soft)] p-3 text-xs text-[var(--accent-terracotta)]"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {lang === 'es'
                  ? 'La suma de tus porcentajes de descuento llega al 100% o más, así que no es posible alcanzar ese monto neto. Reduce alguno de los porcentajes.'
                  : 'Your percentage deductions add up to 100% or more, so that take-home target cannot be reached. Please lower one of the percentages.'}
              </span>
            </div>
          )}

          {breakdown.deductionsCapped && (
            <div
              role="status"
              className="flex items-start gap-2 rounded-xl border border-[var(--accent-terracotta)]/40 bg-[var(--accent-terracotta-soft)] p-3 text-xs text-[var(--accent-terracotta)]"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {lang === 'es'
                  ? `Tus deducciones (${formatCurrency(breakdown.rawTotalDeductionsMonthly, currency)}/mes) superan el salario bruto. Ajustamos tu neto disponible a ${formatCurrency(0, currency)}.`
                  : `Your deductions (${formatCurrency(breakdown.rawTotalDeductionsMonthly, currency)}/mo) exceed gross pay. Take-home pay is capped at ${formatCurrency(0, currency)}.`}
              </span>
            </div>
          )}

          {/* Live Breakdown Summary */}
          <div className="rounded-xl border border-[var(--accent-emerald)]/35 bg-[var(--accent-emerald-soft)]/45 p-4 text-xs">
            <div className="grid grid-cols-1 gap-1.5">
              <div className="flex justify-between gap-2">
                <span className="text-[var(--text-secondary)]">
                  {lang === 'es' ? 'Salario bruto mensual' : 'Monthly gross salary'}
                </span>
                <span className="font-mono font-semibold tabular-nums">
                  {formatCurrency(breakdown.grossMonthly, currency)}{' '}
                  <span className="text-[11px] font-normal text-[var(--text-muted)]">
                    ({formatCurrency(breakdown.grossPerCycle, currency)} {cycleUnitLabel})
                  </span>
                </span>
              </div>

              <div className="flex justify-between gap-2">
                <span className="text-[var(--text-secondary)]">
                  {uiCopy.primaryDeduction} ({config.socialSecurityPct}%)
                </span>
                <span className="font-mono tabular-nums text-[var(--accent-terracotta)]">
                  -{formatCurrency(breakdown.socialSecurityMonthly, currency)}
                </span>
              </div>

              {config.educationalInsurancePct > 0 && uiCopy.secondaryDeduction && (
                <div className="flex justify-between gap-2">
                  <span className="text-[var(--text-secondary)]">
                    {uiCopy.secondaryDeduction} ({config.educationalInsurancePct}%)
                  </span>
                  <span className="font-mono tabular-nums text-[var(--accent-terracotta)]">
                    -{formatCurrency(breakdown.educationalInsuranceMonthly, currency)}
                  </span>
                </div>
              )}

              <div className="flex justify-between gap-2">
                <span className="text-[var(--text-secondary)]">
                  {isPanama && config.useProgressivePanamaIsr
                    ? lang === 'es'
                      ? `${uiCopy.incomeTax} (tramo ${breakdown.taxBracket})`
                      : `${uiCopy.incomeTax} (${breakdown.taxBracket} tier)`
                    : `${uiCopy.incomeTax} (${config.flatIncomeTaxPct}%)`}
                </span>
                <span className="font-mono tabular-nums text-[var(--accent-terracotta)]">
                  -{formatCurrency(breakdown.incomeTaxMonthly, currency)}
                </span>
              </div>

              {breakdown.extraDeductionsMonthly > 0 && (
                <div className="flex justify-between gap-2">
                  <span className="text-[var(--text-secondary)]">
                    {lang === 'es' ? 'Otras deducciones' : 'Other deductions'}
                  </span>
                  <span className="font-mono tabular-nums text-[var(--accent-terracotta)]">
                    -{formatCurrency(breakdown.extraDeductionsMonthly, currency)}
                  </span>
                </div>
              )}

              <div className="mt-2 flex flex-wrap items-baseline justify-between gap-2 border-t border-[var(--border-hairline)] pt-2.5">
                <div>
                  <p className="text-sm font-bold text-[var(--text-primary)]">
                    {lang === 'es'
                      ? 'Neto disponible para tu presupuesto'
                      : 'Net take-home for your budget'}
                  </p>
                  <p className="text-[11px] text-[var(--text-secondary)]">
                    {lang === 'es'
                      ? `Descuento total estimado: ${breakdown.effectiveDeductionPct.toFixed(1)}%`
                      : `Estimated total deductions: ${breakdown.effectiveDeductionPct.toFixed(1)}%`}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-mono text-lg font-bold tabular-nums text-[var(--accent-emerald)]">
                    {formatCurrency(breakdown.netMonthly, currency)}
                    <span className="text-xs font-medium">{lang === 'es' ? '/mes' : '/mo'}</span>
                  </p>
                  <p className="font-mono text-[11px] font-semibold tabular-nums text-[var(--text-secondary)]">
                    {formatCurrency(displayNetPerCycle, currency)} {cycleUnitLabel}
                  </p>
                </div>
              </div>
            </div>

            {breakdown.extraPay && breakdown.grossMonthly > 0 && (
              <div className="mt-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)]/85 p-3 text-[11px]">
                <p className="font-semibold text-[var(--text-primary)]">
                  {lang === 'es'
                    ? `Referencia de ${uiCopy.extraPayName} (${uiCopy.extraPaySchedule})`
                    : `${uiCopy.extraPayName} estimate (${uiCopy.extraPaySchedule})`}
                </p>
                {isPanama ? (
                  <p className="mt-1 text-[var(--text-secondary)]">
                    {lang === 'es'
                      ? `Total anual neto estimado: ${formatCurrency(breakdown.thirteenthMonth.annualNet, currency)} · Cada partida aprox.: ${formatCurrency(breakdown.thirteenthMonth.installmentNet, currency)} (CSS ${config.thirteenthSocialSecurityPct}% · Seguro Educativo 0% exento${breakdown.thirteenthMonth.annualIncomeTaxShare > 0 ? ` · parte ISR ${formatCurrency(breakdown.thirteenthMonth.annualIncomeTaxShare, currency)}/año` : ''}).`
                      : `Estimated annual net: ${formatCurrency(breakdown.thirteenthMonth.annualNet, currency)} · Approx. per installment: ${formatCurrency(breakdown.thirteenthMonth.installmentNet, currency)} (CSS ${config.thirteenthSocialSecurityPct}% · Educational Insurance 0% exempt${breakdown.thirteenthMonth.annualIncomeTaxShare > 0 ? ` · ISR share ${formatCurrency(breakdown.thirteenthMonth.annualIncomeTaxShare, currency)}/yr` : ''}).`}
                  </p>
                ) : (
                  <p className="mt-1 text-[var(--text-secondary)]">
                    {lang === 'es'
                      ? `Referencia bruta anual: ${formatCurrency(breakdown.extraPay.annualGross, currency)} · Neto estimado con tus tasas actuales: ${formatCurrency(breakdown.extraPay.annualEstimatedNet, currency)}${breakdown.extraPay.installments > 1 ? ` (aprox. ${formatCurrency(breakdown.extraPay.installmentEstimatedNet, currency)} por entrega)` : ''}.`
                      : `Estimated annual gross: ${formatCurrency(breakdown.extraPay.annualGross, currency)} · Estimated net at your current rates: ${formatCurrency(breakdown.extraPay.annualEstimatedNet, currency)}${breakdown.extraPay.installments > 1 ? ` (approx. ${formatCurrency(breakdown.extraPay.installmentEstimatedNet, currency)} per payout)` : ''}.`}
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="sticky -bottom-4 -mx-4 flex flex-col gap-2 border-t border-[var(--border-hairline)] bg-[var(--bg-surface)]/95 px-4 py-3 backdrop-blur-sm sm:-bottom-6 sm:-mx-6 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <div className="flex items-baseline justify-between gap-2 sm:block">
              <span className="text-[11px] text-[var(--text-muted)]">
                {lang === 'es' ? 'Neto disponible' : 'Take-home net'}
              </span>
              <p className="font-mono text-sm font-bold tabular-nums text-[var(--accent-emerald)]">
                {formatCurrency(displayNetPerCycle, currency)}{' '}
                <span className="text-[11px] font-medium text-[var(--text-secondary)]">
                  {cycleUnitLabel}
                </span>
              </p>
            </div>
            <div className="flex flex-col-reverse gap-2 sm:flex-row">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[40px] rounded-xl border border-[var(--border-hairline)] px-4 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
              >
                {lang === 'es' ? 'Cancelar' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={!breakdown.isReachable}
                className="fm-btn-gradient min-h-[40px] rounded-xl px-5 py-2 text-xs font-semibold disabled:opacity-50"
              >
                {lang === 'es' ? 'Aplicar a mi presupuesto' : 'Apply to my budget'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  ), document.body);
};
