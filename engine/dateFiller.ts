import {
  type DateFormatHints,
  detectDateFormat,
  formatDateForField,
  getMonthNames,
  parseIsoDateParts,
  validateDatePlausibility,
} from './dateFormat';
import { setNativeInputValue, setNativeSelectValue } from './domSetters';
import { matchOption } from './selectMatcher';
import type { FieldDescriptor, FillStatus } from './types';

const CALENDAR_POPUP_SELECTORS = [
  '.react-datepicker',
  '.MuiPickersPopper-root',
  '.ant-picker-dropdown:not(.ant-picker-dropdown-hidden)',
  '.flatpickr-calendar.open',
  '.pika-single:not(.is-hidden)',
  '.datepicker-dropdown',
  '.air-datepicker',
  '[role="dialog"] [role="grid"]',
].join(', ');

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function setRawNativeValue(
  el: HTMLInputElement | HTMLTextAreaElement,
  value: string,
): void {
  const win = el.ownerDocument?.defaultView ?? window;
  const proto =
    el.tagName.toLowerCase() === 'textarea'
      ? win.HTMLTextAreaElement.prototype
      : win.HTMLInputElement.prototype;
  const descriptor = Object.getOwnPropertyDescriptor(proto, 'value');
  try {
    if (descriptor?.set) {
      descriptor.set.call(el, value);
    } else {
      el.value = value;
    }
  } catch {
    el.value = value;
  }
}

/**
 * Simulated character-by-character typing for masked inputs and searchable comboboxes.
 */
export async function simulateTyping(
  el: HTMLInputElement | HTMLTextAreaElement,
  text: string,
  delayMs = 2,
): Promise<void> {
  const win = el.ownerDocument?.defaultView ?? window;
  const InputEv = win.InputEvent ?? InputEvent;
  const KeyEv = win.KeyboardEvent ?? KeyboardEvent;

  el.dispatchEvent(new FocusEvent('focus', { bubbles: true }));
  setRawNativeValue(el, '');
  el.dispatchEvent(new Event('input', { bubbles: true }));

  let acc = '';
  for (const ch of text) {
    el.dispatchEvent(new KeyEv('keydown', { key: ch, bubbles: true }));
    el.dispatchEvent(new KeyEv('keypress', { key: ch, bubbles: true }));
    try {
      el.dispatchEvent(
        new InputEv('beforeinput', {
          bubbles: true,
          cancelable: true,
          inputType: 'insertText',
          data: ch,
        }),
      );
    } catch {
      // Some environments restrict InputEvent constructor args
    }
    acc += ch;
    setRawNativeValue(el, acc);
    try {
      el.dispatchEvent(
        new InputEv('input', {
          bubbles: true,
          inputType: 'insertText',
          data: ch,
        }),
      );
    } catch {
      el.dispatchEvent(new Event('input', { bubbles: true }));
    }
    el.dispatchEvent(new KeyEv('keyup', { key: ch, bubbles: true }));
    if (delayMs > 0) {
      await sleep(delayMs);
    }
  }

  el.dispatchEvent(new Event('change', { bubbles: true }));
  el.dispatchEvent(new FocusEvent('blur', { bubbles: true }));
}

export function isCalendarPopupOpen(doc: Document = document): boolean {
  try {
    const popup = doc.querySelector<HTMLElement>(CALENDAR_POPUP_SELECTORS);
    if (!popup) return false;
    const style = (doc.defaultView ?? window).getComputedStyle(popup);
    return style.display !== 'none' && style.visibility !== 'hidden';
  } catch {
    return false;
  }
}

export function closePopupWithEscape(el: HTMLElement): void {
  const win = el.ownerDocument?.defaultView ?? window;
  const KeyEv = win.KeyboardEvent ?? KeyboardEvent;
  el.dispatchEvent(
    new KeyEv('keydown', { key: 'Escape', code: 'Escape', bubbles: true }),
  );
  el.dispatchEvent(
    new KeyEv('keyup', { key: 'Escape', code: 'Escape', bubbles: true }),
  );
  el.dispatchEvent(new FocusEvent('blur', { bubbles: true }));
}

function datesMatch(actual: string, expected: string): boolean {
  const normA = actual.trim().toLowerCase();
  const normE = expected.trim().toLowerCase();
  if (!normA) return false;
  if (normA === normE) return true;
  // Also accept matching digits (e.g. "05/2024" vs "05/2024")
  const digitsA = normA.replace(/\D/g, '');
  const digitsE = normE.replace(/\D/g, '');
  return digitsA.length >= 4 && digitsA === digitsE;
}

export interface DateFillOutcome {
  ok: boolean;
  status: FillStatus;
  reason: string;
}

export async function fillDateInput(
  el: HTMLInputElement,
  rawIsoDate: string,
  hints: DateFormatHints & {
    pastOnly?: boolean;
    startDate?: string;
    isLowConfidence?: boolean;
  },
): Promise<DateFillOutcome> {
  const plausibility = validateDatePlausibility(rawIsoDate, {
    pastOnly: hints.pastOnly,
    startDate: hints.startDate,
  });
  if (!plausibility.valid) {
    return {
      ok: false,
      status: 'unmatched',
      reason: plausibility.reason ?? 'Date failed plausibility check',
    };
  }

  const format = detectDateFormat({
    ...hints,
    inputType: el.type,
    placeholder: el.placeholder,
    pattern: el.pattern,
    maxLength: el.maxLength > 0 ? el.maxLength : undefined,
    dataFormat:
      el.getAttribute('data-date-format') ??
      el.getAttribute('data-format') ??
      el.getAttribute('data-mask') ??
      undefined,
    ariaLabel: el.getAttribute('aria-label') ?? undefined,
  });

  const formatted = formatDateForField(rawIsoDate, format);
  if (!formatted) {
    return {
      ok: false,
      status: 'unmatched',
      reason: 'No valid date value in profile',
    };
  }

  // 1. Direct native setter attempt
  setNativeInputValue(el, formatted);
  if (datesMatch(el.value, formatted)) {
    return {
      ok: true,
      status: hints.isLowConfidence ? 'low_confidence' : 'filled',
      reason: `Filled date (${format})`,
    };
  }

  // 2. Masked-input fallback: simulated typing (with separators)
  await simulateTyping(el, formatted, 2);
  if (datesMatch(el.value, formatted)) {
    return {
      ok: true,
      status: hints.isLowConfidence ? 'low_confidence' : 'filled',
      reason: `Filled masked date (${format})`,
    };
  }

  // 3. Retry once with digits-only (some masks reject separator keystrokes)
  const digitsOnly = formatted.replace(/\D/g, '');
  if (digitsOnly && digitsOnly !== formatted) {
    await simulateTyping(el, digitsOnly, 2);
    if (datesMatch(el.value, formatted)) {
      return {
        ok: true,
        status: hints.isLowConfidence ? 'low_confidence' : 'filled',
        reason: `Filled masked date via digits (${format})`,
      };
    }
  }

  // 4. If a calendar popup opened and read-back still failed, close and ask user
  if (isCalendarPopupOpen(el.ownerDocument)) {
    closePopupWithEscape(el);
    return {
      ok: false,
      status: 'low_confidence',
      reason: `date picker: please select manually (desired: ${formatted})`,
    };
  }

  return {
    ok: false,
    status: 'unmatched',
    reason: `expected ${format}, site rejected value (desired: ${formatted})`,
  };
}

export type SplitDatePart = 'month' | 'year' | 'day';

export function detectSplitDatePart(field: FieldDescriptor): SplitDatePart | null {
  const combined = `${field.label} ${field.placeholder} ${field.name} ${field.domId}`.toLowerCase();
  if (/\bmonth\b|\bmm\b/.test(combined) && !/\byear\b|\bday\b/.test(combined)) {
    return 'month';
  }
  if (/\byear\b|\byyyy\b/.test(combined) && !/\bmonth\b|\bday\b/.test(combined)) {
    return 'year';
  }
  if (/\bday\b|\bdd\b/.test(combined) && !/\bmonth\b|\byear\b/.test(combined)) {
    return 'day';
  }
  if (field.kind === 'select' && field.options.length > 0) {
    const labels = field.options.map((o) => o.label.toLowerCase());
    if (labels.some((l) => l === 'january' || l === 'jan')) return 'month';
    if (labels.filter((l) => /^(19|20)\d{2}$/.test(l)).length >= 3) return 'year';
  }
  return null;
}

export function fillSplitDatePart(
  field: FieldDescriptor,
  rawIsoDate: string,
  part: SplitDatePart,
): DateFillOutcome {
  const parts = parseIsoDateParts(rawIsoDate);
  if (!parts) {
    return { ok: false, status: 'unmatched', reason: 'Invalid date in profile' };
  }

  if (field.kind === 'select') {
    const sel = field.element as HTMLSelectElement;
    let candidates: string[] = [];
    if (part === 'month') {
      candidates = getMonthNames(parts.month);
    } else if (part === 'year') {
      candidates = [parts.year];
    } else {
      candidates = [parts.day, String(Number(parts.day))];
    }

    for (const candidate of candidates) {
      const matched = matchOption(candidate, field.options);
      if (matched) {
        setNativeSelectValue(sel, matched.value);
        return {
          ok: true,
          status: 'filled',
          reason: `Selected split ${part}: "${matched.label}"`,
        };
      }
    }
    return {
      ok: false,
      status: 'unmatched',
      reason: `Could not match ${part} option in select`,
    };
  }

  if (field.element instanceof HTMLInputElement || field.element.tagName.toLowerCase() === 'input') {
    const val =
      part === 'month' ? parts.month : part === 'year' ? parts.year : parts.day;
    setNativeInputValue(field.element as HTMLInputElement, val);
    return {
      ok: true,
      status: 'filled',
      reason: `Filled split ${part}: "${val}"`,
    };
  }

  return {
    ok: false,
    status: 'unmatched',
    reason: `Unsupported split ${part} control`,
  };
}
