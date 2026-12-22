const STOPWORDS = new Set([
  'a',
  'an',
  'the',
  'is',
  'are',
  'was',
  'were',
  'be',
  'been',
  'being',
  'do',
  'does',
  'did',
  'to',
  'of',
  'in',
  'for',
  'on',
  'with',
  'at',
  'by',
  'from',
  'as',
  'or',
  'and',
  'if',
  'you',
  'your',
  'please',
  'enter',
  'provide',
  'select',
  'choose',
]);

/**
 * Normalizes a label string for classification:
 * strips accents, lowercases, removes *, (required), (optional), punctuation, and collapses spaces.
 */
export function normalizeLabel(raw: string): string {
  if (!raw) return '';
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\(\s*(required|optional)\s*\)/gi, ' ')
    .replace(/\b(required|optional)\b/gi, ' ')
    .replace(/\*/g, ' ')
    .replace(/[^\p{L}\p{N}\s/+]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Normalizes a question string for saved-answer pattern matching (stopword removal + lowercase).
 */
export function normalizeQuestionPattern(raw: string): string {
  const norm = normalizeLabel(raw);
  if (!norm) return '';
  const tokens = norm.split(' ').filter((t) => t.length > 0 && !STOPWORDS.has(t));
  return tokens.join(' ');
}

/**
 * Splits camelCase, snake_case, and kebab-case identifiers into readable words.
 */
export function splitIdentifier(idOrName: string): string {
  if (!idOrName) return '';
  return idOrName
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_\-.\[\]]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanText(text: string | null | undefined): string {
  return (text ?? '').replace(/\s+/g, ' ').trim();
}

function escapeCssId(id: string): string {
  if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') {
    return CSS.escape(id);
  }
  return id.replace(/([^\w-])/g, '\\$1');
}

function getLabelForElement(el: HTMLElement, root: Document | ShadowRoot): string {
  const id = el.getAttribute('id');
  if (id) {
    try {
      const escaped = escapeCssId(id);
      const label = root.querySelector(`label[for="${escaped}"]`);
      if (label) {
        const txt = cleanText(label.textContent);
        if (txt) return txt;
      }
    } catch {
      // Fallback if CSS.escape or selector fails
    }
  }
  return '';
}

function getWrappingLabel(el: HTMLElement): string {
  const parentLabel = el.closest('label');
  if (!parentLabel) return '';
  // Clone without nested form controls to avoid reading option text
  const clone = parentLabel.cloneNode(true) as HTMLElement;
  clone
    .querySelectorAll('input, select, textarea, button')
    .forEach((n) => n.remove());
  return cleanText(clone.textContent);
}

function getAriaLabelledBy(
  el: HTMLElement,
  root: Document | ShadowRoot,
): string {
  const ids = el.getAttribute('aria-labelledby');
  if (!ids) return '';
  const parts = ids
    .split(/\s+/)
    .map((id) => {
      try {
        const target = root.getElementById(id) ?? root.querySelector(`#${escapeCssId(id)}`);
        return cleanText(target?.textContent);
      } catch {
        return '';
      }
    })
    .filter(Boolean);
  return parts.join(' ');
}

function getFieldsetLegend(el: HTMLElement): string {
  const fieldset = el.closest('fieldset');
  if (!fieldset) return '';
  const legend = fieldset.querySelector(':scope > legend');
  return cleanText(legend?.textContent);
}

function getPrecedingContainerText(el: HTMLElement): string {
  // Check previous element siblings (up to 2)
  let prev = el.previousElementSibling;
  let hops = 0;
  while (prev && hops < 2) {
    if (!prev.matches('input, select, textarea, button, script, style')) {
      const txt = cleanText(prev.textContent);
      if (txt && txt.length <= 160) return txt;
    }
    prev = prev.previousElementSibling;
    hops++;
  }

  // Check parent's previous sibling or label-like child in parent container
  const parent = el.parentElement;
  if (parent) {
    const labelChild = parent.querySelector(
      ':scope > label, :scope > .label, :scope > [class*="label"], :scope > span, :scope > p, :scope > h1, :scope > h2, :scope > h3, :scope > h4',
    );
    if (labelChild && labelChild !== el && !labelChild.contains(el)) {
      const txt = cleanText(labelChild.textContent);
      if (txt && txt.length <= 160) return txt;
    }
    const parentPrev = parent.previousElementSibling;
    if (
      parentPrev &&
      !parentPrev.matches('input, select, textarea, button, script, style')
    ) {
      const txt = cleanText(parentPrev.textContent);
      if (txt && txt.length <= 160) return txt;
    }
  }
  return '';
}

export function findSectionHeading(el: HTMLElement): string {
  const fieldsetLegend = getFieldsetLegend(el);
  if (fieldsetLegend) return fieldsetLegend;

  let current: HTMLElement | null = el.parentElement;
  let depth = 0;
  while (current && depth < 6) {
    const heading = current.querySelector(
      ':scope > h1, :scope > h2, :scope > h3, :scope > h4, :scope > h5, :scope > h6, :scope > [role="heading"]',
    );
    if (heading && !heading.contains(el)) {
      const txt = cleanText(heading.textContent);
      if (txt && txt.length <= 120) return txt;
    }
    current = current.parentElement;
    depth++;
  }
  return '';
}

/**
 * Resolves the human-readable question/label text for a form element.
 * Priority: <label for>, wrapping <label>, aria-labelledby, aria-label,
 * fieldset > legend, placeholder, name/id, nearest preceding text.
 */
export function resolveFieldLabel(
  el: HTMLElement,
  root: Document | ShadowRoot = document,
): string {
  const byFor = getLabelForElement(el, root);
  if (byFor) return byFor;

  const byWrapping = getWrappingLabel(el);
  if (byWrapping) return byWrapping;

  const byAriaLabelledBy = getAriaLabelledBy(el, root);
  if (byAriaLabelledBy) return byAriaLabelledBy;

  const byAriaLabel = cleanText(el.getAttribute('aria-label'));
  if (byAriaLabel) return byAriaLabel;

  const byLegend = getFieldsetLegend(el);
  if (byLegend) return byLegend;

  const byPlaceholder = cleanText(el.getAttribute('placeholder'));
  if (byPlaceholder) return byPlaceholder;

  const nameAttr = el.getAttribute('name') ?? '';
  const idAttr = el.getAttribute('id') ?? '';
  const fromNameOrId = splitIdentifier(nameAttr || idAttr);
  if (fromNameOrId) return fromNameOrId;

  const nearby = getPrecedingContainerText(el);
  if (nearby) return nearby;

  const ac = cleanText(el.getAttribute('autocomplete'));
  if (ac && ac !== 'on' && ac !== 'off') return splitIdentifier(ac);

  return '';
}
