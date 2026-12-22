import { ashbyAdapter } from './ashby';
import { greenhouseAdapter } from './greenhouse';
import { leverAdapter } from './lever';
import type { SiteAdapter } from './types';

export const genericAdapter: SiteAdapter = {
  id: 'generic',
  displayName: 'Generic',
  matches: () => true,
};

const REGISTERED_ADAPTERS: SiteAdapter[] = [
  greenhouseAdapter,
  leverAdapter,
  ashbyAdapter,
];

export function resolveSiteAdapter(
  url: URL = new URL(window.location.href),
  doc: Document = document,
): SiteAdapter {
  for (const adapter of REGISTERED_ADAPTERS) {
    try {
      if (adapter.matches(url, doc)) {
        return adapter;
      }
    } catch {
      // Fall back gracefully
    }
  }
  return genericAdapter;
}
