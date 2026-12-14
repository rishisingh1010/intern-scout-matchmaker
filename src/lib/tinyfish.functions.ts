import { createServerFn } from '@tanstack/react-start';
import { jobTokenSchema, searchProfileSchema, type TinyFishSearchResult } from './tinyfish';

export const startInternshipSearch = createServerFn({ method: 'POST' })
  .inputValidator(searchProfileSchema)
  .handler(async ({ data }): Promise<TinyFishSearchResult> => {
    const apiKey = process.env['TINYFISH_API_KEY'];
    const secret = process.env['TINYFISH_JOB_SECRET'];
    if (!apiKey || !secret) return { ok: false, message: 'TinyFish search is not configured. Please check the saved search secrets.' };
    const { startTinyFishSearch, searchFailure } = await import('./tinyfish.server');
    try {
      return await startTinyFishSearch(data, apiKey, secret);
    } catch (error) { return searchFailure(error, 'start'); }
  });

export const pollInternshipSearch = createServerFn({ method: 'POST' })
  .inputValidator(jobTokenSchema)
  .handler(async ({ data }): Promise<TinyFishSearchResult> => {
    const apiKey = process.env['TINYFISH_API_KEY'];
    const secret = process.env['TINYFISH_JOB_SECRET'];
    if (!apiKey || !secret) return { ok: false, message: 'TinyFish search is not configured. Please check the saved search secrets.' };
    const { pollTinyFishSearch, searchFailure } = await import('./tinyfish.server');
    try {
      return await pollTinyFishSearch(data.token, apiKey, secret, data.skills ?? []);
    } catch (error) { return searchFailure(error, 'poll'); }
  });