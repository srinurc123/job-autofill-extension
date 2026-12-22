import type { Profile, SavedAnswer, Settings } from '../schemas/profile';
import type { StoredResume } from '../storage/resume';
import type { SiteAdapter } from './adapters/types';
import { classifyField } from './classifier';
import { fillCustomControl } from './customControls';
import {
  fillDateInput,
  detectSplitDatePart,
  fillSplitDatePart,
} from './dateFiller';
import { computeEarliestStartDate } from './dateFormat';
import {
  setNativeCheckboxOrRadio,
  setNativeInputValue,
  setNativeSelectValue,
} from './domSetters';
import type { JobContext } from './jobContext';
import { attachResumeToFileInput } from './fileUpload';
import { matchOption } from './selectMatcher';
import {
  matchAnswerTemplate,
  resolveTemplateBody,
  trimToMaxLength,
} from './templates';
import type { FieldDescriptor, FieldResult, ProfileKey } from './types';

export { setNativeInputValue };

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
    case 'experience.current':
      return firstExp?.current ? 'true' : '';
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
      return computeEarliestStartDate(
        profile.preferences.earliestStartDate,
        profile.preferences.noticePeriod,
      );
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
    case 'answerTemplate':
      return savedAnswerText ?? '';
  }
}

export interface FillContext {
  profile: Profile;
  settings: Settings;
  savedAnswers: SavedAnswer[];
  resume: StoredResume | null;
  manuallyEdited: Set<HTMLElement>;
  adapter?: SiteAdapter;
  jobContext?: JobContext;
}

export async function fillScannedFields(
  fields: FieldDescriptor[],
  ctx: FillContext,
): Promise<FieldResult[]> {
  const results: FieldResult[] = [];

  for (const field of fields) {
    try {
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

      let classification = classifyField(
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

      if (!classification.blocked && classification.key !== 'savedAnswer' && ctx.adapter?.overrideField) {
        const override = ctx.adapter.overrideField(field);
        if (override) {
          classification = {
            key: override.key,
            confidence: override.confidence,
            reason: override.reason,
          };
        }
      }

      if (classification.blocked) {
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

      // Smart Answer Template fallback for open-ended textareas / long text inputs
      const canUseTemplate =
        (field.kind === 'textarea' || field.kind === 'text') &&
        (!classification.key ||
          (classification.key === 'coverLetter' && !ctx.profile.coverLetter.trim()));

      if (canUseTemplate) {
        const tplMatch = matchAnswerTemplate(
          field.label,
          ctx.profile.answerTemplates ?? [],
        );
        if (tplMatch) {
          const resolved = resolveTemplateBody(
            tplMatch.template.body,
            ctx.profile,
            ctx.jobContext,
          );
          const inputEl = field.element as HTMLInputElement | HTMLTextAreaElement;
          const maxLen = inputEl.maxLength > 0 ? inputEl.maxLength : undefined;
          const { text: finalText, trimmed } = trimToMaxLength(resolved, maxLen);
          if (finalText) {
            setNativeInputValue(inputEl, finalText);
            results.push({
              fieldId: field.id,
              label: field.label,
              normalizedLabel: field.normalizedLabel,
              kind: field.kind,
              status: 'template_filled',
              confidence: tplMatch.confidence,
              key: 'answerTemplate',
              reason: trimmed
                ? `${tplMatch.reason} (trimmed to fit ${maxLen} chars)`
                : tplMatch.reason,
              required: field.required,
              hasValidationError: field.hasValidationError,
              element: field.element,
              templateTitle: tplMatch.template.title,
              trimmedToFit: trimmed,
            });
            continue;
          }
        }
      }

      if (!classification.key) {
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

      const isDateKey =
        field.kind === 'date' ||
        field.kind === 'month' ||
        classification.key.endsWith('Date') ||
        classification.key === 'personal.dateOfBirth';

      const splitPart = isDateKey ? detectSplitDatePart(field) : null;

      if (!rawValue.trim()) {
        // If current=true on experience and this is a text endDate expecting "Present", fill "Present"
        if (
          classification.key === 'experience.endDate' &&
          ctx.profile.experience?.[0]?.current &&
          field.kind === 'text' &&
          /\bpresent\b/i.test(`${field.label} ${field.placeholder}`)
        ) {
          setNativeInputValue(
            field.element as HTMLInputElement,
            'Present',
          );
          results.push({
            fieldId: field.id,
            label: field.label,
            normalizedLabel: field.normalizedLabel,
            kind: field.kind,
            status: 'filled',
            confidence: classification.confidence,
            key: classification.key,
            reason: 'Filled "Present" for current role',
            required: field.required,
            hasValidationError: field.hasValidationError,
            element: field.element,
          });
          continue;
        }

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

      // Split date controls (separate Month/Year/Day selects or inputs)
      if (splitPart) {
        const outcome = fillSplitDatePart(field, rawValue, splitPart);
        results.push({
          fieldId: field.id,
          label: field.label,
          normalizedLabel: field.normalizedLabel,
          kind: field.kind,
          status: outcome.status,
          confidence: classification.confidence,
          key: classification.key,
          reason: outcome.reason,
          required: field.required,
          hasValidationError: field.hasValidationError,
          element: field.element,
        });
        continue;
      }

      // Custom dropdown / combobox / pill group handling
      if (
        field.kind === 'custom-select' ||
        field.kind === 'custom-combobox' ||
        field.kind === 'custom'
      ) {
        const isLow =
          classification.confidence < ctx.settings.confidenceThresholds.high;
        const outcome = await fillCustomControl(field.element, rawValue, {
          profileKey: classification.key,
          isLowConfidence: isLow,
          skillsList: ctx.profile.skills,
        });
        results.push({
          fieldId: field.id,
          label: field.label,
          normalizedLabel: field.normalizedLabel,
          kind: field.kind,
          status: outcome.status,
          confidence: classification.confidence,
          key: classification.key,
          reason: outcome.reason,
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

      // Date inputs (native, masked, calendar picker)
      if (isDateKey && field.element.tagName.toLowerCase() === 'input') {
        const isLow =
          classification.confidence < ctx.settings.confidenceThresholds.high;
        const pastOnly =
          classification.key === 'personal.dateOfBirth' ||
          classification.key === 'experience.startDate' ||
          classification.key === 'education.startDate';
        const startDate =
          classification.key === 'experience.endDate'
            ? ctx.profile.experience?.[0]?.startDate
            : classification.key === 'education.endDate'
              ? ctx.profile.education?.[0]?.startDate
              : undefined;

        const outcome = await fillDateInput(
          field.element as HTMLInputElement,
          rawValue,
          {
            label: field.label,
            profileKey: classification.key,
            pastOnly,
            startDate,
            isLowConfidence: isLow,
          },
        );
        results.push({
          fieldId: field.id,
          label: field.label,
          normalizedLabel: field.normalizedLabel,
          kind: field.kind,
          status: outcome.status,
          confidence: classification.confidence,
          key: classification.key,
          reason: outcome.reason,
          required: field.required,
          hasValidationError: field.hasValidationError,
          element: field.element,
        });
        continue;
      }

      // Text-like / textarea / url / tel / number formatting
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
