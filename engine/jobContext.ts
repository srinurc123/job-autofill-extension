export interface JobContext {
  company?: string;
  role?: string;
  confidence: number;
}

function clean(s: string | null | undefined): string {
  return (s ?? '').replace(/\s+/g, ' ').trim();
}

function titleCaseSlug(slug: string): string {
  return slug
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim();
}

export function extractJobContext(
  doc: Document = document,
  urlStr: string = window.location.href,
): JobContext {
  let company = '';
  let role = '';
  let confidence = 0;

  // 1. JSON-LD JobPosting
  const ldScripts = Array.from(
    doc.querySelectorAll('script[type="application/ld+json"]'),
  );
  for (const script of ldScripts) {
    try {
      const parsed = JSON.parse(script.textContent ?? '') as unknown;
      const items = Array.isArray(parsed) ? parsed : [parsed];
      for (const item of items) {
        if (!item || typeof item !== 'object') continue;
        const obj = item as Record<string, unknown>;
        if (obj['@type'] === 'JobPosting') {
          if (typeof obj.title === 'string' && !role) {
            role = clean(obj.title);
            confidence = Math.max(confidence, 0.95);
          }
          const org = obj.hiringOrganization as Record<string, unknown> | undefined;
          if (org && typeof org.name === 'string' && !company) {
            company = clean(org.name);
            confidence = Math.max(confidence, 0.95);
          }
        }
      }
    } catch {
      // Ignore malformed JSON-LD
    }
  }

  // 2. URL host/slug patterns for Greenhouse, Lever, Ashby
  try {
    const url = new URL(urlStr);
    const host = url.hostname.toLowerCase();
    const parts = url.pathname.split('/').filter(Boolean);
    if (
      (host === 'boards.greenhouse.io' ||
        host === 'job-boards.greenhouse.io' ||
        host === 'jobs.lever.co' ||
        host === 'jobs.ashbyhq.com') &&
      parts[0] &&
      !company
    ) {
      company = titleCaseSlug(parts[0]);
      confidence = Math.max(confidence, 0.85);
    }
  } catch {
    // Ignore invalid URL
  }

  // 3. og:site_name
  if (!company) {
    const ogSite = doc
      .querySelector('meta[property="og:site_name"]')
      ?.getAttribute('content');
    if (ogSite) {
      company = clean(ogSite);
      confidence = Math.max(confidence, 0.75);
    }
  }

  // 4. document.title ("Role at Company" or "Company - Role")
  const docTitle = clean(doc.title);
  if (docTitle) {
    const atMatch = /^(.+?)\s+at\s+(.+?)(?:\s*[-|].*)?$/i.exec(docTitle);
    if (atMatch) {
      if (!role) role = clean(atMatch[1]);
      if (!company) company = clean(atMatch[2]);
      confidence = Math.max(confidence, 0.7);
    } else {
      const dashParts = docTitle.split(/\s+[-|—]\s+/).map(clean).filter(Boolean);
      if (dashParts.length >= 2) {
        if (!role) role = dashParts[0] ?? '';
        if (!company) company = dashParts[1] ?? '';
        confidence = Math.max(confidence, 0.6);
      }
    }
  }

  // 5. h1 / h2 heading fallback for role
  if (!role) {
    const h1 = clean(doc.querySelector('h1')?.textContent);
    if (h1 && h1.length <= 100 && !/^apply\b/i.test(h1)) {
      role = h1;
      confidence = Math.max(confidence, 0.65);
    }
  }

  return {
    company: company || undefined,
    role: role || undefined,
    confidence,
  };
}
