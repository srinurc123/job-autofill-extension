import type { StoredResume } from '../storage/resume';

/**
 * Attaches a stored resume Blob to an <input type="file"> using DataTransfer.
 * Dispatches input + change events so reactive frameworks pick up the file.
 */
export function attachResumeToFileInput(
  input: HTMLInputElement,
  resume: StoredResume,
): boolean {
  try {
    const file = new File([resume.blob], resume.meta.name, {
      type: resume.meta.type || 'application/pdf',
      lastModified: Date.now(),
    });
    const dt = new DataTransfer();
    dt.items.add(file);
    input.files = dt.files;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
    return Boolean(input.files && input.files.length > 0);
  } catch {
    return false;
  }
}
