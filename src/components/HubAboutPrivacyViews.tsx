import React, {useState} from 'react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  Lock,
  ShieldCheck,
  Sparkles,
  Trash2,
  Trophy,
} from 'lucide-react';
import type {AppState, ConnectorItem, LanguageCode} from '../types/finance';
import {CHALLENGES_CATALOG, CONNECTOR_REGISTRY} from '../services/connectorRegistry';
import {UI_COPY, formatCurrency} from '../services/i18nService';

/* 1. CHALLENGES & FREE LEARNING RESOURCES */
interface HubViewProps {
  state: AppState;
  onAdvanceChallenge: (id: string, maxSteps: number) => void;
}

export const ChallengesHubView: React.FC<HubViewProps> = ({state, onAdvanceChallenge}) => {
  const {profile, challengeProgress} = state;
  const lang = profile.language;
  const curr = profile.currency;
  const [filterType, setFilterType] = useState<'all' | ConnectorItem['providerType']>(
    profile.mode === 'launchpad' ? 'launchpad_jobs' : 'all',
  );

  const visibleConnectors = CONNECTOR_REGISTRY.filter((c) => {
    return filterType === 'all' || c.providerType === filterType;
  });

  const perMonthSuffix = lang === 'es' ? '/mes' : '/mo';

  return (
    <div className="space-y-6">
      {/* Practical Micro-Challenges */}
      <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
        <div className="flex items-center gap-2">
          <Trophy className="h-5 w-5 text-[var(--accent-emerald)]" aria-hidden="true" />
          <h1 className="font-display text-xl font-bold">
            {lang === 'es' ? 'Retos rápidos de 2 minutos' : '2-minute practical challenges'}
          </h1>
        </div>
        <p className="mt-1 text-xs text-[var(--text-secondary)]">
          {lang === 'es'
            ? 'Pasos pequeños conectados con tu presupuesto real para crear buenos hábitos sin estrés.'
            : 'Small actions tied to your real budget to build steady habits without overwhelm.'}
        </p>

        <div className="mt-4 grid gap-4 md:grid-cols-3">
          {CHALLENGES_CATALOG.map((ch) => {
            const done = challengeProgress[ch.id] ?? ch.stepsDone;
            const complete = done >= ch.stepsTotal;
            return (
              <div
                key={ch.id}
                className="flex flex-col justify-between rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4"
              >
                <div>
                  <p className="text-[11px] font-medium text-[var(--text-muted)]">
                    {ch.durationDays} {lang === 'es' ? 'días' : 'days'} · +
                    {formatCurrency(ch.estimatedImpactMonthly, curr, true)}
                    {perMonthSuffix}
                  </p>
                  <h2 className="mt-1 font-display text-base font-semibold">{ch.title[lang]}</h2>
                  <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                    {ch.description[lang]}
                  </p>
                </div>

                <div className="mt-4 space-y-2 border-t border-[var(--border-hairline)] pt-3">
                  <div className="flex justify-between text-xs">
                    <span className="text-[var(--text-secondary)]">
                      {lang === 'es' ? 'Progreso' : 'Progress'}
                    </span>
                    <span className="font-mono font-semibold tabular-nums">
                      {done}/{ch.stepsTotal}
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={complete}
                    onClick={() => onAdvanceChallenge(ch.id, ch.stepsTotal)}
                    className={`min-h-[38px] w-full rounded-lg px-3 py-1.5 text-xs font-semibold disabled:opacity-50 ${
                      complete
                        ? 'border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-muted)]'
                        : 'fm-btn-secondary'
                    }`}
                  >
                    {complete
                      ? lang === 'es'
                        ? 'Completado'
                        : 'Completed'
                      : lang === 'es'
                        ? 'Completar siguiente paso'
                        : 'Complete next step'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Open Directory of Regulators, NGOs & Free Training */}
      <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold">
              {lang === 'es'
                ? 'Directorio abierto de cursos, ONG y apoyo gratuito'
                : 'Open directory of regulators, nonprofits & free courses'}
            </h2>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              {lang === 'es'
                ? 'Enlaces oficiales verificados, sin anuncios invasivos ni venta de datos.'
                : 'Verified official resources with zero ad tracking or data selling.'}
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {[
              {id: 'all' as const, es: 'Todos', en: 'All'},
              {id: 'launchpad_jobs' as const, es: 'Reimpulso y empleo', en: 'Fresh start & jobs'},
              {id: 'regulator' as const, es: 'Reguladores', en: 'Regulators'},
              {id: 'micro_course' as const, es: 'Cursos cortos', en: 'Short courses'},
              {id: 'supporter' as const, es: 'Aliados', en: 'Supporters'},
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilterType(f.id)}
                className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  filterType === f.id
                    ? 'bg-[var(--accent-emerald)] text-[var(--btn-primary-text)]'
                    : 'border border-[var(--border-control)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {f[lang]}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {visibleConnectors.map((conn) => (
            <article
              key={conn.id}
              className="flex flex-col justify-between rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4"
            >
              <div>
                <p className="text-[11px] font-medium text-[var(--accent-emerald)]">
                  {conn.verifiedNote[lang]} · {conn.durationLabel[lang]}
                </p>
                <h3 className="mt-1 font-display text-base font-semibold">{conn.name[lang]}</h3>
                <p className="mt-1 text-xs font-medium text-[var(--text-primary)]">
                  {conn.title[lang]}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                  {conn.summary[lang]}
                </p>
              </div>
              {conn.url.startsWith('http') && (
                <a
                  href={conn.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-emerald)] hover:underline"
                >
                  <span>{lang === 'es' ? 'Abrir sitio oficial' : 'Open official site'}</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              )}
            </article>
          ))}
        </div>
      </section>
    </div>
  );
};

/* 2. ABOUT & MISSION + FAIR PLANS VIEW */
export const AboutMissionView: React.FC<{
  lang: LanguageCode;
  onRestartTour: () => void;
}> = ({lang, onRestartTour}) => {
  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-medium text-[var(--accent-emerald)]">
              {lang === 'es' ? 'Compromiso sin conflictos de interés' : 'Zero-conflict empowerment mission'}
            </p>
            <h1 className="mt-1 font-display text-2xl font-bold">
              {lang === 'es' ? 'Por qué existe FinMentor' : 'Why we built FinMentor'}
            </h1>
          </div>
          <button
            type="button"
            onClick={onRestartTour}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2 text-xs font-semibold hover:border-[var(--accent-emerald)] whitespace-nowrap"
          >
            <Sparkles className="h-3.5 w-3.5 text-[var(--accent-emerald)]" aria-hidden="true" />
            <span>{lang === 'es' ? 'Ver guía de 60 segundos' : 'Replay 60-second tour'}</span>
          </button>
        </div>

        <p className="mt-4 max-w-3xl text-sm leading-relaxed text-[var(--text-secondary)]">
          {lang === 'es'
            ? 'La mayoría de las aplicaciones financieras ganan dinero vendiéndote tarjetas, préstamos caros o fondos con 2% de comisión. FinMentor hace lo contrario: te da cuentas claras directamente en tu propio equipo para que entiendas cada quincena, protejas tu salud y ocio sin culpa, y compares alternativas reales con calma.'
            : 'Most finance apps earn money by pushing high-interest credit cards, payday advances, or 2% fee funds. FinMentor puts clear, exact math on your own device so you understand every paycheck, protect health and guilt-free fun, and evaluate bank offers calmly.'}
        </p>
      </section>

      {/* Fair Plans Comparison */}
      <section className="grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-[var(--accent-emerald)] bg-[var(--bg-surface)] p-6">
          <p className="text-xs font-semibold text-[var(--accent-emerald)]">
            {lang === 'es' ? 'Uso personal y familiar' : 'Personal & family use'}
          </p>
          <h2 className="mt-1 font-display text-xl font-bold">
            {lang === 'es' ? '$0 / gratis para siempre' : '$0 / free forever'}
          </h2>
          <ul className="mt-4 space-y-2 text-xs text-[var(--text-secondary)]">
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--accent-emerald)]" aria-hidden="true" />
              <span>
                {lang === 'es'
                  ? 'Los 6 modos de perfil (incluye Reimpulso sin ingresos)'
                  : 'All 6 profile modes (including zero-income Fresh Start)'}
              </span>
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--accent-emerald)]" aria-hidden="true" />
              <span>
                {lang === 'es'
                  ? 'Historial de movimientos, lectura privada de extractos y rotación de suscripciones'
                  : 'Activity history, private statement reading & subscription rotation'}
              </span>
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--accent-emerald)]" aria-hidden="true" />
              <span>
                {lang === 'es'
                  ? 'Simulador de deudas, proyecciones y glosario sin conexión'
                  : 'Debt simulator, savings projections & offline glossary'}
              </span>
            </li>
          </ul>
        </div>

        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
          <p className="text-xs font-semibold text-[var(--text-muted)]">
            {lang === 'es' ? 'Próximamente · Sin trucos ni cobros ocultos' : 'Coming soon · No hidden traps'}
          </p>
          <h2 className="mt-1 font-display text-xl font-bold">
            {lang === 'es' ? 'Para negocios y cooperativas' : 'For businesses & communities'}
          </h2>
          <ul className="mt-4 space-y-2 text-xs text-[var(--text-secondary)]">
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
              <span>
                {lang === 'es'
                  ? 'Respaldo privado y cifrado entre tus dispositivos (opcional)'
                  : 'Optional private encrypted backup across your devices'}
              </span>
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
              <span>
                {lang === 'es'
                  ? 'Billeteras separadas para varios negocios e impuestos'
                  : 'Separate wallets for multiple businesses and taxes'}
              </span>
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
              <span>
                {lang === 'es'
                  ? 'Programas de bienestar financiero para cooperativas y pequeñas empresas'
                  : 'Financial wellness programs for credit unions and small businesses'}
              </span>
            </li>
          </ul>
        </div>
      </section>
    </div>
  );
};

/* 3. PRIVACY & DATA CONTROLS VIEW */
interface PrivacyVaultProps {
  state: AppState;
  onToggleLocalOnly: () => void;
  onToggleAiEnabled: () => void;
  onExportJson: () => void;
  onWipeAllData: () => void;
}

export const PrivacyVaultView: React.FC<PrivacyVaultProps> = ({
  state,
  onToggleLocalOnly,
  onToggleAiEnabled,
  onExportJson,
  onWipeAllData,
}) => {
  const {profile} = state;
  const lang = profile.language;
  const copy = UI_COPY[lang];
  const [confirmWipe, setConfirmWipe] = useState(false);

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
        <div className="flex items-center gap-2 text-xs font-semibold text-[var(--accent-emerald)]">
          <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          <span>{lang === 'es' ? 'Tú tienes el control' : 'You stay in control'}</span>
        </div>
        <h1 className="mt-1 font-display text-2xl font-bold">
          {lang === 'es' ? 'Privacidad y tus datos' : 'Privacy & your data'}
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-[var(--text-secondary)]">
          {lang === 'es'
            ? 'FinMentor nunca te pide usuarios ni contraseñas bancarias. Tus movimientos se guardan de forma privada únicamente dentro de este navegador.'
            : 'FinMentor never asks for bank logins or passwords. Your entries stay saved privately inside this browser only.'}
        </p>

        <div className="mt-6 divide-y divide-[var(--border-hairline)]">
          <div className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-semibold">
                {lang === 'es'
                  ? 'Guardar solo en este equipo'
                  : 'Keep everything on this device only'}
              </p>
              <p className="text-xs text-[var(--text-secondary)]">
                {profile.privacySettings.localOnly
                  ? lang === 'es'
                    ? 'Activado: bloquea sincronización e IA en la nube; nada sale de tu equipo.'
                    : 'On: blocks cloud sync and online AI; zero data leaves your device.'
                  : lang === 'es'
                    ? 'Listo para respaldo en la nube cuando esté disponible (por ahora sigue en tu equipo).'
                    : 'Ready for optional cloud backup once available (still stays on this device today).'}
              </p>
            </div>
            <button
              type="button"
              onClick={onToggleLocalOnly}
              aria-pressed={profile.privacySettings.localOnly}
              className={`min-h-[40px] rounded-lg px-4 py-2 text-xs font-semibold whitespace-nowrap ${
                profile.privacySettings.localOnly
                  ? 'bg-[var(--accent-emerald)] text-[var(--btn-primary-text)]'
                  : 'fm-btn-secondary'
              }`}
            >
              {profile.privacySettings.localOnly
                ? lang === 'es'
                  ? 'Solo en este equipo'
                  : 'This device only'
                : lang === 'es'
                  ? 'Respaldo futuro listo'
                  : 'Future backup ready'}
            </button>
          </div>

          <div className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-semibold">
                {lang === 'es' ? 'Ayuda del tutor en línea' : 'Online tutor assistance'}
              </p>
              <p className="text-xs text-[var(--text-secondary)]">
                {lang === 'es'
                  ? 'Si la apagas, nunca se envían consultas por internet. Todos los cálculos y el glosario siguen funcionando igual.'
                  : 'Turn this off to block all online questions. Every calculator and the full glossary stay available offline.'}
              </p>
            </div>
            <button
              type="button"
              onClick={onToggleAiEnabled}
              aria-pressed={profile.privacySettings.aiEnabled}
              className={`min-h-[40px] rounded-lg px-4 py-2 text-xs font-semibold whitespace-nowrap ${
                profile.privacySettings.aiEnabled
                  ? 'bg-[var(--accent-emerald)] text-[var(--btn-primary-text)]'
                  : 'fm-btn-secondary'
              }`}
            >
              {profile.privacySettings.aiEnabled
                ? lang === 'es'
                  ? 'Activado (resumen + consulta)'
                  : 'On (summary + question)'
                : lang === 'es'
                  ? 'Apagado (solo sin conexión)'
                  : 'Off (offline guide only)'}
            </button>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-3 border-t border-[var(--border-hairline)] pt-5">
          <button
            type="button"
            onClick={onExportJson}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2 text-xs font-semibold hover:border-[var(--accent-emerald)]"
          >
            <Download className="h-4 w-4 text-[var(--accent-emerald)]" aria-hidden="true" />
            <span>{copy.actions.exportBackup}</span>
          </button>

          <button
            type="button"
            onClick={() => setConfirmWipe(true)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--accent-terracotta)]/40 bg-[var(--accent-terracotta-soft)] px-4 py-2 text-xs font-semibold text-[var(--accent-terracotta)]"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            <span>{copy.actions.wipeData}</span>
          </button>
        </div>

        <p className="mt-4 flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
          <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>
            {lang === 'es'
              ? 'Sin sellos falsos ni promesas vacías: cada botón de arriba aplica directamente en tu dispositivo.'
              : 'No fake badges or empty claims: every switch above runs directly on your device.'}
          </span>
        </p>
      </section>

      {confirmWipe && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="wipe-confirm-title"
        >
          <div className="w-full max-w-sm rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 shadow-2xl">
            <h2 id="wipe-confirm-title" className="font-display text-lg font-semibold">
              {lang === 'es' ? '¿Borrar tus datos de este equipo?' : 'Erase your data from this device?'}
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
              {lang === 'es'
                ? 'Se eliminará tu perfil y tus movimientos guardados en este navegador y volverás a la pantalla inicial.'
                : 'This removes your saved profile and entries from this browser and returns you to the start screen.'}
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmWipe(false)}
                className="min-h-[40px] rounded-lg border border-[var(--border-hairline)] px-4 py-2 text-xs font-medium"
              >
                {lang === 'es' ? 'Cancelar' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmWipe(false);
                  onWipeAllData();
                }}
                className="min-h-[40px] rounded-lg bg-[var(--accent-terracotta)] px-4 py-2 text-xs font-semibold text-[var(--btn-primary-text)]"
              >
                {lang === 'es' ? 'Sí, borrar todo' : 'Yes, erase all'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
