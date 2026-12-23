import {handleClientLinkClick} from '../navigation';
import React, {useState} from 'react';
import {ArrowRight, Lock, Menu, Moon, Plus, ShieldCheck, Sun, X} from 'lucide-react';
import type {CountryPresetCode, LanguageCode} from '../types/finance';
import {
  PAY_CYCLE_LABELS,
  UI_COPY,
  formatCurrency,
} from '../services/i18nService';
import {COUNTRY_PAYROLL_PRESETS, COUNTRY_PRESET_ORDER} from '../services/payrollService';
import {PERSONA_PRESETS, type PersonaPreset} from '../services/personasData';
import {FinMentorLockup, PWAInstallButton} from './BrandLogo';

interface PersonaLauncherProps {
  selectedLanguage: LanguageCode;
  selectedCountry: CountryPresetCode;
  isDark: boolean;
  onChangeLanguage: (lang: LanguageCode) => void;
  onChangeCountry: (country: CountryPresetCode) => void;
  onToggleTheme: () => void;
  onSelectPersona: (preset: PersonaPreset) => void;
  onStartBlank: () => void;
  onStartGuided: () => void;
  hasManualSetupDraft: boolean;
  hasGuidedSetupDraft: boolean;
  onEnterDashboard: () => void;
  onOpenAbout: () => void;
}

export const PersonaLauncher: React.FC<PersonaLauncherProps> = ({
  selectedLanguage,
  selectedCountry,
  isDark,
  onChangeLanguage,
  onChangeCountry,
  onToggleTheme,
  onSelectPersona,
  onStartBlank,
  onStartGuided,
  hasManualSetupDraft,
  hasGuidedSetupDraft,
  onEnterDashboard,
  onOpenAbout,
}) => {
  const lang = selectedLanguage;
  const copy = UI_COPY[lang];
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="relative min-h-screen min-h-[100dvh] bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <div
        aria-hidden="true"
        className="fm-canvas-atmosphere pointer-events-none fixed inset-0 z-0"
      />
      <div className="relative z-10">
      {/* Clean 3-Zone Rounded Brand Bar: mobile = Brand + ES|EN + Menu; desktop = full controls */}
      <div className="mx-auto max-w-6xl px-3.5 pt-3.5 sm:px-6 sm:pt-4">
        <header className="flex items-center justify-between gap-2 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 shadow-sm sm:gap-4 sm:px-4 sm:py-2.5">
          <FinMentorLockup
            variant="bare"
            iconSize={38}
            wordmarkClassName="text-[19px] sm:text-[20px] leading-none"
          />

        <nav
          aria-label={lang === 'es' ? 'Navegación inicial' : 'Landing navigation'}
          className="hidden items-center gap-6 text-sm font-medium text-[var(--text-secondary)] md:flex"
        >
          <a
            href="/landing"
            onClick={(event) => handleClientLinkClick(event, '/landing')}
            className="transition-colors hover:text-[var(--text-primary)] whitespace-nowrap shrink-0"
          >
            {lang === 'es' ? 'Página pública' : 'Overview'}
          </a>
          <button
            type="button"
            onClick={onOpenAbout}
            className="transition-colors hover:text-[var(--text-primary)] whitespace-nowrap shrink-0"
          >
            {lang === 'es' ? 'Misión y privacidad' : 'Mission & privacy'}
          </button>
          <a
            href="#personas"
            className="transition-colors hover:text-[var(--text-primary)] whitespace-nowrap shrink-0"
          >
            {lang === 'es' ? 'Tipos de perfil' : 'Profile modes'}
          </a>
        </nav>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <div
            role="group"
            aria-label={copy.actions.languageGroupLabel}
            className="inline-flex min-h-[36px] items-center rounded-lg border border-[var(--border-control)] bg-[var(--bg-surface)] p-0.5 sm:min-h-[40px]"
          >
            {(['es', 'en'] as const).map((code) => {
              const active = lang === code;
              return (
                <button
                  key={code}
                  type="button"
                  onClick={() => onChangeLanguage(code)}
                  aria-pressed={active}
                  className={`min-h-[28px] rounded-md px-2 text-[11px] font-semibold uppercase transition-colors sm:min-h-[32px] sm:px-2.5 sm:text-xs ${
                    active
                      ? 'bg-[var(--accent-emerald)] text-[var(--btn-primary-text)]'
                      : 'border border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {code.toUpperCase()}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label={lang === 'es' ? 'Abrir menú' : 'Open menu'}
            aria-expanded={mobileMenuOpen}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--border-control)] bg-[var(--bg-surface)] px-2.5 text-xs font-semibold text-[var(--text-primary)] md:hidden"
          >
            {mobileMenuOpen ? (
              <X className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Menu className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{lang === 'es' ? 'Menú' : 'Menu'}</span>
          </button>

          <label htmlFor="launcher-region" className="sr-only">
            {copy.actions.countryLabel}
          </label>
          <select
            id="launcher-region"
            value={selectedCountry}
            onChange={(e) => onChangeCountry(e.target.value as CountryPresetCode)}
            className="hidden min-h-[40px] rounded-lg border border-[var(--border-control)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--accent-emerald)] md:inline-flex"
          >
            {COUNTRY_PRESET_ORDER.map((code) => {
              const c = COUNTRY_PAYROLL_PRESETS[code];
              return (
                <option key={code} value={code}>
                  {c.allowCustomCurrency
                    ? c.shortLabel[lang]
                    : `${c.shortLabel[lang]} · ${c.defaultCurrency}`}
                </option>
              );
            })}
          </select>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? copy.actions.lightThemeLabel : copy.actions.darkThemeLabel}
            className="hidden min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-[var(--border-control)] bg-[var(--bg-surface)] text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] md:inline-flex"
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          <div className="hidden md:block">
            <PWAInstallButton label={lang === 'es' ? 'Instalar' : 'Install'} lang={lang} />
          </div>
        </div>
      </header>
      </div>

      {mobileMenuOpen && (
        <div className="border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-3 md:hidden">
          <div className="space-y-3">
            <div>
              <label
                htmlFor="mobile-launcher-region"
                className="block text-xs font-medium text-[var(--text-secondary)]"
              >
                {copy.actions.countryLabel}
              </label>
              <select
                id="mobile-launcher-region"
                value={selectedCountry}
                onChange={(e) => onChangeCountry(e.target.value as CountryPresetCode)}
                className="mt-1 min-h-[40px] w-full rounded-lg border border-[var(--border-control)] bg-[var(--bg-canvas)] px-3 text-xs font-medium text-[var(--text-primary)]"
              >
                {COUNTRY_PRESET_ORDER.map((code) => {
                  const c = COUNTRY_PAYROLL_PRESETS[code];
                  return (
                    <option key={code} value={code}>
                      {c.allowCustomCurrency
                        ? c.shortLabel[lang]
                        : `${c.shortLabel[lang]} · ${c.defaultCurrency}`}
                    </option>
                  );
                })}
              </select>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onToggleTheme}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-control)] bg-[var(--bg-canvas)] px-3 text-xs font-semibold"
              >
                {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                <span>
                  {isDark
                    ? lang === 'es'
                      ? 'Modo claro'
                      : 'Light mode'
                    : lang === 'es'
                      ? 'Modo oscuro'
                      : 'Dark mode'}
                </span>
              </button>
              <a
                href="/landing"
                onClick={(event) => {
                  setMobileMenuOpen(false);
                  handleClientLinkClick(event, '/landing');
                }}
                className="inline-flex min-h-[38px] items-center rounded-lg border border-[var(--border-control)] bg-[var(--bg-canvas)] px-3 text-xs font-semibold"
              >
                {lang === 'es' ? 'Página pública' : 'Overview'}
              </a>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenAbout();
                }}
                className="inline-flex min-h-[38px] items-center rounded-lg border border-[var(--border-control)] bg-[var(--bg-canvas)] px-3 text-xs font-semibold"
              >
                {lang === 'es' ? 'Misión y privacidad' : 'Mission & privacy'}
              </button>
              <PWAInstallButton label={lang === 'es' ? 'Instalar' : 'Install'} lang={lang} />
            </div>
          </div>
        </div>
      )}

      <main id="main-content" tabIndex={-1} className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:py-12">
        {/* Hero */}
        <section className="grid gap-8 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-7">
            <p className="text-xs leading-4 font-medium tracking-wide text-[var(--accent-positive)]">
              {lang === 'es'
                ? 'Privado en tu dispositivo · Sin claves bancarias · Latinoamérica, EE.UU., Europa y más'
                : 'Private on your device · Zero bank logins · Latin America, US, Europe & beyond'}
            </p>
            <h1 className="text-balance mt-3 font-display text-[32px] font-bold leading-[40px] tracking-tight sm:text-[42px] sm:leading-[48px]">
              {lang === 'es'
                ? 'Tu mentor financiero claro, humano y sin trampas bancarias.'
                : 'Your plain-language money mentor, clear, human, and free of bank bias.'}
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-6 text-[var(--text-secondary)]">
              {lang === 'es'
                ? 'Organiza tu sueldo o ingresos variables en tu moneda local, protege salud y ocio sin culpa, descubre intereses escondidos y explora un ejemplo realista en un clic.'
                : 'Plan every paycheck or freelance reserve in your local currency, protect health and guilt-free fun, uncover hidden loan interest, and explore a realistic example in one click.'}
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onStartGuided}
                className="fm-btn-gradient fm-gradient-border inline-flex min-h-[44px] items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold whitespace-nowrap"
              >
                <span>
                  {hasGuidedSetupDraft ? copy.setup.resumeGuided : copy.setup.guided}
                </span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={onStartBlank}
                className="fm-btn-secondary fm-gradient-border inline-flex min-h-[44px] items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium whitespace-nowrap"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>{hasManualSetupDraft ? copy.setup.resumeManual : copy.setup.manual}</span>
              </button>

              <button
                type="button"
                onClick={onEnterDashboard}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl px-2 text-sm font-medium text-[var(--text-secondary)] underline decoration-[var(--border-control)] underline-offset-4 hover:text-[var(--text-primary)]"
              >
                <span>{copy.setup.directOverview}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>

              <a
                href="#personas"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl px-2 text-sm font-medium text-[var(--text-secondary)] underline decoration-[var(--border-control)] underline-offset-4 hover:text-[var(--text-primary)]"
              >
                <span>{lang === 'es' ? 'Explorar un perfil de ejemplo' : 'Explore a sample profile'}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </a>
            </div>
          </div>

          {/* Transparent Trust Card */}
          <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 shadow-sm lg:col-span-5">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <ShieldCheck className="h-4 w-4 text-[var(--accent-emerald)]" aria-hidden="true" />
              <span>
                {lang === 'es' ? 'Privacidad real, sin letra pequeña' : 'Real privacy, no fine print'}
              </span>
            </div>
            <ul className="mt-4 space-y-3 text-sm text-[var(--text-secondary)]">
              <li className="flex items-start gap-2.5 border-b border-[var(--border-hairline)] pb-3">
                <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-emerald)]" aria-hidden="true" />
                <span>
                  {lang === 'es'
                    ? 'Nunca pedimos contraseñas bancarias ni vendemos tus datos a prestamistas.'
                    : 'Zero bank logins ever requested, and zero personal data sold to lenders.'}
                </span>
              </li>
              <li className="flex items-start gap-2.5 border-b border-[var(--border-hairline)] pb-3">
                <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-emerald)]" aria-hidden="true" />
                <span>
                  {lang === 'es'
                    ? 'Lectura privada de extractos: ocultamos números de cuenta y descartamos el archivo original al instante.'
                    : 'Private statement reading: account numbers are hidden and the original file is discarded right away.'}
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-emerald)]" aria-hidden="true" />
                <span>
                  {lang === 'es'
                    ? 'Tus cálculos y registros se guardan solo en este equipo. Puedes apagar la ayuda en línea cuando quieras.'
                    : 'Your numbers stay saved privately on this device. Turn off online coaching whenever you like.'}
                </span>
              </li>
            </ul>
          </div>
        </section>

        {/* 1-Click Persona Grid */}
        <section id="personas" className="fm-gradient-divider mt-10 pt-8">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="font-display text-xl font-semibold sm:text-2xl">
                {lang === 'es'
                  ? 'Elige un perfil de ejemplo en un clic'
                  : 'Choose a realistic example in one click'}
              </h2>
              <p className="mt-1 text-sm text-[var(--text-secondary)]">
                {lang === 'es'
                  ? 'Incluye asalariados, familias, estudiantes, adultos mayores, independientes y un modo de reimpulso sin ingresos.'
                  : 'Covers salaried earners, families, students, older adults, freelancers, and a zero-income fresh-start mode.'}
              </p>
            </div>
          </div>

          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {PERSONA_PRESETS.map((preset) => {
              const p = preset.state.profile;
              const cycleText = PAY_CYCLE_LABELS[p.payCycle][lang];
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onSelectPersona(preset)}
                  className="fm-gradient-border group flex h-full flex-col justify-between rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] bg-clip-padding p-6 text-left transition-all hover:shadow-md focus-visible:outline-2 focus-visible:outline-[var(--accent-emerald)]"
                >
                  <div>
                    <p className="text-xs font-medium text-[var(--text-muted)]">
                      {preset.badge[lang]} · {cycleText}
                    </p>
                    <h3 className="mt-1.5 font-display text-base font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent-emerald)]">
                      {preset.name[lang]}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                      {preset.headline[lang]}
                    </p>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-[var(--border-hairline)] pt-3 text-xs">
                    <span className="font-mono tabular-nums text-[var(--text-secondary)]">
                      {p.mode === 'launchpad'
                        ? lang === 'es'
                          ? `Reserva: ${formatCurrency(p.liquidSavings, p.currency, true)}`
                          : `Buffer: ${formatCurrency(p.liquidSavings, p.currency, true)}`
                        : `${formatCurrency(p.incomePerCycle, p.currency, true)} / ${lang === 'es' ? 'pago' : 'pay'}`}
                    </span>
                    <span className="inline-flex items-center gap-1 font-semibold text-[var(--accent-emerald)]">
                      <span>{lang === 'es' ? 'Explorar' : 'Explore'}</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        <footer className="fm-gradient-divider mt-10 pt-5 text-xs text-[var(--text-muted)]">
          {copy.disclaimer}
        </footer>
      </main>
      </div>
    </div>
  );
};
