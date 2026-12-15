import type {LanguageCode, RegionCode} from '../types/finance';

const DAYS_IN_MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31] as const;

export type DateOrderHint = 'dmy' | 'mdy';

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function getDateLocale(region: RegionCode, language: LanguageCode): string {
  if (language === 'es') {
    switch (region) {
      case 'es-PA':
        return 'es-PA';
      case 'es-419':
        return 'es-419';
      case 'en-US':
        return 'es-US';
      case 'es-ES':
      case 'en-EU':
        return 'es-ES';
    }
  }

  return region === 'en-US' ? 'en-US' : 'en-GB';
}

export function formatLocalizedDate(
  value: Date | string,
  region: RegionCode,
  language: LanguageCode,
  options: Intl.DateTimeFormatOptions = {dateStyle: 'medium'},
): string {
  const original = value instanceof Date ? '' : value;
  const dateOnly = typeof value === 'string' ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(value) : null;
  if (
    dateOnly &&
    !isValidCalendarDate(Number(dateOnly[1]), Number(dateOnly[2]), Number(dateOnly[3]))
  ) {
    return original;
  }
  const parsed = value instanceof Date
    ? value
    : dateOnly
      ? new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]))
      : new Date(value);

  if (Number.isNaN(parsed.getTime())) return original;

  try {
    return new Intl.DateTimeFormat(getDateLocale(region, language), options).format(parsed);
  } catch {
    return new Intl.DateTimeFormat(language === 'es' ? 'es-419' : 'en-GB', options).format(parsed);
  }
}

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function daysInMonth(year: number, month: number): number {
  if (month === 2 && isLeapYear(year)) return 29;
  return DAYS_IN_MONTH[month - 1] ?? 0;
}

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return false;
  if (year < 1900 || year > 2100 || month < 1 || month > 12) return false;
  return day >= 1 && day <= daysInMonth(year, month);
}

/**
 * Formats a Date into local YYYY-MM-DD without UTC day shifting.
 * When `timeZone` is provided, formats calendar components in that IANA timezone.
 */
export function toLocalIsoDate(date: Date = new Date(), timeZone?: string): string {
  const safe = Number.isNaN(date.getTime()) ? new Date() : date;
  if (timeZone) {
    try {
      const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).formatToParts(safe);
      const y = parts.find((p) => p.type === 'year')?.value;
      const m = parts.find((p) => p.type === 'month')?.value;
      const d = parts.find((p) => p.type === 'day')?.value;
      if (y && m && d) {
        return `${y}-${m}-${d}`;
      }
    } catch {
      // fall through to host local components if timezone is invalid
    }
  }
  return `${safe.getFullYear()}-${pad2(safe.getMonth() + 1)}-${pad2(safe.getDate())}`;
}

/**
 * Returns the active local calendar period as YYYY-MM.
 */
export function getCurrentLocalPeriod(date: Date = new Date(), timeZone?: string): string {
  return toLocalIsoDate(date, timeZone).slice(0, 7);
}

/**
 * Converts a parsed spreadsheet Date into local YYYY-MM-DD using local calendar components.
 */
export function excelDateToIso(date: Date): string {
  return toLocalIsoDate(date);
}

/**
 * Returns a local YYYY-MM-DD date within the reference month, clamping day-of-month
 * so demo presets always populate the active month without rolling into the next month.
 */
export function currentMonthDate(dayOfMonth: number, referenceDate: Date = new Date()): string {
  const year = referenceDate.getFullYear();
  const month = referenceDate.getMonth() + 1;
  const maxDay = daysInMonth(year, month);
  const clampedDay = Math.max(1, Math.min(maxDay, Math.trunc(dayOfMonth)));
  return `${year}-${pad2(month)}-${pad2(clampedDay)}`;
}

/**
 * Normalizes ISO dates/timestamps (preserving local offset calendar date) and slash/hyphen
 * DD/MM/YYYY or MM/DD/YYYY strings to canonical YYYY-MM-DD.
 */
export function normalizeDateInput(
  raw: string,
  orderHint: DateOrderHint = 'dmy',
): string | null {
  const trimmed = String(raw ?? '').trim().replace(/^'/, '');
  if (!trimmed) return null;

  const isoMatch = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:$|[T\s])/.exec(trimmed);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    if (!isValidCalendarDate(year, month, day)) return null;
    return `${year}-${pad2(month)}-${pad2(day)}`;
  }

  const slashMatch = /^(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})$/.exec(trimmed);
  if (slashMatch) {
    const p1 = Number(slashMatch[1]);
    const p2 = Number(slashMatch[2]);
    let year = Number(slashMatch[3]);
    if (slashMatch[3].length === 2) {
      year = year < 70 ? 2000 + year : 1900 + year;
    }

    let month: number;
    let day: number;
    if (p1 > 12 && p2 <= 12) {
      day = p1;
      month = p2;
    } else if (p2 > 12 && p1 <= 12) {
      month = p1;
      day = p2;
    } else if (p1 <= 12 && p2 <= 12) {
      if (orderHint === 'mdy') {
        month = p1;
        day = p2;
      } else {
        day = p1;
        month = p2;
      }
    } else {
      return null;
    }

    if (!isValidCalendarDate(year, month, day)) return null;
    return `${year}-${pad2(month)}-${pad2(day)}`;
  }

  return null;
}

export function normalizeDescriptionKey(text: string): string {
  return String(text ?? '')
    .trim()
    .replace(/^'/, '')
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

/**
 * Builds canonical duplicate-detection fingerprint after normalizing dates and descriptions.
 */
export function buildTransactionFingerprint(
  date: string,
  type: 'income' | 'expense',
  amount: number,
  description: string,
  orderHint: DateOrderHint = 'dmy',
): string {
  const normalizedDate = normalizeDateInput(date, orderHint) ?? String(date ?? '').trim();
  const safeAmount = Number.isFinite(amount) ? Math.abs(amount).toFixed(2) : '0.00';
  return `${normalizedDate}|${type}|${safeAmount}|${normalizeDescriptionKey(description)}`;
}
