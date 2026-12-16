import React, {useState} from 'react';
import {Copy, FileText, ShieldCheck, Trash2} from 'lucide-react';
import type {AppState, MentorMode} from '../types/finance';
import {MediaAttachmentsPanel} from './MediaAttachmentsPanel';
import {
  buildTutorSituationSummary,
  type TutorSavedNote,
} from '../services/tutorSessionService';

interface TutorToolsPanelProps {
  state: AppState;
  notes: TutorSavedNote[];
  onAskTutor: (prompt: string, mode: MentorMode) => void;
  onSaveNote: (note: TutorSavedNote) => void;
  onDeleteNote: (id: string) => void;
  onNavigateSimulator: () => void;
  onCreateSavingsGoal: (title: string, targetAmount: number) => void;
  onReferenceAttachment: (prompt: string) => void;
}

export const TutorToolsPanel: React.FC<TutorToolsPanelProps> = ({
  state,
  notes,
  onAskTutor,
  onSaveNote,
  onDeleteNote,
  onNavigateSimulator,
  onCreateSavingsGoal,
  onReferenceAttachment,
}) => {
  const lang = state.profile.language;
  const [summary, setSummary] = useState('');
  const [goalNoteId, setGoalNoteId] = useState<string | null>(null);
  const [goalTitle, setGoalTitle] = useState('');
  const [goalTarget, setGoalTarget] = useState('');
  const [offerAmount, setOfferAmount] = useState('');
  const [offerMonths, setOfferMonths] = useState('');
  const [offerApr, setOfferApr] = useState('');
  const [offerInstallment, setOfferInstallment] = useState('');
  const [offerError, setOfferError] = useState('');

  const makeNote = (title: string, body: string, kind: 'note' | 'plan'): TutorSavedNote => ({
    id: typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `tutor_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    title: title.slice(0, 120),
    body: body.slice(0, 6_000),
    kind,
    createdAtIso: new Date().toISOString(),
  });

  const handleSummarize = () => {
    setSummary(buildTutorSituationSummary(state, lang));
  };

  const handleCopy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Copy is optional when clipboard access is unavailable.
    }
  };

  const handleSaveSummary = () => {
    if (!summary) return;
    onSaveNote(makeNote(
      lang === 'es' ? 'Resumen de mi situación' : 'My situation summary',
      summary,
      'note',
    ));
  };

  const handleOfferReview = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const amount = Number(offerAmount);
    const months = Number(offerMonths);
    const apr = offerApr ? Number(offerApr) : null;
    const installment = offerInstallment ? Number(offerInstallment) : null;
    if (
      !Number.isFinite(amount) || amount <= 0 || !Number.isInteger(months) || months <= 0 ||
      (apr === null && installment === null) ||
      (apr !== null && (!Number.isFinite(apr) || apr <= 0)) ||
      (installment !== null && (!Number.isFinite(installment) || installment <= 0))
    ) {
      setOfferError(
        lang === 'es'
          ? 'Indica un monto, un plazo y una tasa anual o una cuota mensual válidos.'
          : 'Enter a valid amount, term, and either an annual rate or monthly payment.',
      );
      return;
    }
    setOfferError('');
    const details = [
      `${lang === 'es' ? 'monto' : 'amount'} ${state.profile.currency} ${amount}`,
      `${lang === 'es' ? 'plazo' : 'term'} ${months} ${lang === 'es' ? 'meses' : 'months'}`,
      apr !== null ? `${lang === 'es' ? 'tasa anual' : 'annual rate'} ${apr}%` : '',
      installment !== null
        ? `${lang === 'es' ? 'cuota mensual' : 'monthly payment'} ${state.profile.currency} ${installment}`
        : '',
    ].filter(Boolean).join(', ');
    const prompt = lang === 'es'
      ? `Revisa esta oferta bancaria antes de firmar: ${details}. Calcula el costo total aproximado, señala los riesgos y dime qué debo confirmar.`
      : `Review this bank offer before I sign: ${details}. Estimate the total cost, flag the risks, and tell me what to confirm.`;
    onAskTutor(prompt, 'bank_offer');
  };

  const handleCreateGoal = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const target = Number(goalTarget);
    if (!goalTitle.trim() || !Number.isFinite(target) || target <= 0) return;
    onCreateSavingsGoal(goalTitle.trim(), target);
    setGoalNoteId(null);
    setGoalTitle('');
    setGoalTarget('');
  };

  return (
    <aside className="min-w-0 space-y-4 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-5">
      <h2 className="font-display text-lg font-semibold">
        {lang === 'es' ? 'Herramientas del Tutor' : 'Tutor tools'}
      </h2>

      <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-[var(--accent-emerald)]" aria-hidden="true" />
          <h3 className="text-xs font-semibold">
            {lang === 'es' ? 'Resumen rápido' : 'Quick summary'}
          </h3>
        </div>
        <p className="mt-1.5 text-[11px] leading-relaxed text-[var(--text-secondary)]">
          {lang === 'es'
            ? 'Reúne cifras aproximadas de tu situación sin incluir datos personales.'
            : 'Bring together estimated figures without including personal details.'}
        </p>
        <button
          type="button"
          onClick={handleSummarize}
          className="fm-btn-secondary mt-3 min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-semibold"
        >
          {lang === 'es' ? 'Resumir mi situación' : 'Summarize my situation'}
        </button>
        {summary && (
          <div className="mt-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3">
            <p className="whitespace-pre-line text-[11px] leading-relaxed text-[var(--text-secondary)]">{summary}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button type="button" onClick={() => void handleCopy(summary)} className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-2.5 text-[11px] font-semibold text-[var(--accent-emerald)] hover:bg-[var(--accent-emerald-soft)]">
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                {lang === 'es' ? 'Copiar' : 'Copy'}
              </button>
              <button type="button" onClick={handleSaveSummary} className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-2.5 text-[11px] font-semibold text-[var(--accent-emerald)] hover:bg-[var(--accent-emerald-soft)]">
                <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                {lang === 'es' ? 'Guardar como nota' : 'Save as note'}
              </button>
            </div>
          </div>
        )}
      </section>

      <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5">
        <h3 className="text-xs font-semibold">
          {lang === 'es' ? 'Revisar oferta o impacto' : 'Review an offer or impact'}
        </h3>
        <details className="mt-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3">
          <summary className="cursor-pointer text-xs font-semibold text-[var(--text-primary)]">
            {lang === 'es' ? 'Revisar una oferta en un toque' : 'Check an offer in one step'}
          </summary>
          <form onSubmit={handleOfferReview} className="mt-3 space-y-2.5">
            <div className="grid min-w-0 grid-cols-2 gap-2">
              <label className="min-w-0 text-[11px] text-[var(--text-secondary)]">
                {lang === 'es' ? `Monto (${state.profile.currency})` : `Amount (${state.profile.currency})`}
                <input type="number" inputMode="decimal" min="0.01" step="any" value={offerAmount} onChange={(event) => setOfferAmount(event.target.value)} className="mt-1 min-h-[38px] w-full min-w-0 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 text-xs" />
              </label>
              <label className="min-w-0 text-[11px] text-[var(--text-secondary)]">
                {lang === 'es' ? 'Plazo (meses)' : 'Term (months)'}
                <input type="number" inputMode="numeric" min="1" step="1" value={offerMonths} onChange={(event) => setOfferMonths(event.target.value)} className="mt-1 min-h-[38px] w-full min-w-0 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 text-xs" />
              </label>
              <label className="min-w-0 text-[11px] text-[var(--text-secondary)]">
                {lang === 'es' ? 'Tasa anual (%)' : 'Annual rate (%)'}
                <input type="number" inputMode="decimal" min="0.01" step="any" value={offerApr} onChange={(event) => setOfferApr(event.target.value)} className="mt-1 min-h-[38px] w-full min-w-0 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 text-xs" />
              </label>
              <label className="min-w-0 text-[11px] text-[var(--text-secondary)]">
                {lang === 'es' ? `Cuota mensual (${state.profile.currency})` : `Monthly payment (${state.profile.currency})`}
                <input type="number" inputMode="decimal" min="0.01" step="any" value={offerInstallment} onChange={(event) => setOfferInstallment(event.target.value)} className="mt-1 min-h-[38px] w-full min-w-0 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 text-xs" />
              </label>
            </div>
            <p className="text-[11px] text-[var(--text-muted)]">
              {lang === 'es' ? 'Completa la tasa anual o la cuota mensual.' : 'Enter either the annual rate or monthly payment.'}
            </p>
            {offerError && <p role="alert" className="text-[11px] text-[var(--accent-terracotta)]">{offerError}</p>}
            <button type="submit" className="fm-btn-secondary min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-semibold">
              {lang === 'es' ? 'Analizar oferta' : 'Review offer'}
            </button>
          </form>
        </details>
        <button type="button" onClick={onNavigateSimulator} className="mt-2 min-h-[38px] text-left text-xs font-semibold text-[var(--accent-emerald)] underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)]">
          {lang === 'es' ? 'Calcular impacto en Simulador' : 'Calculate impact in Simulator'}
        </button>
      </section>

      <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold">
            {lang === 'es' ? 'Notas y planes' : 'Notes and plans'}
          </h3>
          <span className="text-[11px] text-[var(--text-muted)]">{notes.length}</span>
        </div>
        {notes.length === 0 ? (
          <p className="mt-2 rounded-lg bg-[var(--bg-surface)] p-3 text-[11px] text-[var(--text-muted)]">
            {lang === 'es' ? 'Las notas y planes que guardes aparecerán aquí.' : 'Saved notes and plans will appear here.'}
          </p>
        ) : (
          <ul className="mt-2 space-y-2">
            {notes.map((note) => (
              <li key={note.id} className="min-w-0 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--accent-emerald)]">
                  {note.kind === 'plan' ? lang === 'es' ? 'Plan' : 'Plan' : lang === 'es' ? 'Nota' : 'Note'}
                </p>
                <h4 className="mt-1 break-words text-xs font-semibold">{note.title}</h4>
                <p className="mt-1 whitespace-pre-line break-words text-[11px] leading-relaxed text-[var(--text-secondary)]">{note.body}</p>
                <div className="mt-2 flex flex-wrap gap-1">
                  <button type="button" onClick={() => void handleCopy(`${note.title}\n${note.body}`)} className="inline-flex min-h-[34px] items-center gap-1 rounded-md px-2 text-[11px] font-semibold text-[var(--accent-emerald)] hover:bg-[var(--accent-emerald-soft)]">
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    {lang === 'es' ? 'Copiar' : 'Copy'}
                  </button>
                  {note.kind === 'plan' && (
                    <button
                      type="button"
                      onClick={() => {
                        setGoalNoteId(note.id);
                        setGoalTitle(note.title);
                        setGoalTarget('');
                      }}
                      className="inline-flex min-h-[34px] items-center rounded-md px-2 text-[11px] font-semibold text-[var(--accent-emerald)] hover:bg-[var(--accent-emerald-soft)]"
                    >
                      {lang === 'es' ? 'Crear meta de ahorro' : 'Create savings goal'}
                    </button>
                  )}
                  <button type="button" onClick={() => onDeleteNote(note.id)} aria-label={lang === 'es' ? `Eliminar ${note.title}` : `Delete ${note.title}`} className="ml-auto inline-flex min-h-[34px] min-w-[34px] items-center justify-center rounded-md text-[var(--text-muted)] hover:bg-[var(--accent-terracotta-soft)] hover:text-[var(--accent-terracotta)]">
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
                {goalNoteId === note.id && (
                  <form onSubmit={handleCreateGoal} className="mt-2 space-y-2 border-t border-[var(--border-hairline)] pt-2">
                    <label className="block text-[11px] text-[var(--text-secondary)]">
                      {lang === 'es' ? 'Nombre de la meta' : 'Goal name'}
                      <input required maxLength={120} value={goalTitle} onChange={(event) => setGoalTitle(event.target.value)} className="mt-1 min-h-[38px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 text-xs" />
                    </label>
                    <label className="block text-[11px] text-[var(--text-secondary)]">
                      {lang === 'es' ? `Monto objetivo (${state.profile.currency})` : `Target amount (${state.profile.currency})`}
                      <input required type="number" inputMode="decimal" min="0.01" step="0.01" value={goalTarget} onChange={(event) => setGoalTarget(event.target.value)} className="mt-1 min-h-[38px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 text-xs" />
                    </label>
                    <div className="flex gap-2">
                      <button type="submit" className="fm-btn-gradient min-h-[36px] rounded-lg px-3 text-[11px] font-semibold">
                        {lang === 'es' ? 'Guardar meta' : 'Save goal'}
                      </button>
                      <button type="button" onClick={() => setGoalNoteId(null)} className="min-h-[36px] rounded-lg px-3 text-[11px] font-semibold text-[var(--text-secondary)]">
                        {lang === 'es' ? 'Cancelar' : 'Cancel'}
                      </button>
                    </div>
                  </form>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
      <MediaAttachmentsPanel
        scope="tutor"
        lang={lang}
        region={state.profile.region}
        defaultExpanded={false}
        title={lang === 'es' ? 'Archivos de apoyo' : 'Reference files'}
        onReferenceInTutor={onReferenceAttachment}
      />
    </aside>
  );
};
