import type { FieldDescriptor } from '../types';
import type { FieldOverride, SiteAdapter } from './types';

export const leverAdapter: SiteAdapter = {
  id: 'lever',
  displayName: 'Lever',
  matches(url: URL, doc: Document): boolean {
    const host = url.hostname.toLowerCase();
    if (host === 'jobs.lever.co' || host.endsWith('.lever.co')) {
      return true;
    }
    return Boolean(
      doc.querySelector('form[action*="lever.co"], input[name="urls[LinkedIn]"], input[name="org"]'),
    );
  },

  overrideField(field: FieldDescriptor): FieldOverride | null {
    const name = field.name;
    const lower = name.toLowerCase();

    if (lower === 'name') {
      return { key: 'personal.fullName', confidence: 0.96, reason: 'Lever full name' };
    }
    if (lower === 'email') {
      return { key: 'personal.email', confidence: 0.96, reason: 'Lever email' };
    }
    if (lower === 'phone') {
      return { key: 'personal.phone', confidence: 0.96, reason: 'Lever phone' };
    }
    if (lower === 'org') {
      return { key: 'experience.company', confidence: 0.94, reason: 'Lever current company (org)' };
    }
    if (lower === 'location') {
      return { key: 'personal.city', confidence: 0.88, reason: 'Lever location' };
    }
    if (lower === 'urls[linkedin]') {
      return { key: 'links.linkedin', confidence: 0.96, reason: 'Lever LinkedIn URL' };
    }
    if (lower === 'urls[github]') {
      return { key: 'links.github', confidence: 0.96, reason: 'Lever GitHub URL' };
    }
    if (lower === 'urls[portfolio]') {
      return { key: 'links.portfolio', confidence: 0.96, reason: 'Lever Portfolio URL' };
    }
    if (lower === 'urls[twitter]') {
      return { key: 'links.twitter', confidence: 0.95, reason: 'Lever Twitter URL' };
    }
    if (lower === 'urls[other]' || lower === 'urls[website]') {
      return { key: 'links.website', confidence: 0.92, reason: 'Lever website URL' };
    }
    if (lower === 'comments' && field.kind === 'textarea') {
      return { key: 'coverLetter', confidence: 0.82, reason: 'Lever additional info / cover letter' };
    }
    if (field.kind === 'file' && lower === 'resume') {
      return { key: 'resume', confidence: 0.96, reason: 'Lever resume upload' };
    }
    if (lower.startsWith('eeo[') && lower.includes('gender')) {
      return { key: 'demographic.gender', confidence: 0.92, reason: 'Lever EEO gender' };
    }
    if (lower.startsWith('eeo[') && (lower.includes('race') || lower.includes('ethnicity'))) {
      return { key: 'demographic.ethnicity', confidence: 0.92, reason: 'Lever EEO ethnicity' };
    }
    if (lower.startsWith('eeo[') && lower.includes('veteran')) {
      return { key: 'demographic.veteranStatus', confidence: 0.92, reason: 'Lever EEO veteran' };
    }
    return null;
  },

  getSubmitButton(doc: Document): HTMLElement | null {
    return doc.querySelector<HTMLElement>(
      'button.template-btn-submit, button[type="submit"], input[type="submit"]',
    );
  },
};
