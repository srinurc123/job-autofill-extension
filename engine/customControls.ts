import { isSubmitLikeTarget } from './buttons';
import { closePopupWithEscape, simulateTyping } from './dateFiller';
import { normalizeLabel } from './labelResolver';
import { matchOption } from './selectMatcher';
import type { FieldOption, FillStatus, ProfileKey } from './types';

export interface CustomFillContext {
  profileKey: ProfileKey | null;
  isLowConfidence: boolean;
  skillsList?: string[];
}

export interface CustomFillResult {
  status: FillStatus;
  chosenText?: string;
  reason: string;
}

export interface CustomControlAdapter {
  id: string;
  detect(el: HTMLElement): boolean;
  getCurrentValue?(el: HTMLElement): string;
  fill(
    el: HTMLElement,
    desiredText: string,
    context: CustomFillContext,
  ): Promise<CustomFillResult>;
}

const PLACEHOLDER_RE = /^(select|choose|please select|pick|--|search|type to search|\s*$)/i;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function dispatchPointerClick(el: HTMLElement): boolean {
  if (isSubmitLikeTarget(el)) return false;
  const win = el.ownerDocument?.defaultView ?? window;
  const PointerEv = win.PointerEvent ?? win.MouseEvent;
  try {
    el.dispatchEvent(new PointerEv('pointerdown', { bubbles: true, cancelable: true }));
    el.dispatchEvent(new win.MouseEvent('mousedown', { bubbles: true, cancelable: true }));
    el.dispatchEvent(new PointerEv('pointerup', { bubbles: true, cancelable: true }));
    el.dispatchEvent(new win.MouseEvent('mouseup', { bubbles: true, cancelable: true }));
    el.click();
    el.focus?.();
  } catch {
    el.click();
  }
  return true;
}

function dispatchKey(el: HTMLElement, key: string): void {
  const win = el.ownerDocument?.defaultView ?? window;
  const KeyEv = win.KeyboardEvent ?? KeyboardEvent;
  el.dispatchEvent(new KeyEv('keydown', { key, code: key, bubbles: true }));
  el.dispatchEvent(new KeyEv('keyup', { key, code: key, bubbles: true }));
}

function findControlledListbox(el: HTMLElement): HTMLElement | null {
  const doc = el.ownerDocument ?? document;
  const ctrlId =
    el.getAttribute('aria-controls') ?? el.getAttribute('aria-owns');
  if (ctrlId) {
    for (const id of ctrlId.split(/\s+/)) {
      const target = doc.getElementById(id);
      if (target) return target;
    }
  }

  // Search inside container or portal at end of body
  const container = el.closest(
    '.ant-select, [class*="-container"], [class*="select"], .choices',
  );
  const localMenu = container?.querySelector<HTMLElement>(
    '[role="listbox"], [class*="-menu"], .ant-select-dropdown, .choices__list--dropdown',
  );
  if (localMenu) return localMenu;

  const portalListboxes = Array.from(
    doc.body.querySelectorAll<HTMLElement>(
      '[role="listbox"], .ant-select-dropdown:not(.ant-select-dropdown-hidden), .MuiAutocomplete-popper, .MuiMenu-paper, [class*="-menu"]',
    ),
  );
  // Return the last visible portal listbox (most recently opened)
  for (let i = portalListboxes.length - 1; i >= 0; i--) {
    const lb = portalListboxes[i];
    if (!lb) continue;
    const style = (doc.defaultView ?? window).getComputedStyle(lb);
    if (style.display !== 'none' && style.visibility !== 'hidden') {
      return lb;
    }
  }
  return null;
}

function collectListboxOptions(listbox: HTMLElement): FieldOption[] {
  const optEls = Array.from(
    listbox.querySelectorAll<HTMLElement>(
      '[role="option"], [class*="-option"], .ant-select-item-option, .choices__item--choice, .select2-results__option',
    ),
  );
  return optEls
    .filter((o) => o.getAttribute('aria-disabled') !== 'true')
    .map((o) => {
      const text = (o.textContent ?? '').replace(/\s+/g, ' ').trim();
      return {
        value: o.getAttribute('data-value') ?? text,
        label: text,
        element: o,
      };
    })
    .filter((o) => o.label.length > 0);
}

async function waitForOptions(
  el: HTMLElement,
  timeoutMs = 1500,
): Promise<{ listbox: HTMLElement | null; options: FieldOption[] }> {
  const start = Date.now();
  while (Date.now() - start <= timeoutMs) {
    const lb = findControlledListbox(el);
    if (lb) {
      const opts = collectListboxOptions(lb);
      if (opts.length > 0) {
        return { listbox: lb, options: opts };
      }
    }
    await sleep(60);
  }
  return { listbox: findControlledListbox(el), options: [] };
}

function findSearchInput(el: HTMLElement): HTMLInputElement | null {
  if (el.tagName.toLowerCase() === 'input') return el as HTMLInputElement;
  return el.querySelector<HTMLInputElement>('input[type="text"], input[role="combobox"], input:not([type="hidden"])');
}

function readDisplayedValue(el: HTMLElement): string {
  const singleVal = el.querySelector<HTMLElement>(
    '[class*="-singleValue"], .ant-select-selection-item, .MuiSelect-select, .select2-selection__rendered',
  );
  if (singleVal) {
    const txt = (singleVal.textContent ?? '').replace(/\s+/g, ' ').trim();
    return PLACEHOLDER_RE.test(txt) ? '' : txt;
  }
  if (el.tagName.toLowerCase() === 'input') {
    return (el as HTMLInputElement).value.trim();
  }
  const btnText = (el.textContent ?? '').replace(/\s+/g, ' ').trim();
  return PLACEHOLDER_RE.test(btnText) ? '' : btnText;
}

/**
 * Adapter 1: Pill / Button Group (Yes/No toggles, Ashby-style pill buttons)
 */
const pillGroupAdapter: CustomControlAdapter = {
  id: 'pill-group',
  detect(el: HTMLElement): boolean {
    const role = el.getAttribute('role');
    if (role !== 'radiogroup' && role !== 'group') return false;
    const btns = el.querySelectorAll('button, [role="radio"]');
    return btns.length >= 2 && !el.querySelector('input[type="radio"]');
  },
  getCurrentValue(el: HTMLElement): string {
    const active = el.querySelector<HTMLElement>(
      '[aria-checked="true"], [aria-pressed="true"], .selected, .active',
    );
    return active ? (active.textContent ?? '').trim() : '';
  },
  async fill(el, desiredText, ctx): Promise<CustomFillResult> {
    const buttons = Array.from(
      el.querySelectorAll<HTMLElement>('button, [role="radio"]'),
    );
    const options: FieldOption[] = buttons.map((b) => ({
      value: (b.textContent ?? '').trim(),
      label: (b.textContent ?? '').trim(),
      element: b,
    }));
    const matched = matchOption(desiredText, options);
    if (!matched?.element || !el.contains(matched.element)) {
      return {
        status: 'unmatched',
        reason: `Custom pill group: no option matching "${desiredText}"`,
      };
    }
    if (!dispatchPointerClick(matched.element)) {
      return {
        status: 'unmatched',
        reason: 'Blocked click: button looked submit-like',
      };
    }
    return {
      status: ctx.isLowConfidence ? 'low_confidence' : 'filled',
      chosenText: matched.label,
      reason: `Selected pill option "${matched.label}"`,
    };
  },
};

/**
 * Adapter 2: React-Select / ARIA Combobox / Ant / MUI / Headless UI / Radix
 */
const comboboxListboxAdapter: CustomControlAdapter = {
  id: 'combobox-listbox',
  detect(el: HTMLElement): boolean {
    const role = el.getAttribute('role');
    const hasPopup = el.getAttribute('aria-haspopup');
    const cls = el.className?.toString() ?? '';
    return (
      role === 'combobox' ||
      hasPopup === 'listbox' ||
      /\bant-select\b/.test(cls) ||
      /\bselect2-selection\b/.test(cls) ||
      /\bchoices\b/.test(cls) ||
      /css-[a-z0-9]+-control|\bselect__control\b/i.test(cls)
    );
  },
  getCurrentValue(el: HTMLElement): string {
    return readDisplayedValue(el);
  },
  async fill(el, desiredText, ctx): Promise<CustomFillResult> {
    // Multi-select / tag input for skills
    if (
      ctx.profileKey === 'skills' &&
      ctx.skillsList &&
      ctx.skillsList.length > 0 &&
      (el.getAttribute('aria-multiselectable') === 'true' ||
        el.querySelector('[class*="-multiValue"], .ant-select-multiple') !== null)
    ) {
      const searchInput = findSearchInput(el);
      if (searchInput) {
        const added: string[] = [];
        for (const skill of ctx.skillsList.slice(0, 10)) {
          await simulateTyping(searchInput, skill, 1);
          await sleep(100);
          const { listbox, options } = await waitForOptions(el, 400);
          const matched = matchOption(skill, options);
          if (matched?.element && listbox?.contains(matched.element)) {
            dispatchPointerClick(matched.element);
            added.push(matched.label);
          } else {
            dispatchKey(searchInput, 'Enter');
            added.push(skill);
          }
        }
        closePopupWithEscape(searchInput);
        if (added.length > 0) {
          return {
            status: 'low_confidence',
            chosenText: added.join(', '),
            reason: `Added ${added.length} skills (review recommended)`,
          };
        }
      }
    }

    // 1. Open control
    const opener =
      el.querySelector<HTMLElement>('.ant-select-selector, [class*="-control"]') ??
      el;
    if (!dispatchPointerClick(opener)) {
      return {
        status: 'unmatched',
        reason: 'Blocked click: control looked submit-like',
      };
    }

    // If searchable, type desiredText to filter async/searchable options
    const searchInput = findSearchInput(el);
    if (searchInput && el.getAttribute('aria-autocomplete') !== 'none') {
      await simulateTyping(searchInput, desiredText, 2);
    } else {
      dispatchKey(opener, 'ArrowDown');
    }

    // 2. Wait up to 1500ms for listbox options
    let { listbox, options } = await waitForOptions(el, 1500);

    // Retry opening with ArrowDown if popup did not appear yet
    if (!listbox || options.length === 0) {
      dispatchKey(opener, 'ArrowDown');
      const retry = await waitForOptions(el, 500);
      listbox = retry.listbox;
      options = retry.options;
    }

    if (!listbox || options.length === 0) {
      closePopupWithEscape(opener);
      return {
        status: 'unsupported',
        reason: `custom control: please select manually (desired: ${desiredText})`,
      };
    }

    const matched = matchOption(desiredText, options);
    if (!matched?.element || !listbox.contains(matched.element)) {
      closePopupWithEscape(opener);
      return {
        status: 'unsupported',
        reason: `custom control: please select manually (desired: ${desiredText})`,
      };
    }

    // 3. Click matched option (guarded by isSubmitLike + listbox containment)
    if (!dispatchPointerClick(matched.element)) {
      closePopupWithEscape(opener);
      return {
        status: 'unsupported',
        reason: `custom control: please select manually (desired: ${desiredText})`,
      };
    }

    await sleep(60);

    // 4. Verify selected value; if mismatch, retry once via ArrowDown + Enter
    const displayed = readDisplayedValue(el);
    if (
      displayed &&
      normalizeLabel(displayed) !== normalizeLabel(matched.label) &&
      !normalizeLabel(displayed).includes(normalizeLabel(matched.label))
    ) {
      dispatchKey(opener, 'ArrowDown');
      dispatchKey(opener, 'Enter');
      await sleep(60);
    }

    const finalVal = readDisplayedValue(el);
    if (
      finalVal &&
      (normalizeLabel(finalVal).includes(normalizeLabel(matched.label)) ||
        normalizeLabel(matched.label).includes(normalizeLabel(finalVal)))
    ) {
      return {
        status: ctx.isLowConfidence ? 'low_confidence' : 'filled',
        chosenText: finalVal,
        reason: `Selected "${finalVal}" via ${comboboxListboxAdapter.id}`,
      };
    }

    // Even if readback is empty on custom widgets that don't expose text, if popup closed cleanly treat as low_confidence
    const stillOpen = findControlledListbox(el);
    if (!stillOpen) {
      return {
        status: ctx.isLowConfidence ? 'low_confidence' : 'filled',
        chosenText: matched.label,
        reason: `Selected "${matched.label}"`,
      };
    }

    closePopupWithEscape(opener);
    return {
      status: 'unsupported',
      reason: `custom control: please select manually (desired: ${desiredText})`,
    };
  },
};

export const CUSTOM_CONTROL_ADAPTERS: CustomControlAdapter[] = [
  pillGroupAdapter,
  comboboxListboxAdapter,
];

export function detectCustomControl(el: HTMLElement): CustomControlAdapter | null {
  for (const adapter of CUSTOM_CONTROL_ADAPTERS) {
    if (adapter.detect(el)) return adapter;
  }
  return null;
}

export async function fillCustomControl(
  el: HTMLElement,
  desiredText: string,
  context: CustomFillContext,
): Promise<CustomFillResult> {
  const adapter = detectCustomControl(el);
  if (!adapter) {
    return {
      status: 'unsupported',
      reason: `custom control: please select manually (desired: ${desiredText})`,
    };
  }
  return adapter.fill(el, desiredText, context);
}
