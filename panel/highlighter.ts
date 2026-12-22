import type { FieldResult, FillStatus } from '../engine/types';

const HIGHLIGHT_ATTR = 'data-job-autofill-status';

interface SavedStyle {
  outline: string;
  outlineOffset: string;
  backgroundColor: string;
}

const originalStyles = new WeakMap<HTMLElement, SavedStyle>();

const STATUS_STYLES: Record<
  FillStatus,
  { outline: string; backgroundColor: string }
> = {
  filled: {
    outline: '2px solid #16a34a',
    backgroundColor: 'rgba(22, 163, 74, 0.06)',
  },
  low_confidence: {
    outline: '2px solid #d97706',
    backgroundColor: 'rgba(217, 119, 6, 0.08)',
  },
  template_filled: {
    outline: '2px solid #d97706',
    backgroundColor: 'rgba(217, 119, 6, 0.10)',
  },
  unmatched: {
    outline: '2px solid #dc2626',
    backgroundColor: 'rgba(220, 38, 38, 0.06)',
  },
  unsupported: {
    outline: '2px solid #dc2626',
    backgroundColor: 'rgba(220, 38, 38, 0.06)',
  },
  skipped_existing: {
    outline: '2px solid #64748b',
    backgroundColor: 'rgba(100, 116, 139, 0.05)',
  },
};

export function applyFieldHighlights(
  results: FieldResult[],
  enabled: boolean,
): void {
  clearFieldHighlights();
  if (!enabled) return;

  for (const res of results) {
    const el = res.element;
    if (!el || !el.isConnected) continue;

    if (!originalStyles.has(el)) {
      originalStyles.set(el, {
        outline: el.style.outline,
        outlineOffset: el.style.outlineOffset,
        backgroundColor: el.style.backgroundColor,
      });
    }

    const theme = STATUS_STYLES[res.status];
    el.setAttribute(HIGHLIGHT_ATTR, res.status);
    el.style.outline = theme.outline;
    el.style.outlineOffset = '2px';
    if (res.kind !== 'checkbox' && res.kind !== 'radio') {
      el.style.backgroundColor = theme.backgroundColor;
    }
  }
}

export function clearFieldHighlights(root: Document = document): void {
  const highlighted = root.querySelectorAll<HTMLElement>(`[${HIGHLIGHT_ATTR}]`);
  for (const el of highlighted) {
    const orig = originalStyles.get(el);
    if (orig) {
      el.style.outline = orig.outline;
      el.style.outlineOffset = orig.outlineOffset;
      el.style.backgroundColor = orig.backgroundColor;
      originalStyles.delete(el);
    } else {
      el.style.outline = '';
      el.style.outlineOffset = '';
      el.style.backgroundColor = '';
    }
    el.removeAttribute(HIGHLIGHT_ATTR);
  }
}
