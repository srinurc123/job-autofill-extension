import { describe, expect, it } from 'vitest';
import {
  normalizeLabel,
  normalizeQuestionPattern,
  splitIdentifier,
} from '../engine/labelResolver';

describe('labelResolver pure helpers', () => {
  it('normalizes labels by stripping asterisks, required/optional, accents, punctuation', () => {
    expect(normalizeLabel('First Name * (Required)')).toBe('first name');
    expect(normalizeLabel('  Email Address (Optional) : ')).toBe('email address');
    expect(normalizeLabel('Résumé / CV *')).toBe('resume / cv');
    expect(normalizeLabel('Notice Period (Days)*')).toBe('notice period days');
  });

  it('normalizes question patterns by removing stopwords', () => {
    expect(
      normalizeQuestionPattern('Why do you want to work at our company?'),
    ).toBe('why want work our company');
    expect(normalizeQuestionPattern('Please enter your LinkedIn URL*')).toBe(
      'linkedin url',
    );
  });

  it('splits camelCase, snake_case, and kebab-case identifiers', () => {
    expect(splitIdentifier('firstName')).toBe('first Name');
    expect(splitIdentifier('expected_ctc_inr')).toBe('expected ctc inr');
    expect(splitIdentifier('postal-code-input')).toBe('postal code input');
  });
});
