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

export type DateFormatKind =
  | 'YYYY-MM-DD'
  | 'YYYY-MM'
  | 'DD/MM/YYYY'
  | 'MM/DD/YYYY'
  | 'MONTH_YYYY'
  | 'YYYY';

export function detectDateFormat(hints: {
  inputType?: string;
  placeholder?: string;
  pattern?: string;
  label?: string;
}): DateFormatKind {
  const type = (hints.inputType ?? '').toLowerCase();
  if (type === 'date') return 'YYYY-MM-DD';
  if (type === 'month') return 'YYYY-MM';

  const combined = `${hints.placeholder ?? ''} ${hints.label ?? ''} ${hints.pattern ?? ''}`.toLowerCase();

  if (/dd\s*[\/\-]\s*mm\s*[\/\-]\s*yyyy/.test(combined)) return 'DD/MM/YYYY';
  if (/mm\s*[\/\-]\s*dd\s*[\/\-]\s*yyyy/.test(combined)) return 'MM/DD/YYYY';
  if (/yyyy\s*[\/\-]\s*mm\s*[\/\-]\s*dd/.test(combined)) return 'YYYY-MM-DD';
  if (/mm\s*[\/\-]\s*yyyy|month\s+year|mmm\s+yyyy/.test(combined)) return 'MONTH_YYYY';
  if (/\b(year|yyyy)\b/.test(combined) && !/month|day|dd|mm/.test(combined)) {
    return 'YYYY';
  }

  return 'YYYY-MM-DD';
}

/**
 * Formats an ISO-like date string (YYYY-MM-DD, YYYY-MM, or YYYY) into the target format.
 */
export function formatDateForField(
  rawDate: string,
  format: DateFormatKind,
): string {
  const trimmed = rawDate.trim();
  if (!trimmed) return '';

  const match = /^(\d{4})(?:-(\d{1,2}))?(?:-(\d{1,2}))?/.exec(trimmed);
  if (!match) return trimmed;

  const year = match[1] ?? '';
  const month = (match[2] ?? '01').padStart(2, '0');
  const day = (match[3] ?? '01').padStart(2, '0');

  switch (format) {
    case 'YYYY-MM-DD':
      return `${year}-${month}-${day}`;
    case 'YYYY-MM':
      return `${year}-${month}`;
    case 'DD/MM/YYYY':
      return `${day}/${month}/${year}`;
    case 'MM/DD/YYYY':
      return `${month}/${day}/${year}`;
    case 'MONTH_YYYY': {
      const mIdx = Math.max(0, Math.min(11, Number(month) - 1));
      return `${MONTHS_SHORT[mIdx] ?? 'Jan'} ${year}`;
    }
    case 'YYYY':
      return year;
  }
}
