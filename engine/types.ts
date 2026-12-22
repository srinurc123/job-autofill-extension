export const DEBUG = false;

export function debugLog(...args: unknown[]): void {
  if (DEBUG) {
    // Never pass personal profile values to debugLog
    console.debug('[JobAutofill]', ...args);
  }
}

export type ProfileKey =
  | 'personal.firstName'
  | 'personal.lastName'
  | 'personal.fullName'
  | 'personal.email'
  | 'personal.phone'
  | 'personal.phoneCountryCode'
  | 'personal.addressLine1'
  | 'personal.addressLine2'
  | 'personal.city'
  | 'personal.state'
  | 'personal.country'
  | 'personal.postalCode'
  | 'personal.dateOfBirth'
  | 'links.linkedin'
  | 'links.github'
  | 'links.portfolio'
  | 'links.website'
  | 'links.twitter'
  | 'links.other'
  | 'summary'
  | 'coverLetter'
  | 'experience.company'
  | 'experience.title'
  | 'experience.location'
  | 'experience.startDate'
  | 'experience.endDate'
  | 'experience.current'
  | 'experience.description'
  | 'education.school'
  | 'education.degree'
  | 'education.fieldOfStudy'
  | 'education.startDate'
  | 'education.endDate'
  | 'education.grade'
  | 'projects.name'
  | 'projects.role'
  | 'projects.techStack'
  | 'projects.url'
  | 'projects.description'
  | 'skills'
  | 'languages'
  | 'preferences.currentSalary'
  | 'preferences.expectedSalary'
  | 'preferences.currency'
  | 'preferences.noticePeriod'
  | 'preferences.totalYearsExperience'
  | 'preferences.relevantYearsExperience'
  | 'preferences.workAuthorization'
  | 'preferences.requiresSponsorship'
  | 'preferences.willingToRelocate'
  | 'preferences.preferredWorkMode'
  | 'preferences.earliestStartDate'
  | 'preferences.howDidYouHear'
  | 'demographic.gender'
  | 'demographic.ethnicity'
  | 'demographic.veteranStatus'
  | 'demographic.disabilityStatus'
  | 'consent.agreeToTerms'
  | 'consent.agreeToPrivacy'
  | 'resume'
  | 'savedAnswer'
  | 'answerTemplate';

export type FieldKind =
  | 'text'
  | 'email'
  | 'tel'
  | 'url'
  | 'number'
  | 'date'
  | 'month'
  | 'textarea'
  | 'select'
  | 'radio'
  | 'checkbox'
  | 'file'
  | 'custom-select'
  | 'custom-combobox'
  | 'custom';

export interface FieldOption {
  value: string;
  label: string;
  element?: HTMLElement;
}

export interface FieldDescriptor {
  id: string;
  element: HTMLElement;
  groupElements?: HTMLInputElement[];
  kind: FieldKind;
  label: string;
  normalizedLabel: string;
  sectionHeading: string;
  placeholder: string;
  name: string;
  domId: string;
  autocomplete: string;
  required: boolean;
  hasValidationError: boolean;
  options: FieldOption[];
  currentValue: string;
  groupId?: string;
  isRepeatingExtra?: boolean;
}

export interface ClassificationResult {
  key: ProfileKey | null;
  confidence: number;
  reason: string;
  savedAnswerId?: string;
  savedAnswerText?: string;
  blocked?: boolean;
}

export type FillStatus =
  | 'filled'
  | 'low_confidence'
  | 'template_filled'
  | 'skipped_existing'
  | 'unmatched'
  | 'unsupported';

export interface FieldResult {
  fieldId: string;
  label: string;
  normalizedLabel: string;
  kind: FieldKind;
  status: FillStatus;
  confidence: number;
  key: ProfileKey | null;
  reason: string;
  required: boolean;
  hasValidationError: boolean;
  element: HTMLElement;
  groupLabel?: string;
  templateTitle?: string;
  trimmedToFit?: boolean;
}

export interface StepSummary {
  step: number;
  totalFields: number;
  filledCount: number;
  lowConfidenceCount: number;
  needsAttentionCount: number;
  skippedCount: number;
  results: FieldResult[];
}
