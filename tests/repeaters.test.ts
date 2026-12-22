// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import {
  classifyRepeaterHeading,
  detectRepeatingSections,
  fillRepeatingSections,
  isSafeAddButton,
} from '../engine/repeaters';
import { createDefaultSettings, createEmptyProfile } from '../schemas/profile';

describe('repeaters pure helpers', () => {
  it('classifies experience and education headings', () => {
    expect(classifyRepeaterHeading('Work Experience')).toBe('experience');
    expect(classifyRepeaterHeading('Employment History')).toBe('experience');
    expect(classifyRepeaterHeading('Education')).toBe('education');
    expect(classifyRepeaterHeading('Personal Information')).toBeNull();
  });

  it('blocks submit-like or remove buttons as Add buttons', () => {
    document.body.innerHTML = `
      <button id="add" type="button">+ Add another</button>
      <button id="rm" type="button">Remove</button>
      <button id="sub" type="submit">Submit Application</button>
    `;
    expect(isSafeAddButton(document.getElementById('add')!)).toBe(true);
    expect(isSafeAddButton(document.getElementById('rm')!)).toBe(false);
    expect(isSafeAddButton(document.getElementById('sub')!)).toBe(false);
  });
});

describe('fillRepeatingSections DOM add-and-fill loop', () => {
  it('clicks Add another for additional profile entries and caps at 6', async () => {
    document.body.innerHTML = `
      <section id="exp-sec">
        <h2>Work Experience</h2>
        <div class="repeater-item">
          <label>Company <input name="company_0" /></label>
          <label>Job Title <input name="title_0" /></label>
        </div>
        <button type="button" id="add-exp">+ Add experience</button>
      </section>
    `;

    let count = 1;
    const sec = document.getElementById('exp-sec')!;
    const addBtn = document.getElementById('add-exp')!;
    addBtn.addEventListener('click', () => {
      const div = document.createElement('div');
      div.className = 'repeater-item';
      div.innerHTML = `
        <label>Company <input name="company_${count}" /></label>
        <label>Job Title <input name="title_${count}" /></label>
      `;
      sec.insertBefore(div, addBtn);
      count++;
    });

    const profile = createEmptyProfile();
    profile.experience = Array.from({ length: 8 }, (_, i) => ({
      id: `e-${i}`,
      company: `Company ${i + 1}`,
      title: `Engineer ${i + 1}`,
      location: 'Remote',
      startDate: '2022-01',
      endDate: '2023-01',
      current: false,
      description: '',
    }));

    const sections = detectRepeatingSections(document);
    expect(sections).toHaveLength(1);
    expect(sections[0]?.kind).toBe('experience');

    const filledBlocks = new WeakSet<HTMLElement>();
    const out = await fillRepeatingSections(
      {
        profile,
        settings: createDefaultSettings(),
        savedAnswers: [],
        resume: null,
        manuallyEdited: new Set(),
      },
      filledBlocks,
      document,
    );

    const items = sec.querySelectorAll('.repeater-item');
    // Capped at 6 entries
    expect(items.length).toBe(6);
    const firstCo = (items[0]?.querySelector('input[name^="company"]') as HTMLInputElement).value;
    const sixthCo = (items[5]?.querySelector('input[name^="company"]') as HTMLInputElement).value;
    expect(firstCo).toBe('Company 1');
    expect(sixthCo).toBe('Company 6');
    expect(out.results[0]?.groupLabel).toBe('Experience 1: Company 1');
  });
});
