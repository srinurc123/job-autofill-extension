import type { FieldDescriptor } from '../types';
import type { FieldOverride, SiteAdapter } from './types';

export const ashbyAdapter: SiteAdapter = {
  id: 'ashby',
  displayName: 'Ashby',
  matches(url: URL, doc: Document): boolean {
    const host = url.hostname.toLowerCase();
    if (host === 'jobs.ashbyhq.com' || host.endsWith('.ashbyhq.com')) {
      return true;
    }
    return Boolean(
      doc.querySelector('[id^="_systemfield_"], [name^="_systemfield_"]'),
    );
  },

  overrideField(field: FieldDescriptor): FieldOverride | null {
    const id = field.domId.toLowerCase();
    const name = field.name.toLowerCase();

    if (id === '_systemfield_name' || name === '_systemfield_name') {
      return { key: 'personal.fullName', confidence: 0.96, reason: 'Ashby _systemfield_name' };
    }
    if (id === '_systemfield_email' || name === '_systemfield_email') {
      return { key: 'personal.email', confidence: 0.96, reason: 'Ashby _systemfield_email' };
    }
    if (id === '_systemfield_phone' || name === '_systemfield_phone') {
      return { key: 'personal.phone', confidence: 0.96, reason: 'Ashby _systemfield_phone' };
    }
    if (
      field.kind === 'file' &&
      (id.includes('resume') || name.includes('resume'))
    ) {
      return { key: 'resume', confidence: 0.96, reason: 'Ashby resume upload' };
    }
    if (id.includes('location') || name.includes('location')) {
      return { key: 'personal.city', confidence: 0.85, reason: 'Ashby location' };
    }
    return null;
  },

  getSubmitButton(doc: Document): HTMLElement | null {
    return doc.querySelector<HTMLElement>('button[type="submit"]');
  },
};
