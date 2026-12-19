import type { SavedAnswer } from '../schemas/profile';
import { normalizeLabel, normalizeQuestionPattern, splitIdentifier } from './labelResolver';
import { AUTOCOMPLETE_MAP, NEGATIVE_KEYWORDS, SYNONYM_RULES } from './synonyms';
import type { ClassificationResult, FieldKind, ProfileKey } from './types';

export interface ClassifyInput {
  label: string;
  normalizedLabel?: string;
  sectionHeading?: string;
  placeholder?: string;
  name?: string;
  domId?: string;
  autocomplete?: string;
  kind: FieldKind;
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp: number[] = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) {
    let prev = i - 1;
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j] ?? 0;
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(
        (dp[j] ?? 0) + 1,
        (dp[j - 1] ?? 0) + 1,
        prev + cost,
      );
      prev = temp;
    }
  }
  return dp[n] ?? 0;
}

function tokenOverlapScore(a: string, b: string): number {
  const tokensA = new Set(a.split(' ').filter(Boolean));
  const tokensB = new Set(b.split(' ').filter(Boolean));
  if (tokensA.size === 0 || tokensB.size === 0) return 0;
  let intersection = 0;
  for (const t of tokensA) {
    if (tokensB.has(t)) intersection++;
  }
  return intersection / Math.max(tokensA.size, tokensB.size);
}

function containsWordPhrase(haystack: string, needle: string): boolean {
  if (!haystack || !needle) return false;
  const paddedH = ` ${haystack} `;
  const paddedN = ` ${needle} `;
  return paddedH.includes(paddedN);
}

function isBlockedField(candidates: string[]): string | null {
  for (const text of candidates) {
    if (!text) continue;
    for (const kw of NEGATIVE_KEYWORDS) {
      if (containsWordPhrase(text, kw)) {
        return kw;
      }
    }
  }
  return null;
}

function disambiguateByContext(
  normLabel: string,
  normSection: string,
): { key: ProfileKey; confidence: number; reason: string } | null {
  if (normLabel === 'name') {
    if (/\b(company|employer|organization|work|employment)\b/.test(normSection)) {
      return {
        key: 'experience.company',
        confidence: 0.88,
        reason: 'Disambiguated "name" via experience section heading',
      };
    }
    if (/\b(school|university|college|education|academic)\b/.test(normSection)) {
      return {
        key: 'education.school',
        confidence: 0.88,
        reason: 'Disambiguated "name" via education section heading',
      };
    }
    if (/\b(project|projects)\b/.test(normSection)) {
      return {
        key: 'projects.name',
        confidence: 0.88,
        reason: 'Disambiguated "name" via projects section heading',
      };
    }
  }
  if (normLabel === 'start date' || normLabel === 'from') {
    if (/\b(school|university|college|education)\b/.test(normSection)) {
      return {
        key: 'education.startDate',
        confidence: 0.82,
        reason: 'Disambiguated "start date" via education section heading',
      };
    }
    if (/\b(company|employer|experience|work|employment)\b/.test(normSection)) {
      return {
        key: 'experience.startDate',
        confidence: 0.82,
        reason: 'Disambiguated "start date" via experience section heading',
      };
    }
  }
  if (normLabel === 'end date' || normLabel === 'to') {
    if (/\b(school|university|college|education)\b/.test(normSection)) {
      return {
        key: 'education.endDate',
        confidence: 0.82,
        reason: 'Disambiguated "end date" via education section heading',
      };
    }
    if (/\b(company|employer|experience|work|employment)\b/.test(normSection)) {
      return {
        key: 'experience.endDate',
        confidence: 0.82,
        reason: 'Disambiguated "end date" via experience section heading',
      };
    }
  }
  if (normLabel === 'location') {
    if (/\b(experience|work|employment|company|job)\b/.test(normSection)) {
      return {
        key: 'experience.location',
        confidence: 0.82,
        reason: 'Disambiguated "location" via experience section heading',
      };
    }
  }
  return null;
}

export function classifyField(
  input: ClassifyInput,
  savedAnswers: SavedAnswer[] = [],
): ClassificationResult {
  const normLabel = input.normalizedLabel ?? normalizeLabel(input.label);
  const normPlaceholder = normalizeLabel(input.placeholder ?? '');
  const normName = normalizeLabel(splitIdentifier(input.name ?? ''));
  const normId = normalizeLabel(splitIdentifier(input.domId ?? ''));
  const normSection = normalizeLabel(input.sectionHeading ?? '');

  // 1. Negative rules (never fill sensitive/auth fields)
  const blockedKw = isBlockedField([normLabel, normPlaceholder, normName, normId]);
  if (blockedKw) {
    return {
      key: null,
      confidence: 0,
      reason: `Blocked sensitive keyword "${blockedKw}"`,
      blocked: true,
    };
  }

  // 2. Saved answers (highest priority)
  const questionPat = normalizeQuestionPattern(input.label);
  if (questionPat) {
    const exactSaved = savedAnswers.find(
      (a) => normalizeQuestionPattern(a.questionPattern) === questionPat,
    );
    if (exactSaved) {
      return {
        key: 'savedAnswer',
        confidence: 1.0,
        reason: `Matched saved answer "${exactSaved.questionPattern}"`,
        savedAnswerId: exactSaved.id,
        savedAnswerText: exactSaved.answer,
      };
    }
  }

  // 3. Autocomplete attribute
  const ac = (input.autocomplete ?? '').trim().toLowerCase();
  if (ac && ac !== 'on' && ac !== 'off') {
    // Handle sectioned autocomplete like "shipping postal-code"
    const acTokens = ac.split(/\s+/);
    const lastToken = acTokens[acTokens.length - 1] ?? '';
    const mapped = AUTOCOMPLETE_MAP[lastToken];
    if (mapped) {
      return {
        key: mapped,
        confidence: 0.95,
        reason: `Matched autocomplete="${lastToken}"`,
      };
    }
  }

  // 4. Section heading disambiguation for generic labels
  const disambiguated = disambiguateByContext(normLabel, normSection);
  if (disambiguated) {
    return disambiguated;
  }

  // Special case: file input near resume/CV or sole file input
  if (input.kind === 'file') {
    const combined = `${normLabel} ${normName} ${normId} ${normSection}`;
    if (/\b(resume|cv|curriculum vitae)\b/.test(combined)) {
      return {
        key: 'resume',
        confidence: 0.92,
        reason: 'File input matched resume/CV',
      };
    }
  }

  const candidates = [normLabel, normPlaceholder, normName, normId].filter(Boolean);

  // 5. Exact synonym match (0.9)
  for (const candidate of candidates) {
    for (const rule of SYNONYM_RULES) {
      if (rule.exact.includes(candidate)) {
        const kindBoost =
          rule.preferredKinds?.includes(input.kind as never) ? 0.03 : 0;
        return {
          key: rule.key,
          confidence: Math.min(0.95, 0.9 + kindBoost),
          reason: `Exact synonym match "${candidate}" -> ${rule.key}`,
        };
      }
    }
  }

  // 6. Contains / token-overlap synonym match (0.6 - 0.85)
  let bestContains: ClassificationResult | null = null;
  for (const candidate of candidates) {
    for (const rule of SYNONYM_RULES) {
      for (const phrase of rule.contains) {
        if (containsWordPhrase(candidate, phrase)) {
          const score = Math.min(
            0.85,
            0.68 + (phrase.split(' ').length >= 2 ? 0.12 : 0.04),
          );
          if (!bestContains || score > bestContains.confidence) {
            bestContains = {
              key: rule.key,
              confidence: score,
              reason: `Contains phrase "${phrase}" in "${candidate}"`,
            };
          }
        }
      }

      for (const exactPhrase of rule.exact) {
        const overlap = tokenOverlapScore(candidate, exactPhrase);
        if (overlap >= 0.6) {
          const score = Math.min(0.84, 0.6 + overlap * 0.24);
          if (!bestContains || score > bestContains.confidence) {
            bestContains = {
              key: rule.key,
              confidence: score,
              reason: `Token overlap (${Math.round(overlap * 100)}%) with "${exactPhrase}"`,
            };
          }
        }
      }
    }
  }
  if (bestContains) {
    return bestContains;
  }

  // 7. Fuzzy Levenshtein match (up to 0.6)
  let bestFuzzy: ClassificationResult | null = null;
  for (const candidate of candidates) {
    if (candidate.length < 4) continue;
    for (const rule of SYNONYM_RULES) {
      for (const exactPhrase of rule.exact) {
        if (exactPhrase.length < 4) continue;
        const maxLen = Math.max(candidate.length, exactPhrase.length);
        const dist = levenshtein(candidate, exactPhrase);
        const sim = 1 - dist / maxLen;
        if (sim >= 0.72) {
          const score = Math.min(0.6, sim * 0.65);
          if (!bestFuzzy || score > bestFuzzy.confidence) {
            bestFuzzy = {
              key: rule.key,
              confidence: Number(score.toFixed(2)),
              reason: `Fuzzy match "${candidate}" ~ "${exactPhrase}"`,
            };
          }
        }
      }
    }
  }
  if (bestFuzzy) {
    return bestFuzzy;
  }

  return {
    key: null,
    confidence: 0,
    reason: 'No matching profile field found',
  };
}
