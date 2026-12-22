import { z } from 'zod';

export const CURRENT_SCHEMA_VERSION = 2;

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

export const AnswerTemplateSchema = z.object({
  id: z.string(),
  title: z.string().min(1, 'Title is required'),
  triggers: z.array(z.string()).default([]),
  body: z.string().default(''),
  enabled: z.boolean().default(true),
});

export const DEFAULT_ANSWER_TEMPLATES: Array<z.infer<typeof AnswerTemplateSchema>> = [
  {
    id: 'tpl-about-yourself',
    title: 'Tell us about yourself',
    triggers: ['tell us about yourself', 'introduce yourself', 'about yourself', 'brief bio', 'describe yourself'],
    body: 'I am {fullName}, a {currentTitle} with {totalYearsExperience} years of experience. My core skills include {topSkills}. {summary}',
    enabled: true,
  },
  {
    id: 'tpl-why-company',
    title: 'Why this company / role',
    triggers: ['why do you want to work here', 'why do you want to join', 'why this company', 'why this role', 'what excites you about'],
    body: 'I am excited about the {role} opportunity at {company}. With my background as a {currentTitle} at {currentCompany} and experience in {topSkills}, I look forward to contributing to your team.',
    enabled: true,
  },
  {
    id: 'tpl-good-fit',
    title: 'Why are you a good fit',
    triggers: ['why are you a good fit', 'why should we hire you', 'what makes you a strong candidate', 'relevant experience'],
    body: 'I bring {totalYearsExperience} years of hands-on experience as a {currentTitle}, working extensively with {topSkills}. My background at {currentCompany} aligns well with the responsibilities of {role}.',
    enabled: true,
  },
  {
    id: 'tpl-strength',
    title: 'Greatest strength',
    triggers: ['greatest strength', 'biggest strength', 'key strengths', 'what are your strengths'],
    body: 'My greatest strength is delivering reliable solutions using {topSkills} while collaborating effectively across engineering and product teams.',
    enabled: true,
  },
  {
    id: 'tpl-weakness',
    title: 'Greatest weakness',
    triggers: ['greatest weakness', 'biggest weakness', 'area of improvement', 'areas for improvement'],
    body: 'I sometimes spend extra time polishing edge cases before sharing early drafts, so I set clear milestones and seek feedback early.',
    enabled: true,
  },
  {
    id: 'tpl-notice',
    title: 'Notice period explanation',
    triggers: ['notice period details', 'availability and notice', 'when can you start', 'describe your notice period'],
    body: 'My current notice period is {noticePeriod}. I am happy to coordinate a smooth transition so I can join {company} promptly.',
    enabled: true,
  },
  {
    id: 'tpl-salary',
    title: 'Salary expectation explanation',
    triggers: ['salary expectation details', 'compensation expectations', 'expected compensation details'],
    body: 'Based on my {totalYearsExperience} years of experience in {topSkills}, my expected compensation is around {expectedSalary}. I am open to discussing the overall package.',
    enabled: true,
  },
  {
    id: 'tpl-relocation',
    title: 'Relocation / remote preference',
    triggers: ['relocation details', 'remote work preference', 'hybrid or onsite', 'willing to relocate details'],
    body: 'I am currently based in {location} and am open to discussing flexible or {role} work arrangements with {company}.',
    enabled: true,
  },
  {
    id: 'tpl-cover-letter',
    title: 'Cover letter',
    triggers: ['cover letter', 'covering letter', 'letter of interest', 'motivation letter'],
    body: 'Dear Hiring Team at {company},\n\nI am writing to express my interest in the {role} position. As a {currentTitle} at {currentCompany} with {totalYearsExperience} years of experience in {topSkills}, I would welcome the opportunity to contribute to your team.\n\nPortfolio: {portfolio}\nLinkedIn: {linkedin}\n\nSincerely,\n{fullName}',
    enabled: true,
  },
  {
    id: 'tpl-additional',
    title: 'Additional information',
    triggers: ['additional information', 'anything else we should know', 'anything else', 'other comments', 'additional comments'],
    body: 'Thank you for considering my application for {role} at {company}. You can review my work on GitHub ({github}) and portfolio ({portfolio}).',
    enabled: true,
  },
];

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
  answerTemplates: z.array(AnswerTemplateSchema).default(() => DEFAULT_ANSWER_TEMPLATES),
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
export type AnswerTemplate = z.infer<typeof AnswerTemplateSchema>;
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
  if (version < 2) {
    if (!Array.isArray(obj.answerTemplates)) {
      obj.answerTemplates = DEFAULT_ANSWER_TEMPLATES;
    }
    obj.schemaVersion = 2;
  }
  return obj;
}
