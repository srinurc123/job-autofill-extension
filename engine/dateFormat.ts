const MONTHS_SHORT = [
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

const MONTHS_FULL = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export type DateFormatKind =
  | 'YYYY-MM-DD'
  | 'YYYY-MM'
  | 'DD/MM/YYYY'
  | 'MM/DD/YYYY'
  | 'DD-MM-YYYY'
  | 'DD.MM.YYYY'
  | 'MM/YYYY'
  | 'MONTH_YYYY'
  | 'FULL_MONTH_YYYY'
  | 'YYYY';

export interface DateFormatHints {
  inputType?: string;
  placeholder?: string;
  pattern?: string;
  label?: string;
  ariaLabel?: string;
  maxLength?: number;
  dataFormat?: string;
  profileKey?: string;
}

export function detectDateFormat(hints: DateFormatHints): DateFormatKind {
  const type = (hints.inputType ?? '').toLowerCase();
  if (type === 'date') return 'YYYY-MM-DD';
  if (type === 'month') return 'YYYY-MM';

  const combined = `${hints.dataFormat ?? ''} ${hints.placeholder ?? ''} ${hints.label ?? ''} ${hints.ariaLabel ?? ''} ${hints.pattern ?? ''}`.toLowerCase();

  if (/dd\s*\/\s*mm\s*\/\s*yyyy/.test(combined)) return 'DD/MM/YYYY';
  if (/mm\s*\/\s*dd\s*\/\s*yyyy/.test(combined)) return 'MM/DD/YYYY';
  if (/dd\s*-\s*mm\s*-\s*yyyy/.test(combined)) return 'DD-MM-YYYY';
  if (/dd\s*\.\s*mm\s*\.\s*yyyy/.test(combined)) return 'DD.MM.YYYY';
  if (/yyyy\s*[\/\-]\s*mm\s*[\/\-]\s*dd/.test(combined)) return 'YYYY-MM-DD';
  if (/mm\s*\/\s*yyyy/.test(combined)) return 'MM/YYYY';
  if (/yyyy\s*-\s*mm/.test(combined)) return 'YYYY-MM';
  if (/mmmm\s+yyyy|month\s+yyyy/.test(combined)) return 'FULL_MONTH_YYYY';
  if (/mmm\s+yyyy/.test(combined)) return 'MONTH_YYYY';

  // Pattern regex hints
  if (hints.pattern) {
    if (/\\d\{2\}\/\\d\{4\}/.test(hints.pattern)) return 'MM/YYYY';
    if (/\\d\{4\}-\\d\{2\}-\\d\{2\}/.test(hints.pattern)) return 'YYYY-MM-DD';
    if (/\\d\{2\}-\\d\{2\}-\\d\{4\}/.test(hints.pattern)) return 'DD-MM-YYYY';
    if (/\\d\{2\}\/\\d\{2\}\/\\d\{4\}/.test(hints.pattern)) return 'DD/MM/YYYY';
    if (/\\d\{4\}/.test(hints.pattern) && hints.pattern.length <= 10) return 'YYYY';
  }

  // MaxLength hints
  if (hints.maxLength === 4) return 'YYYY';
  if (hints.maxLength === 7) return 'MM/YYYY';

  if (/\b(year|yyyy)\b/.test(combined) && !/month|day|dd|mm/.test(combined)) {
    return 'YYYY';
  }

  // Context defaults by profileKey
  const pk = hints.profileKey ?? '';
  if (
    pk === 'experience.startDate' ||
    pk === 'experience.endDate' ||
    pk === 'education.startDate' ||
    pk === 'education.endDate'
  ) {
    return 'MM/YYYY';
  }

  return 'YYYY-MM-DD';
}

export interface ParsedDateParts {
  year: string;
  month: string;
  day: string;
}

export function parseIsoDateParts(rawDate: string): ParsedDateParts | null {
  const trimmed = rawDate.trim();
  if (!trimmed) return null;

  // ISO YYYY-MM-DD or YYYY-MM or YYYY
  const isoMatch = /^(\d{4})(?:-(\d{1,2}))?(?:-(\d{1,2}))?$/.exec(trimmed);
  if (isoMatch) {
    return {
      year: isoMatch[1] ?? '',
      month: (isoMatch[2] ?? '01').padStart(2, '0'),
      day: (isoMatch[3] ?? '01').padStart(2, '0'),
    };
  }

  // DD/MM/YYYY or MM/DD/YYYY
  const slashMatch = /^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/.exec(trimmed);
  if (slashMatch) {
    const p1 = Number(slashMatch[1]);
    const p2 = Number(slashMatch[2]);
    const year = slashMatch[3] ?? '';
    if (p1 > 12) {
      return {
        year,
        month: String(p2).padStart(2, '0'),
        day: String(p1).padStart(2, '0'),
      };
    }
    return {
      year,
      month: String(p1).padStart(2, '0'),
      day: String(p2).padStart(2, '0'),
    };
  }

  // MM/YYYY
  const myMatch = /^(\d{1,2})[\/\-](\d{4})$/.exec(trimmed);
  if (myMatch) {
    return {
      year: myMatch[2] ?? '',
      month: (myMatch[1] ?? '01').padStart(2, '0'),
      day: '01',
    };
  }

  return null;
}

/**
 * Formats an ISO-like date string (YYYY-MM-DD, YYYY-MM, or YYYY) into the target format.
 */
export function formatDateForField(
  rawDate: string,
  format: DateFormatKind,
): string {
  const parts = parseIsoDateParts(rawDate);
  if (!parts) return rawDate.trim();

  const { year, month, day } = parts;
  const mIdx = Math.max(0, Math.min(11, Number(month) - 1));

  switch (format) {
    case 'YYYY-MM-DD':
      return `${year}-${month}-${day}`;
    case 'YYYY-MM':
      return `${year}-${month}`;
    case 'DD/MM/YYYY':
      return `${day}/${month}/${year}`;
    case 'MM/DD/YYYY':
      return `${month}/${day}/${year}`;
    case 'DD-MM-YYYY':
      return `${day}-${month}-${year}`;
    case 'DD.MM.YYYY':
      return `${day}.${month}.${year}`;
    case 'MM/YYYY':
      return `${month}/${year}`;
    case 'MONTH_YYYY':
      return `${MONTHS_SHORT[mIdx] ?? 'Jan'} ${year}`;
    case 'FULL_MONTH_YYYY':
      return `${MONTHS_FULL[mIdx] ?? 'January'} ${year}`;
    case 'YYYY':
      return year;
  }
}

/**
 * Computes earliest start date in YYYY-MM-DD from explicit date, "immediate", or noticePeriod days.
 */
export function computeEarliestStartDate(
  earliestStartDate: string,
  noticePeriod: string,
  now: Date = new Date(),
): string {
  const explicit = earliestStartDate.trim();
  if (explicit && !/^(immediate|immediately|asap|now)$/i.test(explicit)) {
    return explicit;
  }

  let offsetDays = 0;
  if (/^(immediate|immediately|asap|now)$/i.test(explicit)) {
    offsetDays = 0;
  } else if (noticePeriod.trim()) {
    if (/^(immediate|immediately|0)$/i.test(noticePeriod.trim())) {
      offsetDays = 0;
    } else {
      const numMatch = /(\d+)/.exec(noticePeriod);
      if (numMatch) {
        const val = Number(numMatch[1]);
        if (/month/i.test(noticePeriod)) {
          offsetDays = val * 30;
        } else if (/week/i.test(noticePeriod)) {
          offsetDays = val * 7;
        } else {
          offsetDays = val;
        }
      } else {
        return '';
      }
    }
  } else {
    return '';
  }

  const target = new Date(now.getTime());
  target.setDate(target.getDate() + offsetDays);
  const yyyy = target.getFullYear();
  const mm = String(target.getMonth() + 1).padStart(2, '0');
  const dd = String(target.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export interface PlausibilityResult {
  valid: boolean;
  reason?: string;
}

/**
 * Validates date plausibility:
 * - Past-only fields (DOB, experience/education startDate) cannot be in the future.
 * - End date cannot be before start date.
 */
export function validateDatePlausibility(
  isoDate: string,
  options: {
    pastOnly?: boolean;
    startDate?: string;
    now?: Date;
  } = {},
): PlausibilityResult {
  const parts = parseIsoDateParts(isoDate);
  if (!parts) return { valid: false, reason: 'Invalid date format' };

  const targetMs = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
  );
  const now = options.now ?? new Date();
  const todayEndMs = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate(),
  );

  if (options.pastOnly && targetMs > todayEndMs) {
    return { valid: false, reason: 'Date cannot be in the future for this field' };
  }

  if (options.startDate) {
    const startParts = parseIsoDateParts(options.startDate);
    if (startParts) {
      const startMs = Date.UTC(
        Number(startParts.year),
        Number(startParts.month) - 1,
        Number(startParts.day),
      );
      if (targetMs < startMs) {
        return { valid: false, reason: 'End date cannot be before start date' };
      }
    }
  }

  return { valid: true };
}

export function getMonthNames(monthNum: string): string[] {
  const idx = Math.max(0, Math.min(11, Number(monthNum) - 1));
  const padded = String(idx + 1).padStart(2, '0');
  const unpadded = String(idx + 1);
  return [
    MONTHS_FULL[idx] ?? 'January',
    MONTHS_SHORT[idx] ?? 'Jan',
    padded,
    unpadded,
  ];
}
