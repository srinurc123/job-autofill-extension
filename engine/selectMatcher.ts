import { normalizeLabel } from './labelResolver';
import type { FieldOption } from './types';

const PLACEHOLDER_OPTION_RE = /^(select|choose|please select|pick|--|none|\s*$)/i;

const COUNTRY_ALIASES: Record<string, string[]> = {
  'united states': ['usa', 'us', 'united states of america', 'u s a', 'u s'],
  'united kingdom': ['uk', 'gb', 'great britain', 'england'],
  india: ['in', 'ind', 'bharat'],
  canada: ['ca', 'can'],
  germany: ['de', 'deu', 'deutschland'],
  australia: ['au', 'aus'],
};

const BOOLEAN_YES_TOKENS = new Set([
  'yes',
  'true',
  'y',
  '1',
  'i am authorized',
  'authorized',
  'yes i am',
  'agree',
]);

const BOOLEAN_NO_TOKENS = new Set([
  'no',
  'false',
  'n',
  '0',
  'not authorized',
  'no i do not',
  'do not',
]);

function expandAliases(norm: string): string[] {
  const out = [norm];
  for (const [canonical, aliases] of Object.entries(COUNTRY_ALIASES)) {
    if (norm === canonical || aliases.includes(norm)) {
      out.push(canonical, ...aliases);
    }
  }
  return out;
}

function tokenOverlap(a: string, b: string): number {
  const ta = new Set(a.split(' ').filter(Boolean));
  const tb = new Set(b.split(' ').filter(Boolean));
  if (ta.size === 0 || tb.size === 0) return 0;
  let hits = 0;
  for (const t of ta) {
    if (tb.has(t)) hits++;
  }
  return hits / Math.max(ta.size, tb.size);
}

/**
 * Matches a desired target value against a list of select/radio options.
 * Returns the matched FieldOption or null if no confident match is found.
 */
export function matchOption(
  targetValue: string,
  options: FieldOption[],
): FieldOption | null {
  const normTarget = normalizeLabel(targetValue);
  if (!normTarget) return null;

  const usable = options.filter(
    (opt) =>
      opt.value.trim() !== '' || !PLACEHOLDER_OPTION_RE.test(opt.label.trim()),
  );
  if (usable.length === 0) return null;

  const targetVariants = expandAliases(normTarget);

  // 1. Exact match on value or label
  for (const opt of usable) {
    const nv = normalizeLabel(opt.value);
    const nl = normalizeLabel(opt.label);
    if (targetVariants.includes(nv) || targetVariants.includes(nl)) {
      return opt;
    }
  }

  // 2. Boolean yes/no matching
  if (normTarget === 'yes' || normTarget === 'true') {
    const yesOpt = usable.find((opt) => {
      const nl = normalizeLabel(opt.label);
      const nv = normalizeLabel(opt.value);
      return (
        BOOLEAN_YES_TOKENS.has(nl) ||
        BOOLEAN_YES_TOKENS.has(nv) ||
        nl.startsWith('yes ')
      );
    });
    if (yesOpt) return yesOpt;
  }
  if (normTarget === 'no' || normTarget === 'false') {
    const noOpt = usable.find((opt) => {
      const nl = normalizeLabel(opt.label);
      const nv = normalizeLabel(opt.value);
      return (
        BOOLEAN_NO_TOKENS.has(nl) ||
        BOOLEAN_NO_TOKENS.has(nv) ||
        nl.startsWith('no ')
      );
    });
    if (noOpt) return noOpt;
  }

  // 3. Normalized contains (e.g. "India" vs "India (+91)")
  for (const opt of usable) {
    const nl = normalizeLabel(opt.label);
    const nv = normalizeLabel(opt.value);
    for (const variant of targetVariants) {
      if (variant.length < 2) continue;
      if (
        ` ${nl} `.includes(` ${variant} `) ||
        ` ${nv} `.includes(` ${variant} `) ||
        (nl.length >= 3 && ` ${variant} `.includes(` ${nl} `))
      ) {
        return opt;
      }
    }
  }

  // 4. Token overlap fuzzy match
  let bestOpt: FieldOption | null = null;
  let bestScore = 0;
  for (const opt of usable) {
    const nl = normalizeLabel(opt.label);
    const score = tokenOverlap(normTarget, nl);
    if (score > bestScore) {
      bestScore = score;
      bestOpt = opt;
    }
  }
  if (bestOpt && bestScore >= 0.5) {
    return bestOpt;
  }

  return null;
}
