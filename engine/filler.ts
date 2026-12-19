import type { Profile, SavedAnswer, Settings } from '../schemas/profile';
import type { StoredResume } from '../storage/resume';
import { classifyField } from './classifier';
import { detectDateFormat, formatDateForField } from './dateFormat';
import { attachResumeToFileInput } from './fileUpload';
import { matchOption } from './selectMatcher';
import type { FieldDescriptor, FieldResult, ProfileKey } from './types';

const MARKETING_RE = /\b(marketing|newsletter|promotional|updates|offers|subscribe)\b/i;

export function formatPhoneNumber(
  phone: string,
  countryCode: string,
  hints: { placeholder?: string; maxLength?: number; label?: string } = {},
): string {
  const digits = phone.replace(/[^\d]/g, '');
  if (!digits) return '';

  const cc = countryCode.trim();
  const ccDigits = cc.replace(/[^\d]/g, '');
  const placeholder = hints.placeholder ?? '';
  const label = hints.label ?? '';

  // If maxLength is tight (e.g. 10), return local digits without country code
  if (hints.maxLength && hints.maxLength > 0 && hints.maxLength <= 10) {
    return digits.slice(-10);
  }

  // If placeholder/label explicitly asks for country code or starts with +
  if (
    placeholder.includes('+') ||
    /\bwith country code\b/i.test(label)
  ) {
    if (cc && !phone.trim().startsWith('+')) {
      const normalizedCc = cc.startsWith('+') ? cc : `+${ccDigits}`;
      return `${normalizedCc} ${digits}`;
    }
  }

  return phone.trim();
}

function normalizeUrl(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function resolveProfileValue(
  key: ProfileKey,
  profile: Profile,
  savedAnswerText?: string,
): string {
  if (key === 'savedAnswer') {
    return savedAnswerText ?? '';
  }

  const firstExp = profile.experience?.[0];
  const firstEdu = profile.education?.[0];
  const firstProj = profile.projects?.[0];

  switch (key) {
    case 'personal.firstName':
      return profile.personal.firstName;
    case 'personal.lastName':
      return profile.personal.lastName;
    case 'personal.fullName':
      return (
        profile.personal.fullName.trim() ||
        [profile.personal.firstName.trim(), profile.personal.lastName.trim()]
          .filter(Boolean)
          .join(' ')
      );
    case 'personal.email':
      return profile.personal.email;
    case 'personal.phone':
      return profile.personal.phone;
    case 'personal.phoneCountryCode':
      return profile.personal.phoneCountryCode;
    case 'personal.addressLine1':
      return profile.personal.addressLine1;
    case 'personal.addressLine2':
      return profile.personal.addressLine2;
    case 'personal.city':
      return profile.personal.city;
    case 'personal.state':
      return profile.personal.state;
    case 'personal.country':
      return profile.personal.country;
    case 'personal.postalCode':
      return profile.personal.postalCode;
    case 'personal.dateOfBirth':
      return profile.personal.dateOfBirth;
    case 'links.linkedin':
      return profile.links.linkedin;
    case 'links.github':
      return profile.links.github;
    case 'links.portfolio':
      return profile.links.portfolio;
    case 'links.website':
      return profile.links.website || profile.links.portfolio;
    case 'links.twitter':
      return profile.links.twitter;
    case 'links.other':
      return profile.links.other;
    case 'summary':
      return profile.summary;
    case 'coverLetter':
      return profile.coverLetter;
    case 'experience.company':
      return firstExp?.company ?? '';
    case 'experience.title':
      return firstExp?.title ?? '';
    case 'experience.location':
      return firstExp?.location ?? '';
    case 'experience.startDate':
      return firstExp?.startDate ?? '';
    case 'experience.endDate':
      return firstExp?.current ? '' : (firstExp?.endDate ?? '');
    case 'experience.description':
      return firstExp?.description ?? '';
    case 'education.school':
      return firstEdu?.school ?? '';
    case 'education.degree':
      return firstEdu?.degree ?? '';
    case 'education.fieldOfStudy':
      return firstEdu?.fieldOfStudy ?? '';
    case 'education.startDate':
      return firstEdu?.startDate ?? '';
    case 'education.endDate':
      return firstEdu?.endDate ?? '';
    case 'education.grade':
      return firstEdu?.grade ?? '';
    case 'projects.name':
      return firstProj?.name ?? '';
    case 'projects.role':
      return firstProj?.role ?? '';
    case 'projects.techStack':
      return firstProj?.techStack ?? '';
    case 'projects.url':
      return firstProj?.url ?? '';
    case 'projects.description':
      return firstProj?.description ?? '';
    case 'skills':
      return profile.skills.join(', ');
    case 'languages':
      return profile.languages.join(', ');
    case 'preferences.currentSalary':
      return profile.preferences.currentSalary;
    case 'preferences.expectedSalary':
      return profile.preferences.expectedSalary;
    case 'preferences.currency':
      return profile.preferences.currency;
    case 'preferences.noticePeriod':
      return profile.preferences.noticePeriod;
    case 'preferences.totalYearsExperience':
      return profile.preferences.totalYearsExperience;
    case 'preferences.relevantYearsExperience':
      return profile.preferences.relevantYearsExperience;
    case 'preferences.workAuthorization':
      return profile.preferences.workAuthorization;
    case 'preferences.requiresSponsorship':
      return profile.preferences.requiresSponsorship ? 'Yes' : 'No';
    case 'preferences.willingToRelocate':
      return profile.preferences.willingToRelocate ? 'Yes' : 'No';
    case 'preferences.preferredWorkMode':
      return profile.preferences.preferredWorkMode;
    case 'preferences.earliestStartDate':
      return profile.preferences.earliestStartDate;
    case 'preferences.howDidYouHear':
      return profile.preferences.howDidYouHear;
    case 'demographic.gender':
      return profile.demographic.gender;
    case 'demographic.ethnicity':
      return profile.demographic.ethnicity;
    case 'demographic.veteranStatus':
      return profile.demographic.veteranStatus;
    case 'demographic.disabilityStatus':
      return profile.demographic.disabilityStatus;
    case 'consent.agreeToTerms':
      return profile.consent.agreeToTerms ? 'true' : '';
    case 'consent.agreeToPrivacy':
      return profile.consent.agreeToPrivacy ? 'true' : '';
    case 'resume':
      return '';
  }
}

/**
 * Sets an input/textarea value using the native prototype setter so React/Vue/Angular
 * controlled components detect the change, then dispatches focus/input/change/blur.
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

function setNativeSelectValue(el: HTMLSelectElement, value: string): void {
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

function setNativeCheckboxOrRadio(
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

export interface FillContext {
  profile: Profile;
  settings: Settings;
  savedAnswers: SavedAnswer[];
  resume: StoredResume | null;
  manuallyEdited: Set<HTMLElement>;
}

export function fillScannedFields(
  fields: FieldDescriptor[],
  ctx: FillContext,
): FieldResult[] {
  const results: FieldResult[] = [];

  for (const field of fields) {
    try {
      // Custom controls (React-Select, MUI, etc.) are not filled in v1
      if (field.kind === 'custom') {
        results.push({
          fieldId: field.id,
          label: field.label || 'Custom control',
          normalizedLabel: field.normalizedLabel,
          kind: field.kind,
          status: 'unsupported',
          confidence: 0,
          key: null,
          reason: 'Custom control: please select manually',
          required: field.required,
          hasValidationError: field.hasValidationError,
          element: field.element,
        });
        continue;
      }

      // Never overwrite user-edited fields
      const isManuallyEdited =
        ctx.manuallyEdited.has(field.element) ||
        (field.groupElements?.some((g) => ctx.manuallyEdited.has(g)) ?? false);

      if (isManuallyEdited) {
        results.push({
          fieldId: field.id,
          label: field.label,
          normalizedLabel: field.normalizedLabel,
          kind: field.kind,
          status: 'skipped_existing',
          confidence: 1,
          key: null,
          reason: 'Skipped: manually edited by you',
          required: field.required,
          hasValidationError: field.hasValidationError,
          element: field.element,
        });
        continue;
      }

      const classification = classifyField(
        {
          label: field.label,
          normalizedLabel: field.normalizedLabel,
          sectionHeading: field.sectionHeading,
          placeholder: field.placeholder,
          name: field.name,
          domId: field.domId,
          autocomplete: field.autocomplete,
          kind: field.kind,
        },
        ctx.savedAnswers,
      );

      if (classification.blocked || !classification.key) {
        results.push({
          fieldId: field.id,
          label: field.label,
          normalizedLabel: field.normalizedLabel,
          kind: field.kind,
          status: 'unmatched',
          confidence: classification.confidence,
          key: null,
          reason: classification.reason,
          required: field.required,
          hasValidationError: field.hasValidationError,
          element: field.element,
        });
        continue;
      }

      // Skip existing values unless overwriteExisting is true
      if (field.currentValue.trim() !== '' && !ctx.settings.overwriteExisting) {
        results.push({
          fieldId: field.id,
          label: field.label,
          normalizedLabel: field.normalizedLabel,
          kind: field.kind,
          status: 'skipped_existing',
          confidence: classification.confidence,
          key: classification.key,
          reason: 'Skipped: field already has a value',
          required: field.required,
          hasValidationError: field.hasValidationError,
          element: field.element,
        });
        continue;
      }

      // File upload (resume)
      if (field.kind === 'file') {
        if (classification.key !== 'resume' || !ctx.resume) {
          results.push({
            fieldId: field.id,
            label: field.label,
            normalizedLabel: field.normalizedLabel,
            kind: field.kind,
            status: 'unmatched',
            confidence: classification.confidence,
            key: classification.key,
            reason: ctx.resume
              ? 'File input is not a resume field'
              : 'No resume uploaded in Options — upload manually',
            required: field.required,
            hasValidationError: field.hasValidationError,
            element: field.element,
          });
          continue;
        }
        const ok = attachResumeToFileInput(
          field.element as HTMLInputElement,
          ctx.resume,
        );
        results.push({
          fieldId: field.id,
          label: field.label,
          normalizedLabel: field.normalizedLabel,
          kind: field.kind,
          status: ok ? 'filled' : 'unmatched',
          confidence: classification.confidence,
          key: 'resume',
          reason: ok
            ? `Attached resume "${ctx.resume.meta.name}"`
            : 'Site rejected programmatic file attach — upload manually',
          required: field.required,
          hasValidationError: field.hasValidationError,
          element: field.element,
        });
        continue;
      }

      const rawValue = resolveProfileValue(
        classification.key,
        ctx.profile,
        classification.savedAnswerText,
      );

      // Checkbox handling
      if (field.kind === 'checkbox') {
        if (MARKETING_RE.test(field.label)) {
          results.push({
            fieldId: field.id,
            label: field.label,
            normalizedLabel: field.normalizedLabel,
            kind: field.kind,
            status: 'unmatched',
            confidence: 0,
            key: null,
            reason: 'Skipped marketing/newsletter checkbox',
            required: field.required,
            hasValidationError: field.hasValidationError,
            element: field.element,
          });
          continue;
        }

        const shouldCheck =
          rawValue.toLowerCase() === 'true' ||
          rawValue.toLowerCase() === 'yes' ||
          (classification.key === 'preferences.workAuthorization' &&
            /^(yes|true|authorized)/i.test(rawValue));

        if (!shouldCheck) {
          results.push({
            fieldId: field.id,
            label: field.label,
            normalizedLabel: field.normalizedLabel,
            kind: field.kind,
            status: 'unmatched',
            confidence: classification.confidence,
            key: classification.key,
            reason: 'Checkbox left unchecked per profile/consent settings',
            required: field.required,
            hasValidationError: field.hasValidationError,
            element: field.element,
          });
          continue;
        }

        setNativeCheckboxOrRadio(field.element as HTMLInputElement, true);
        results.push({
          fieldId: field.id,
          label: field.label,
          normalizedLabel: field.normalizedLabel,
          kind: field.kind,
          status:
            classification.confidence < ctx.settings.confidenceThresholds.high
              ? 'low_confidence'
              : 'filled',
          confidence: classification.confidence,
          key: classification.key,
          reason: classification.reason,
          required: field.required,
          hasValidationError: field.hasValidationError,
          element: field.element,
        });
        continue;
      }

      if (!rawValue.trim()) {
        results.push({
          fieldId: field.id,
          label: field.label,
          normalizedLabel: field.normalizedLabel,
          kind: field.kind,
          status: 'unmatched',
          confidence: classification.confidence,
          key: classification.key,
          reason: `Matched ${classification.key}, but your profile value is empty`,
          required: field.required,
          hasValidationError: field.hasValidationError,
          element: field.element,
        });
        continue;
      }

      // Select handling
      if (field.kind === 'select') {
        const matched = matchOption(rawValue, field.options);
        if (!matched) {
          results.push({
            fieldId: field.id,
            label: field.label,
            normalizedLabel: field.normalizedLabel,
            kind: field.kind,
            status: 'unmatched',
            confidence: classification.confidence,
            key: classification.key,
            reason: `No matching option in <select> for "${classification.key}"`,
            required: field.required,
            hasValidationError: field.hasValidationError,
            element: field.element,
          });
          continue;
        }
        setNativeSelectValue(field.element as HTMLSelectElement, matched.value);
        results.push({
          fieldId: field.id,
          label: field.label,
          normalizedLabel: field.normalizedLabel,
          kind: field.kind,
          status:
            classification.confidence < ctx.settings.confidenceThresholds.high
              ? 'low_confidence'
              : 'filled',
          confidence: classification.confidence,
          key: classification.key,
          reason: `${classification.reason} (option: "${matched.label}")`,
          required: field.required,
          hasValidationError: field.hasValidationError,
          element: field.element,
        });
        continue;
      }

      // Radio group handling
      if (field.kind === 'radio') {
        const matched = matchOption(rawValue, field.options);
        if (!matched || !matched.element) {
          results.push({
            fieldId: field.id,
            label: field.label,
            normalizedLabel: field.normalizedLabel,
            kind: field.kind,
            status: 'unmatched',
            confidence: classification.confidence,
            key: classification.key,
            reason: `Could not match radio option for "${classification.key}"`,
            required: field.required,
            hasValidationError: field.hasValidationError,
            element: field.element,
          });
          continue;
        }
        setNativeCheckboxOrRadio(matched.element as HTMLInputElement, true);
        results.push({
          fieldId: field.id,
          label: field.label,
          normalizedLabel: field.normalizedLabel,
          kind: field.kind,
          status:
            classification.confidence < ctx.settings.confidenceThresholds.high
              ? 'low_confidence'
              : 'filled',
          confidence: classification.confidence,
          key: classification.key,
          reason: `${classification.reason} (selected: "${matched.label}")`,
          required: field.required,
          hasValidationError: field.hasValidationError,
          element: field.element,
        });
        continue;
      }

      // Text-like / textarea / date / url / tel / number formatting
      let formatted = rawValue;
      const inputEl = field.element as HTMLInputElement | HTMLTextAreaElement;

      if (classification.key === 'personal.phone') {
        formatted = formatPhoneNumber(
          rawValue,
          ctx.profile.personal.phoneCountryCode,
          {
            placeholder: field.placeholder,
            maxLength: (inputEl as HTMLInputElement).maxLength,
            label: field.label,
          },
        );
      } else if (
        field.kind === 'url' ||
        classification.key.startsWith('links.')
      ) {
        formatted = normalizeUrl(rawValue);
      } else if (
        field.kind === 'date' ||
        field.kind === 'month' ||
        classification.key.endsWith('Date') ||
        classification.key === 'personal.dateOfBirth'
      ) {
        const fmt = detectDateFormat({
          inputType: field.kind,
          placeholder: field.placeholder,
          pattern: (inputEl as HTMLInputElement).pattern,
          label: field.label,
        });
        formatted = formatDateForField(rawValue, fmt);
      } else if (field.kind === 'number') {
        const num = rawValue.replace(/[^\d.]/g, '');
        if (num) formatted = num;
      }

      setNativeInputValue(inputEl, formatted);
      const isLow =
        classification.confidence < ctx.settings.confidenceThresholds.high;

      results.push({
        fieldId: field.id,
        label: field.label,
        normalizedLabel: field.normalizedLabel,
        kind: field.kind,
        status: isLow ? 'low_confidence' : 'filled',
        confidence: classification.confidence,
        key: classification.key,
        reason: classification.reason,
        required: field.required,
        hasValidationError: field.hasValidationError,
        element: field.element,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      results.push({
        fieldId: field.id,
        label: field.label,
        normalizedLabel: field.normalizedLabel,
        kind: field.kind,
        status: 'unmatched',
        confidence: 0,
        key: null,
        reason: `Error while filling field: ${msg}`,
        required: field.required,
        hasValidationError: field.hasValidationError,
        element: field.element,
      });
    }
  }

  return results;
}
