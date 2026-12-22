import { detectCustomControl } from './customControls';
import {
  findSectionHeading,
  normalizeLabel,
  resolveFieldLabel,
} from './labelResolver';
import type { FieldDescriptor, FieldKind, FieldOption } from './types';

const IGNORED_INPUT_TYPES = new Set([
  'hidden',
  'password',
  'submit',
  'button',
  'reset',
  'image',
]);

const HONEYPOT_NAME_REGEX =
  /(honeypot|_hp\b|hp_|bot_field|trap_field|website_url_hp|confirm_email_hp)/i;

export function isHoneypotElement(el: HTMLElement): boolean {
  const name = el.getAttribute('name') ?? '';
  const id = el.getAttribute('id') ?? '';
  if (HONEYPOT_NAME_REGEX.test(name) || HONEYPOT_NAME_REGEX.test(id)) {
    return true;
  }

  const style = window.getComputedStyle(el);
  if (style.opacity === '0' && el.getAttribute('tabindex') === '-1') {
    return true;
  }

  const rect = el.getBoundingClientRect();
  if (
    rect.width <= 1 &&
    rect.height <= 1 &&
    (style.overflow === 'hidden' || el.getAttribute('tabindex') === '-1')
  ) {
    return true;
  }

  // Off-screen positioning
  if (rect.right < -100 || rect.left < -1000 || rect.top < -1000) {
    return true;
  }

  return false;
}

export function isElementVisible(el: HTMLElement): boolean {
  if (el.closest('[aria-hidden="true"]')) return false;
  if (el.hasAttribute('hidden')) return false;

  const style = window.getComputedStyle(el);
  if (style.display === 'none' || style.visibility === 'hidden') return false;

  const rect = el.getBoundingClientRect();
  const hasLayoutEngine =
    (el.ownerDocument?.documentElement?.getBoundingClientRect().width ?? 0) > 0;
  if (hasLayoutEngine && rect.width === 0 && rect.height === 0) return false;

  // Check ancestor display:none
  let parent = el.parentElement;
  while (parent) {
    const pStyle = window.getComputedStyle(parent);
    if (pStyle.display === 'none' || pStyle.visibility === 'hidden') {
      return false;
    }
    parent = parent.parentElement;
  }
  return true;
}

function isInteractiveControl(el: HTMLElement): boolean {
  if (el.hasAttribute('disabled') || el.hasAttribute('readonly')) return false;
  if (el.getAttribute('aria-disabled') === 'true') return false;
  if (el.getAttribute('aria-readonly') === 'true') return false;
  return true;
}

function hasValidationError(el: HTMLElement): boolean {
  if (el.getAttribute('aria-invalid') === 'true') return true;
  const cls = el.className?.toString() ?? '';
  if (/\b(error|invalid|is-invalid|has-error)\b/i.test(cls)) return true;
  const parent = el.parentElement;
  if (parent) {
    const alert = parent.querySelector('[role="alert"], .error-message, .field-error');
    if (alert && (alert.textContent ?? '').trim().length > 0) return true;
  }
  return false;
}

function getFieldKind(el: HTMLElement): FieldKind {
  const tag = el.tagName.toLowerCase();
  if (tag === 'textarea') return 'textarea';
  if (tag === 'select') return 'select';
  if (tag === 'input') {
    const type = ((el as HTMLInputElement).type || 'text').toLowerCase();
    switch (type) {
      case 'email':
      case 'tel':
      case 'url':
      case 'number':
      case 'date':
      case 'month':
      case 'checkbox':
      case 'radio':
      case 'file':
        return type;
      default:
        return 'text';
    }
  }
  const role = el.getAttribute('role');
  if (role === 'combobox') return 'custom-combobox';
  if (
    role === 'listbox' ||
    role === 'radiogroup' ||
    role === 'group' ||
    el.getAttribute('aria-haspopup') === 'listbox' ||
    detectCustomControl(el) !== null
  ) {
    return 'custom-select';
  }
  return 'custom';
}

function collectRoots(
  root: Document | ShadowRoot,
  visited = new Set<Node>(),
): Array<Document | ShadowRoot> {
  if (visited.has(root)) return [];
  visited.add(root);
  const roots: Array<Document | ShadowRoot> = [root];

  const allEls = root.querySelectorAll('*');
  for (const el of allEls) {
    if (el.id === 'job-autofill-panel-host') continue;
    if (el.shadowRoot) {
      roots.push(...collectRoots(el.shadowRoot, visited));
    }
    if (el.tagName.toLowerCase() === 'iframe') {
      try {
        const iframeDoc = (el as HTMLIFrameElement).contentDocument;
        if (iframeDoc) {
          roots.push(...collectRoots(iframeDoc, visited));
        }
      } catch {
        // Cross-origin iframe: handled by allFrames content script
      }
    }
  }
  return roots;
}

export function scanFormFields(
  rootDoc: Document = document,
): FieldDescriptor[] {
  const roots = collectRoots(rootDoc);
  const descriptors: FieldDescriptor[] = [];
  const handledRadios = new Set<HTMLInputElement>();
  let seq = 0;

  for (const root of roots) {
    const elements = root.querySelectorAll<HTMLElement>(
      'input, textarea, select, [role="combobox"], [role="listbox"], [role="radiogroup"], [aria-haspopup="listbox"], .ant-select, .select2-selection, .choices',
    );
    const handledCustomContainers = new Set<HTMLElement>();

    for (const el of elements) {
      if (el.closest('#job-autofill-panel-host')) continue;

      const tag = el.tagName.toLowerCase();
      if (tag === 'input') {
        const inputEl = el as HTMLInputElement;
        const type = (inputEl.type || 'text').toLowerCase();
        if (IGNORED_INPUT_TYPES.has(type)) continue;

        if (type === 'radio') {
          if (handledRadios.has(inputEl)) continue;
          if (!isInteractiveControl(inputEl) || !isElementVisible(inputEl) || isHoneypotElement(inputEl)) {
            continue;
          }

          const name = inputEl.name;
          let groupInputs: HTMLInputElement[] = [inputEl];
          if (name) {
            const escName =
              typeof CSS !== 'undefined' && typeof CSS.escape === 'function'
                ? CSS.escape(name)
                : name.replace(/([^\w-])/g, '\\$1');
            groupInputs = Array.from(
              root.querySelectorAll<HTMLInputElement>(
                `input[type="radio"][name="${escName}"]`,
              ),
            ).filter((r) => isInteractiveControl(r) && isElementVisible(r));
          } else {
            const rg = inputEl.closest('[role="radiogroup"], fieldset');
            if (rg) {
              groupInputs = Array.from(
                rg.querySelectorAll<HTMLInputElement>('input[type="radio"]'),
              ).filter((r) => isInteractiveControl(r) && isElementVisible(r));
            }
          }

          groupInputs.forEach((r) => handledRadios.add(r));

          const options: FieldOption[] = groupInputs.map((r) => ({
            value: r.value,
            label: resolveFieldLabel(r, root) || r.value,
            element: r,
          }));
          const checked = groupInputs.find((r) => r.checked);
          const groupLabel =
            inputEl.closest('fieldset')?.querySelector(':scope > legend')?.textContent?.trim() ||
            inputEl.closest('[role="radiogroup"]')?.getAttribute('aria-label') ||
            resolveFieldLabel(inputEl, root);

          descriptors.push({
            id: `jf-${++seq}`,
            element: inputEl,
            groupElements: groupInputs,
            kind: 'radio',
            label: groupLabel,
            normalizedLabel: normalizeLabel(groupLabel),
            sectionHeading: findSectionHeading(inputEl),
            placeholder: '',
            name,
            domId: inputEl.id,
            autocomplete: inputEl.getAttribute('autocomplete') ?? '',
            required: groupInputs.some((r) => r.required || r.getAttribute('aria-required') === 'true'),
            hasValidationError: groupInputs.some((r) => hasValidationError(r)),
            options,
            currentValue: checked?.value ?? '',
            groupId: name || `rg-${seq}`,
          });
          continue;
        }
      }

      if (!isInteractiveControl(el) || !isElementVisible(el) || isHoneypotElement(el)) {
        continue;
      }

      // Skip custom role="radiogroup" if it contains native radio inputs (already scanned above)
      if (
        el.getAttribute('role') === 'radiogroup' &&
        el.querySelector('input[type="radio"]')
      ) {
        continue;
      }

      // Avoid double-scanning inner <input> inside an already-scanned custom control container (.ant-select, .choices, etc.)
      const customParent = el.closest<HTMLElement>('.ant-select, .choices, [class*="-container"]');
      if (customParent && customParent !== el && handledCustomContainers.has(customParent)) {
        continue;
      }
      if (
        el.classList.contains('ant-select') ||
        el.classList.contains('choices') ||
        el.getAttribute('role') === 'combobox' ||
        el.getAttribute('aria-haspopup') === 'listbox'
      ) {
        handledCustomContainers.add(el);
      }

      const kind = getFieldKind(el);
      const label = resolveFieldLabel(el, root);
      const options: FieldOption[] =
        tag === 'select'
          ? Array.from((el as HTMLSelectElement).options).map((opt) => ({
              value: opt.value,
              label: opt.textContent?.trim() ?? opt.value,
            }))
          : [];

      let currentValue = '';
      if (tag === 'input' && kind !== 'custom-combobox' && kind !== 'custom-select') {
        const inp = el as HTMLInputElement;
        currentValue =
          inp.type === 'checkbox' ? (inp.checked ? 'true' : '') : inp.value;
      } else if (tag === 'textarea') {
        currentValue = (el as HTMLTextAreaElement).value;
      } else if (tag === 'select') {
        const sel = el as HTMLSelectElement;
        const selectedOpt = sel.options[sel.selectedIndex];
        // Treat placeholder option (empty value) as unfilled
        currentValue = sel.value ? (selectedOpt?.textContent?.trim() ?? sel.value) : '';
      } else {
        const adapter = detectCustomControl(el);
        currentValue = adapter?.getCurrentValue?.(el) ?? '';
      }

      descriptors.push({
        id: `jf-${++seq}`,
        element: el,
        kind,
        label,
        normalizedLabel: normalizeLabel(label),
        sectionHeading: findSectionHeading(el),
        placeholder: el.getAttribute('placeholder') ?? '',
        name: el.getAttribute('name') ?? '',
        domId: el.id,
        autocomplete: el.getAttribute('autocomplete') ?? '',
        required:
          (el as HTMLInputElement).required === true ||
          el.getAttribute('aria-required') === 'true',
        hasValidationError: hasValidationError(el),
        options,
        currentValue,
      });
    }
  }

  return descriptors;
}
