import type { WorkspaceSettings } from '../types/domain';

const CURRENCY_CONFIG: Record<
  WorkspaceSettings['currency'],
  { symbol: string; locale: string }
> = {
  INR: { symbol: '₹', locale: 'en-IN' },
  USD: { symbol: '$', locale: 'en-US' },
  EUR: { symbol: '€', locale: 'en-IE' },
};

/**
 * Formats integer paise (or minor currency units) without floating-point drift.
 */
export function formatPaise(
  paise: number,
  currency: WorkspaceSettings['currency'] = 'INR',
  options: { showDecimals?: boolean } = {}
): string {
  const safe = Math.trunc(Number.isFinite(paise) ? paise : 0);
  const negative = safe < 0;
  const abs = Math.abs(safe);
  const major = Math.floor(abs / 100);
  const minor = abs % 100;
  const cfg = CURRENCY_CONFIG[currency];
  const formattedMajor = major.toLocaleString(cfg.locale);
  const showDecimals = options.showDecimals ?? minor !== 0;
  const decimals = showDecimals ? `.${String(minor).padStart(2, '0')}` : '';
  return `${negative ? '-' : ''}${cfg.symbol}${formattedMajor}${decimals}`;
}

export function rupeesToPaise(value: string | number): number {
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return 0;
    return Math.round(value * 100);
  }
  const cleaned = value.replace(/[^0-9.-]/g, '');
  if (!cleaned) return 0;
  const parsed = Number.parseFloat(cleaned);
  if (!Number.isFinite(parsed)) return 0;
  return Math.round(parsed * 100);
}

export function paiseToRupeesInput(paise: number): string {
  const safe = Math.trunc(Number.isFinite(paise) ? paise : 0);
  const major = Math.trunc(safe / 100);
  const minor = Math.abs(safe % 100);
  if (minor === 0) return String(major);
  return `${major}.${String(minor).padStart(2, '0')}`;
}

export function addMonths(yearMonth: string, offset: number): string {
  const match = /^(\d{4})-(\d{2})$/.exec(yearMonth);
  if (!match) return yearMonth;
  const year = Number(match[1]);
  const monthIdx = Number(match[2]) - 1;
  const total = year * 12 + monthIdx + offset;
  const nextYear = Math.floor(total / 12);
  const nextMonth = ((total % 12) + 12) % 12;
  return `${nextYear}-${String(nextMonth + 1).padStart(2, '0')}`;
}

const MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

export function formatMonthLabel(yearMonth: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(yearMonth);
  if (!match) return yearMonth;
  const year = match[1];
  const monthNum = Number(match[2]);
  const name = MONTH_NAMES[monthNum - 1] ?? match[2];
  return `${name} ${year}`;
}

export function currentYearMonth(date: Date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

export function formatRelativeDate(isoDate: string): string {
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}
