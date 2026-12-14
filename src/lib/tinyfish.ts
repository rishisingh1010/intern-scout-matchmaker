import { z } from 'zod';
import { internshipSchema, validateProfile } from './internships';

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
export const jobTokenSchema = z.object({ token: z.string().min(1).max(1500) });
export type TinyFishSearchResult =
  | { ok: true; status: 'pending'; token: string }
  | { ok: true; status: 'completed'; internships: z.infer<typeof internshipSchema>[] }
  | { ok: false; message: string };

export function parseTinyFishResult(value: unknown) {
  const result = z.object({ internships: z.array(internshipSchema).max(30) }).safeParse(value);
  if (!result.success) throw new Error('TinyFish did not return valid internship data. Please try again.');
  return result.data.internships.filter(item => {
    try { const url = new URL(item.applicationUrl); return url.protocol === 'https:' && !url.username && !url.password; }
    catch { return false; }
  });
}