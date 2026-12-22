import type { AnswerTemplate, Profile } from '../schemas/profile';
import type { JobContext } from './jobContext';
import { normalizeLabel } from './labelResolver';

export const TEMPLATE_PLACEHOLDERS: Array<{ token: string; description: string }> = [
  { token: '{firstName}', description: 'First name' },
  { token: '{lastName}', description: 'Last name' },
  { token: '{fullName}', description: 'Full name' },
  { token: '{currentTitle}', description: 'Most recent job title' },
  { token: '{currentCompany}', description: 'Most recent company' },
  { token: '{totalYearsExperience}', description: 'Total years of experience' },
  { token: '{topSkills}', description: 'Top 5 skills joined naturally' },
  { token: '{allSkills}', description: 'All skills comma-separated' },
  { token: '{latestSchool}', description: 'Most recent school/university' },
  { token: '{latestDegree}', description: 'Most recent degree' },
  { token: '{summary}', description: 'Professional summary' },
  { token: '{company}', description: 'Detected company name (or "your company")' },
  { token: '{role}', description: 'Detected job title (or "this role")' },
  { token: '{location}', description: 'City / country' },
  { token: '{noticePeriod}', description: 'Notice period' },
  { token: '{expectedSalary}', description: 'Expected salary' },
  { token: '{linkedin}', description: 'LinkedIn URL' },
  { token: '{github}', description: 'GitHub URL' },
  { token: '{portfolio}', description: 'Portfolio URL' },
];

export function formatSkillsNaturally(skills: string[], max = 5): string {
  const top = skills.map((s) => s.trim()).filter(Boolean).slice(0, max);
  if (top.length === 0) return '';
  if (top.length === 1) return top[0] ?? '';
  if (top.length === 2) return `${top[0]} and ${top[1]}`;
  return `${top.slice(0, -1).join(', ')}, and ${top[top.length - 1]}`;
}

export function resolveTemplateBody(
  body: string,
  profile: Profile,
  jobContext: JobContext = { confidence: 0 },
): string {
  const fullName =
    profile.personal.fullName.trim() ||
    [profile.personal.firstName.trim(), profile.personal.lastName.trim()]
      .filter(Boolean)
      .join(' ');
  const firstExp = profile.experience?.[0];
  const firstEdu = profile.education?.[0];
  const location = [profile.personal.city, profile.personal.country]
    .map((s) => s.trim())
    .filter(Boolean)
    .join(', ');

  const replacements: Record<string, string> = {
    firstName: profile.personal.firstName.trim(),
    lastName: profile.personal.lastName.trim(),
    fullName,
    currentTitle: firstExp?.title.trim() || 'software professional',
    currentCompany: firstExp?.company.trim() || 'my current team',
    totalYearsExperience: profile.preferences.totalYearsExperience.trim() || 'several',
    topSkills: formatSkillsNaturally(profile.skills, 5) || 'relevant technologies',
    allSkills: profile.skills.join(', '),
    latestSchool: firstEdu?.school.trim() || '',
    latestDegree: firstEdu?.degree.trim() || '',
    summary: profile.summary.trim(),
    company: jobContext.company?.trim() || 'your company',
    role: jobContext.role?.trim() || 'this role',
    location: location || 'my current location',
    noticePeriod: profile.preferences.noticePeriod.trim() || 'standard notice',
    expectedSalary: profile.preferences.expectedSalary.trim() || 'market-aligned compensation',
    linkedin: profile.links.linkedin.trim(),
    github: profile.links.github.trim(),
    portfolio: profile.links.portfolio.trim() || profile.links.website.trim(),
  };

  let out = body.replace(/\{([a-zA-Z0-9_]+)\}/g, (_, key: string) => {
    return replacements[key] ?? '';
  });

  // Clean up empty parentheses like "()" or "on GitHub ()" and extra whitespace
  out = out
    .replace(/\(\s*\)/g, '')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/ +\./g, '.')
    .replace(/ +,/g, ',')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return out;
}

export function trimToMaxLength(
  text: string,
  maxLength?: number,
): { text: string; trimmed: boolean } {
  if (!maxLength || maxLength <= 0 || text.length <= maxLength) {
    return { text, trimmed: false };
  }

  const slice = text.slice(0, maxLength);
  // Try to cut at the last sentence boundary (. ! ?)
  const lastPeriod = Math.max(
    slice.lastIndexOf('. '),
    slice.lastIndexOf('! '),
    slice.lastIndexOf('? '),
    slice.endsWith('.') ? slice.length - 1 : -1,
  );
  if (lastPeriod >= Math.floor(maxLength * 0.4)) {
    return {
      text: slice.slice(0, lastPeriod + 1).trim(),
      trimmed: true,
    };
  }

  // Otherwise cut at last word boundary
  const lastSpace = slice.lastIndexOf(' ');
  if (lastSpace > 0) {
    return {
      text: slice.slice(0, lastSpace).trim(),
      trimmed: true,
    };
  }

  return { text: slice.trim(), trimmed: true };
}

export interface TemplateMatch {
  template: AnswerTemplate;
  confidence: number;
  reason: string;
}

function tokenOverlap(a: string, b: string): number {
  const ta = new Set(a.split(' ').filter(Boolean));
  const tb = new Set(b.split(' ').filter(Boolean));
  if (ta.size === 0 || tb.size === 0) return 0;
  let hits = 0;
  for (const t of ta) if (tb.has(t)) hits++;
  return hits / Math.max(ta.size, tb.size);
}

export function matchAnswerTemplate(
  label: string,
  templates: AnswerTemplate[],
): TemplateMatch | null {
  const norm = normalizeLabel(label);
  if (!norm) return null;

  let best: TemplateMatch | null = null;
  for (const tpl of templates) {
    if (!tpl.enabled) continue;
    for (const rawTrig of tpl.triggers) {
      const trig = normalizeLabel(rawTrig);
      if (!trig) continue;

      let score = 0;
      if (norm === trig || ` ${norm} `.includes(` ${trig} `)) {
        score = 0.7;
      } else {
        const overlap = tokenOverlap(norm, trig);
        if (overlap >= 0.55) {
          score = Math.min(0.68, 0.5 + overlap * 0.25);
        }
      }

      if (score > 0 && (!best || score > best.confidence)) {
        best = {
          template: tpl,
          confidence: Number(score.toFixed(2)),
          reason: `Template "${tpl.title}" matched "${rawTrig}"`,
        };
      }
    }
  }

  return best;
}
