/**
 * Cross-realm safe native DOM setters so React/Vue/Angular controlled components
 * and same-origin iframes both register programmatic value changes.
 */
export function setNativeInputValue(
  el: HTMLInputElement | HTMLTextAreaElement,
  value: string,
): void {
  const win = el.ownerDocument?.defaultView ?? window;
  const isTextArea = el.tagName.toLowerCase() === 'textarea';
  const proto = isTextArea
    ? win.HTMLTextAreaElement.prototype
    : win.HTMLInputElement.prototype;
  const descriptor = Object.getOwnPropertyDescriptor(proto, 'value');
  el.dispatchEvent(new FocusEvent('focus', { bubbles: true }));
  try {
    if (descriptor?.set) {
      descriptor.set.call(el, value);
    } else {
      el.value = value;
    }
  } catch {
    el.value = value;
  }
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
  el.dispatchEvent(new FocusEvent('blur', { bubbles: true }));
}

export function setNativeSelectValue(el: HTMLSelectElement, value: string): void {
  const win = el.ownerDocument?.defaultView ?? window;
  const descriptor = Object.getOwnPropertyDescriptor(
    win.HTMLSelectElement.prototype,
    'value',
  );
  el.dispatchEvent(new FocusEvent('focus', { bubbles: true }));
  try {
    if (descriptor?.set) {
      descriptor.set.call(el, value);
    } else {
      el.value = value;
    }
  } catch {
    el.value = value;
  }
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
  el.dispatchEvent(new FocusEvent('blur', { bubbles: true }));
}

export function setNativeCheckboxOrRadio(
  el: HTMLInputElement,
  checked: boolean,
): void {
  const win = el.ownerDocument?.defaultView ?? window;
  const descriptor = Object.getOwnPropertyDescriptor(
    win.HTMLInputElement.prototype,
    'checked',
  );
  el.dispatchEvent(new FocusEvent('focus', { bubbles: true }));
  try {
    if (descriptor?.set) {
      descriptor.set.call(el, checked);
    } else {
      el.checked = checked;
    }
  } catch {
    el.checked = checked;
  }
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
  el.dispatchEvent(new FocusEvent('blur', { bubbles: true }));
}
