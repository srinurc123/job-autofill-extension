import type { ProfileKey } from './types';

export const AUTOCOMPLETE_MAP: Record<string, ProfileKey> = {
  'given-name': 'personal.firstName',
  'additional-name': 'personal.firstName',
  'family-name': 'personal.lastName',
  name: 'personal.fullName',
  email: 'personal.email',
  tel: 'personal.phone',
  'tel-national': 'personal.phone',
  'tel-country-code': 'personal.phoneCountryCode',
  'street-address': 'personal.addressLine1',
  'address-line1': 'personal.addressLine1',
  'address-line2': 'personal.addressLine2',
  'address-level2': 'personal.city',
  'address-level1': 'personal.state',
  country: 'personal.country',
  'country-name': 'personal.country',
  'postal-code': 'personal.postalCode',
  bday: 'personal.dateOfBirth',
  organization: 'experience.company',
  'organization-title': 'experience.title',
  url: 'links.website',
};

export const NEGATIVE_KEYWORDS: string[] = [
  'password',
  'passcode',
  'pin code',
  'otp',
  'one time password',
  'captcha',
  'verification code',
  'security code',
  'ssn',
  'social security',
  'aadhaar',
  'aadhar',
  'pan number',
  'pan card',
  'tax id',
  'ein',
  'passport number',
  'driver license',
  'driving license',
  'bank account',
  'routing number',
  'iban',
  'swift',
  'credit card',
  'debit card',
  'card number',
  'cvv',
  'cvc',
];

export interface SynonymRule {
  key: ProfileKey;
  exact: string[];
  contains: string[];
  /** Optional field types that boost or restrict this rule */
  preferredKinds?: Array<'file' | 'textarea' | 'email' | 'tel' | 'url'>;
}

export const SYNONYM_RULES: SynonymRule[] = [
  {
    key: 'resume',
    exact: ['resume', 'cv', 'curriculum vitae', 'resume cv', 'upload resume', 'attach resume', 'upload cv'],
    contains: ['resume', 'curriculum vitae', 'upload cv', 'attach cv'],
    preferredKinds: ['file'],
  },
  {
    key: 'personal.firstName',
    exact: ['first name', 'given name', 'forename', 'fname', 'first'],
    contains: ['first name', 'given name', 'forename'],
  },
  {
    key: 'personal.lastName',
    exact: ['last name', 'family name', 'surname', 'lname', 'last'],
    contains: ['last name', 'family name', 'surname'],
  },
  {
    key: 'personal.fullName',
    exact: ['full name', 'your name', 'candidate name', 'applicant name', 'legal name', 'name'],
    contains: ['full name', 'legal name', 'candidate name', 'applicant name'],
  },
  {
    key: 'personal.email',
    exact: ['email', 'email address', 'e mail', 'e mail address', 'work email', 'personal email'],
    contains: ['email address', 'e mail', 'email'],
    preferredKinds: ['email'],
  },
  {
    key: 'personal.phoneCountryCode',
    exact: ['country code', 'phone country code', 'dial code', 'isd code'],
    contains: ['country code', 'dial code', 'phone code'],
  },
  {
    key: 'personal.phone',
    exact: ['phone', 'phone number', 'mobile', 'mobile number', 'cell', 'cell phone', 'telephone', 'contact number', 'whatsapp number'],
    contains: ['phone number', 'mobile number', 'contact number', 'telephone', 'mobile', 'phone'],
    preferredKinds: ['tel'],
  },
  {
    key: 'personal.addressLine1',
    exact: ['address', 'street address', 'address line 1', 'street', 'residential address', 'current address', 'mailing address'],
    contains: ['address line 1', 'street address', 'residential address', 'mailing address'],
  },
  {
    key: 'personal.addressLine2',
    exact: ['address line 2', 'apt', 'apartment', 'suite', 'unit', 'floor', 'building'],
    contains: ['address line 2', 'apartment', 'suite'],
  },
  {
    key: 'personal.city',
    exact: ['city', 'town', 'current city', 'location city'],
    contains: ['city', 'town'],
  },
  {
    key: 'personal.state',
    exact: ['state', 'province', 'region', 'state province', 'state region'],
    contains: ['state', 'province'],
  },
  {
    key: 'personal.country',
    exact: ['country', 'country of residence', 'nation'],
    contains: ['country'],
  },
  {
    key: 'personal.postalCode',
    exact: ['postal code', 'zip', 'zip code', 'postcode', 'pin', 'pincode'],
    contains: ['postal code', 'zip code', 'postcode', 'pincode'],
  },
  {
    key: 'personal.dateOfBirth',
    exact: ['date of birth', 'dob', 'birth date', 'birthday'],
    contains: ['date of birth', 'birth date', 'dob'],
  },
  {
    key: 'links.linkedin',
    exact: ['linkedin', 'linkedin url', 'linkedin profile', 'linkedin link'],
    contains: ['linkedin'],
    preferredKinds: ['url'],
  },
  {
    key: 'links.github',
    exact: ['github', 'github url', 'github profile', 'github link'],
    contains: ['github'],
    preferredKinds: ['url'],
  },
  {
    key: 'links.portfolio',
    exact: ['portfolio', 'portfolio url', 'portfolio link', 'work samples', 'dribbble', 'behance'],
    contains: ['portfolio'],
    preferredKinds: ['url'],
  },
  {
    key: 'links.website',
    exact: ['website', 'personal website', 'web site', 'homepage', 'blog', 'url'],
    contains: ['personal website', 'website', 'homepage'],
    preferredKinds: ['url'],
  },
  {
    key: 'links.twitter',
    exact: ['twitter', 'twitter url', 'x profile', 'twitter handle'],
    contains: ['twitter'],
  },
  {
    key: 'experience.company',
    exact: ['company', 'company name', 'current company', 'employer', 'current employer', 'organization', 'most recent company', 'previous company'],
    contains: ['company name', 'current company', 'employer', 'organization'],
  },
  {
    key: 'experience.title',
    exact: ['job title', 'title', 'current title', 'role', 'current role', 'designation', 'position', 'current designation'],
    contains: ['job title', 'current title', 'designation', 'current role'],
  },
  {
    key: 'experience.location',
    exact: ['work location', 'job location', 'company location'],
    contains: ['work location', 'company location'],
  },
  {
    key: 'experience.startDate',
    exact: ['employment start date', 'job start date'],
    contains: ['employment start'],
  },
  {
    key: 'experience.endDate',
    exact: ['employment end date', 'job end date'],
    contains: ['employment end'],
  },
  {
    key: 'experience.current',
    exact: ['i currently work here', 'currently working here', 'currently work here', 'current position'],
    contains: ['currently work here', 'currently working here', 'i currently'],
  },
  {
    key: 'experience.description',
    exact: ['responsibilities', 'job description', 'role description'],
    contains: ['responsibilities', 'job description'],
    preferredKinds: ['textarea'],
  },
  {
    key: 'education.school',
    exact: ['school', 'school name', 'university', 'university name', 'college', 'college name', 'institution', 'alma mater'],
    contains: ['school', 'university', 'college', 'institution'],
  },
  {
    key: 'education.degree',
    exact: ['degree', 'highest degree', 'qualification', 'education level', 'highest qualification'],
    contains: ['degree', 'qualification', 'education level'],
  },
  {
    key: 'education.fieldOfStudy',
    exact: ['field of study', 'major', 'specialization', 'branch', 'stream', 'discipline', 'course'],
    contains: ['field of study', 'major', 'specialization', 'discipline'],
  },
  {
    key: 'education.endDate',
    exact: ['graduation date', 'graduation year', 'year of graduation', 'passing year', 'completion date'],
    contains: ['graduation date', 'graduation year', 'passing year'],
  },
  {
    key: 'education.grade',
    exact: ['gpa', 'cgpa', 'grade', 'percentage', 'marks'],
    contains: ['gpa', 'cgpa', 'grade'],
  },
  {
    key: 'projects.name',
    exact: ['project name', 'project title', 'notable project', 'key project'],
    contains: ['project name', 'project title'],
  },
  {
    key: 'projects.role',
    exact: ['project role', 'your role in the project'],
    contains: ['project role', 'role in project', 'role in the project'],
  },
  {
    key: 'projects.techStack',
    exact: ['project tech stack', 'project technologies', 'technologies used in project'],
    contains: ['project tech', 'technologies used'],
  },
  {
    key: 'projects.url',
    exact: ['project url', 'project link', 'project demo', 'live demo url', 'project github'],
    contains: ['project url', 'project link', 'demo url'],
    preferredKinds: ['url'],
  },
  {
    key: 'projects.description',
    exact: [
      'project description',
      'project details',
      'tell us about a project',
      'tell us about your project',
      'describe a project',
      'describe your project',
      'project summary',
    ],
    contains: [
      'tell us about a project',
      'tell us about your project',
      'describe a project',
      'describe your project',
      'project description',
      'project you built',
      'project you worked on',
      'favorite project',
      'proud of project',
    ],
    preferredKinds: ['textarea'],
  },
  {
    key: 'skills',
    exact: ['skills', 'technical skills', 'key skills', 'core skills', 'technologies'],
    contains: ['skills', 'technologies'],
  },
  {
    key: 'languages',
    exact: ['languages', 'languages known', 'spoken languages'],
    contains: ['languages known', 'spoken languages', 'languages'],
  },
  {
    key: 'preferences.currentSalary',
    exact: ['current salary', 'current ctc', 'ctc', 'present salary', 'current compensation', 'current pay'],
    contains: ['current salary', 'current ctc', 'present salary', 'current compensation'],
  },
  {
    key: 'preferences.expectedSalary',
    exact: ['expected salary', 'expected ctc', 'ectc', 'desired salary', 'salary expectation', 'expected compensation', 'salary expectations'],
    contains: ['expected salary', 'expected ctc', 'ectc', 'desired salary', 'salary expectation'],
  },
  {
    key: 'preferences.currency',
    exact: ['currency', 'salary currency'],
    contains: ['currency'],
  },
  {
    key: 'preferences.noticePeriod',
    exact: ['notice period', 'notice period days', 'notice period in days', 'lwd', 'last working day', 'serving notice'],
    contains: ['notice period', 'last working day', 'lwd'],
  },
  {
    key: 'preferences.totalYearsExperience',
    exact: ['years of experience', 'total experience', 'total years of experience', 'experience in years', 'work experience'],
    contains: ['years of experience', 'total experience', 'years experience'],
  },
  {
    key: 'preferences.relevantYearsExperience',
    exact: ['relevant experience', 'relevant years of experience'],
    contains: ['relevant experience'],
  },
  {
    key: 'preferences.workAuthorization',
    exact: ['work authorization', 'authorized to work', 'legally authorized to work', 'eligible to work', 'right to work'],
    contains: ['authorized to work', 'work authorization', 'eligible to work', 'right to work'],
  },
  {
    key: 'preferences.requiresSponsorship',
    exact: ['visa sponsorship', 'require sponsorship', 'requires sponsorship', 'sponsorship required', 'need sponsorship', 'immigration sponsorship'],
    contains: ['sponsorship', 'visa'],
  },
  {
    key: 'preferences.willingToRelocate',
    exact: ['willing to relocate', 'relocation', 'open to relocation', 'relocate'],
    contains: ['relocate', 'relocation'],
  },
  {
    key: 'preferences.preferredWorkMode',
    exact: ['work mode', 'preferred work mode', 'workplace type', 'remote hybrid onsite', 'work arrangement'],
    contains: ['work mode', 'workplace type', 'work arrangement'],
  },
  {
    key: 'preferences.earliestStartDate',
    exact: ['earliest start date', 'available start date', 'availability', 'when can you start', 'joining date', 'date available'],
    contains: ['earliest start', 'available to start', 'when can you start', 'joining date'],
  },
  {
    key: 'preferences.howDidYouHear',
    exact: ['how did you hear about us', 'how did you hear about this role', 'referral source', 'source'],
    contains: ['how did you hear', 'hear about us', 'hear about this'],
  },
  {
    key: 'demographic.gender',
    exact: ['gender', 'sex', 'gender identity'],
    contains: ['gender'],
  },
  {
    key: 'demographic.ethnicity',
    exact: ['ethnicity', 'race', 'race ethnicity', 'race/ethnicity'],
    contains: ['ethnicity', 'race'],
  },
  {
    key: 'demographic.veteranStatus',
    exact: ['veteran status', 'veteran', 'protected veteran'],
    contains: ['veteran'],
  },
  {
    key: 'demographic.disabilityStatus',
    exact: ['disability', 'disability status'],
    contains: ['disability'],
  },
  {
    key: 'consent.agreeToTerms',
    exact: ['terms and conditions', 'agree to terms', 'i agree to the terms'],
    contains: ['terms and conditions', 'terms of service', 'agree to terms'],
  },
  {
    key: 'consent.agreeToPrivacy',
    exact: ['privacy policy', 'agree to privacy policy', 'data privacy'],
    contains: ['privacy policy', 'privacy notice'],
  },
  {
    key: 'coverLetter',
    exact: ['cover letter', 'covering letter', 'letter of interest'],
    contains: ['cover letter', 'covering letter'],
    preferredKinds: ['textarea'],
  },
  {
    key: 'summary',
    exact: ['summary', 'professional summary', 'about you', 'bio', 'about yourself', 'profile summary'],
    contains: ['professional summary', 'about yourself', 'about you', 'bio'],
    preferredKinds: ['textarea'],
  },
];
