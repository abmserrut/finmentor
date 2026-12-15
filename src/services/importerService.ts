import type {
  CurrencyCode,
  LanguageCode,
  RegionCode,
  SubscriptionItem,
  Transaction,
  TransactionCategory,
} from '../types/finance';
import {CATEGORY_LABELS, getTxDisplayDescription} from './i18nService';
import {
  buildTransactionFingerprint,
  excelDateToIso,
  normalizeDateInput,
  toLocalIsoDate,
  type DateOrderHint,
} from './dateService';

export const MAX_IMPORT_FILE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_IMPORT_ROWS = 5000;

export type SpreadsheetValidationError =
  | 'FILE_TOO_LARGE'
  | 'LEGACY_XLS_UNSUPPORTED'
  | 'UNSUPPORTED_FORMAT'
  | 'TOO_MANY_ROWS'
  | 'EMPTY_FILE'
  | 'PARSE_ERROR';

export type ImportErrorCode = SpreadsheetValidationError | 'ARCHIVE_EXPANSION_LIMIT';

export interface CsvImportResult {
  transactions: Transaction[];
  detectedSubscriptions: SubscriptionItem[];
  piiRedactedCount: number;
  microLeakCount: number;
  microLeakTotal: number;
  rawDiscarded: boolean;
  errorCode?: ImportErrorCode;
  rowCountDetected?: number;
}

export interface DuplicateMatch {
  incoming: Transaction;
  matchedExisting: Transaction;
}

export interface DuplicatePartitionResult {
  uniqueToImport: Transaction[];
  duplicates: DuplicateMatch[];
}

export type SpreadsheetRawCell = string | number | boolean | Date | null | undefined;
export type NumericAmountFormat = 'auto' | 'dot_decimal' | 'comma_decimal';

export interface ImportParseOptions {
  amountFormat?: NumericAmountFormat;
  dateOrder?: DateOrderHint;
  columnMapping?: SpreadsheetColumnMapping;
}

export interface SpreadsheetColumnMapping {
  dateCol: number;
  descriptionCol: number;
  amountCol: number;
  debitCol?: number;
  creditCol?: number;
  typeCol?: number;
}

export interface SpreadsheetMappingPreview {
  headers: string[];
  sampleRows: string[][];
  detectedMapping: SpreadsheetColumnMapping | null;
}

export interface ZipExpansionSafetyLimits {
  maxEntries?: number;
  maxUncompressedBytes?: number;
  maxCompressionRatio?: number;
  compressionRatioThresholdBytes?: number;
}

export type ZipExpansionSafetyResult =
  | {ok: true}
  | {ok: false; errorCode: 'ARCHIVE_EXPANSION_LIMIT'};

export type ExportXlsxCell =
  | {
      value: string;
      type: StringConstructor;
      fontWeight?: 'bold';
    }
  | {
      value: number;
      type: NumberConstructor;
      format?: string;
    };

const ACCOUNT_NUMBER_PATTERN = /\b(?:\d[ -]*?){10,19}\b/g;
const IBAN_PATTERN = /\b[A-Z]{2}\d{2}[A-Z0-9]{10,24}\b/gi;
const FORMULA_TRIGGER_PATTERN = /^[=+\-@\t\r]/;
const ZIP_EOCD_SIGNATURE = 0x06054b50;
const ZIP_CENTRAL_DIRECTORY_SIGNATURE = 0x02014b50;
const ZIP_LOCAL_FILE_SIGNATURE = 0x04034b50;
const ZIP64_LOCATOR_SIGNATURE = 0x07064b50;
const ZIP64_EXTRA_FIELD_ID = 0x0001;

export function inspectZipExpansionSafety(
  buffer: ArrayBuffer,
  limits: ZipExpansionSafetyLimits = {},
): ZipExpansionSafetyResult {
  const maxEntries = limits.maxEntries ?? 200;
  const maxUncompressedBytes = limits.maxUncompressedBytes ?? 25 * 1024 * 1024;
  const maxCompressionRatio = limits.maxCompressionRatio ?? 100;
  const compressionRatioThresholdBytes =
    limits.compressionRatioThresholdBytes ?? 5 * 1024 * 1024;
  const reject = (): ZipExpansionSafetyResult => ({
    ok: false,
    errorCode: 'ARCHIVE_EXPANSION_LIMIT',
  });

  if (!(buffer instanceof ArrayBuffer) || buffer.byteLength < 22) return reject();
  const view = new DataView(buffer);
  const minimumEocdOffset = Math.max(0, buffer.byteLength - 22 - 0xffff);
  let eocdOffset = -1;
  for (let offset = buffer.byteLength - 22; offset >= minimumEocdOffset; offset -= 1) {
    if (
      view.getUint32(offset, true) === ZIP_EOCD_SIGNATURE &&
      offset + 22 + view.getUint16(offset + 20, true) === buffer.byteLength
    ) {
      eocdOffset = offset;
      break;
    }
  }
  if (eocdOffset < 0) return reject();

  const diskNumber = view.getUint16(eocdOffset + 4, true);
  const centralDirectoryDisk = view.getUint16(eocdOffset + 6, true);
  const entriesOnDisk = view.getUint16(eocdOffset + 8, true);
  const entryCount = view.getUint16(eocdOffset + 10, true);
  const centralDirectorySize = view.getUint32(eocdOffset + 12, true);
  const centralDirectoryOffset = view.getUint32(eocdOffset + 16, true);
  if (
    diskNumber !== 0 ||
    centralDirectoryDisk !== 0 ||
    entriesOnDisk !== entryCount ||
    entryCount === 0xffff ||
    centralDirectorySize === 0xffffffff ||
    centralDirectoryOffset === 0xffffffff ||
    entryCount > maxEntries ||
    (eocdOffset >= 20 && view.getUint32(eocdOffset - 20, true) === ZIP64_LOCATOR_SIGNATURE) ||
    centralDirectoryOffset + centralDirectorySize !== eocdOffset
  ) {
    return reject();
  }

  const centralDirectoryEnd = centralDirectoryOffset + centralDirectorySize;
  let cursor = centralDirectoryOffset;
  let totalUncompressedBytes = 0;
  let totalCompressedBytes = 0;
  const entries: Array<{compressed: number; uncompressed: number}> = [];

  for (let index = 0; index < entryCount; index += 1) {
    if (
      cursor + 46 > centralDirectoryEnd ||
      view.getUint32(cursor, true) !== ZIP_CENTRAL_DIRECTORY_SIGNATURE
    ) {
      return reject();
    }
    const compressed = view.getUint32(cursor + 20, true);
    const uncompressed = view.getUint32(cursor + 24, true);
    const fileNameLength = view.getUint16(cursor + 28, true);
    const extraLength = view.getUint16(cursor + 30, true);
    const commentLength = view.getUint16(cursor + 32, true);
    const localHeaderOffset = view.getUint32(cursor + 42, true);
    const entryEnd = cursor + 46 + fileNameLength + extraLength + commentLength;
    if (
      compressed === 0xffffffff ||
      uncompressed === 0xffffffff ||
      entryEnd > centralDirectoryEnd ||
      localHeaderOffset === 0xffffffff ||
      localHeaderOffset + 30 > centralDirectoryOffset ||
      view.getUint32(localHeaderOffset, true) !== ZIP_LOCAL_FILE_SIGNATURE
    ) {
      return reject();
    }

    let extraOffset = cursor + 46 + fileNameLength;
    const extraEnd = extraOffset + extraLength;
    while (extraOffset < extraEnd) {
      if (extraOffset + 4 > extraEnd) return reject();
      const fieldId = view.getUint16(extraOffset, true);
      const fieldLength = view.getUint16(extraOffset + 2, true);
      if (extraOffset + 4 + fieldLength > extraEnd || fieldId === ZIP64_EXTRA_FIELD_ID) {
        return reject();
      }
      extraOffset += 4 + fieldLength;
    }

    totalCompressedBytes += compressed;
    totalUncompressedBytes += uncompressed;
    entries.push({compressed, uncompressed});
    if (totalUncompressedBytes > maxUncompressedBytes) return reject();
    cursor = entryEnd;
  }

  if (cursor !== centralDirectoryEnd) return reject();
  const hasSuspiciousEntry = entries.some(
    ({compressed, uncompressed}) =>
      uncompressed > compressionRatioThresholdBytes &&
      (compressed === 0 || uncompressed / compressed > maxCompressionRatio),
  );
  const hasSuspiciousArchive =
    totalUncompressedBytes > compressionRatioThresholdBytes &&
    (totalCompressedBytes === 0 ||
      totalUncompressedBytes / totalCompressedBytes > maxCompressionRatio);
  if (hasSuspiciousEntry || hasSuspiciousArchive) return reject();
  return {ok: true};
}

/**
 * Escapes spreadsheet text starting with =, +, -, @, tab, or carriage return
 * to neutralize CSV/Excel formula injection. Never call this on numeric amounts.
 */
export function sanitizeSpreadsheetText(value: string): string {
  const text = String(value ?? '');
  if (text.length === 0) return '';
  return FORMULA_TRIGGER_PATTERN.test(text) ? `'${text}` : text;
}

export function validateSpreadsheetFile(
  fileName: string,
  sizeBytes: number,
): {ok: true; format: 'xlsx' | 'csv'} | {ok: false; errorCode: SpreadsheetValidationError} {
  if (sizeBytes <= 0) {
    return {ok: false, errorCode: 'EMPTY_FILE'};
  }
  if (sizeBytes > MAX_IMPORT_FILE_BYTES) {
    return {ok: false, errorCode: 'FILE_TOO_LARGE'};
  }
  const lower = fileName.trim().toLowerCase();
  if (lower.endsWith('.xlsx')) {
    return {ok: true, format: 'xlsx'};
  }
  if (lower.endsWith('.csv')) {
    return {ok: true, format: 'csv'};
  }
  if (lower.endsWith('.xls')) {
    return {ok: false, errorCode: 'LEGACY_XLS_UNSUPPORTED'};
  }
  return {ok: false, errorCode: 'UNSUPPORTED_FORMAT'};
}

export function getImportErrorMessage(
  code: ImportErrorCode,
  lang: LanguageCode,
): string {
  const maxMb = Math.round(MAX_IMPORT_FILE_BYTES / (1024 * 1024));
  const messages: Record<ImportErrorCode, {es: string; en: string}> = {
    FILE_TOO_LARGE: {
      es: `El archivo supera el límite de ${maxMb} MB. Divide tu extracto en partes más pequeñas e intenta de nuevo.`,
      en: `This file is larger than the ${maxMb} MB limit. Please split your statement into smaller parts and try again.`,
    },
    LEGACY_XLS_UNSUPPORTED: {
      es: 'Por seguridad, no aceptamos el formato antiguo de Excel (.xls). Ábrelo en Excel o Hojas de cálculo y guárdalo como .xlsx o .csv.',
      en: 'For safety, the legacy Excel format (.xls) is not supported. Open it in Excel or Sheets and save it as .xlsx or .csv.',
    },
    UNSUPPORTED_FORMAT: {
      es: 'Formato no compatible. Sube un archivo de Excel (.xlsx) o un extracto en texto separado por comas (.csv).',
      en: 'Unsupported file format. Please upload an Excel workbook (.xlsx) or a comma-separated file (.csv).',
    },
    TOO_MANY_ROWS: {
      es: `El archivo supera el límite de ${MAX_IMPORT_ROWS.toLocaleString('es-ES')} filas. Importa períodos más cortos (por ejemplo, por trimestre).`,
      en: `This file exceeds the ${MAX_IMPORT_ROWS.toLocaleString('en-US')} row limit. Please import shorter date ranges.`,
    },
    EMPTY_FILE: {
      es: 'El archivo está vacío o no contiene movimientos válidos.',
      en: 'The file is empty or contains no valid transactions.',
    },
    PARSE_ERROR: {
      es: 'No pudimos leer este archivo. Verifica que sea un Excel (.xlsx) o CSV válido y sin contraseña.',
      en: 'We could not read this file. Make sure it is a valid, password-free Excel (.xlsx) or CSV file.',
    },
    ARCHIVE_EXPANSION_LIMIT: {
      es: 'El archivo Excel contiene datos comprimidos no seguros o supera los límites permitidos.',
      en: 'This Excel file contains unsafe compressed data or exceeds the allowed expansion limits.',
    },
  };
  return messages[code][lang];
}

function getCsvDelimiter(firstLine: string): string {
  const semicolonCount = (firstLine.match(/;/g) || []).length;
  const commaCount = (firstLine.match(/,/g) || []).length;
  const tabCount = (firstLine.match(/\t/g) || []).length;
  return tabCount > commaCount ? '\t' : semicolonCount > commaCount ? ';' : ',';
}

function findHeaderIndex(headers: string[], pattern: RegExp): number {
  return headers.findIndex((header) =>
    pattern.test(
      header
        .trim()
        .toLowerCase()
        .normalize('NFD')
        .replace(/\p{Diacritic}/gu, ''),
    ),
  );
}

function detectColumnMapping(headers: string[]): SpreadsheetColumnMapping | null {
  const dateCol = findHeaderIndex(headers, /^(date|fecha|transaction date|posted date)$/);
  const descriptionCol = findHeaderIndex(
    headers,
    /^(description|desc|concept|concepto|detail|detalle|merchant|comercio|memo|payee)$/,
  );
  const amountCol = findHeaderIndex(headers, /^(amount|monto|importe|valor|total)$/);
  const debitCol = findHeaderIndex(headers, /^(debit|debits|cargo|cargos|withdrawal|withdrawals)$/);
  const creditCol = findHeaderIndex(headers, /^(credit|credits|abono|abonos|deposit|deposits)$/);
  const typeCol = findHeaderIndex(headers, /^(type|tipo|kind)$/);
  if (
    dateCol < 0 ||
    descriptionCol < 0 ||
    (amountCol < 0 && debitCol < 0 && creditCol < 0)
  ) {
    return null;
  }
  return {
    dateCol,
    descriptionCol,
    amountCol,
    ...(debitCol >= 0 ? {debitCol} : {}),
    ...(creditCol >= 0 ? {creditCol} : {}),
    ...(typeCol >= 0 ? {typeCol} : {}),
  };
}

function previewRows(
  rows: SpreadsheetRawCell[][],
  maxSampleRows: number,
): SpreadsheetMappingPreview {
  const nonEmptyRows = rows.filter(
    (row) =>
      Array.isArray(row) &&
      row.some((cell) => cell !== null && cell !== undefined && String(cell).trim() !== ''),
  );
  const headerRow = nonEmptyRows[0] ?? [];
  const headers = headerRow.map((cell) => stripPii(String(cell ?? '')).cleaned);
  const sampleCount = Number.isFinite(maxSampleRows)
    ? Math.max(0, Math.min(MAX_IMPORT_ROWS, Math.trunc(maxSampleRows)))
    : 0;
  const sampleRows = nonEmptyRows.slice(1, sampleCount + 1).map((row) =>
    row.map((cell) => {
      const value = cell instanceof Date ? excelDateToIso(cell) : String(cell ?? '');
      return stripPii(value).cleaned;
    }),
  );
  return {
    headers,
    sampleRows,
    detectedMapping: detectColumnMapping(headers),
  };
}

export function previewTabularMapping(
  rows: SpreadsheetRawCell[][],
  maxSampleRows = 5,
): SpreadsheetMappingPreview {
  return previewRows(rows, maxSampleRows);
}

export function previewCsvMapping(
  rawText: string,
  maxSampleRows = 5,
): SpreadsheetMappingPreview {
  const lines = rawText
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  if (lines.length === 0) return {headers: [], sampleRows: [], detectedMapping: null};
  const delimiter = getCsvDelimiter(lines[0]);
  return previewRows(lines.map((line) => splitCsvLine(line, delimiter)), maxSampleRows);
}

export function stripPii(input: string): {cleaned: string; redacted: number} {
  let redacted = 0;
  let cleaned = input.replace(IBAN_PATTERN, () => {
    redacted += 1;
    return '[CUENTA]';
  });
  cleaned = cleaned.replace(ACCOUNT_NUMBER_PATTERN, () => {
    redacted += 1;
    return '[TARJETA]';
  });
  return {cleaned, redacted};
}

function splitCsvLine(line: string, delimiter: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

export function parseNumericAmount(
  raw: string,
  mode: NumericAmountFormat = 'auto',
): number {
  const cleaned = String(raw ?? '').replace(/[^\d.,\-()]/g, '').trim();
  if (!cleaned) return NaN;

  const isParenthetical = cleaned.startsWith('(') && cleaned.endsWith(')');
  if ((cleaned.includes('(') || cleaned.includes(')')) && !isParenthetical) return NaN;
  const signedValue = isParenthetical ? cleaned.slice(1, -1) : cleaned;
  if (signedValue.includes('-') && (isParenthetical || !signedValue.startsWith('-'))) return NaN;
  const isNegative = isParenthetical || signedValue.startsWith('-');
  const unsignedValue = signedValue.startsWith('-') ? signedValue.slice(1) : signedValue;
  if (!unsignedValue || !/^[\d.,]+$/.test(unsignedValue)) return NaN;

  const lastComma = unsignedValue.lastIndexOf(',');
  const lastDot = unsignedValue.lastIndexOf('.');
  let normalized: string;

  if (mode === 'dot_decimal') {
    if (!/^(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?$/.test(unsignedValue)) return NaN;
    normalized = unsignedValue.replace(/,/g, '');
  } else if (mode === 'comma_decimal') {
    if (!/^(?:\d{1,3}(?:\.\d{3})+|\d+)(?:,\d+)?$/.test(unsignedValue)) return NaN;
    normalized = unsignedValue.replace(/\./g, '').replace(',', '.');
  } else if (lastComma >= 0 && lastDot >= 0) {
    const decimalSeparator = lastComma > lastDot ? ',' : '.';
    const groupingSeparator = decimalSeparator === ',' ? '.' : ',';
    const decimalIndex = unsignedValue.lastIndexOf(decimalSeparator);
    const integerPart = unsignedValue.slice(0, decimalIndex);
    const fractionPart = unsignedValue.slice(decimalIndex + 1);
    const groups = integerPart.split(groupingSeparator);
    const validGrouping =
      groups.length > 1 &&
      /^\d{1,3}$/.test(groups[0]) &&
      groups.slice(1).every((group) => /^\d{3}$/.test(group));
    if (!fractionPart || !validGrouping) return NaN;
    normalized = `${integerPart.replace(/[.,]/g, '')}.${fractionPart}`;
  } else {
    const separator = lastComma >= 0 ? ',' : lastDot >= 0 ? '.' : '';
    const occurrences = separator
      ? unsignedValue.split(separator).length - 1
      : 0;
    if (!separator) {
      normalized = unsignedValue;
    } else if (occurrences > 1) {
      const grouped =
        separator === ','
          ? /^\d{1,3}(?:,\d{3})+$/.test(unsignedValue)
          : /^\d{1,3}(?:\.\d{3})+$/.test(unsignedValue);
      if (!grouped) return NaN;
      normalized = unsignedValue.replace(/[.,]/g, '');
    } else {
      const [integerPart, fractionPart] = unsignedValue.split(separator);
      if (!integerPart || !fractionPart) return NaN;
      if (fractionPart.length === 3 && integerPart.length <= 3) {
        normalized = `${integerPart}${fractionPart}`;
      } else if (fractionPart.length <= 2) {
        normalized = `${integerPart}.${fractionPart}`;
      } else {
        return NaN;
      }
    }
  }

  const value = Number(normalized);
  if (!Number.isFinite(value)) return NaN;
  return isNegative ? -value : value;
}

export function categorizeMerchant(
  description: string,
  absAmount: number,
  currency: CurrencyCode,
): {category: TransactionCategory; isRecurring: boolean; subCategory?: SubscriptionItem['category']} {
  const d = description.toLowerCase();

  // Digital Subscriptions
  if (/(netflix|disney\+|disney plus|hbo|max|paramount|prime video|crunchyroll)/.test(d)) {
    return {category: 'subscriptions', isRecurring: true, subCategory: 'streaming'};
  }
  if (/(spotify|youtube premium|apple music|deezer)/.test(d)) {
    return {category: 'subscriptions', isRecurring: true, subCategory: 'music'};
  }
  if (/(xbox|playstation|ps plus|nintendo|steam pass)/.test(d)) {
    return {category: 'subscriptions', isRecurring: true, subCategory: 'gaming'};
  }
  if (/(chatgpt|openai|claude|icloud|google one|apple one)/.test(d)) {
    return {category: 'subscriptions', isRecurring: true, subCategory: 'ai_app'};
  }

  // Housing & Utilities
  if (
    /(alquiler|renta|rent|hipoteca|mortgage|ensa|naturgy|idaan|agua|water|electric|luz|iberdrola|endesa|comcast|tigo|mas movil|internet|wifi)/.test(
      d,
    )
  ) {
    return {category: 'housing_utilities', isRecurring: true};
  }

  // Essential Commute
  if (
    /(metro|mibus|metrobus|subte|transmilenio|renfe|mta|terpel|puma|delta|shell|texaco|gasolina|fuel|peaje|transit)/.test(
      d,
    )
  ) {
    return {category: 'commute_essential', isRecurring: false};
  }

  // On-Demand Rides & Delivery
  if (/(uber|indrive|didi|cabify|lyft|pedidosya|uber eats|rappi|doordash|glovo)/.test(d)) {
    return {category: 'commute_ondemand', isRecurring: false};
  }

  // Groceries / Canasta Básica
  if (
    /(super 99|riba smith|rey|xtra|machetazo|priceless|walmart|trader joe|aldi|mercadona|carrefour|lidl|soriana|exito|supermercado|grocery|fruter)/.test(
      d,
    )
  ) {
    return {category: 'essentials_grocery', isRecurring: false};
  }

  // Health & Wellness
  if (/(gym|gimnasio|smartfit|planet fitness|farmacia|arrocha|clinica|hospital|dentist|salud|health|nutri)/.test(d)) {
    return {category: 'health_wellness', isRecurring: false};
  }

  // Debt payment
  if (/(tarjeta|visa|mastercard|prestamo|préstamo|loan|cuota auto|financiera)/.test(d)) {
    return {category: 'debt_payment', isRecurring: true};
  }

  // Fun fund
  if (/(cine|cinepolis|cinema|restaurante|bar|bowling|concierto|libro|teatro)/.test(d)) {
    return {category: 'fun_fund', isRecurring: false};
  }

  // Micro-leaks / Gastos hormiga heuristic
  const microThresholds: Record<CurrencyCode, number> = {
    USD: 9.5,
    EUR: 9.5,
    GBP: 8,
    MXN: 150,
    COP: 28000,
    BRL: 45,
    ARS: 8000,
    UYU: 380,
    CLP: 7500,
    PEN: 32,
  };
  const microThreshold = microThresholds[currency] ?? 9.5;
  if (
    absAmount <= microThreshold ||
    /(starbucks|cafe|café|coffee|kotowa|dunkin|snack|merienda|kiosko|vending|convenience|comision atm)/.test(d)
  ) {
    return {category: 'micro_leak', isRecurring: false};
  }

  return {category: 'fun_fund', isRecurring: false};
}

function normalizeRawCell(
  cell: SpreadsheetRawCell,
  dateOrder: DateOrderHint,
): {
  kind: 'empty' | 'date' | 'number' | 'text';
  text: string;
  num: number;
  redacted: number;
} {
  if (cell === null || cell === undefined) {
    return {kind: 'empty', text: '', num: NaN, redacted: 0};
  }
  if (cell instanceof Date) {
    return {kind: 'date', text: excelDateToIso(cell), num: NaN, redacted: 0};
  }
  if (typeof cell === 'number') {
    if (!Number.isFinite(cell)) return {kind: 'empty', text: '', num: NaN, redacted: 0};
    // Treat 10+ digit integers as account/card numbers and redact instead of parsing as amount
    if (Number.isInteger(cell) && Math.abs(cell) >= 1_000_000_000) {
      return {kind: 'text', text: '[TARJETA]', num: NaN, redacted: 1};
    }
    return {kind: 'number', text: String(cell), num: cell, redacted: 0};
  }
  const rawStr = String(cell).trim();
  if (!rawStr) return {kind: 'empty', text: '', num: NaN, redacted: 0};
  const {cleaned, redacted} = stripPii(rawStr);
  const normalizedDate = normalizeDateInput(cleaned, dateOrder);
  if (normalizedDate) {
    return {kind: 'date', text: normalizedDate, num: NaN, redacted};
  }
  return {kind: 'text', text: cleaned, num: NaN, redacted};
}

function emptyResult(errorCode?: ImportErrorCode, rowCountDetected?: number): CsvImportResult {
  return {
    transactions: [],
    detectedSubscriptions: [],
    piiRedactedCount: 0,
    microLeakCount: 0,
    microLeakTotal: 0,
    rawDiscarded: true,
    ...(errorCode ? {errorCode} : {}),
    ...(typeof rowCountDetected === 'number' ? {rowCountDetected} : {}),
  };
}

/**
 * Shared row parser for both CSV and Excel (.xlsx) sheets.
 * Enforces MAX_IMPORT_ROWS, strips card/account/IBAN values, and categorizes rows cleanly.
 */
export function parseTabularRows(
  rows: SpreadsheetRawCell[][],
  currency: CurrencyCode,
  idPrefix: 'csv' | 'xlsx' = 'csv',
  options: ImportParseOptions = {},
): CsvImportResult {
  const nonEmptyRows = rows.filter(
    (r) => Array.isArray(r) && r.some((cell) => cell !== null && cell !== undefined && String(cell).trim() !== ''),
  );
  if (nonEmptyRows.length === 0) {
    return emptyResult('EMPTY_FILE', 0);
  }

  const firstCells = nonEmptyRows[0].map((c) => String(c ?? '').trim().toLowerCase());
  const hasHeader = firstCells.some((c) =>
    /(date|fecha|desc|concepto|amount|monto|importe|debit|cargo)/.test(c),
  ) || detectColumnMapping(firstCells) !== null;
  const startIdx = hasHeader ? 1 : 0;
  const dataRowCount = nonEmptyRows.length - startIdx;

  if (dataRowCount > MAX_IMPORT_ROWS) {
    return emptyResult('TOO_MANY_ROWS', dataRowCount);
  }
  if (dataRowCount <= 0) {
    return emptyResult('EMPTY_FILE', 0);
  }

  const detectedMapping = hasHeader ? detectColumnMapping(firstCells) : null;
  const explicitMapping = options.columnMapping !== undefined;
  const columnMapping = options.columnMapping ?? detectedMapping;
  const validColumn = (index: number | undefined) =>
    Number.isInteger(index) && index !== undefined && index >= 0;
  const dateCol = columnMapping && validColumn(columnMapping.dateCol) ? columnMapping.dateCol : -1;
  const descCol =
    columnMapping && validColumn(columnMapping.descriptionCol) ? columnMapping.descriptionCol : -1;
  const amountCol = columnMapping && validColumn(columnMapping.amountCol) ? columnMapping.amountCol : -1;
  const debitCol =
    columnMapping?.debitCol !== undefined && validColumn(columnMapping.debitCol)
      ? columnMapping.debitCol
      : -1;
  const creditCol =
    columnMapping?.creditCol !== undefined && validColumn(columnMapping.creditCol)
      ? columnMapping.creditCol
      : -1;
  const typeCol =
    columnMapping?.typeCol !== undefined && validColumn(columnMapping.typeCol)
      ? columnMapping.typeCol
      : -1;
  const accountCol = hasHeader
    ? firstCells.findIndex((header) => /^(cuenta|account|iban|tarjeta|card)$/.test(header))
    : -1;

  let piiRedactedCount = 0;
  const transactions: Transaction[] = [];
  const subMap = new Map<string, SubscriptionItem>();
  let microLeakCount = 0;
  let microLeakTotal = 0;
  const stamp = Date.now();
  const fallbackDate = toLocalIsoDate();

  for (let i = startIdx; i < nonEmptyRows.length; i += 1) {
    const rawRow = nonEmptyRows[i];
    const normalized = rawRow.map((cell) =>
      normalizeRawCell(cell, options.dateOrder ?? 'dmy'),
    );
    for (const n of normalized) {
      piiRedactedCount += n.redacted;
    }
    if (normalized.filter((n) => n.kind !== 'empty').length < 2) continue;

    let date = fallbackDate;
    let description = '';
    let amount = NaN;

    if (dateCol >= 0 && normalized[dateCol] && normalized[dateCol].kind !== 'empty') {
      date = normalizeDateInput(normalized[dateCol].text, options.dateOrder ?? 'dmy') ?? '';
    }
    if (descCol >= 0 && normalized[descCol] && normalized[descCol].kind === 'text') {
      description = normalized[descCol].text;
    }
    if (amountCol >= 0 && normalized[amountCol] && normalized[amountCol].kind !== 'empty') {
      const target = normalized[amountCol];
      amount =
        target.kind === 'number'
          ? target.num
          : parseNumericAmount(target.text, options.amountFormat ?? 'auto');
    } else if (debitCol >= 0 || creditCol >= 0) {
      const readAmount = (index: number): number => {
        const target = normalized[index];
        if (!target || target.kind === 'empty') return 0;
        return target.kind === 'number'
          ? target.num
          : parseNumericAmount(target.text, options.amountFormat ?? 'auto');
      };
      const debit = debitCol >= 0 ? readAmount(debitCol) : 0;
      const credit = creditCol >= 0 ? readAmount(creditCol) : 0;
      if (Number.isFinite(debit) && Number.isFinite(credit) && (debitCol >= 0 || creditCol >= 0)) {
        const hasDebit =
          debitCol >= 0 && normalized[debitCol] !== undefined && normalized[debitCol].kind !== 'empty';
        const hasCredit =
          creditCol >= 0 && normalized[creditCol] !== undefined && normalized[creditCol].kind !== 'empty';
        if (hasDebit || hasCredit) amount = Math.abs(credit) - Math.abs(debit);
      }
    }

    // Heuristic fallback for columns not explicitly mapped
    if (!explicitMapping) {
      for (let c = 0; c < normalized.length; c += 1) {
        if (
          c === accountCol ||
          c === typeCol ||
          c === dateCol ||
          c === descCol ||
          c === amountCol ||
          c === debitCol ||
          c === creditCol
        ) {
          continue;
        }
        const item = normalized[c];
        if (item.kind === 'empty') continue;
        if (item.text === '[TARJETA]' || item.text === '[CUENTA]') continue;

        if (item.kind === 'date' && dateCol < 0) {
          date = item.text;
        } else if (item.kind === 'number' && Number.isNaN(amount)) {
          amount = item.num;
        } else if (item.kind === 'text') {
          const parsedNum = parseNumericAmount(item.text, options.amountFormat ?? 'auto');
          const looksLikeAmount =
            Number.isNaN(amount) &&
            !Number.isNaN(parsedNum) &&
            /\d/.test(item.text) &&
            item.text.length < 18 &&
            !/[a-zA-Z]{3,}/.test(item.text);
          if (looksLikeAmount) {
            amount = parsedNum;
          } else if (descCol < 0 && item.text.length > description.length) {
            description = item.text;
          }
        }
      }
    }

    const cleanDesc = description.trim();
    if (!date || !cleanDesc || Number.isNaN(amount) || amount === 0) continue;

    const explicitType = typeCol >= 0 ? normalized[typeCol]?.text.toLowerCase() ?? '' : '';
    const isIncome =
      explicitType === 'ingreso' ||
      explicitType === 'income' ||
      (amount > 0 &&
        explicitType !== 'gasto' &&
        explicitType !== 'expense' &&
        /(nomina|nómina|salary|payroll|planilla|deposit|depósito|abono|pago cliente|quincena|ingreso)/i.test(
          cleanDesc,
        ));
    const absAmount = Math.round(Math.abs(amount) * 100) / 100;

    if (isIncome) {
      transactions.push({
        id: `${idPrefix}_${stamp}_${i}`,
        date,
        description: cleanDesc,
        amount: absAmount,
        type: 'income',
        category: 'savings',
        wallet: 'personal',
      });
    } else {
      const {category, isRecurring, subCategory} = categorizeMerchant(
        cleanDesc,
        absAmount,
        currency,
      );
      if (category === 'micro_leak') {
        microLeakCount += 1;
        microLeakTotal += absAmount;
      }
      if (category === 'subscriptions' && subCategory) {
        const key = cleanDesc.toLowerCase().slice(0, 16);
        if (!subMap.has(key)) {
          subMap.set(key, {
            id: `sub_${idPrefix}_${stamp}_${i}`,
            name: cleanDesc,
            monthlyCost: absAmount,
            category: subCategory,
            activeInRotation: true,
          });
        }
      }

      transactions.push({
        id: `${idPrefix}_${stamp}_${i}`,
        date,
        description: cleanDesc,
        amount: absAmount,
        type: 'expense',
        category,
        wallet: 'personal',
        isRecurring,
      });
    }
  }

  return {
    transactions,
    detectedSubscriptions: Array.from(subMap.values()),
    piiRedactedCount,
    microLeakCount,
    microLeakTotal: Math.round(microLeakTotal * 100) / 100,
    rawDiscarded: true,
    rowCountDetected: dataRowCount,
  };
}

export function parseEphemeralCsv(
  rawCsv: string,
  currency: CurrencyCode,
  options: ImportParseOptions = {},
): CsvImportResult {
  const withoutBom = rawCsv.replace(/^\uFEFF/, '');
  const lines = withoutBom
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length === 0) {
    return emptyResult('EMPTY_FILE', 0);
  }
  if (lines.length - 1 > MAX_IMPORT_ROWS) {
    return emptyResult('TOO_MANY_ROWS', lines.length - 1);
  }

  const delimiter = getCsvDelimiter(lines[0]);

  const matrix = lines.map((line) => splitCsvLine(line, delimiter));
  return parseTabularRows(matrix, currency, 'csv', options);
}

export function getTransactionFingerprint(
  date: string,
  type: Transaction['type'],
  amount: number,
  description: string,
  dateOrder: DateOrderHint = 'dmy',
): string {
  return buildTransactionFingerprint(date, type, amount, description, dateOrder);
}

/**
 * Occurrence-count duplicate partitioning against already-saved transactions ONLY.
 * Two legitimate identical purchases on the same day within the same uploaded file
 * are both kept in `uniqueToImport` when zero matching rows exist previously.
 * Each existing transaction can consume at most one incoming row (matching raw or localized label).
 */
export function partitionImportDuplicates(
  incoming: Transaction[],
  existing: Transaction[],
  dateOrder: DateOrderHint = 'dmy',
): DuplicatePartitionResult {
  const availableExisting = existing.map((tx) => {
    const keys = new Set<string>([
      getTransactionFingerprint(tx.date, tx.type, tx.amount, tx.description, dateOrder),
    ]);
    if (tx.localizedDescription?.es) {
      keys.add(getTransactionFingerprint(tx.date, tx.type, tx.amount, tx.localizedDescription.es, dateOrder));
    }
    if (tx.localizedDescription?.en) {
      keys.add(getTransactionFingerprint(tx.date, tx.type, tx.amount, tx.localizedDescription.en, dateOrder));
    }
    return {tx, keys, consumed: false};
  });

  const uniqueToImport: Transaction[] = [];
  const duplicates: DuplicateMatch[] = [];

  for (const inc of incoming) {
    const incKey = getTransactionFingerprint(inc.date, inc.type, inc.amount, inc.description, dateOrder);
    const match = availableExisting.find((slot) => !slot.consumed && slot.keys.has(incKey));
    if (match) {
      match.consumed = true;
      duplicates.push({incoming: inc, matchedExisting: match.tx});
    } else {
      uniqueToImport.push(inc);
    }
  }

  return {uniqueToImport, duplicates};
}

function formatCsvField(raw: string): string {
  const safe = sanitizeSpreadsheetText(raw);
  if (/[",\n\r;]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function getExportHeaders(lang: LanguageCode): string[] {
  return lang === 'es'
    ? ['Fecha', 'Concepto', 'Categoría', 'Tipo', 'Billetera', 'Monto']
    : ['Date', 'Description', 'Category', 'Type', 'Wallet', 'Amount'];
}

/**
 * Exports transactions to UTF-8 CSV with formula-injection escaping on text fields
 * while preserving negative numeric amounts untouched (e.g., -42.50).
 */
export function exportTransactionsToCsv(
  transactions: Transaction[],
  lang: LanguageCode,
): string {
  const headerLine = getExportHeaders(lang).map(formatCsvField).join(',');
  const dataLines = transactions.map((tx) => {
    const displayDesc = getTxDisplayDescription(tx, lang);
    const catLabel = CATEGORY_LABELS[tx.category][lang];
    const typeLabel =
      tx.type === 'income'
        ? lang === 'es'
          ? 'Ingreso'
          : 'Income'
        : lang === 'es'
          ? 'Gasto'
          : 'Expense';
    const walletLabel =
      tx.wallet === 'business'
        ? lang === 'es'
          ? 'Negocio'
          : 'Business'
        : 'Personal';
    const signedAmount =
      tx.type === 'income'
        ? Math.abs(tx.amount).toFixed(2)
        : (-Math.abs(tx.amount)).toFixed(2);

    return [
      formatCsvField(tx.date),
      formatCsvField(displayDesc),
      formatCsvField(catLabel),
      formatCsvField(typeLabel),
      formatCsvField(walletLabel),
      signedAmount,
    ].join(',');
  });

  return `\uFEFF${[headerLine, ...dataLines].join('\r\n')}`;
}

/**
 * Builds typed cell rows for write-excel-file.
 * All string cells are formula-escaped; numeric amount cells keep exact signed numbers.
 */
export function buildTransactionsXlsxRows(
  transactions: Transaction[],
  lang: LanguageCode,
): ExportXlsxCell[][] {
  const headerRow: ExportXlsxCell[] = getExportHeaders(lang).map((title) => ({
    value: sanitizeSpreadsheetText(title),
    type: String,
    fontWeight: 'bold',
  }));

  const bodyRows: ExportXlsxCell[][] = transactions.map((tx) => {
    const displayDesc = getTxDisplayDescription(tx, lang);
    const catLabel = CATEGORY_LABELS[tx.category][lang];
    const typeLabel =
      tx.type === 'income'
        ? lang === 'es'
          ? 'Ingreso'
          : 'Income'
        : lang === 'es'
          ? 'Gasto'
          : 'Expense';
    const walletLabel =
      tx.wallet === 'business'
        ? lang === 'es'
          ? 'Negocio'
          : 'Business'
        : 'Personal';
    const signedAmount =
      tx.type === 'income'
        ? Math.round(Math.abs(tx.amount) * 100) / 100
        : -Math.round(Math.abs(tx.amount) * 100) / 100;

    return [
      {value: sanitizeSpreadsheetText(tx.date), type: String},
      {value: sanitizeSpreadsheetText(displayDesc), type: String},
      {value: sanitizeSpreadsheetText(catLabel), type: String},
      {value: sanitizeSpreadsheetText(typeLabel), type: String},
      {value: sanitizeSpreadsheetText(walletLabel), type: String},
      {value: signedAmount, type: Number, format: '#,##0.00'},
    ];
  });

  return [headerRow, ...bodyRows];
}

export function getSampleCsvForRegion(region: RegionCode, language?: 'es' | 'en'): string {
  const isEs = language ? language === 'es' : region.startsWith('es');
  if (region === 'es-PA' || region === 'es-419') {
    return isEs
      ? [
          'Fecha;Concepto;Cuenta;Monto',
          '2026-11-15;Planilla quincenal empresa;4532110099887766;650.00',
          '2026-11-16;Alquiler apartamento mensual;4532110099887766;-420.00',
          '2026-11-16;Electricidad e internet hogar;;-68.50',
          '2026-11-17;Supermercado canasta basica;;-142.30',
          '2026-11-17;Metro de Panama recarga bus;;-18.00',
          '2026-11-18;Cafe y merienda manana;;-5.75',
          '2026-11-18;Netflix suscripcion;;-13.99',
          '2026-11-19;Disney Plus mensual;;-10.99',
          '2026-11-19;Max streaming;;-9.99',
          '2026-11-20;Spotify Duo;;-12.99',
          '2026-11-21;PedidosYa entrega nocturna;;-19.40',
          '2026-11-22;Gimnasio mensual;;-29.99',
          '2026-11-23;Gasolina fin de semana;;-28.00',
        ].join('\n')
      : [
          'Date,Description,Account,Amount',
          '2026-11-15,Semi-monthly Payroll Deposit,4532110099887766,650.00',
          '2026-11-16,Monthly Apartment Rent,4532110099887766,-420.00',
          '2026-11-16,Electric Utility & Internet,,-68.50',
          '2026-11-17,Supermarket Groceries,,-142.30',
          '2026-11-17,Metro & Bus Transit Recharge,,-18.00',
          '2026-11-18,Morning Coffee & Snack,,-5.75',
          '2026-11-18,Netflix Subscription,,-13.99',
          '2026-11-19,Disney Plus Monthly,,-10.99',
          '2026-11-19,Max Streaming,,-9.99',
          '2026-11-20,Spotify Duo,,-12.99',
          '2026-11-21,Late Night Food Delivery (Uber Eats),,-19.40',
          '2026-11-22,Monthly Gym Membership,,-29.99',
          '2026-11-23,Weekend Car Fuel,,-28.00',
        ].join('\n');
  }
  if (region === 'es-ES' || region === 'en-EU') {
    return isEs
      ? [
          'Fecha;Concepto;IBAN;Monto',
          '2026-11-01;Nomina mensual;ES9121000418450200051332;1850.00',
          '2026-11-02;Alquiler vivienda y luz Iberdrola;ES9121000418450200051332;-790.00',
          '2026-11-04;Mercadona supermercado;;-195.40',
          '2026-11-05;Metro abono transporte;;-32.00',
          '2026-11-06;Netflix;;-12.99',
          '2026-11-07;Spotify Premium;;-10.99',
          '2026-11-08;Cafe y snack;;-4.80',
          '2026-11-10;Glovo entrega comida;;-21.50',
        ].join('\n')
      : [
          'Date;Description;IBAN;Amount',
          '2026-11-01;Monthly Salary Deposit;ES9121000418450200051332;1850.00',
          '2026-11-02;Apartment Rent & Electric;ES9121000418450200051332;-790.00',
          '2026-11-04;Supermarket Groceries;;-195.40',
          '2026-11-05;Monthly Metro Transit Pass;;-32.00',
          '2026-11-06;Netflix;;-12.99',
          '2026-11-07;Spotify Premium;;-10.99',
          '2026-11-08;Coffee Snack Bar;;-4.80',
          '2026-11-10;Glovo Food Delivery;;-21.50',
        ].join('\n');
  }
  return isEs
    ? [
        'Fecha,Concepto,Cuenta,Monto',
        '2026-11-15,Deposito de nomina,4532998877661122,1650.00',
        '2026-11-15,Alquiler y electricidad,4532998877661122,-980.00',
        '2026-11-16,Supermercado semanal,,-148.60',
        '2026-11-16,Pase de metro y transporte,,-34.00',
        '2026-11-17,Cafe de la manana,,-6.45',
        '2026-11-18,Netflix,,-15.49',
        '2026-11-18,Max streaming,,-16.99',
        '2026-11-19,DoorDash entrega cena,,-26.80',
        '2026-11-20,Gimnasio mensual,,-24.99',
      ].join('\n')
    : [
        'Date,Description,Account,Amount',
        '2026-11-15,Biweekly Payroll Deposit,4532998877661122,1650.00',
        '2026-11-15,Rent & Electric Utility,4532998877661122,-980.00',
        '2026-11-16,Trader Joes Groceries,,-148.60',
        '2026-11-16,MTA Subway Transit Pass,,-34.00',
        '2026-11-17,Starbucks Coffee,,-6.45',
        '2026-11-18,Netflix,,-15.49',
        '2026-11-18,Max Streaming,,-16.99',
        '2026-11-19,DoorDash Late Night,,-26.80',
        '2026-11-20,Planet Fitness Gym,,-24.99',
      ].join('\n');
}
