import { describe, expect, it } from 'vitest';
import { detectDateFormat, formatDateForField } from '../engine/dateFormat';
import { formatPhoneNumber } from '../engine/filler';
import { matchOption } from '../engine/selectMatcher';

describe('selectMatcher', () => {
  it('matches exact, contains, country aliases, and skips placeholders', () => {
    const countryOpts = [
      { value: '', label: 'Select country...' },
      { value: 'us', label: 'United States' },
      { value: 'in', label: 'India (+91)' },
      { value: 'uk', label: 'United Kingdom' },
    ];

    expect(matchOption('India', countryOpts)?.value).toBe('in');
    expect(matchOption('USA', countryOpts)?.value).toBe('us');
    expect(matchOption('UK', countryOpts)?.value).toBe('uk');
    expect(matchOption('Select', countryOpts)).toBeNull();
  });

  it('matches boolean yes/no options', () => {
    const boolOpts = [
      { value: 'true', label: 'Yes, I am authorized' },
      { value: 'false', label: 'No, I am not' },
    ];
    expect(matchOption('Yes', boolOpts)?.value).toBe('true');
    expect(matchOption('No', boolOpts)?.value).toBe('false');
  });
});

describe('dateFormat', () => {
  it('detects date formats from type, placeholder, and label', () => {
    expect(detectDateFormat({ inputType: 'date' })).toBe('YYYY-MM-DD');
    expect(detectDateFormat({ inputType: 'month' })).toBe('YYYY-MM');
    expect(detectDateFormat({ placeholder: 'DD/MM/YYYY' })).toBe('DD/MM/YYYY');
    expect(detectDateFormat({ placeholder: 'MM/DD/YYYY' })).toBe('MM/DD/YYYY');
    expect(detectDateFormat({ label: 'Graduation Year (YYYY)' })).toBe('YYYY');
  });

  it('formats ISO dates into target formats', () => {
    expect(formatDateForField('1998-05-14', 'DD/MM/YYYY')).toBe('14/05/1998');
    expect(formatDateForField('1998-05-14', 'MM/DD/YYYY')).toBe('05/14/1998');
    expect(formatDateForField('2022-08', 'MONTH_YYYY')).toBe('Aug 2022');
    expect(formatDateForField('2022-08', 'YYYY')).toBe('2022');
  });
});

describe('formatPhoneNumber', () => {
  it('formats phone with or without country code based on hints', () => {
    expect(
      formatPhoneNumber('9876543210', '+91', { maxLength: 10 }),
    ).toBe('9876543210');
    expect(
      formatPhoneNumber('9876543210', '+91', { placeholder: '+91 98765 43210' }),
    ).toBe('+91 9876543210');
    expect(
      formatPhoneNumber('+91 9876543210', '+91', { placeholder: '+91 ...' }),
    ).toBe('+91 9876543210');
  });
});
