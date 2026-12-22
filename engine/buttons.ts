import { normalizeLabel } from './labelResolver';
import { isElementVisible } from './scanner';

const NEXT_LIKE_PHRASES = [
  'next',
  'continue',
  'save and continue',
  'save continue',
  'proceed',
  'next step',
  'go to next',
];

const SUBMIT_LIKE_PHRASES = [
  'submit',
  'submit application',
  'apply',
  'apply now',
  'send application',
  'finish',
  'complete application',
  'confirm and submit',
  'place application',
  'submit form',
  'send',
];

export interface ButtonTextHints {
  text: string;
  ariaLabel?: string;
  type?: string;
  hasOtherNextButtonInForm?: boolean;
}

/**
 * Pure heuristic: returns true if a button's text/attributes look like a final Submit
 * or are ambiguous. Never returns false for anything containing submit-like words.
 */
export function isSubmitLikeText(hints: ButtonTextHints): boolean {
  const combined = normalizeLabel(`${hints.text} ${hints.ariaLabel ?? ''}`);
  if (!combined) return true; // Ambiguous empty button -> treat as submit-like

  for (const phrase of SUBMIT_LIKE_PHRASES) {
    if (
      combined === phrase ||
      ` ${combined} `.includes(` ${phrase} `)
    ) {
      return true;
    }
  }

  const isNext = NEXT_LIKE_PHRASES.some(
    (p) => combined === p || ` ${combined} `.includes(` ${p} `),
  );

  // If type="submit" and not clearly a Next-like button (or no other Next button exists), treat as submit-like
  if (hints.type === 'submit' && !isNext) {
    return true;
  }

  if (!isNext) {
    return true; // Ambiguous -> treat as submit-like
  }

  return false;
}

export function isSubmitLike(el: HTMLElement): boolean {
  const text =
    el.tagName.toLowerCase() === 'input'
      ? (el as HTMLInputElement).value
      : (el.textContent ?? '');
  const ariaLabel = el.getAttribute('aria-label') ?? '';
  const type = el.getAttribute('type')?.toLowerCase() ?? '';
  return isSubmitLikeText({ text, ariaLabel, type });
}

/**
 * Guard for scoped non-navigation clicks (dropdown openers/options, pill toggles, "Add another" buttons).
 * Blocks any element with submit-like text or type="submit".
 */
export function isSubmitLikeTarget(el: HTMLElement): boolean {
  const type = el.getAttribute('type')?.toLowerCase() ?? '';
  if (type === 'submit') return true;
  const text =
    el.tagName.toLowerCase() === 'input'
      ? (el as HTMLInputElement).value
      : (el.textContent ?? '');
  const combined = normalizeLabel(`${text} ${el.getAttribute('aria-label') ?? ''}`);
  if (!combined) return false;
  return SUBMIT_LIKE_PHRASES.some(
    (phrase) => combined === phrase || ` ${combined} `.includes(` ${phrase} `),
  );
}

function isNextLike(el: HTMLElement): boolean {
  if (isSubmitLike(el)) return false;
  const text =
    el.tagName.toLowerCase() === 'input'
      ? (el as HTMLInputElement).value
      : (el.textContent ?? '');
  const norm = normalizeLabel(`${text} ${el.getAttribute('aria-label') ?? ''}`);
  return NEXT_LIKE_PHRASES.some(
    (p) => norm === p || ` ${norm} `.includes(` ${p} `),
  );
}

export interface StepButtonAnalysis {
  nextButton: HTMLElement | null;
  isFinalStep: boolean;
}

export function analyzeStepButtons(doc: Document = document): StepButtonAnalysis {
  const candidates = Array.from(
    doc.querySelectorAll<HTMLElement>(
      'button, input[type="submit"], input[type="button"], a[role="button"]',
    ),
  ).filter(
    (el) =>
      !el.closest('#job-autofill-panel-host') &&
      !el.hasAttribute('disabled') &&
      el.getAttribute('aria-disabled') !== 'true' &&
      isElementVisible(el),
  );

  const nextButtons = candidates.filter((el) => isNextLike(el));
  const submitButtons = candidates.filter((el) => {
    const text =
      el.tagName.toLowerCase() === 'input'
        ? (el as HTMLInputElement).value
        : (el.textContent ?? '');
    const norm = normalizeLabel(`${text} ${el.getAttribute('aria-label') ?? ''}`);
    return SUBMIT_LIKE_PHRASES.some(
      (p) => norm === p || ` ${norm} `.includes(` ${p} `),
    );
  });

  // Continue button appears ONLY when exactly one confident Next-like button exists
  const confidentNext = nextButtons.length === 1 ? (nextButtons[0] ?? null) : null;
  const isFinalStep = nextButtons.length === 0 && submitButtons.length > 0;

  return {
    nextButton: confidentNext,
    isFinalStep,
  };
}

/**
 * Hard safety guard: refuses to click any submit-like element.
 */
export function safeClickNextButton(el: HTMLElement): boolean {
  if (isSubmitLike(el)) {
    return false;
  }
  el.click();
  return true;
}
