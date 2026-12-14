import { createServerFn } from '@tanstack/react-start';
import { jobTokenSchema, searchProfileSchema, type TinyFishSearchResult } from './tinyfish';

export const startInternshipSearch = createServerFn({ method: 'POST' })
  .inputValidator(searchProfileSchema)
  .handler(async ({ data }): Promise<TinyFishSearchResult> => {
    const apiKey = process.env['TINYFISH_API_KEY'];
    const secret = process.env['TINYFISH_JOB_SECRET'];
    if (!apiKey || !secret) return { ok: false, message: 'TinyFish search is not configured. Please check the saved search secrets.' };
    try {
      const { startTinyFishSearch } = await import('./tinyfish.server');
      return await startTinyFishSearch(data, apiKey, secret);
    } catch { return { ok: false, message: 'TinyFish could not start your search. Please check your TinyFish account or try again shortly.' }; }
  });

export const pollInternshipSearch = createServerFn({ method: 'POST' })
  .inputValidator(jobTokenSchema)
  .handler(async ({ data }): Promise<TinyFishSearchResult> => {
    const apiKey = process.env['TINYFISH_API_KEY'];
    const secret = process.env['TINYFISH_JOB_SECRET'];
    if (!apiKey || !secret) return { ok: false, message: 'TinyFish search is not configured. Please check the saved search secrets.' };
    try {
      const { pollTinyFishSearch } = await import('./tinyfish.server');
      return await pollTinyFishSearch(data.token, apiKey, secret);
    } catch { return { ok: false, message: 'TinyFish could not retrieve your search. The search may have expired or failed. Please try again.' }; }
  });