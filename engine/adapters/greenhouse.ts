import type { FieldDescriptor } from '../types';
import type { FieldOverride, SiteAdapter } from './types';

export const greenhouseAdapter: SiteAdapter = {
  id: 'greenhouse',
  displayName: 'Greenhouse',
  matches(url: URL, doc: Document): boolean {
    const host = url.hostname.toLowerCase();
    if (
      host === 'boards.greenhouse.io' ||
      host === 'job-boards.greenhouse.io' ||
      host.endsWith('.greenhouse.io')
    ) {
      return true;
    }
    return Boolean(
      doc.getElementById('grnhse_app') ||
        doc.querySelector('form[action*="greenhouse"], input[name^="job_application["]'),
    );
  },

  overrideField(field: FieldDescriptor): FieldOverride | null {
    const name = field.name.toLowerCase();
    const id = field.domId.toLowerCase();

    if (name === 'job_application[first_name]' || id === 'first_name') {
      return { key: 'personal.firstName', confidence: 0.96, reason: 'Greenhouse first_name' };
    }
    if (name === 'job_application[last_name]' || id === 'last_name') {
      return { key: 'personal.lastName', confidence: 0.96, reason: 'Greenhouse last_name' };
    }
    if (name === 'job_application[email]' || id === 'email') {
      return { key: 'personal.email', confidence: 0.96, reason: 'Greenhouse email' };
    }
    if (name === 'job_application[phone]' || id === 'phone') {
      return { key: 'personal.phone', confidence: 0.96, reason: 'Greenhouse phone' };
    }
    if (
      field.kind === 'file' &&
      (name.includes('resume') || id.includes('resume'))
    ) {
      return { key: 'resume', confidence: 0.96, reason: 'Greenhouse resume upload' };
    }
    if (name.includes('cover_letter') || id.includes('cover_letter')) {
      if (field.kind === 'textarea') {
        return { key: 'coverLetter', confidence: 0.94, reason: 'Greenhouse cover letter' };
      }
    }
    if (name.includes('location') || id === 'candidate-location') {
      return { key: 'personal.city', confidence: 0.85, reason: 'Greenhouse location' };
    }
    if (id.includes('gender') || name.includes('[gender]')) {
      return { key: 'demographic.gender', confidence: 0.92, reason: 'Greenhouse EEO gender' };
    }
    if (id.includes('race') || id.includes('ethnicity') || name.includes('[race]')) {
      return { key: 'demographic.ethnicity', confidence: 0.92, reason: 'Greenhouse EEO ethnicity' };
    }
    if (id.includes('veteran') || name.includes('veteran')) {
      return { key: 'demographic.veteranStatus', confidence: 0.92, reason: 'Greenhouse EEO veteran' };
    }
    if (id.includes('disability') || name.includes('disability')) {
      return { key: 'demographic.disabilityStatus', confidence: 0.92, reason: 'Greenhouse EEO disability' };
    }
    return null;
  },

  getSubmitButton(doc: Document): HTMLElement | null {
    return doc.querySelector<HTMLElement>(
      '#submit_app, button[type="submit"], input[type="submit"]',
    );
  },
};
