import React, {useRef, useState} from 'react';
import {
  AlertTriangle,
  Download,
  FileSpreadsheet,
  PauseCircle,
  PlayCircle,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  AppState,
  SubscriptionItem,
  Transaction,
  TransactionCategory,
} from '../types/finance';
import {
  CATEGORY_LABELS,
  formatCurrency,
  getSubDisplayName,
  getTxDisplayDescription,
} from '../services/i18nService';
import {
  type CsvImportResult,
  type DuplicateMatch,
  type NumericAmountFormat,
  getImportErrorMessage,
  getSampleCsvForRegion,
  parseEphemeralCsv,
  partitionImportDuplicates,
} from '../services/importerService';
import type {DateOrderHint} from '../services/dateService';
import {
  downloadTransactionsCsv,
  downloadTransactionsXlsx,
  parseUploadedSpreadsheetFile,
} from '../services/excelService';

interface LedgerCsvViewProps {
  state: AppState;
  onImportTransactions: (txs: Transaction[], subs: SubscriptionItem[]) => void;
  onDeleteTransaction: (id: string) => void;
  onToggleSubscriptionRotation: (id: string) => void;
  onOpenQuickLog: () => void;
}

interface PendingImportReview {
  uniqueToImport: Transaction[];
  duplicates: DuplicateMatch[];
  includeDuplicateIds: Record<string, boolean>;
  detectedSubscriptions: SubscriptionItem[];
  piiRedactedCount: number;
}

export const LedgerCsvView: React.FC<LedgerCsvViewProps> = ({
  state,
  onImportTransactions,
  onDeleteTransaction,
  onToggleSubscriptionRotation,
  onOpenQuickLog,
}) => {
  const {profile, transactions, subscriptions} = state;
  const lang = profile.language;
  const curr = profile.currency;
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [catFilter, setCatFilter] = useState<string>('all');
  const [walletFilter, setWalletFilter] = useState<'all' | 'personal' | 'business'>('all');
  const [amountFormat, setAmountFormat] = useState<NumericAmountFormat>('auto');
  const [dateOrder, setDateOrder] = useState<DateOrderHint>(
    profile.region === 'en-US' ? 'mdy' : 'dmy',
  );
  const [importNotice, setImportNotice] = useState<{tone: 'ok' | 'error'; text: string} | null>(
    null,
  );
  const [pendingReview, setPendingReview] = useState<PendingImportReview | null>(null);
  const [isReading, setIsReading] = useState(false);

  const finalizeImport = (
    chosen: Transaction[],
    skippedCount: number,
    subs: SubscriptionItem[],
    piiRedactedCount: number,
  ) => {
    if (chosen.length > 0) {
      const microCount = chosen.filter((t) => t.category === 'micro_leak').length;
      const microTotal = chosen
        .filter((t) => t.category === 'micro_leak')
        .reduce((sum, t) => sum + t.amount, 0);
      onImportTransactions(chosen, subs);
      const piiPhrase =
        piiRedactedCount > 0
          ? lang === 'es'
            ? `Ocultamos ${piiRedactedCount} número(s) de cuenta y descartamos el archivo original.`
            : `Hid ${piiRedactedCount} account number(s) and discarded the original file.`
          : lang === 'es'
            ? 'Descartamos el archivo original al instante.'
            : 'Discarded the original file immediately.';
      setImportNotice({
        tone: 'ok',
        text:
          lang === 'es'
            ? `Agregamos ${chosen.length} movimiento(s) en este equipo${skippedCount > 0 ? ` y omitimos ${skippedCount} coincidencia(s)` : ''}. ${piiPhrase}${microCount > 0 ? ` Detectamos ${microCount} gasto(s) hormiga (${formatCurrency(microTotal, curr)}).` : ''}`
            : `Added ${chosen.length} entry/entries on this device${skippedCount > 0 ? ` and skipped ${skippedCount} match(es)` : ''}. ${piiPhrase}${microCount > 0 ? ` Flagged ${microCount} micro-leak(s) (${formatCurrency(microTotal, curr)}).` : ''}`,
      });
    } else {
      setImportNotice({
        tone: 'ok',
        text:
          lang === 'es'
            ? `No se agregaron movimientos nuevos: se omitieron ${skippedCount} coincidencias que ya estaban guardadas.`
            : `No new entries added: skipped ${skippedCount} matching rows already saved.`,
      });
    }
    setPendingReview(null);
  };

  const processParsedResult = (parsed: CsvImportResult) => {
    if (parsed.errorCode) {
      setPendingReview(null);
      setImportNotice({tone: 'error', text: getImportErrorMessage(parsed.errorCode, lang)});
      return;
    }

    if (parsed.transactions.length === 0) {
      setPendingReview(null);
      setImportNotice({
        tone: 'error',
        text:
          lang === 'es'
            ? 'No encontramos filas válidas. Revisa que tu archivo tenga columnas de concepto y monto.'
            : 'No valid rows found. Make sure your file includes description and amount columns.',
      });
      return;
    }

    const {uniqueToImport, duplicates} = partitionImportDuplicates(
      parsed.transactions,
      transactions,
      dateOrder,
    );

    if (duplicates.length === 0) {
      finalizeImport(uniqueToImport, 0, parsed.detectedSubscriptions, parsed.piiRedactedCount);
      return;
    }

    // Pause and let the user review matches against already-saved records before skipping
    setImportNotice(null);
    setPendingReview({
      uniqueToImport,
      duplicates,
      includeDuplicateIds: {},
      detectedSubscriptions: parsed.detectedSubscriptions,
      piiRedactedCount: parsed.piiRedactedCount,
    });
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setIsReading(true);
    try {
      const parsed = await parseUploadedSpreadsheetFile(file, curr, {amountFormat, dateOrder});
      processParsedResult(parsed);
    } finally {
      setIsReading(false);
    }
  };

  const handleLoadSample = () => {
    const parsed = parseEphemeralCsv(getSampleCsvForRegion(profile.region, lang), curr, {
      amountFormat,
      dateOrder,
    });
    processParsedResult(parsed);
  };

  const handleConfirmSelected = () => {
    if (!pendingReview) return;
    const extraSelected = pendingReview.duplicates
      .filter((d) => pendingReview.includeDuplicateIds[d.incoming.id])
      .map((d) => d.incoming);
    const chosen = [...pendingReview.uniqueToImport, ...extraSelected];
    const skipped = pendingReview.duplicates.length - extraSelected.length;
    finalizeImport(
      chosen,
      skipped,
      pendingReview.detectedSubscriptions,
      pendingReview.piiRedactedCount,
    );
  };

  const handleImportAllWithDuplicates = () => {
    if (!pendingReview) return;
    const all = [
      ...pendingReview.uniqueToImport,
      ...pendingReview.duplicates.map((d) => d.incoming),
    ];
    finalizeImport(all, 0, pendingReview.detectedSubscriptions, pendingReview.piiRedactedCount);
  };

  const handleExportExcel = async () => {
    if (transactions.length === 0) return;
    await downloadTransactionsXlsx(transactions, lang);
  };

  const handleExportCsv = () => {
    if (transactions.length === 0) return;
    downloadTransactionsCsv(transactions, lang);
  };

  const query = searchTerm.toLowerCase();
  const filtered = transactions.filter((tx) => {
    const displayDesc = getTxDisplayDescription(tx, lang).toLowerCase();
    const matchesSearch =
      displayDesc.includes(query) || tx.description.toLowerCase().includes(query);
    const matchesCat = catFilter === 'all' || tx.category === catFilter;
    const matchesWallet = walletFilter === 'all' || tx.wallet === walletFilter;
    return matchesSearch && matchesCat && matchesWallet;
  });

  const activeSubsMonthly = subscriptions
    .filter((s) => s.activeInRotation)
    .reduce((sum, s) => sum + s.monthlyCost, 0);
  const pausedSubsMonthly = subscriptions
    .filter((s) => !s.activeInRotation)
    .reduce((sum, s) => sum + s.monthlyCost, 0);
  const allSubsAnnual = (activeSubsMonthly + pausedSubsMonthly) * 12;
  const reclaimedAnnual = pausedSubsMonthly * 12;

  const categories = Object.keys(CATEGORY_LABELS) as TransactionCategory[];
  const perMonthSuffix = lang === 'es' ? '/mes' : '/mo';
  const perYearSuffix = lang === 'es' ? '/año' : '/yr';

  const selectedDupCount = pendingReview
    ? pendingReview.duplicates.filter((d) => pendingReview.includeDuplicateIds[d.incoming.id]).length
    : 0;

  return (
    <div className="space-y-6">
      {/* Private Excel (.xlsx) & CSV Importer */}
      <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-medium text-[var(--accent-emerald)]">
              <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {lang === 'es'
                  ? 'Lectura privada en tu equipo · Excel (.xlsx) y CSV hasta 5 MB / 5,000 filas'
                  : 'Private on-device reading · Excel (.xlsx) & CSV up to 5 MB / 5,000 rows'}
              </span>
            </div>
            <h1 className="mt-1 font-display text-xl font-bold">
              {lang === 'es'
                ? 'Importar o descargar tus movimientos'
                : 'Import or download your activity'}
            </h1>
            <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
              {lang === 'es'
                ? 'Sube extractos en Excel (.xlsx) o CSV. Ocultamos números de tarjeta o cuenta al instante, descartamos el archivo original y conservamos compras repetidas legítimas del mismo día.'
                : 'Upload Excel (.xlsx) or CSV statements. Account and card numbers are hidden right away, the original file is discarded, and legitimate same-day repeat purchases are preserved.'}
            </p>
          </div>

        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="min-w-0">
            <label
              htmlFor="ledger-amount-format"
              className="block text-xs font-medium text-[var(--text-secondary)]"
            >
              {lang === 'es' ? 'Formato de números' : 'Number format'}
            </label>
            <select
              id="ledger-amount-format"
              value={amountFormat}
              onChange={(event) => setAmountFormat(event.target.value as NumericAmountFormat)}
              className="mt-1 min-h-[42px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-xs focus-visible:outline-2 focus-visible:outline-[var(--accent-emerald)]"
            >
              <option value="auto">{lang === 'es' ? 'Automático' : 'Automatic'}</option>
              <option value="dot_decimal">
                {lang === 'es' ? 'Punto decimal · 1,234.56' : 'Dot decimal · 1,234.56'}
              </option>
              <option value="comma_decimal">
                {lang === 'es' ? 'Coma decimal · 1.234,56' : 'Comma decimal · 1.234,56'}
              </option>
            </select>
          </div>
          <div className="min-w-0">
            <label
              htmlFor="ledger-date-order"
              className="block text-xs font-medium text-[var(--text-secondary)]"
            >
              {lang === 'es' ? 'Orden de fecha' : 'Date order'}
            </label>
            <select
              id="ledger-date-order"
              value={dateOrder}
              onChange={(event) => setDateOrder(event.target.value as DateOrderHint)}
              className="mt-1 min-h-[42px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-xs focus-visible:outline-2 focus-visible:outline-[var(--accent-emerald)]"
            >
              <option value="dmy">DD/MM/YYYY</option>
              <option value="mdy">MM/DD/YYYY</option>
            </select>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-start gap-2 sm:justify-end">
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.csv"
            onChange={(e) => void handleFileChange(e)}
            className="sr-only"
            id="csv-file-upload"
          />
          <button
            type="button"
            disabled={isReading}
            onClick={() => fileInputRef.current?.click()}
            className="fm-btn-gradient inline-flex min-h-[42px] items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold disabled:opacity-60 whitespace-nowrap"
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {isReading
                ? lang === 'es'
                  ? 'Leyendo archivo...'
                  : 'Reading file...'
                : lang === 'es'
                  ? 'Subir Excel o CSV'
                  : 'Upload Excel or CSV'}
            </span>
          </button>
          <button
            type="button"
            onClick={handleLoadSample}
            className="fm-btn-secondary inline-flex min-h-[42px] items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-medium whitespace-nowrap"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{lang === 'es' ? 'Probar ejemplo' : 'Load sample'}</span>
          </button>
        </div>

        {/* Duplicate Preview Panel (only when matching already-saved entries) */}
        {pendingReview && (
          <div
            role="region"
            aria-label={lang === 'es' ? 'Revisión de movimientos repetidos' : 'Duplicate entries review'}
            className="mt-4 rounded-xl border border-[var(--accent-ochre)]/45 bg-[var(--accent-ochre-soft)]/60 p-4"
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle
                className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-ochre)]"
                aria-hidden="true"
              />
              <div className="min-w-0 flex-1">
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                  {lang === 'es'
                    ? `Encontramos ${pendingReview.duplicates.length} coincidencia(s) con movimientos ya guardados`
                    : `Found ${pendingReview.duplicates.length} match(es) with already-saved entries`}
                </h2>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                  {lang === 'es'
                    ? `Hay ${pendingReview.uniqueToImport.length} movimiento(s) nuevos listos para agregar. Las coincidencias de abajo están desmarcadas para no repetirlas; marca cualquiera si fue una compra distinta.`
                    : `${pendingReview.uniqueToImport.length} new entry(ies) are ready to add. Matching rows below are unchecked to avoid duplicates; check any row if it was a separate real purchase.`}
                  {pendingReview.piiRedactedCount > 0 &&
                    (lang === 'es'
                      ? ` (${pendingReview.piiRedactedCount} números de cuenta ocultados.)`
                      : ` (${pendingReview.piiRedactedCount} account numbers hidden.)`)}
                </p>

                <div className="mt-3 max-h-48 divide-y divide-[var(--border-hairline)] overflow-y-auto rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
                  {pendingReview.duplicates.slice(0, 50).map((match) => {
                    const checked = Boolean(pendingReview.includeDuplicateIds[match.incoming.id]);
                    return (
                      <label
                        key={match.incoming.id}
                        className="flex cursor-pointer items-center justify-between gap-2 px-3 py-2 text-xs hover:bg-[var(--bg-canvas)]/70"
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) =>
                              setPendingReview((prev) =>
                                prev
                                  ? {
                                      ...prev,
                                      includeDuplicateIds: {
                                        ...prev.includeDuplicateIds,
                                        [match.incoming.id]: e.target.checked,
                                      },
                                    }
                                  : null,
                              )
                            }
                            className="h-4 w-4 shrink-0 accent-[var(--accent-emerald)]"
                          />
                          <span className="font-mono text-[11px] tabular-nums text-[var(--text-muted)] shrink-0">
                            {match.incoming.date}
                          </span>
                          <span className="truncate font-medium text-[var(--text-primary)]">
                            {match.incoming.description}
                          </span>
                        </span>
                        <span className="font-mono font-semibold tabular-nums shrink-0">
                          {match.incoming.type === 'income' ? '+' : '-'}
                          {formatCurrency(match.incoming.amount, curr)}
                        </span>
                      </label>
                    );
                  })}
                  {pendingReview.duplicates.length > 50 && (
                    <p className="px-3 py-2 text-[11px] text-[var(--text-muted)]">
                      {lang === 'es'
                        ? `... y ${pendingReview.duplicates.length - 50} coincidencia(s) más.`
                        : `... and ${pendingReview.duplicates.length - 50} more match(es).`}
                    </p>
                  )}
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleConfirmSelected}
                    className="fm-btn-gradient min-h-[38px] rounded-lg px-3.5 py-1.5 text-xs font-semibold"
                  >
                    {(() => {
                      const toImport = pendingReview.uniqueToImport.length + selectedDupCount;
                      const toSkip = pendingReview.duplicates.length - selectedDupCount;
                      if (toImport === 0) {
                        return lang === 'es'
                          ? `Omitir ${toSkip} coincidencia(s)`
                          : `Skip all ${toSkip} match(es)`;
                      }
                      return lang === 'es'
                        ? `Importar ${toImport} (omitir ${toSkip})`
                        : `Import ${toImport} (skip ${toSkip})`;
                    })()}
                  </button>
                  <button
                    type="button"
                    onClick={handleImportAllWithDuplicates}
                    className="min-h-[38px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium hover:border-[var(--accent-emerald)]"
                  >
                    {lang === 'es'
                      ? `Importar todo (${pendingReview.uniqueToImport.length + pendingReview.duplicates.length})`
                      : `Import all (${pendingReview.uniqueToImport.length + pendingReview.duplicates.length})`}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingReview(null)}
                    className="min-h-[38px] px-2.5 py-1.5 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  >
                    {lang === 'es' ? 'Cancelar' : 'Cancel'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {importNotice && (
          <div
            role={importNotice.tone === 'error' ? 'alert' : 'status'}
            className={`mt-4 rounded-xl border p-3 text-xs font-medium ${
              importNotice.tone === 'error'
                ? 'border-[var(--accent-terracotta)]/40 bg-[var(--accent-terracotta-soft)] text-[var(--accent-terracotta)]'
                : 'border-[var(--accent-emerald)]/30 bg-[var(--accent-emerald-soft)] text-[var(--text-primary)]'
            }`}
          >
            {importNotice.text}
          </div>
        )}

        {/* Export row */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-3.5">
          <p className="text-[11px] text-[var(--text-muted)]">
            {lang === 'es'
              ? 'Exporta tu historial limpio para abrirlo en Excel o Hojas de cálculo (formato antiguo .xls desactivado por seguridad).'
              : 'Download your clean history for Excel or Sheets (legacy .xls files are blocked for safety).'}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={transactions.length === 0}
              onClick={() => void handleExportExcel()}
              className="fm-btn-secondary inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium disabled:opacity-45 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5 text-[var(--accent-emerald)]" aria-hidden="true" />
              <span>{lang === 'es' ? 'Descargar Excel (.xlsx)' : 'Download Excel (.xlsx)'}</span>
            </button>
            <button
              type="button"
              disabled={transactions.length === 0}
              onClick={handleExportCsv}
              className="fm-btn-secondary inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium disabled:opacity-45 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5 text-[var(--text-secondary)]" aria-hidden="true" />
              <span>{lang === 'es' ? 'Descargar CSV' : 'Download CSV'}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Digital Subscriptions & Smart Monthly Rotation */}
      <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold">
              {lang === 'es'
                ? 'Suscripciones y rotación mensual'
                : 'Digital subscriptions & monthly rotation'}
            </h2>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              {lang === 'es'
                ? 'Deja 1 o 2 plataformas activas al mes y pausa el resto sin renunciar a tu entretenimiento.'
                : 'Keep 1–2 platforms active each month and pause idle ones without giving up fun.'}
            </p>
          </div>
          <div className="text-left sm:text-right">
            <p className="text-xs text-[var(--text-muted)]">
              {lang === 'es' ? 'Costo anual si pagas todas' : 'Annual cost keeping all active'}:{' '}
              <span className="font-mono font-semibold tabular-nums">
                {formatCurrency(allSubsAnnual, curr)}
              </span>
            </p>
            <p className="font-mono text-sm font-bold tabular-nums text-[var(--accent-emerald)]">
              {lang === 'es' ? 'Ahorro al año:' : 'Saved per year:'}{' '}
              {formatCurrency(reclaimedAnnual, curr)}
            </p>
          </div>
        </div>

        {subscriptions.length === 0 ? (
          <p className="mt-4 text-xs text-[var(--text-muted)]">
            {lang === 'es'
              ? 'Todavía no hay suscripciones registradas. Prueba el archivo de ejemplo para detectarlas automáticamente.'
              : 'No subscriptions recorded yet. Load the sample file to spot recurring passes automatically.'}
          </p>
        ) : (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {subscriptions.map((sub) => {
              const subName = getSubDisplayName(sub, lang);
              return (
                <div
                  key={sub.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{subName}</p>
                    <p className="font-mono text-xs tabular-nums text-[var(--text-secondary)]">
                      {formatCurrency(sub.monthlyCost, curr)}
                      {perMonthSuffix} · {formatCurrency(sub.monthlyCost * 12, curr)}
                      {perYearSuffix}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleSubscriptionRotation(sub.id)}
                    aria-label={
                      lang === 'es'
                        ? `${sub.activeInRotation ? 'Pausar' : 'Activar'} ${subName}`
                        : `${sub.activeInRotation ? 'Pause' : 'Activate'} ${subName}`
                    }
                    className={`inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                      sub.activeInRotation
                        ? 'bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)]'
                        : 'bg-[var(--bg-subtle)] text-[var(--text-muted)]'
                    }`}
                  >
                    {sub.activeInRotation ? (
                      <>
                        <PlayCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{lang === 'es' ? 'Activa' : 'Active'}</span>
                      </>
                    ) : (
                      <>
                        <PauseCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{lang === 'es' ? 'Pausada' : 'Paused'}</span>
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Activity Table */}
      <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <h2 className="font-display text-lg font-semibold">
            {lang === 'es' ? 'Historial de movimientos' : 'Activity history'}{' '}
            <span className="font-mono text-sm font-normal tabular-nums text-[var(--text-muted)]">
              ({filtered.length})
            </span>
          </h2>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]"
                aria-hidden="true"
              />
              <label htmlFor="ledger-search" className="sr-only">
                {lang === 'es' ? 'Buscar movimientos' : 'Search entries'}
              </label>
              <input
                id="ledger-search"
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={lang === 'es' ? 'Buscar...' : 'Search...'}
                className="min-h-[38px] w-full max-w-[180px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] pl-8 pr-3 text-xs"
              />
            </div>

            <label htmlFor="ledger-cat-filter" className="sr-only">
              {lang === 'es' ? 'Filtrar por categoría' : 'Filter by category'}
            </label>
            <select
              id="ledger-cat-filter"
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value)}
              className="min-h-[38px] max-w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 text-xs"
            >
              <option value="all">{lang === 'es' ? 'Todas las categorías' : 'All categories'}</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {CATEGORY_LABELS[c][lang]}
                </option>
              ))}
            </select>

            {profile.mode === 'freelancer' && (
              <select
                aria-label={lang === 'es' ? 'Filtrar billetera' : 'Filter wallet'}
                value={walletFilter}
                onChange={(e) => setWalletFilter(e.target.value as 'all' | 'personal' | 'business')}
                className="min-h-[38px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 text-xs"
              >
                <option value="all">{lang === 'es' ? 'Todas las billeteras' : 'All wallets'}</option>
                <option value="personal">Personal</option>
                <option value="business">{lang === 'es' ? 'Negocio' : 'Business'}</option>
              </select>
            )}

            <button
              type="button"
              onClick={onOpenQuickLog}
              className="fm-btn-secondary inline-flex min-h-[38px] items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold"
            >
              <Plus className="h-3.5 w-3.5 text-[var(--accent-emerald)]" aria-hidden="true" />
              <span>{lang === 'es' ? 'Agregar' : 'Add'}</span>
            </button>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="py-10 text-center">
            <p className="text-sm text-[var(--text-secondary)]">
              {lang === 'es'
                ? 'Aún no hay movimientos que coincidan con este filtro.'
                : 'No entries match this filter yet.'}
            </p>
            <button
              type="button"
              onClick={onOpenQuickLog}
              className="fm-btn-gradient mt-3 inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{lang === 'es' ? 'Registrar primer movimiento' : 'Log first entry'}</span>
            </button>
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[540px] text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border-hairline)] text-[var(--text-muted)]">
                  <th className="py-2.5 pr-3 font-medium">{lang === 'es' ? 'Fecha' : 'Date'}</th>
                  <th className="py-2.5 pr-3 font-medium">{lang === 'es' ? 'Concepto' : 'Description'}</th>
                  <th className="py-2.5 pr-3 font-medium">{lang === 'es' ? 'Categoría' : 'Category'}</th>
                  <th className="py-2.5 pr-3 text-right font-medium">{lang === 'es' ? 'Monto' : 'Amount'}</th>
                  <th className="py-2.5 text-right font-medium">{lang === 'es' ? 'Acción' : 'Action'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {filtered.map((tx) => {
                  const displayDesc = getTxDisplayDescription(tx, lang);
                  return (
                    <tr key={tx.id} className="hover:bg-[var(--bg-canvas)]/60">
                      <td className="py-3 pr-3 font-mono tabular-nums text-[var(--text-secondary)]">
                        {tx.date}
                      </td>
                      <td className="py-3 pr-3 font-medium text-[var(--text-primary)]">
                        {displayDesc}
                        {tx.wallet === 'business' && (
                          <span className="ml-2 text-[11px] text-[var(--accent-emerald)]">
                            · {lang === 'es' ? 'Negocio' : 'Business'}
                          </span>
                        )}
                      </td>
                      <td className="py-3 pr-3 text-[var(--text-secondary)]">
                        {CATEGORY_LABELS[tx.category][lang]}
                      </td>
                      <td
                        className={`py-3 pr-3 text-right font-mono font-semibold tabular-nums ${
                          tx.type === 'income'
                            ? 'text-[var(--accent-emerald)]'
                            : tx.category === 'micro_leak'
                              ? 'text-[var(--accent-terracotta)]'
                              : 'text-[var(--text-primary)]'
                        }`}
                      >
                        {tx.type === 'income' ? '+' : '-'}
                        {formatCurrency(tx.amount, curr)}
                      </td>
                      <td className="py-3 text-right">
                        <button
                          type="button"
                          onClick={() => onDeleteTransaction(tx.id)}
                          aria-label={
                            lang === 'es'
                              ? `Eliminar '${displayDesc}'`
                              : `Delete '${displayDesc}'`
                          }
                          className="inline-flex min-h-[34px] min-w-[34px] items-center justify-center rounded-md text-[var(--text-muted)] hover:bg-[var(--accent-terracotta-soft)] hover:text-[var(--accent-terracotta)]"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
