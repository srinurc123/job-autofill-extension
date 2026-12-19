import { z } from 'zod';

export const CURRENT_SCHEMA_VERSION = 1;

export const PersonalSchema = z.object({
  firstName: z.string().default(''),
  lastName: z.string().default(''),
  fullName: z.string().default(''),
  email: z.string().email('Enter a valid email address').or(z.literal('')).default(''),
  phone: z.string().default(''),
  phoneCountryCode: z.string().default('+1'),
  addressLine1: z.string().default(''),
  addressLine2: z.string().default(''),
  city: z.string().default(''),
  state: z.string().default(''),
  country: z.string().default(''),
  postalCode: z.string().default(''),
  dateOfBirth: z.string().default(''),
});

export const LinksSchema = z.object({
  linkedin: z.string().default(''),
  github: z.string().default(''),
  portfolio: z.string().default(''),
  website: z.string().default(''),
  twitter: z.string().default(''),
  other: z.string().default(''),
});

export const ExperienceItemSchema = z.object({
  id: z.string(),
  company: z.string().default(''),
  title: z.string().default(''),
  location: z.string().default(''),
  startDate: z.string().default(''),
  endDate: z.string().default(''),
  current: z.boolean().default(false),
  description: z.string().default(''),
});

export const EducationItemSchema = z.object({
  id: z.string(),
  school: z.string().default(''),
  degree: z.string().default(''),
  fieldOfStudy: z.string().default(''),
  startDate: z.string().default(''),
  endDate: z.string().default(''),
  grade: z.string().default(''),
});

export const ProjectItemSchema = z.object({
  id: z.string(),
  name: z.string().default(''),
  role: z.string().default(''),
  techStack: z.string().default(''),
  url: z.string().default(''),
  description: z.string().default(''),
});

export const PreferredWorkModeSchema = z.enum(['remote', 'hybrid', 'onsite', '']);

export const PreferencesSchema = z.object({
  currentSalary: z.string().default(''),
  expectedSalary: z.string().default(''),
  currency: z.string().default('USD'),
  noticePeriod: z.string().default(''),
  totalYearsExperience: z.string().default(''),
  relevantYearsExperience: z.string().default(''),
  workAuthorization: z.string().default(''),
  requiresSponsorship: z.boolean().default(false),
  willingToRelocate: z.boolean().default(false),
  preferredWorkMode: PreferredWorkModeSchema.default(''),
  earliestStartDate: z.string().default(''),
  howDidYouHear: z.string().default('Company website'),
});

export const DemographicSchema = z.object({
  gender: z.string().default('Decline to answer'),
  ethnicity: z.string().default('Decline to answer'),
  veteranStatus: z.string().default('Decline to answer'),
  disabilityStatus: z.string().default('Decline to answer'),
});

export const ConsentSchema = z.object({
  agreeToTerms: z.boolean().default(false),
  agreeToPrivacy: z.boolean().default(false),
});

export const ProfileSchema = z.object({
  schemaVersion: z.number().int().default(CURRENT_SCHEMA_VERSION),
  personal: PersonalSchema.default(() => PersonalSchema.parse({})),
  links: LinksSchema.default(() => LinksSchema.parse({})),
  summary: z.string().default(''),
  coverLetter: z.string().default(''),
  experience: z.array(ExperienceItemSchema).default([]),
  education: z.array(EducationItemSchema).default([]),
  projects: z.array(ProjectItemSchema).default([]),
  skills: z.array(z.string()).default([]),
  languages: z.array(z.string()).default([]),
  preferences: PreferencesSchema.default(() => PreferencesSchema.parse({})),
  demographic: DemographicSchema.default(() => DemographicSchema.parse({})),
  consent: ConsentSchema.default(() => ConsentSchema.parse({})),
});

export const SavedAnswerSchema = z.object({
  id: z.string(),
  questionPattern: z.string().min(1, 'Question pattern is required'),
  answer: z.string(),
  timesUsed: z.number().int().nonnegative().default(0),
  updatedAt: z.string(),
});

export const SettingsSchema = z.object({
  schemaVersion: z.number().int().default(CURRENT_SCHEMA_VERSION),
  overwriteExisting: z.boolean().default(false),
  showPanel: z.boolean().default(true),
  highlightFields: z.boolean().default(true),
  confidenceThresholds: z
    .object({
      high: z.number().min(0).max(1).default(0.8),
      medium: z.number().min(0).max(1).default(0.5),
    })
    .default({ high: 0.8, medium: 0.5 }),
});

export const ResumeMetaSchema = z.object({
  name: z.string(),
  type: z.string(),
  size: z.number().nonnegative(),
  updatedAt: z.string(),
});

export const ExportBundleSchema = z.object({
  schemaVersion: z.number().int().default(CURRENT_SCHEMA_VERSION),
  exportedAt: z.string(),
  profile: ProfileSchema,
  savedAnswers: z.array(SavedAnswerSchema).default([]),
  settings: SettingsSchema.optional(),
});

export type Personal = z.infer<typeof PersonalSchema>;
export type Links = z.infer<typeof LinksSchema>;
export type ExperienceItem = z.infer<typeof ExperienceItemSchema>;
export type EducationItem = z.infer<typeof EducationItemSchema>;
export type ProjectItem = z.infer<typeof ProjectItemSchema>;
export type Preferences = z.infer<typeof PreferencesSchema>;
export type Demographic = z.infer<typeof DemographicSchema>;
export type Consent = z.infer<typeof ConsentSchema>;
export type Profile = z.infer<typeof ProfileSchema>;
export type SavedAnswer = z.infer<typeof SavedAnswerSchema>;
export type Settings = z.infer<typeof SettingsSchema>;
export type ResumeMeta = z.infer<typeof ResumeMetaSchema>;
export type ExportBundle = z.infer<typeof ExportBundleSchema>;

export function createEmptyProfile(): Profile {
  return ProfileSchema.parse({});
}

export function createDefaultSettings(): Settings {
  return SettingsSchema.parse({});
}

export function hasProfileData(profile: Profile): boolean {
  const p = profile.personal;
  return Boolean(
    p.firstName.trim() ||
      p.lastName.trim() ||
      p.email.trim() ||
      p.phone.trim() ||
      profile.experience.length > 0 ||
      profile.education.length > 0,
  );
}

/**
 * Simple migration hook for future schema versions.
 * Ensures older exported or stored payloads are upgraded cleanly before Zod parsing.
 */
export function migrateProfileData(raw: unknown): unknown {
  if (!raw || typeof raw !== 'object') return raw;
  const obj = { ...(raw as Record<string, unknown>) };
  const version = typeof obj.schemaVersion === 'number' ? obj.schemaVersion : 0;

  if (version < 1) {
    obj.schemaVersion = 1;
  }
  return obj;
}
