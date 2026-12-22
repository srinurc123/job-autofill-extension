// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { fillDateInput, fillSplitDatePart, detectSplitDatePart } from '../engine/dateFiller';
import {
  computeEarliestStartDate,
  detectDateFormat,
  formatDateForField,
  validateDatePlausibility,
} from '../engine/dateFormat';
import type { FieldDescriptor } from '../engine/types';

describe('detectDateFormat (25+ cases)', () => {
  const cases: Array<{ name: string; hints: Parameters<typeof detectDateFormat>[0]; expected: string }> = [
    { name: 'type=date', hints: { inputType: 'date' }, expected: 'YYYY-MM-DD' },
    { name: 'type=month', hints: { inputType: 'month' }, expected: 'YYYY-MM' },
    { name: 'placeholder DD/MM/YYYY', hints: { placeholder: 'DD/MM/YYYY' }, expected: 'DD/MM/YYYY' },
    { name: 'placeholder dd/mm/yyyy', hints: { placeholder: 'dd/mm/yyyy' }, expected: 'DD/MM/YYYY' },
    { name: 'placeholder MM/DD/YYYY', hints: { placeholder: 'MM/DD/YYYY' }, expected: 'MM/DD/YYYY' },
    { name: 'placeholder YYYY-MM-DD', hints: { placeholder: 'YYYY-MM-DD' }, expected: 'YYYY-MM-DD' },
    { name: 'placeholder DD-MM-YYYY', hints: { placeholder: 'DD-MM-YYYY' }, expected: 'DD-MM-YYYY' },
    { name: 'placeholder DD.MM.YYYY', hints: { placeholder: 'DD.MM.YYYY' }, expected: 'DD.MM.YYYY' },
    { name: 'placeholder MM/YYYY', hints: { placeholder: 'MM/YYYY' }, expected: 'MM/YYYY' },
    { name: 'placeholder MMM YYYY', hints: { placeholder: 'MMM YYYY' }, expected: 'MONTH_YYYY' },
    { name: 'placeholder Month YYYY', hints: { placeholder: 'Month YYYY' }, expected: 'FULL_MONTH_YYYY' },
    { name: 'placeholder YYYY', hints: { placeholder: 'YYYY' }, expected: 'YYYY' },
    { name: 'label Start date (MM/YYYY)', hints: { label: 'Start date (MM/YYYY)' }, expected: 'MM/YYYY' },
    { name: 'aria-label DOB (DD/MM/YYYY)', hints: { ariaLabel: 'Date of Birth DD/MM/YYYY' }, expected: 'DD/MM/YYYY' },
    { name: 'data-date-format MM/DD/YYYY', hints: { dataFormat: 'MM/DD/YYYY' }, expected: 'MM/DD/YYYY' },
    { name: 'data-format DD-MM-YYYY', hints: { dataFormat: 'DD-MM-YYYY' }, expected: 'DD-MM-YYYY' },
    { name: 'pattern \\d{2}/\\d{4}', hints: { pattern: '\\d{2}/\\d{4}' }, expected: 'MM/YYYY' },
    { name: 'pattern \\d{4}-\\d{2}-\\d{2}', hints: { pattern: '\\d{4}-\\d{2}-\\d{2}' }, expected: 'YYYY-MM-DD' },
    { name: 'pattern \\d{2}-\\d{2}-\\d{4}', hints: { pattern: '\\d{2}-\\d{2}-\\d{4}' }, expected: 'DD-MM-YYYY' },
    { name: 'maxLength 7', hints: { maxLength: 7 }, expected: 'MM/YYYY' },
    { name: 'maxLength 4', hints: { maxLength: 4 }, expected: 'YYYY' },
    { name: 'label Graduation Year', hints: { label: 'Graduation Year' }, expected: 'YYYY' },
    { name: 'context experience.startDate', hints: { profileKey: 'experience.startDate' }, expected: 'MM/YYYY' },
    { name: 'context experience.endDate', hints: { profileKey: 'experience.endDate' }, expected: 'MM/YYYY' },
    { name: 'context education.startDate', hints: { profileKey: 'education.startDate' }, expected: 'MM/YYYY' },
    { name: 'context education.endDate', hints: { profileKey: 'education.endDate' }, expected: 'MM/YYYY' },
    { name: 'context personal.dateOfBirth', hints: { profileKey: 'personal.dateOfBirth' }, expected: 'YYYY-MM-DD' },
  ];

  it.each(cases)('$name -> $expected', ({ hints, expected }) => {
    expect(detectDateFormat(hints)).toBe(expected);
  });
});

describe('formatDateForField', () => {
  it('formats all supported date patterns', () => {
    expect(formatDateForField('2023-08-14', 'DD-MM-YYYY')).toBe('14-08-2023');
    expect(formatDateForField('2023-08-14', 'DD.MM.YYYY')).toBe('14.08.2023');
    expect(formatDateForField('2023-08-14', 'MM/YYYY')).toBe('08/2023');
    expect(formatDateForField('2023-08-14', 'FULL_MONTH_YYYY')).toBe('August 2023');
  });
});

describe('computeEarliestStartDate', () => {
  const fixedNow = new Date('2026-01-10T00:00:00Z');

  it('returns explicit date when given', () => {
    expect(computeEarliestStartDate('2026-03-01', '30', fixedNow)).toBe('2026-03-01');
  });

  it('computes today when immediate', () => {
    expect(computeEarliestStartDate('Immediate', '30', fixedNow)).toBe('2026-01-10');
  });

  it('computes today + notice period days/weeks/months', () => {
    expect(computeEarliestStartDate('', '15', fixedNow)).toBe('2026-01-25');
    expect(computeEarliestStartDate('', '2 weeks', fixedNow)).toBe('2026-01-24');
    expect(computeEarliestStartDate('', '1 month', fixedNow)).toBe('2026-02-09');
  });
});

describe('validateDatePlausibility', () => {
  const fixedNow = new Date('2026-06-01T00:00:00Z');

  it('rejects future dates for past-only fields', () => {
    const res = validateDatePlausibility('2028-01-01', { pastOnly: true, now: fixedNow });
    expect(res.valid).toBe(false);
  });

  it('rejects end date before start date', () => {
    const res = validateDatePlausibility('2022-01', { startDate: '2024-05', now: fixedNow });
    expect(res.valid).toBe(false);
  });

  it('accepts valid chronological dates', () => {
    const res = validateDatePlausibility('2025-05', { startDate: '2024-01', now: fixedNow });
    expect(res.valid).toBe(true);
  });
});

describe('DOM date filling (native, masked, split selects)', () => {
  it('fills native type=date and type=month inputs', async () => {
    document.body.innerHTML = `
      <input id="dob" type="date" />
      <input id="start" type="month" />
    `;
    const dob = document.getElementById('dob') as HTMLInputElement;
    const start = document.getElementById('start') as HTMLInputElement;

    const r1 = await fillDateInput(dob, '2000-05-14', { pastOnly: true });
    const r2 = await fillDateInput(start, '2023-11', { pastOnly: true });

    expect(r1.ok).toBe(true);
    expect(dob.value).toBe('2000-05-14');
    expect(r2.ok).toBe(true);
    expect(start.value).toBe('2023-11');
  });

  it('falls back to simulated typing for masked MM/YYYY input', async () => {
    document.body.innerHTML = `<input id="masked" type="text" placeholder="MM/YYYY" />`;
    const masked = document.getElementById('masked') as HTMLInputElement;

    // Fake mask handler: rejects bulk paste with length > 1, formats digits on keystrokes
    let lastLen = 0;
    masked.addEventListener('input', (e) => {
      const val = masked.value;
      if (val.length - lastLen > 2 && !(e as InputEvent).data) {
        // Reject direct bulk assignment
        masked.value = '';
        lastLen = 0;
        return;
      }
      const digits = val.replace(/\D/g, '').slice(0, 6);
      masked.value = digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
      lastLen = masked.value.length;
    });

    const outcome = await fillDateInput(masked, '2024-07', {
      placeholder: 'MM/YYYY',
      profileKey: 'experience.startDate',
    });

    expect(outcome.ok).toBe(true);
    expect(masked.value).toBe('07/2024');
  });

  it('fills split Month and Year selects', () => {
    document.body.innerHTML = `
      <select id="m">
        <option value="">Month</option>
        <option value="01">January</option>
        <option value="11">November</option>
      </select>
      <select id="y">
        <option value="">Year</option>
        <option value="2024">2024</option>
        <option value="2025">2025</option>
      </select>
    `;
    const mSel = document.getElementById('m') as HTMLSelectElement;
    const ySel = document.getElementById('y') as HTMLSelectElement;

    const mField: FieldDescriptor = {
      id: '1',
      element: mSel,
      kind: 'select',
      label: 'Start Month',
      normalizedLabel: 'start month',
      sectionHeading: '',
      placeholder: '',
      name: 'startMonth',
      domId: 'm',
      autocomplete: '',
      required: false,
      hasValidationError: false,
      options: Array.from(mSel.options).map((o) => ({ value: o.value, label: o.text })),
      currentValue: '',
    };
    const yField: FieldDescriptor = {
      ...mField,
      id: '2',
      element: ySel,
      label: 'Start Year',
      normalizedLabel: 'start year',
      name: 'startYear',
      domId: 'y',
      options: Array.from(ySel.options).map((o) => ({ value: o.value, label: o.text })),
    };

    expect(detectSplitDatePart(mField)).toBe('month');
    expect(detectSplitDatePart(yField)).toBe('year');

    const rM = fillSplitDatePart(mField, '2025-11', 'month');
    const rY = fillSplitDatePart(yField, '2025-11', 'year');

    expect(rM.ok).toBe(true);
    expect(mSel.value).toBe('11');
    expect(rY.ok).toBe(true);
    expect(ySel.value).toBe('2025');
  });
});
