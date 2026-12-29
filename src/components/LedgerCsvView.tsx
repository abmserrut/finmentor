import React, {useRef, useState} from 'react';
import {
  AlertTriangle,
  ChevronDown,
  Download,
  FileSpreadsheet,
  PauseCircle,
  Pencil,
  PlayCircle,
  Plus,
  Save,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  AppState,
  DebtAccount,
  SubscriptionItem,
  Transaction,
  TransactionCategory,
} from '../types/finance';
import type {RecurringCandidate} from '../services/financeService';
import {detectRecurringCandidates} from '../services/financeService';
import {formatLocalizedDate} from '../services/dateService';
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
  type SpreadsheetColumnMapping,
  type SpreadsheetMappingPreview,
  getImportErrorMessage,
  getSampleCsvForRegion,
  parseEphemeralCsv,
  partitionImportDuplicates,
  previewCsvMapping,
} from '../services/importerService';
import {normalizeDateInput, type DateOrderHint} from '../services/dateService';
import {BankPortabilityPanel} from './BankPortabilityPanel';
import {MediaAttachmentsPanel} from './MediaAttachmentsPanel';
import {Disclosure} from './ui/Disclosure';
import {
  downloadTransactionsCsv,
  downloadTransactionsXlsx,
  parseUploadedSpreadsheetFile,
  previewUploadedSpreadsheetMapping,
} from '../services/excelService';

interface LedgerCsvViewProps {
  state: AppState;
  onImportTransactions: (txs: Transaction[], subs: SubscriptionItem[]) => void;
  onDeleteTransaction: (id: string) => void;
  onEditTransaction: (transaction: Transaction) => void;
  onToggleSubscriptionRotation: (id: string) => void;
  onDeleteSubscription: (id: string) => void;
  onConfirmRecurringCandidate: (candidate: RecurringCandidate) => void;
  onDismissRecurringCandidate: (key: string) => void;
  debts: DebtAccount[];
  onOpenQuickLog: () => void;
}

interface TransactionDraft {
  date: string;
  description: string;
  amount: string;
  type: Transaction['type'];
  category: TransactionCategory;
  wallet: Transaction['wallet'];
  debtId: string;
}

interface PendingImportReview {
  uniqueToImport: Transaction[];
  duplicates: DuplicateMatch[];
  includeDuplicateIds: Record<string, boolean>;
  detectedSubscriptions: SubscriptionItem[];
  piiRedactedCount: number;
}

interface PendingMappingPreview {
  file: File | null;
  csvText: string | null;
  preview: SpreadsheetMappingPreview;
  mapping: SpreadsheetColumnMapping;
}

export const LedgerCsvView: React.FC<LedgerCsvViewProps> = ({
  state,
  onImportTransactions,
  onDeleteTransaction,
  onEditTransaction,
  onToggleSubscriptionRotation,
  onDeleteSubscription,
  onConfirmRecurringCandidate,
  onDismissRecurringCandidate,
  debts,
  onOpenQuickLog,
}) => {
  const {profile, transactions, subscriptions} = state;
  const [pendingDeleteSubId, setPendingDeleteSubId] = useState<string | null>(null);
  const [recurringOpen, setRecurringOpen] = useState(false);
  const [importOpenSignal, setImportOpenSignal] = useState(0);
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
  const [pendingMappingPreview, setPendingMappingPreview] =
    useState<PendingMappingPreview | null>(null);
  const [pastedCsv, setPastedCsv] = useState('');
  const [isReading, setIsReading] = useState(false);
  const [editingTransactionId, setEditingTransactionId] = useState<string | null>(null);
  const [transactionDraft, setTransactionDraft] = useState<TransactionDraft | null>(null);
  const [editError, setEditError] = useState('');

  const beginEditing = (transaction: Transaction) => {
    setEditingTransactionId(transaction.id);
    setTransactionDraft({
      date: transaction.date,
      description: transaction.description,
      amount: String(transaction.amount),
      type: transaction.type,
      category: transaction.category,
      wallet: transaction.wallet,
      debtId: transaction.debtId ?? '',
    });
    setEditError('');
  };

  const cancelEditing = () => {
    setEditingTransactionId(null);
    setTransactionDraft(null);
    setEditError('');
  };

  const saveEditedTransaction = (
    event: React.FormEvent<HTMLFormElement>,
    original: Transaction,
  ) => {
    event.preventDefault();
    if (!transactionDraft) return;

    const date = normalizeDateInput(transactionDraft.date, dateOrder);
    const amountValue = Number(transactionDraft.amount);
    const amount = Math.round((amountValue + Number.EPSILON) * 100) / 100;
    if (!date) {
      setEditError(
        lang === 'es'
          ? 'Ingresa una fecha válida (AAAA-MM-DD o DD/MM/AAAA).'
          : 'Enter a valid date (YYYY-MM-DD or MM/DD/YYYY).',
      );
      return;
    }
    if (!transactionDraft.description.trim()) {
      setEditError(
        lang === 'es' ? 'La descripción no puede estar vacía.' : 'Description cannot be empty.',
      );
      return;
    }
    if (!Number.isFinite(amountValue) || !Number.isFinite(amount) || amount <= 0) {
      setEditError(
        lang === 'es' ? 'Ingresa un monto válido mayor que cero.' : 'Enter a valid amount above zero.',
      );
      return;
    }

    onEditTransaction({
      ...original,
      date,
      description: transactionDraft.description.trim(),
      localizedDescription: undefined,
      amount,
      type: transactionDraft.type,
      category: transactionDraft.category,
      wallet: transactionDraft.wallet,
      debtId:
        transactionDraft.type === 'expense' &&
        transactionDraft.category === 'debt_payment' &&
        transactionDraft.debtId
          ? transactionDraft.debtId
          : undefined,
      debtPaymentApplied: undefined,
    });
    cancelEditing();
  };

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
            : `Added ${chosen.length} entry/entries on this device${skippedCount > 0 ? ` and skipped ${skippedCount} match(es)` : ''}. ${piiPhrase}${microCount > 0 ? ` Flagged ${microCount} small purchase(s) (${formatCurrency(microTotal, curr)}).` : ''}`,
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
      setImportNotice({
        tone: 'error',
        text:
          parsed.errorCode === 'ARCHIVE_EXPANSION_LIMIT'
            ? lang === 'es'
              ? 'Bloqueamos este Excel porque su contenido comprimido excede los límites de seguridad. Prueba con un archivo más pequeño.'
              : 'This workbook was blocked because its expanded contents exceed safety limits. Try a smaller file.'
            : getImportErrorMessage(parsed.errorCode, lang),
      });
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
      setPendingMappingPreview(null);
      setImportNotice(null);
      const preview = await previewUploadedSpreadsheetMapping(file);
      if ('ok' in preview) {
        setImportNotice({
          tone: 'error',
          text:
            preview.errorCode === 'ARCHIVE_EXPANSION_LIMIT'
              ? lang === 'es'
                ? 'Bloqueamos este Excel porque su contenido comprimido excede los límites de seguridad. Prueba con un archivo más pequeño.'
                : 'This workbook was blocked because its expanded contents exceed safety limits. Try a smaller file.'
              : getImportErrorMessage(preview.errorCode, lang),
        });
        return;
      }
      setPendingMappingPreview({
        file,
        csvText: null,
        preview,
        mapping:
          preview.detectedMapping ?? {
            dateCol: 0,
            descriptionCol: Math.min(1, Math.max(0, preview.headers.length - 1)),
            amountCol: Math.min(2, Math.max(0, preview.headers.length - 1)),
          },
      });
    } finally {
      setIsReading(false);
    }
  };

  const handlePreviewPastedCsv = () => {
    if (!pastedCsv.trim()) {
      setImportNotice({
        tone: 'error',
        text:
          lang === 'es'
            ? 'Pega primero la tabla universal para generar la vista previa.'
            : 'Paste the bank statement table first to generate a preview.',
      });
      return;
    }
    const preview = previewCsvMapping(pastedCsv);
    setImportNotice(null);
    setPendingMappingPreview({
      file: null,
      csvText: pastedCsv,
      preview,
      mapping:
        preview.detectedMapping ?? {
          dateCol: 0,
          descriptionCol: Math.min(1, Math.max(0, preview.headers.length - 1)),
          amountCol: Math.min(2, Math.max(0, preview.headers.length - 1)),
        },
    });
  };

  const handleImportWithMapping = async () => {
    if (!pendingMappingPreview) return;
    const {mapping, preview} = pendingMappingPreview;
    const isValidIndex = (index: number) => Number.isInteger(index) && index >= 0 && index < preview.headers.length;
    if (
      !isValidIndex(mapping.dateCol) ||
      !isValidIndex(mapping.descriptionCol) ||
      !(isValidIndex(mapping.amountCol) || isValidIndex(mapping.debitCol ?? -1) || isValidIndex(mapping.creditCol ?? -1))
    ) {
      setImportNotice({
        tone: 'error',
        text:
          lang === 'es'
            ? 'Selecciona columnas válidas para fecha, concepto y monto (o débito/crédito).'
            : 'Choose valid columns for date, description, and amount (or debit/credit).',
      });
      return;
    }

    setIsReading(true);
    setPendingMappingPreview(null);
    try {
      const options = {amountFormat, dateOrder, columnMapping: mapping};
      const parsed = pendingMappingPreview.file
        ? await parseUploadedSpreadsheetFile(pendingMappingPreview.file, curr, options)
        : parseEphemeralCsv(pendingMappingPreview.csvText ?? '', curr, options);
      processParsedResult(parsed);
    } finally {
      setIsReading(false);
    }
  };

  const updateMappingColumn = (field: keyof SpreadsheetColumnMapping, value: string) => {
    if (value === '') return;
    setPendingMappingPreview((current) =>
      current
        ? {
            ...current,
            mapping: {...current.mapping, [field]: Number(value)},
          }
        : null,
    );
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

  const openImportFilePicker = () => {
    setImportOpenSignal((count) => count + 1);
    fileInputRef.current?.click();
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
  const recurringCandidates = detectRecurringCandidates(
    transactions,
    subscriptions,
    state.dismissedRecurringKeys ?? [],
  );
  const perMonthSuffix = lang === 'es' ? '/mes' : '/mo';
  const perYearSuffix = lang === 'es' ? '/año' : '/yr';

  const selectedDupCount = pendingReview
    ? pendingReview.duplicates.filter((d) => pendingReview.includeDuplicateIds[d.incoming.id]).length
    : 0;

  const disclosureTitle = (title: string, detail: string) => (
    <span className="flex min-w-0 items-center gap-2">
      <span className="shrink-0 text-xs font-semibold text-[var(--text-primary)]">{title}</span>
      <span className="min-w-0 truncate text-[11px] font-normal text-[var(--text-muted)]">{detail}</span>
    </span>
  );

  const recurringCountLabel = lang === 'es'
    ? `${recurringCandidates.length} ${
        recurringCandidates.length === 1
          ? 'suscripción recurrente por revisar'
          : 'suscripciones recurrentes por revisar'
      }`
    : `${recurringCandidates.length} recurring ${
        recurringCandidates.length === 1 ? 'subscription' : 'subscriptions'
      } to review`;
  const importSummary = lang === 'es'
    ? 'CSV o Excel · sin claves bancarias'
    : 'CSV or Excel · no bank logins';
  const subscriptionsSummary = subscriptions.length === 0
    ? lang === 'es'
      ? 'Sin suscripciones'
      : 'No subscriptions yet'
    : lang === 'es'
      ? `${subscriptions.length} ${subscriptions.length === 1 ? 'suscripción' : 'suscripciones'} · Ahorro ${formatCurrency(reclaimedAnnual, curr)}/año`
      : `${subscriptions.length} ${subscriptions.length === 1 ? 'subscription' : 'subscriptions'} · Save ${formatCurrency(reclaimedAnnual, curr)}/yr`;

  const renderMappingSelect = (
    field: keyof SpreadsheetColumnMapping,
    label: string,
    includeNone = false,
  ) => (
    <div key={field} className="min-w-0">
      <label
        htmlFor={`mapping-${field}`}
        className="block text-[11px] font-medium text-[var(--text-secondary)]"
      >
        {label}
      </label>
      <select
        id={`mapping-${field}`}
        value={pendingMappingPreview?.mapping[field] ?? (includeNone ? -1 : '')}
        onChange={(event) => updateMappingColumn(field, event.target.value)}
        className="mt-1 min-h-[40px] w-full min-w-0 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 text-xs"
      >
        {includeNone && (
          <option value={-1}>{lang === 'es' ? 'Ninguna' : 'None'}</option>
        )}
        {pendingMappingPreview?.preview.headers.map((header, index) => (
          <option key={`${field}-${index}`} value={index}>
            {index + 1}. {header || (lang === 'es' ? 'Sin título' : 'Untitled')}
          </option>
        ))}
      </select>
    </div>
  );

  return (
    <div className="min-w-0 space-y-4">
      <input
        ref={fileInputRef}
        type="file"
        accept=".xlsx,.csv"
        onChange={(e) => void handleFileChange(e)}
        className="sr-only"
        id="csv-file-upload"
        aria-label={lang === 'es' ? 'Seleccionar archivo de movimientos' : 'Select activity file'}
      />

      <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <h1 className="font-display text-2xl font-bold tracking-tight">
              {lang === 'es'
                ? 'Importar o descargar tus movimientos'
                : 'Import or download your activity'}
            </h1>
            <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
              {lang === 'es'
                ? 'Revisa y edita tus movimientos en este equipo, o importa un archivo cuando lo necesites.'
                : 'Review and edit your activity on this device, or import a file when you need it.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenQuickLog}
            className="fm-btn-gradient inline-flex min-h-[44px] w-full shrink-0 items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold whitespace-nowrap sm:w-auto"
          >
            <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{lang === 'es' ? 'Agregar actividad' : 'Add activity'}</span>
          </button>
        </div>
      </section>

      {recurringCandidates.length > 0 && (
        <section
          aria-label={lang === 'es' ? 'Revisión de cargos recurrentes' : 'Recurring charge review'}
          className="min-w-0 overflow-hidden rounded-2xl border border-[var(--accent-ochre)]/45 bg-[var(--accent-ochre-soft)]/60"
        >
          <button
            type="button"
            aria-expanded={recurringOpen}
            aria-controls="ledger-recurring-content"
            onClick={() => setRecurringOpen((open) => !open)}
            className="flex min-h-[48px] w-full items-center justify-between gap-2 px-4 py-3 text-left"
          >
            <span className="flex min-w-0 items-center gap-2">
              <AlertTriangle
                className="h-4 w-4 shrink-0 text-[var(--accent-ochre)]"
                aria-hidden="true"
              />
              <span className="min-w-0 break-words text-xs font-semibold text-[var(--text-primary)]">
                {recurringCountLabel}
              </span>
            </span>
            <ChevronDown
              className={`h-4 w-4 shrink-0 text-[var(--text-secondary)] transition-transform ${
                recurringOpen ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </button>
          <div
            id="ledger-recurring-content"
            hidden={!recurringOpen}
            className="min-w-0 border-t border-[var(--accent-ochre)]/30 p-4"
          >
            {recurringOpen && (
              <>
                <p className="text-xs text-[var(--text-secondary)]">
                  {lang === 'es'
                    ? 'Confirma los que quieras seguir como suscripciones o descarta los que no correspondan.'
                    : 'Confirm charges you want to track as subscriptions, or dismiss ones that should not be tracked.'}
                </p>
                <div className="mt-3 space-y-2">
                  {recurringCandidates.map((candidate) => (
                    <div
                      key={candidate.key}
                      className="flex min-w-0 flex-col gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <p className="break-words text-xs font-semibold">{candidate.description}</p>
                        <p className="mt-1 break-words text-[11px] text-[var(--text-secondary)]">
                          {formatCurrency(candidate.estimatedMonthlyAmount, curr)}
                          {perMonthSuffix} · {candidate.occurrences}{' '}
                          {lang === 'es' ? 'cargos' : 'charges'} ·{' '}
                          {CATEGORY_LABELS[candidate.category][lang]}
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => onConfirmRecurringCandidate(candidate)}
                          className="fm-btn-gradient min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-semibold"
                        >
                          {lang === 'es' ? 'Confirmar' : 'Confirm'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onDismissRecurringCandidate(candidate.key)}
                          className="min-h-[38px] rounded-lg border border-[var(--border-hairline)] px-3 py-1.5 text-xs font-medium hover:border-[var(--accent-terracotta)]"
                        >
                          {lang === 'es' ? 'Descartar' : 'Dismiss'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </section>
      )}

      {/* Activity list first so entries can be reviewed, edited, or deleted right away */}
      <section className="fm-gradient-border min-w-0 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-5">
        <div className="flex min-w-0 flex-col gap-3">
          <h2 className="font-display text-lg font-semibold">
            {lang === 'es' ? 'Historial de movimientos' : 'Activity history'}{' '}
            <span className="font-mono text-sm font-normal tabular-nums text-[var(--text-muted)]">
              ({filtered.length})
            </span>
          </h2>

          <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
            <div className="relative min-w-0 w-full sm:min-w-[180px] sm:flex-1">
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
                className="min-h-[42px] w-full min-w-0 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] pl-8 pr-3 text-xs"
              />
            </div>

            <label htmlFor="ledger-cat-filter" className="sr-only">
              {lang === 'es' ? 'Filtrar por categoría' : 'Filter by category'}
            </label>
            <select
              id="ledger-cat-filter"
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value)}
              className="min-h-[42px] w-full min-w-0 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 text-xs sm:w-auto sm:max-w-[220px]"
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
                className="min-h-[42px] w-full min-w-0 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 text-xs sm:w-auto"
              >
                <option value="all">{lang === 'es' ? 'Todas las billeteras' : 'All wallets'}</option>
                <option value="personal">Personal</option>
                <option value="business">{lang === 'es' ? 'Negocio' : 'Business'}</option>
              </select>
            )}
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
          <div className="mt-4">
            <table className="w-full table-fixed text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border-hairline)] text-[var(--text-muted)]">
                  <th className="w-[66px] py-2.5 pr-1 font-medium sm:w-[90px] sm:pr-3">
                    {lang === 'es' ? 'Fecha' : 'Date'}
                  </th>
                  <th className="py-2.5 pr-1 font-medium sm:pr-3">
                    {lang === 'es' ? 'Concepto' : 'Description'}
                  </th>
                  <th className="hidden w-[120px] py-2.5 pr-3 font-medium sm:table-cell">
                    {lang === 'es' ? 'Categoría' : 'Category'}
                  </th>
                  <th className="w-[78px] py-2.5 pr-1 text-right font-medium sm:w-[112px] sm:pr-3">
                    {lang === 'es' ? 'Monto' : 'Amount'}
                  </th>
                  <th className="w-[72px] py-2.5 text-right font-medium sm:w-[84px]">
                    {lang === 'es' ? 'Acción' : 'Action'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {filtered.map((tx) => {
                  const displayDesc = getTxDisplayDescription(tx, lang);
                  const isEditing = editingTransactionId === tx.id;
                  return (
                    <React.Fragment key={tx.id}>
                      <tr className="hover:bg-[var(--bg-canvas)]/60">
                        <td className="break-words py-3 pr-1 font-mono text-[10px] tabular-nums text-[var(--text-secondary)] sm:pr-3 sm:text-xs">
                          {formatLocalizedDate(tx.date, profile.region, lang)}
                        </td>
                        <td className="min-w-0 break-words py-3 pr-1 font-medium text-[var(--text-primary)] sm:pr-3">
                          {displayDesc}
                          {tx.wallet === 'business' && (
                            <span className="ml-1 text-[10px] text-[var(--accent-emerald)] sm:ml-2 sm:text-[11px]">
                              · {lang === 'es' ? 'Negocio' : 'Business'}
                            </span>
                          )}
                          <span className="mt-1 block text-[10px] font-normal text-[var(--text-muted)] sm:hidden">
                            {CATEGORY_LABELS[tx.category][lang]}
                          </span>
                        </td>
                        <td className="hidden break-words py-3 pr-3 text-[var(--text-secondary)] sm:table-cell">
                          {CATEGORY_LABELS[tx.category][lang]}
                        </td>
                        <td
                          className={`break-words py-3 pr-1 text-right font-mono text-[10px] font-semibold tabular-nums sm:pr-3 sm:text-xs ${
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
                        <td className="py-2 text-right">
                          <div className="flex justify-end gap-0.5">
                            <button
                              type="button"
                              onClick={() => beginEditing(tx)}
                              aria-label={
                                lang === 'es'
                                  ? `Editar '${displayDesc}'`
                                  : `Edit '${displayDesc}'`
                              }
                              aria-expanded={isEditing}
                              className="inline-flex min-h-[34px] min-w-[34px] items-center justify-center rounded-md text-[var(--text-muted)] hover:bg-[var(--accent-emerald-soft)] hover:text-[var(--accent-emerald)] focus-visible:outline-2 focus-visible:outline-[var(--accent-emerald)]"
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteTransaction(tx.id)}
                              aria-label={
                                lang === 'es'
                                  ? `Eliminar '${displayDesc}'`
                                  : `Delete '${displayDesc}'`
                              }
                              className="inline-flex min-h-[34px] min-w-[34px] items-center justify-center rounded-md text-[var(--text-muted)] hover:bg-[var(--accent-terracotta-soft)] hover:text-[var(--accent-terracotta)] focus-visible:outline-2 focus-visible:outline-[var(--accent-terracotta)]"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      </tr>
                      {isEditing && transactionDraft && (
                        <tr>
                          <td colSpan={5} className="p-2 sm:p-3">
                            <form
                              id="ledger-transaction-editor"
                              onSubmit={(event) => saveEditedTransaction(event, tx)}
                              onKeyDown={(event) => {
                                if (event.key === 'Escape') {
                                  event.preventDefault();
                                  cancelEditing();
                                }
                              }}
                              className="grid min-w-0 grid-cols-1 gap-2.5 rounded-xl border border-[var(--accent-emerald)]/40 bg-[var(--bg-canvas)] p-3 sm:grid-cols-2 lg:grid-cols-4"
                            >
                              <div className="min-w-0">
                                <label
                                  htmlFor="ledger-edit-date"
                                  className="block text-[11px] font-medium text-[var(--text-secondary)]"
                                >
                                  {lang === 'es' ? 'Fecha' : 'Date'}
                                </label>
                                <input
                                  id="ledger-edit-date"
                                  type="text"
                                  value={transactionDraft.date}
                                  onChange={(event) =>
                                    setTransactionDraft((draft) =>
                                      draft ? {...draft, date: event.target.value} : draft,
                                    )
                                  }
                                  placeholder={lang === 'es' ? 'AAAA-MM-DD' : 'YYYY-MM-DD'}
                                  className="mt-1 min-h-[42px] w-full min-w-0 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 text-xs focus-visible:outline-2 focus-visible:outline-[var(--accent-emerald)]"
                                />
                              </div>
                              <div className="min-w-0">
                                <label
                                  htmlFor="ledger-edit-description"
                                  className="block text-[11px] font-medium text-[var(--text-secondary)]"
                                >
                                  {lang === 'es' ? 'Descripción' : 'Description'}
                                </label>
                                <input
                                  id="ledger-edit-description"
                                  type="text"
                                  value={transactionDraft.description}
                                  onChange={(event) =>
                                    setTransactionDraft((draft) =>
                                      draft ? {...draft, description: event.target.value} : draft,
                                    )
                                  }
                                  className="mt-1 min-h-[42px] w-full min-w-0 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 text-xs focus-visible:outline-2 focus-visible:outline-[var(--accent-emerald)]"
                                />
                              </div>
                              <div className="min-w-0">
                                <label
                                  htmlFor="ledger-edit-amount"
                                  className="block text-[11px] font-medium text-[var(--text-secondary)]"
                                >
                                  {lang === 'es' ? `Monto (${curr})` : `Amount (${curr})`}
                                </label>
                                <input
                                  id="ledger-edit-amount"
                                  type="number"
                                  inputMode="decimal"
                                  min="0.01"
                                  step="0.01"
                                  value={transactionDraft.amount}
                                  onChange={(event) =>
                                    setTransactionDraft((draft) =>
                                      draft ? {...draft, amount: event.target.value} : draft,
                                    )
                                  }
                                  className="mt-1 min-h-[42px] w-full min-w-0 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 font-mono text-xs tabular-nums focus-visible:outline-2 focus-visible:outline-[var(--accent-emerald)]"
                                />
                              </div>
                              <div className="min-w-0">
                                <label
                                  htmlFor="ledger-edit-type"
                                  className="block text-[11px] font-medium text-[var(--text-secondary)]"
                                >
                                  {lang === 'es' ? 'Tipo' : 'Type'}
                                </label>
                                <select
                                  id="ledger-edit-type"
                                  value={transactionDraft.type}
                                  onChange={(event) =>
                                    setTransactionDraft((draft) =>
                                      draft
                                        ? {
                                            ...draft,
                                            type: event.target.value as Transaction['type'],
                                          }
                                        : draft,
                                    )
                                  }
                                  className="mt-1 min-h-[42px] w-full min-w-0 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 text-xs focus-visible:outline-2 focus-visible:outline-[var(--accent-emerald)]"
                                >
                                  <option value="expense">{lang === 'es' ? 'Gasto' : 'Expense'}</option>
                                  <option value="income">{lang === 'es' ? 'Ingreso' : 'Income'}</option>
                                </select>
                              </div>
                              <div className="min-w-0">
                                <label
                                  htmlFor="ledger-edit-category"
                                  className="block text-[11px] font-medium text-[var(--text-secondary)]"
                                >
                                  {lang === 'es' ? 'Categoría' : 'Category'}
                                </label>
                                <select
                                  id="ledger-edit-category"
                                  value={transactionDraft.category}
                                  onChange={(event) => {
                                    const category = event.target.value as TransactionCategory;
                                    setTransactionDraft((draft) =>
                                      draft
                                        ? {
                                            ...draft,
                                            category,
                                            debtId:
                                              category === 'debt_payment' ? draft.debtId : '',
                                          }
                                        : draft,
                                    );
                                  }}
                                  className="mt-1 min-h-[42px] w-full min-w-0 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 text-xs focus-visible:outline-2 focus-visible:outline-[var(--accent-emerald)]"
                                >
                                  {categories.map((category) => (
                                    <option key={category} value={category}>
                                      {CATEGORY_LABELS[category][lang]}
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <div className="min-w-0">
                                <label
                                  htmlFor="ledger-edit-wallet"
                                  className="block text-[11px] font-medium text-[var(--text-secondary)]"
                                >
                                  {lang === 'es' ? 'Billetera' : 'Wallet'}
                                </label>
                                <select
                                  id="ledger-edit-wallet"
                                  value={transactionDraft.wallet}
                                  onChange={(event) =>
                                    setTransactionDraft((draft) =>
                                      draft
                                        ? {
                                            ...draft,
                                            wallet: event.target.value as Transaction['wallet'],
                                          }
                                        : draft,
                                    )
                                  }
                                  className="mt-1 min-h-[42px] w-full min-w-0 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 text-xs focus-visible:outline-2 focus-visible:outline-[var(--accent-emerald)]"
                                >
                                  <option value="personal">
                                    {lang === 'es' ? 'Personal' : 'Personal'}
                                  </option>
                                  <option value="business">
                                    {lang === 'es' ? 'Negocio' : 'Business'}
                                  </option>
                                </select>
                              </div>
                              {transactionDraft.category === 'debt_payment' && debts.length > 0 && (
                                <div className="min-w-0">
                                  <label
                                    htmlFor="ledger-edit-debt"
                                    className="block text-[11px] font-medium text-[var(--text-secondary)]"
                                  >
                                    {lang === 'es' ? 'Deuda vinculada (opcional)' : 'Linked debt (optional)'}
                                  </label>
                                  <select
                                    id="ledger-edit-debt"
                                    value={transactionDraft.debtId}
                                    onChange={(event) =>
                                      setTransactionDraft((draft) =>
                                        draft ? {...draft, debtId: event.target.value} : draft,
                                      )
                                    }
                                    className="mt-1 min-h-[42px] w-full min-w-0 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 text-xs focus-visible:outline-2 focus-visible:outline-[var(--accent-emerald)]"
                                  >
                                    <option value="">
                                      {lang === 'es' ? 'Sin vincular' : 'Not linked'}
                                    </option>
                                    {debts.map((debt) => (
                                      <option key={debt.id} value={debt.id}>
                                        {debt.label}
                                      </option>
                                    ))}
                                  </select>
                                </div>
                              )}
                              {editError && (
                                <p
                                  role="alert"
                                  className="text-xs font-medium text-[var(--accent-terracotta)] sm:col-span-2 lg:col-span-4"
                                >
                                  {editError}
                                </p>
                              )}
                              <div className="flex flex-wrap gap-2 sm:col-span-2 lg:col-span-4">
                                <button
                                  type="submit"
                                  className="fm-btn-gradient inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold"
                                >
                                  <Save className="h-3.5 w-3.5" aria-hidden="true" />
                                  {lang === 'es' ? 'Guardar' : 'Save'}
                                </button>
                                <button
                                  type="button"
                                  onClick={cancelEditing}
                                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] px-3 py-2 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] focus-visible:outline-2 focus-visible:outline-[var(--accent-emerald)]"
                                >
                                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                                  {lang === 'es' ? 'Cancelar' : 'Cancel'}
                                </button>
                              </div>
                            </form>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="min-w-0 space-y-3">
        <Disclosure
          key={`import-${importOpenSignal}`}
          defaultOpen={importOpenSignal > 0}
          title={disclosureTitle(lang === 'es' ? 'Importar archivo' : 'Import file', importSummary)}
          panelClassName="space-y-4 p-3 sm:p-4"
        >
          <div className="flex items-start gap-2 text-xs">
            <ShieldCheck
              className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-emerald)]"
              aria-hidden="true"
            />
            <div className="min-w-0 space-y-1">
              <p className="font-medium text-[var(--text-primary)]">
                {lang === 'es'
                  ? 'Importa un archivo de movimientos bancarios. No pedimos claves bancarias.'
                  : 'Import a bank statement file. No bank logins requested.'}
              </p>
              <p className="leading-relaxed text-[var(--text-secondary)]">
                {lang === 'es'
                  ? 'Lectura privada en tu equipo (Excel o CSV hasta 5 MB / 5,000 filas). Ocultamos patrones comunes de cuenta o tarjeta en tu navegador, descartamos el archivo original y conservamos compras repetidas legítimas del mismo día.'
                  : 'Private on-device reading (Excel or CSV up to 5 MB / 5,000 rows). Common account and card number patterns are masked in your browser, the original file is discarded, and legitimate same-day repeat purchases are preserved.'}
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
                    ? 'Subir Excel o tabla de movimientos'
                    : 'Upload Excel or bank statement table'}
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

          <details className="mt-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3">
            <summary className="cursor-pointer text-xs font-semibold text-[var(--text-primary)]">
              {lang === 'es' ? 'Pegar tabla universal' : 'Paste bank statement table'}
            </summary>
            <label htmlFor="ledger-pasted-csv" className="sr-only">
              {lang === 'es' ? 'Contenido de la tabla' : 'Statement table contents'}
            </label>
            <textarea
              id="ledger-pasted-csv"
              rows={4}
              value={pastedCsv}
              onChange={(event) => setPastedCsv(event.target.value)}
              placeholder={lang === 'es' ? 'Fecha,Concepto,Monto…' : 'Date,Description,Amount…'}
              className="mt-3 min-h-[96px] w-full min-w-0 resize-y rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 font-mono text-xs"
            />
            <button
              type="button"
              onClick={handlePreviewPastedCsv}
              className="fm-btn-secondary mt-2 min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-semibold"
            >
              {lang === 'es' ? 'Vista previa' : 'Preview'}
            </button>
          </details>

          {pendingMappingPreview && (
            <div
              role="region"
              aria-label={
                lang === 'es'
                  ? 'Vista previa del mapeo de columnas'
                  : 'Column Mapping Preview'
              }
              className="mt-4 min-w-0 rounded-xl border border-[var(--accent-emerald)]/35 bg-[var(--bg-canvas)] p-3 sm:p-4"
            >
              <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <h2 className="text-sm font-semibold">
                    {lang === 'es' ? 'Vista previa del mapeo de columnas' : 'Column Mapping Preview'}
                  </h2>
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">
                    {lang === 'es'
                      ? 'Los ejemplos ocultan automáticamente números de cuenta y tarjeta.'
                      : 'Sample values automatically redact account and card numbers.'}
                  </p>
                </div>
              </div>

              {pendingMappingPreview.preview.headers.length === 0 ? (
                <p className="mt-3 rounded-lg border border-[var(--accent-terracotta)]/35 bg-[var(--accent-terracotta-soft)] p-3 text-xs text-[var(--accent-terracotta)]">
                  {lang === 'es' ? 'No encontramos encabezados en estos datos.' : 'No headers were found in this data.'}
                </p>
              ) : (
                <>
                  <div className="mt-3 flex min-w-0 flex-wrap gap-1.5" aria-label={lang === 'es' ? 'Encabezados' : 'Headers'}>
                    {pendingMappingPreview.preview.headers.map((header, index) => (
                      <span
                        key={`header-${index}`}
                        className="max-w-full break-words rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-1 text-[10px] text-[var(--text-secondary)]"
                      >
                        {index + 1}. {header || (lang === 'es' ? 'Sin título' : 'Untitled')}
                      </span>
                    ))}
                  </div>

                  <div className="mt-3 grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {renderMappingSelect('dateCol', lang === 'es' ? 'Fecha' : 'Date')}
                    {renderMappingSelect('descriptionCol', lang === 'es' ? 'Concepto' : 'Description')}
                    {renderMappingSelect('amountCol', lang === 'es' ? 'Monto' : 'Amount', true)}
                    {renderMappingSelect('debitCol', lang === 'es' ? 'Débito (opcional)' : 'Debit (optional)', true)}
                    {renderMappingSelect('creditCol', lang === 'es' ? 'Crédito (opcional)' : 'Credit (optional)', true)}
                    {renderMappingSelect('typeCol', lang === 'es' ? 'Tipo (opcional)' : 'Type (optional)', true)}
                  </div>

                  <div className="mt-3 space-y-2">
                    <h3 className="text-[11px] font-semibold text-[var(--text-secondary)]">
                      {lang === 'es' ? 'Filas de ejemplo (datos protegidos)' : 'Sample rows (redacted)'}
                    </h3>
                    {pendingMappingPreview.preview.sampleRows.length === 0 ? (
                      <p className="text-xs text-[var(--text-muted)]">
                        {lang === 'es' ? 'No hay filas de ejemplo disponibles.' : 'No sample rows available.'}
                      </p>
                    ) : (
                      pendingMappingPreview.preview.sampleRows.map((row, rowIndex) => (
                        <div
                          key={`sample-${rowIndex}`}
                          className="grid min-w-0 grid-cols-1 gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2 sm:grid-cols-2"
                        >
                          {pendingMappingPreview.preview.headers.map((header, columnIndex) => (
                            <div key={`sample-${rowIndex}-column-${columnIndex}`} className="min-w-0">
                              <p className="break-words text-[10px] font-medium text-[var(--text-muted)]">
                                {header || (lang === 'es' ? `Columna ${columnIndex + 1}` : `Column ${columnIndex + 1}`)}
                              </p>
                              <p className="break-words text-xs text-[var(--text-primary)]">
                                {row[columnIndex] ?? ''}
                              </p>
                            </div>
                          ))}
                        </div>
                      ))
                    )}
                  </div>
                </>
              )}

              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={isReading || pendingMappingPreview.preview.headers.length === 0}
                  onClick={() => void handleImportWithMapping()}
                  className="fm-btn-gradient min-h-[40px] rounded-lg px-3.5 py-2 text-xs font-semibold disabled:opacity-50"
                >
                  {isReading
                    ? lang === 'es'
                      ? 'Importando...'
                      : 'Importing...'
                    : lang === 'es'
                      ? 'Importar con mapeo'
                      : 'Import with mapping'}
                </button>
                <button
                  type="button"
                  onClick={() => setPendingMappingPreview(null)}
                  className="min-h-[40px] rounded-lg border border-[var(--border-hairline)] px-3 py-2 text-xs font-medium"
                >
                  {lang === 'es' ? 'Cancelar' : 'Cancel'}
                </button>
              </div>
            </div>
          )}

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
                              {formatLocalizedDate(match.incoming.date, profile.region, lang)}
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
                <span>{lang === 'es' ? 'Descargar hoja de movimientos' : 'Download bank statement table'}</span>
              </button>
            </div>
          </div>
        </Disclosure>

        <BankPortabilityPanel
          state={state}
          onSelectImport={openImportFilePicker}
          onOpenQuickLog={onOpenQuickLog}
        />

        <Disclosure
          title={disclosureTitle(
            lang === 'es' ? 'Suscripciones' : 'Subscriptions',
            subscriptionsSummary,
          )}
          panelClassName="space-y-4 p-3 sm:p-4"
        >
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-[var(--text-secondary)]">
              {lang === 'es'
                ? 'Deja 1 o 2 plataformas activas al mes y pausa el resto sin renunciar a tu entretenimiento.'
                : 'Keep 1 to 2 platforms active each month and pause idle ones without giving up fun.'}
            </p>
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
                    className="flex flex-col gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold">{subName}</p>
                        <p className="font-mono text-xs tabular-nums text-[var(--text-secondary)]">
                          {formatCurrency(sub.monthlyCost, curr)}
                          {perMonthSuffix} · {formatCurrency(sub.monthlyCost * 12, curr)}
                          {perYearSuffix}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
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
                        <button
                          type="button"
                          onClick={() => setPendingDeleteSubId(pendingDeleteSubId === sub.id ? null : sub.id)}
                          aria-label={lang === 'es' ? `Eliminar ${subName}` : `Delete ${subName}`}
                          title={lang === 'es' ? 'Eliminar suscripción' : 'Delete subscription'}
                          className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border border-[var(--border-hairline)] text-[var(--text-muted)] transition-colors hover:border-[var(--accent-terracotta)]/50 hover:text-[var(--accent-terracotta)]"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                    {pendingDeleteSubId === sub.id && (
                      <div className="rounded-lg border border-[var(--accent-terracotta)]/30 bg-[var(--accent-terracotta-soft)] p-2.5 text-xs">
                        <p className="text-[var(--text-primary)]">
                          {lang === 'es'
                            ? 'Se quitará de futuras proyecciones. Tu historial pasado se conserva.'
                            : 'Removed from future projections. Past transactions stay saved.'}
                        </p>
                        <div className="mt-2 flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteSubscription(sub.id);
                              setPendingDeleteSubId(null);
                            }}
                            className="min-h-[34px] rounded-md border border-[var(--accent-terracotta)]/40 bg-[var(--accent-terracotta-soft)] px-2.5 font-semibold text-[var(--accent-terracotta)]"
                          >
                            {lang === 'es' ? 'Confirmar' : 'Confirm'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDeleteSubId(null)}
                            className="min-h-[34px] rounded-md border border-[var(--border-control)] bg-[var(--bg-surface)] px-2.5 font-medium text-[var(--text-primary)]"
                          >
                            {lang === 'es' ? 'Cancelar' : 'Cancel'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </Disclosure>

        <MediaAttachmentsPanel
          scope="budget"
          lang={lang}
          region={profile.region}
          defaultExpanded={false}
          title={lang === 'es' ? 'Capturas, recibos y notas' : 'Screenshots, receipts, and notes'}
        />
      </div>
    </div>
  );
};
