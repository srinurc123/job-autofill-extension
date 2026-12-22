// @vitest-environment jsdom
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { resolveSiteAdapter } from '../engine/adapters/registry';
import { fillScannedFields } from '../engine/filler';
import { scanFormFields } from '../engine/scanner';
import { createDefaultSettings, createEmptyProfile } from '../schemas/profile';

function loadFixture(name: string): void {
  const html = fs.readFileSync(
    path.resolve(process.cwd(), 'test-pages/fixtures', name),
    'utf-8',
  );
  document.documentElement.innerHTML = html;
}

function makeTestProfile() {
  const p = createEmptyProfile();
  p.personal.firstName = 'Jane';
  p.personal.lastName = 'Doe';
  p.personal.fullName = 'Jane Doe';
  p.personal.email = 'jane@example.com';
  p.personal.phone = '5551234567';
  p.links.linkedin = 'https://linkedin.com/in/janedoe';
  p.links.github = 'https://github.com/janedoe';
  p.links.portfolio = 'https://janedoe.dev';
  p.coverLetter = 'Excited to apply.';
  p.experience = [
    {
      id: '1',
      company: 'Acme Inc',
      title: 'Engineer',
      location: 'Remote',
      startDate: '2022-01',
      endDate: '',
      current: true,
      description: '',
    },
  ];
  p.preferences.requiresSponsorship = false;
  return p;
}

describe('site adapters against fixtures', () => {
  it('detects and maps Greenhouse-like fixture', async () => {
    loadFixture('greenhouse-like.html');
    const adapter = resolveSiteAdapter(
      new URL('https://boards.greenhouse.io/example/jobs/123'),
      document,
    );
    expect(adapter.id).toBe('greenhouse');
    expect(adapter.getSubmitButton?.(document)?.id).toBe('submit_app');

    const fields = scanFormFields(document);
    const results = await fillScannedFields(fields, {
      profile: makeTestProfile(),
      settings: createDefaultSettings(),
      savedAnswers: [],
      resume: null,
      manuallyEdited: new Set(),
      adapter,
    });

    const byKey = new Map(results.map((r) => [r.key, r.status]));
    expect(byKey.get('personal.firstName')).toBe('filled');
    expect(byKey.get('personal.lastName')).toBe('filled');
    expect(byKey.get('personal.email')).toBe('filled');
    expect(byKey.get('links.linkedin')).toBe('filled');
    expect(byKey.get('demographic.gender')).toBe('filled');
  });

  it('detects and maps Lever-like fixture', async () => {
    loadFixture('lever-like.html');
    const adapter = resolveSiteAdapter(
      new URL('https://jobs.lever.co/example/123'),
      document,
    );
    expect(adapter.id).toBe('lever');

    const fields = scanFormFields(document);
    const results = await fillScannedFields(fields, {
      profile: makeTestProfile(),
      settings: createDefaultSettings(),
      savedAnswers: [],
      resume: null,
      manuallyEdited: new Set(),
      adapter,
    });

    const byKey = new Map(results.map((r) => [r.key, r.status]));
    expect(byKey.get('personal.fullName')).toBe('filled');
    expect(byKey.get('personal.email')).toBe('filled');
    expect(byKey.get('experience.company')).toBe('filled');
    expect(byKey.get('links.linkedin')).toBe('filled');
    expect(byKey.get('links.github')).toBe('filled');
    expect(byKey.get('links.portfolio')).toBe('filled');
    expect(byKey.get('coverLetter')).toBe('filled');
  });

  it('detects and maps Ashby-like fixture', async () => {
    loadFixture('ashby-like.html');
    const adapter = resolveSiteAdapter(
      new URL('https://jobs.ashbyhq.com/example/123'),
      document,
    );
    expect(adapter.id).toBe('ashby');

    const fields = scanFormFields(document);
    const results = await fillScannedFields(fields, {
      profile: makeTestProfile(),
      settings: createDefaultSettings(),
      savedAnswers: [],
      resume: null,
      manuallyEdited: new Set(),
      adapter,
    });

    const byKey = new Map(results.map((r) => [r.key, r.status]));
    expect(byKey.get('personal.fullName')).toBe('filled');
    expect(byKey.get('personal.email')).toBe('filled');
    expect(byKey.get('personal.phone')).toBe('filled');
    expect(['filled', 'low_confidence']).toContain(
      byKey.get('preferences.requiresSponsorship'),
    );
  });
});
