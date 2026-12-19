import { classifyField } from './classifier';
import { scanFormFields } from './scanner';

const KNOWN_ATS_HOSTS = [
  'greenhouse.io',
  'lever.co',
  'ashbyhq.com',
  'workable.com',
  'smartrecruiters.com',
  'myworkdayjobs.com',
  'icims.com',
  'jobvite.com',
  'bamboohr.com',
];

export interface DetectionResult {
  looksLikeApplication: boolean;
  reason: string;
  fieldCount: number;
}

export function detectApplicationForm(
  doc: Document = document,
  loc: Location = window.location,
): DetectionResult {
  const host = loc.hostname.toLowerCase();
  if (KNOWN_ATS_HOSTS.some((ats) => host === ats || host.endsWith(`.${ats}`))) {
    return {
      looksLikeApplication: true,
      reason: `Matched known ATS host (${host})`,
      fieldCount: 0,
    };
  }

  const fields = scanFormFields(doc);
  let matched = 0;
  let hasResumeFile = false;

  for (const field of fields) {
    const res = classifyField({
      label: field.label,
      normalizedLabel: field.normalizedLabel,
      sectionHeading: field.sectionHeading,
      placeholder: field.placeholder,
      name: field.name,
      domId: field.domId,
      autocomplete: field.autocomplete,
      kind: field.kind,
    });
    if (res.key === 'resume') {
      hasResumeFile = true;
    }
    if (res.key && res.confidence >= 0.6) {
      matched++;
    }
  }

  if (matched >= 3 || hasResumeFile) {
    return {
      looksLikeApplication: true,
      reason: hasResumeFile
        ? 'Found resume/CV upload field'
        : `Found ${matched} recognizable application fields`,
      fieldCount: fields.length,
    };
  }

  return {
    looksLikeApplication: false,
    reason: 'Fewer than 3 recognizable application fields',
    fieldCount: fields.length,
  };
}
