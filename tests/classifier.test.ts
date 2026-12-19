import { describe, expect, it } from 'vitest';
import { classifyField } from '../engine/classifier';
import type { SavedAnswer } from '../schemas/profile';

describe('classifyField', () => {
  const cases: Array<{
    label: string;
    expectedKey: string | null;
    kind?: 'text' | 'email' | 'tel' | 'url' | 'number' | 'date' | 'textarea' | 'select' | 'radio' | 'checkbox' | 'file';
    sectionHeading?: string;
    autocomplete?: string;
  }> = [
    { label: 'First Name *', expectedKey: 'personal.firstName' },
    { label: 'Given Name', expectedKey: 'personal.firstName' },
    { label: 'Last Name *', expectedKey: 'personal.lastName' },
    { label: 'Surname', expectedKey: 'personal.lastName' },
    { label: 'Full Name', expectedKey: 'personal.fullName' },
    { label: 'Candidate Name', expectedKey: 'personal.fullName' },
    { label: 'Email Address *', expectedKey: 'personal.email', kind: 'email' },
    { label: 'Work Email', expectedKey: 'personal.email', kind: 'email' },
    { label: 'Phone Number', expectedKey: 'personal.phone', kind: 'tel' },
    { label: 'Mobile Number', expectedKey: 'personal.phone', kind: 'tel' },
    { label: 'Country Code', expectedKey: 'personal.phoneCountryCode' },
    { label: 'Street Address', expectedKey: 'personal.addressLine1' },
    { label: 'Address Line 2 (Apt/Suite)', expectedKey: 'personal.addressLine2' },
    { label: 'City', expectedKey: 'personal.city' },
    { label: 'State / Province', expectedKey: 'personal.state' },
    { label: 'Country', expectedKey: 'personal.country', kind: 'select' },
    { label: 'Postal Code / ZIP', expectedKey: 'personal.postalCode' },
    { label: 'Pincode', expectedKey: 'personal.postalCode' },
    { label: 'Date of Birth (DOB)', expectedKey: 'personal.dateOfBirth', kind: 'date' },
    { label: 'LinkedIn Profile URL', expectedKey: 'links.linkedin', kind: 'url' },
    { label: 'GitHub URL', expectedKey: 'links.github', kind: 'url' },
    { label: 'Portfolio Link', expectedKey: 'links.portfolio', kind: 'url' },
    { label: 'Personal Website', expectedKey: 'links.website', kind: 'url' },
    { label: 'Company Name', expectedKey: 'experience.company' },
    { label: 'Current Employer', expectedKey: 'experience.company' },
    { label: 'Name', expectedKey: 'experience.company', sectionHeading: 'Work Experience / Company' },
    { label: 'Name', expectedKey: 'education.school', sectionHeading: 'Education History' },
    { label: 'Name', expectedKey: 'personal.fullName', sectionHeading: 'Personal Details' },
    { label: 'Current Job Title', expectedKey: 'experience.title' },
    { label: 'Designation', expectedKey: 'experience.title' },
    { label: 'School / University Name', expectedKey: 'education.school' },
    { label: 'Highest Degree', expectedKey: 'education.degree' },
    { label: 'Field of Study / Major', expectedKey: 'education.fieldOfStudy' },
    { label: 'Graduation Year', expectedKey: 'education.endDate' },
    { label: 'CGPA / GPA', expectedKey: 'education.grade' },
    { label: 'Technical Skills', expectedKey: 'skills' },
    { label: 'Languages Known', expectedKey: 'languages' },
    { label: 'Current CTC', expectedKey: 'preferences.currentSalary' },
    { label: 'Expected CTC (ECTC)', expectedKey: 'preferences.expectedSalary' },
    { label: 'Notice Period (days)', expectedKey: 'preferences.noticePeriod' },
    { label: 'Last Working Day (LWD)', expectedKey: 'preferences.noticePeriod' },
    { label: 'Total Years of Experience', expectedKey: 'preferences.totalYearsExperience' },
    { label: 'Are you legally authorized to work?', expectedKey: 'preferences.workAuthorization', kind: 'radio' },
    { label: 'Do you require visa sponsorship?', expectedKey: 'preferences.requiresSponsorship', kind: 'radio' },
    { label: 'Are you willing to relocate?', expectedKey: 'preferences.willingToRelocate', kind: 'radio' },
    { label: 'Preferred Work Mode', expectedKey: 'preferences.preferredWorkMode', kind: 'select' },
    { label: 'Earliest Start Date', expectedKey: 'preferences.earliestStartDate', kind: 'date' },
    { label: 'How did you hear about us?', expectedKey: 'preferences.howDidYouHear' },
    { label: 'Gender', expectedKey: 'demographic.gender', kind: 'select' },
    { label: 'Race / Ethnicity', expectedKey: 'demographic.ethnicity', kind: 'select' },
    { label: 'Veteran Status', expectedKey: 'demographic.veteranStatus', kind: 'select' },
    { label: 'Disability Status', expectedKey: 'demographic.disabilityStatus', kind: 'select' },
    { label: 'Cover Letter', expectedKey: 'coverLetter', kind: 'textarea' },
    { label: 'Professional Summary', expectedKey: 'summary', kind: 'textarea' },
    { label: 'Project Name', expectedKey: 'projects.name' },
    { label: 'Project URL', expectedKey: 'projects.url', kind: 'url' },
    { label: 'Tell us about a project you built', expectedKey: 'projects.description', kind: 'textarea' },
    { label: 'Upload Resume / CV', expectedKey: 'resume', kind: 'file' },
  ];

  it.each(cases)(
    'maps "$label" (section: $sectionHeading) -> $expectedKey',
    ({ label, expectedKey, kind = 'text', sectionHeading, autocomplete }) => {
      const res = classifyField({
        label,
        kind,
        sectionHeading,
        autocomplete,
      });
      expect(res.key).toBe(expectedKey);
      expect(res.confidence).toBeGreaterThanOrEqual(0.6);
    },
  );

  it('uses autocomplete attribute with high confidence', () => {
    const res = classifyField({
      label: 'XYZ Field',
      kind: 'text',
      autocomplete: 'given-name',
    });
    expect(res.key).toBe('personal.firstName');
    expect(res.confidence).toBe(0.95);
  });

  it('prioritizes saved answers with confidence 1.0', () => {
    const saved: SavedAnswer[] = [
      {
        id: 'sa-1',
        questionPattern: 'why want work here',
        answer: 'I love building local-first tools.',
        timesUsed: 2,
        updatedAt: new Date().toISOString(),
      },
    ];
    const res = classifyField(
      { label: 'Why do you want to work here?', kind: 'textarea' },
      saved,
    );
    expect(res.key).toBe('savedAnswer');
    expect(res.confidence).toBe(1.0);
    expect(res.savedAnswerText).toBe('I love building local-first tools.');
  });

  it('blocks sensitive fields via negative rules', () => {
    for (const label of [
      'Aadhaar Number',
      'PAN Number',
      'SSN',
      'Enter OTP',
      'Captcha Code',
      'Bank Account Number',
      'Create Password',
    ]) {
      const res = classifyField({ label, kind: 'text' });
      expect(res.key).toBeNull();
      expect(res.blocked).toBe(true);
    }
  });
});
