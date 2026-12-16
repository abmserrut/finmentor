import type {CurrencyCode, LanguageCode, Transaction} from '../types/finance';
import {
  type CsvImportResult,
  type ImportErrorCode,
  type ImportParseOptions,
  type SpreadsheetMappingPreview,
  type SpreadsheetRawCell,
  buildTransactionsXlsxRows,
  exportTransactionsToCsv,
  inspectZipExpansionSafety,
  parseEphemeralCsv,
  parseTabularRows,
  previewCsvMapping,
  previewTabularMapping,
  validateSpreadsheetFile,
} from './importerService';
import {toLocalIsoDate} from './dateService';

export {inspectZipExpansionSafety} from './importerService';

export async function previewUploadedSpreadsheetMapping(
  file: File,
): Promise<SpreadsheetMappingPreview | {ok: false; errorCode: ImportErrorCode}> {
  const check = validateSpreadsheetFile(file.name, file.size);
  if (!check.ok) return {ok: false, errorCode: check.errorCode};

  try {
    if (check.format === 'csv') {
      return previewCsvMapping(await file.text());
    }

    const zipSafety = inspectZipExpansionSafety(await file.arrayBuffer());
    if (!zipSafety.ok) return zipSafety;

    // The spreadsheet reader is loaded only when an .xlsx file is previewed.
    const {readSheet} = await import('read-excel-file/browser');
    const sheetRows = await readSheet(file);
    return previewTabularMapping(sheetRows as SpreadsheetRawCell[][]);
  } catch {
    return {ok: false, errorCode: 'PARSE_ERROR'};
  }
}

/**
 * Reads an uploaded .xlsx or .csv file strictly inside the browser (never uploaded to any server),
 * enforcing format safety (no legacy .xls), 5 MB file limit, 5,000 row limit, and
 * ZIP expansion limits before reading workbook contents.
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

    const zipSafety = inspectZipExpansionSafety(await file.arrayBuffer());
    if (!zipSafety.ok) {
      return {
        transactions: [],
        detectedSubscriptions: [],
        piiRedactedCount: 0,
        microLeakCount: 0,
        microLeakTotal: 0,
        rawDiscarded: true,
        errorCode: zipSafety.errorCode,
      };
    }

    // .xlsx parsed via read-excel-file/browser (first worksheet), loaded on demand.
    const {readSheet} = await import('read-excel-file/browser');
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

  // The spreadsheet writer is loaded only when the user exports an .xlsx file.
  const {default: writeXlsxFile} = await import('write-excel-file/browser');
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
