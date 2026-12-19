import { normalizeQuestionPattern } from './labelResolver';
import type { FieldResult } from './types';
import type { LearnCandidate } from '../panel/FloatingPanel';

/**
 * Checks if a blurred element corresponds to a red/yellow field that the user
 * just answered, and returns a LearnCandidate if it is worth saving.
 */
export function buildLearnCandidateFromBlur(
  target: HTMLElement,
  results: FieldResult[],
): LearnCandidate | null {
  const match = results.find(
    (r) =>
      r.element === target &&
      (r.status === 'unmatched' ||
        r.status === 'low_confidence' ||
        r.status === 'unsupported'),
  );
  if (!match) return null;

  let value = '';
  if (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement
  ) {
    if (target instanceof HTMLInputElement && (target.type === 'file' || target.type === 'password')) {
      return null;
    }
    value = target.value.trim();
  }
  if (!value) return null;

  const pattern = normalizeQuestionPattern(match.label);
  if (!pattern || pattern.length < 3) return null;

  return {
    questionPattern: pattern,
    originalLabel: match.label,
    answer: value,
  };
}
