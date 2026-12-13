import {readSheet} from 'read-excel-file/browser';
import writeXlsxFile from 'write-excel-file/browser';
import type {CurrencyCode, LanguageCode, Transaction} from '../types/finance';
import {
  type CsvImportResult,
  type ImportParseOptions,
  type SpreadsheetRawCell,
  buildTransactionsXlsxRows,
  exportTransactionsToCsv,
  parseEphemeralCsv,
  parseTabularRows,
  validateSpreadsheetFile,
} from './importerService';
import {toLocalIsoDate} from './dateService';

/**
 * Reads an uploaded .xlsx or .csv file strictly inside the browser (never uploaded to any server),
 * enforcing format safety (no legacy .xls), 5 MB file limit, and 5,000 row limit.
 */
export async function parseUploadedSpreadsheetFile(
  file: File,
  currency: CurrencyCode,
  options: ImportParseOptions = {},
): Promise<CsvImportResult> {
  const check = validateSpreadsheetFile(file.name, file.size);
  if (!check.ok) {
    return {
      transactions: [],
      detectedSubscriptions: [],
      piiRedactedCount: 0,
      microLeakCount: 0,
      microLeakTotal: 0,
      rawDiscarded: true,
      errorCode: check.errorCode,
    };
  }

  try {
    if (check.format === 'csv') {
      const text = await file.text();
      return parseEphemeralCsv(text, currency, options);
    }

    // .xlsx parsed via read-excel-file/browser (first worksheet)
    const sheetRows = await readSheet(file);
    return parseTabularRows(sheetRows as SpreadsheetRawCell[][], currency, 'xlsx', options);
  } catch {
    return {
      transactions: [],
      detectedSubscriptions: [],
      piiRedactedCount: 0,
      microLeakCount: 0,
      microLeakTotal: 0,
      rawDiscarded: true,
      errorCode: 'PARSE_ERROR',
    };
  }
}

export async function downloadTransactionsXlsx(
  transactions: Transaction[],
  lang: LanguageCode,
): Promise<void> {
  const rows = buildTransactionsXlsxRows(transactions, lang);
  const dateStamp = toLocalIsoDate();
  const fileName =
    lang === 'es' ? `finmentor-movimientos-${dateStamp}.xlsx` : `finmentor-activity-${dateStamp}.xlsx`;
  const sheetName = lang === 'es' ? 'Movimientos' : 'Activity';

  await writeXlsxFile(rows, {
    sheet: sheetName,
    columns: [
      {width: 14},
      {width: 36},
      {width: 30},
      {width: 12},
      {width: 12},
      {width: 14},
    ],
  }).toFile(fileName);
}

export function downloadTransactionsCsv(transactions: Transaction[], lang: LanguageCode): void {
  const csvContent = exportTransactionsToCsv(transactions, lang);
  const blob = new Blob([csvContent], {type: 'text/csv;charset=utf-8;'});
  const url = URL.createObjectURL(blob);
  const dateStamp = toLocalIsoDate();
  const link = document.createElement('a');
  link.href = url;
  link.download =
    lang === 'es' ? `finmentor-movimientos-${dateStamp}.csv` : `finmentor-activity-${dateStamp}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}
