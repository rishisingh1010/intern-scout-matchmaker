import { z } from 'zod';
import { validateProfile, type Internship } from './internships';

const text = z.string().max(1000);
export const searchProfileSchema = z.object({
  skills: z.array(z.string().max(100)).min(1).max(30), roles: text,
  degree: text, graduationYear: z.string().max(10), location: text,
  workMode: text, duration: text, stipend: z.string().max(30),
  domains: z.array(z.string().max(100)).max(30), resume: z.string().max(12000),
  searchMode: z.enum(['discover', 'companies', 'hybrid']), companies: z.string().max(2000),
}).superRefine((profile, ctx) => {
  const error = validateProfile(profile);
  if (error) ctx.addIssue({ code: 'custom', message: error });
});
export const jobTokenSchema = z.object({ token: z.string().min(1).max(1500), skills: z.array(z.string().max(100)).max(30).optional() });
export type TinyFishSearchResult =
  | { ok: true; status: 'pending'; token: string }
  | { ok: true; status: 'completed'; internships: Internship[] }
  | { ok: false; message: string };

const providerListingSchema = z.object({
  company: z.string().trim().min(1).max(300),
  title: z.string().trim().min(1).max(300),
  requiredSkills: z.array(z.string().trim().min(1).max(100)).max(30),
  location: z.string().trim().min(1).max(500),
  stipend: z.string().trim().min(1).max(300),
  deadline: z.string().trim().min(1).max(300),
  applicationUrl: z.string().trim().min(1).max(2048),
});
const providerResultSchema = z.object({ internships: z.array(providerListingSchema).max(10) });

function normalized(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9+#]/g, '');
}

export function monthlyInrStipend(value: string) {
  if (!/(?:₹|\bINR\b|\bRs\.?)/i.test(value) || !/(?:(?:\/|per\s*)(?:month|mo)\b|\bmonthly\b)/i.test(value)) return 0;
  const match = value.replace(/,/g, '').match(/(?:₹|\bINR\b|\bRs\.?)\s*(\d+(?:\.\d+)?)/i);
  return match?.[1] ? Number(match[1]) : 0;
}

function applicationKey(value: string) {
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.username || url.password) return null;
  url.hash = '';
  for (const key of [...url.searchParams.keys()]) if (/^(utm_|ref$|source$)/i.test(key)) url.searchParams.delete(key);
  url.searchParams.sort();
  return url.href.replace(/\/$/, '');
}

export function parseTinyFishResult(value: unknown, studentSkills: string[] = []) {
  const result = providerResultSchema.safeParse(value);
  if (!result.success) throw new Error('TinyFish did not return valid internship data. Please try again.');
  const skills = new Set(studentSkills.map(normalized));
  const seen = new Set<string>();
  const internships: Internship[] = [];
  for (const item of result.data.internships) {
    let url: URL;
    let linkKey: string | null;
    try { url = new URL(item.applicationUrl); linkKey = applicationKey(item.applicationUrl); }
    catch { continue; }
    if (!linkKey) continue;
    const listingKey = normalized(`${item.company}|${item.title}|${item.location}`);
    if (seen.has(linkKey) || seen.has(listingKey)) continue;
    seen.add(linkKey); seen.add(listingKey);
    const matchedSkills = item.requiredSkills.filter(skill => skills.has(normalized(skill)));
    const missingSkills = item.requiredSkills.filter(skill => !skills.has(normalized(skill)));
    internships.push({
      id: linkKey,
      company: item.company,
      title: item.title,
      location: item.location,
      workMode: 'Not specified',
      match: item.requiredSkills.length ? Math.round(matchedSkills.length / item.requiredSkills.length * 100) : 0,
      requiredSkills: item.requiredSkills,
      matchedSkills,
      missingSkills,
      stipend: monthlyInrStipend(item.stipend),
      stipendLabel: item.stipend,
      duration: 'Not specified',
      eligibility: 'Not specified',
      deadline: item.deadline,
      source: url.hostname.replace(/^www\./, ''),
      applicationUrl: item.applicationUrl,
      domain: 'Not specified',
      status: 'Open',
    });
    if (internships.length === 5) break;
  }
  return internships;
}
