import { z } from 'zod';

export type SearchMode = 'discover' | 'companies' | 'hybrid';
export const modeLabels: Record<SearchMode, string> = { discover: 'Discover for me', companies: 'My target companies', hybrid: 'Hybrid' };
export interface StudentProfile {
  skills: string[]; roles: string; degree: string; graduationYear: string; location: string;
  workMode: string; duration: string; stipend: string; domains: string[]; resume: string;
  searchMode: SearchMode; companies: string;
}
export const emptyProfile: StudentProfile = {
  skills: [], roles: '', degree: '', graduationYear: '', location: '', workMode: 'Any',
  duration: 'Any', stipend: '', domains: [], resume: '', searchMode: 'hybrid', companies: '',
};
export function profileCompletion(profile: StudentProfile) {
  const fields = [profile.skills.length > 0, !!profile.roles.trim(), !!profile.degree.trim(), !!profile.graduationYear, !!profile.location.trim(), profile.domains.length > 0];
  return Math.round(fields.filter(Boolean).length / fields.length * 100);
}
export function validateProfile(profile: StudentProfile): string | null {
  if (!profile.skills.length) return 'Add at least one skill to help us find your match.';
  if (!profile.roles.trim()) return 'Add a preferred role to guide your search.';
  if (!profile.degree.trim() || !profile.graduationYear) return 'Add your degree and graduation year.';
  if (profile.searchMode === 'companies' && !profile.companies.trim()) return 'Add at least one company or career page URL.';
  return null;
}
export const internshipSchema = z.object({
  id: z.string(), company: z.string(), title: z.string(), location: z.string(), workMode: z.string(),
  match: z.number().min(0).max(100), requiredSkills: z.array(z.string()), matchedSkills: z.array(z.string()), missingSkills: z.array(z.string()),
  stipend: z.number().nonnegative(), stipendLabel: z.string(), duration: z.string(), eligibility: z.string(),
  deadline: z.string(), source: z.string(), applicationUrl: z.string().url(), domain: z.string(), status: z.string(),
});
export type Internship = z.infer<typeof internshipSchema>;
export interface InternshipFilters { workMode: string; location: string; minMatch: number; stipend: number; domain: string; status: string }
export function filterInternships(items: Internship[], filters: InternshipFilters) {
  return items.filter(item => (!filters.workMode || item.workMode === filters.workMode)
    && (!filters.location || item.location.toLowerCase().includes(filters.location.toLowerCase()))
    && item.match >= filters.minMatch && item.stipend >= filters.stipend
    && (!filters.domain || item.domain === filters.domain) && (!filters.status || item.status === filters.status));
}
export function safeApplicationUrl(value: string) {
  try { const url = new URL(value); return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null; } catch { return null; }
}
