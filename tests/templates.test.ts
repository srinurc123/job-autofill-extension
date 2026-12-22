// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { extractJobContext } from '../engine/jobContext';
import {
  formatSkillsNaturally,
  matchAnswerTemplate,
  resolveTemplateBody,
  trimToMaxLength,
} from '../engine/templates';
import {
  DEFAULT_ANSWER_TEMPLATES,
  ProfileSchema,
  createEmptyProfile,
  migrateProfileData,
} from '../schemas/profile';

describe('template placeholder resolution', () => {
  it('formats skills naturally', () => {
    expect(formatSkillsNaturally([])).toBe('');
    expect(formatSkillsNaturally(['TypeScript'])).toBe('TypeScript');
    expect(formatSkillsNaturally(['TypeScript', 'React'])).toBe('TypeScript and React');
    expect(formatSkillsNaturally(['A', 'B', 'C', 'D', 'E', 'F'], 5)).toBe(
      'A, B, C, D, and E',
    );
  });

  it('resolves placeholders and leaves zero raw braces even when values are missing', () => {
    const profile = createEmptyProfile();
    profile.personal.firstName = 'Jane';
    profile.personal.lastName = 'Doe';
    profile.personal.fullName = 'Jane Doe';
    profile.skills = ['TypeScript', 'React', 'Node.js'];

    const out = resolveTemplateBody(
      'Hi, I am {fullName} ({currentTitle}) applying for {role} at {company}. Skills: {topSkills}. Unknown: {nonexistent}.',
      profile,
      { confidence: 0 },
    );

    expect(out).not.toContain('{');
    expect(out).not.toContain('}');
    expect(out).toContain('Jane Doe');
    expect(out).toContain('this role at your company');
    expect(out).toContain('TypeScript, React, and Node.js');
  });
});

describe('trimToMaxLength', () => {
  it('trims at a sentence boundary when exceeding maxlength', () => {
    const text = 'First sentence is short. Second sentence is also quite short. Third sentence goes over the limit easily.';
    const res = trimToMaxLength(text, 70);
    expect(res.trimmed).toBe(true);
    expect(res.text.length).toBeLessThanOrEqual(70);
    expect(res.text).toBe('First sentence is short. Second sentence is also quite short.');
  });
});

describe('matchAnswerTemplate (25+ phrasings)', () => {
  const cases: Array<[string, string]> = [
    ['Tell us about yourself', 'Tell us about yourself'],
    ['Please introduce yourself', 'Tell us about yourself'],
    ['Tell us a little about yourself', 'Tell us about yourself'],
    ['Brief bio', 'Tell us about yourself'],
    ['Describe yourself', 'Tell us about yourself'],
    ['Why do you want to work here?', 'Why this company / role'],
    ['Why do you want to join our team?', 'Why this company / role'],
    ['Why this company?', 'Why this company / role'],
    ['Why this role?', 'Why this company / role'],
    ['What excites you about this opportunity?', 'Why this company / role'],
    ['Why are you a good fit for this role?', 'Why are you a good fit'],
    ['Why should we hire you?', 'Why are you a good fit'],
    ['What makes you a strong candidate?', 'Why are you a good fit'],
    ['What is your greatest strength?', 'Greatest strength'],
    ['Biggest strength', 'Greatest strength'],
    ['What are your strengths?', 'Greatest strength'],
    ['What is your greatest weakness?', 'Greatest weakness'],
    ['Biggest weakness', 'Greatest weakness'],
    ['Area of improvement', 'Greatest weakness'],
    ['Notice period details', 'Notice period explanation'],
    ['Describe your notice period', 'Notice period explanation'],
    ['Salary expectation details', 'Salary expectation explanation'],
    ['Relocation details', 'Relocation / remote preference'],
    ['Cover letter', 'Cover letter'],
    ['Motivation letter', 'Cover letter'],
    ['Additional information', 'Additional information'],
    ['Anything else we should know?', 'Additional information'],
  ];

  it.each(cases)('matches "%s" -> "%s"', (question, expectedTitle) => {
    const match = matchAnswerTemplate(question, DEFAULT_ANSWER_TEMPLATES);
    expect(match).not.toBeNull();
    expect(match?.template.title).toBe(expectedTitle);
    expect(match?.confidence).toBeLessThanOrEqual(0.7);
  });
});

describe('extractJobContext', () => {
  it('extracts role and company from JSON-LD JobPosting', () => {
    document.head.innerHTML = `
      <script type="application/ld+json">
        { "@type": "JobPosting", "title": "Staff Engineer", "hiringOrganization": { "name": "Acme Corp" } }
      </script>
    `;
    const ctx = extractJobContext(document, 'https://example.com/job');
    expect(ctx.role).toBe('Staff Engineer');
    expect(ctx.company).toBe('Acme Corp');
  });

  it('extracts company from og:site_name and title pattern', () => {
    document.head.innerHTML = `<meta property="og:site_name" content="Globex" />`;
    document.title = 'Backend Developer at Globex';
    const ctx = extractJobContext(document, 'https://globex.com/careers');
    expect(ctx.role).toBe('Backend Developer');
    expect(ctx.company).toBe('Globex');
  });

  it('extracts company from Greenhouse/Lever/Ashby URLs', () => {
    document.head.innerHTML = '';
    document.title = 'Apply';
    expect(
      extractJobContext(document, 'https://boards.greenhouse.io/open-ai/jobs/123').company,
    ).toBe('Open Ai');
    expect(
      extractJobContext(document, 'https://jobs.lever.co/stripe-inc/abc').company,
    ).toBe('Stripe Inc');
  });
});

describe('v1 -> v2 profile migration', () => {
  it('adds default answerTemplates to old v1 profile', () => {
    const oldProfile = {
      schemaVersion: 1,
      personal: { firstName: 'Jane' },
    };
    const migrated = migrateProfileData(oldProfile);
    const parsed = ProfileSchema.parse(migrated);
    expect(parsed.schemaVersion).toBe(2);
    expect(parsed.answerTemplates.length).toBeGreaterThanOrEqual(10);
  });
});
