import { afterEach, describe, expect, it, vi } from 'vitest';
import { emptyProfile } from '@/lib/internships';
import { searchProfileSchema, parseTinyFishResult, monthlyInrStipend } from '@/lib/tinyfish';
import { buildSearchTask, signJob, verifyJob, startTinyFishSearch, pollTinyFishSearch, searchFailure } from '@/lib/tinyfish.server';

const profile = { ...emptyProfile, skills: ['React'], roles: 'Developer', degree: 'B.Tech', graduationYear: '2027' };
const testSecret = 'unit-test-signing-value-only';
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('TinyFish search boundary', () => {
  it('preserves actionable authorization failures without leaking unknown errors to visitors or logs', () => {
    const logger = vi.spyOn(console, 'error').mockImplementation(() => {});
    const message = 'TinyFish rejected the search authorization. Please check the saved API key and account permissions.';
    expect(searchFailure(new Error(message), 'start')).toEqual({ ok: false, message });
    const result = searchFailure(new Error('private-provider-details'), 'poll');
    expect(result.ok).toBe(false);
    expect(JSON.stringify(result)).not.toContain('private-provider-details');
    expect(JSON.stringify(logger.mock.calls)).not.toContain('private-provider-details');
  });
  it('returns a clear recoverable response for a provider timeout', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(searchFailure(new DOMException('private-provider-details', 'TimeoutError'), 'poll')).toEqual({ ok: false, message: 'TinyFish took too long to respond. Please try again shortly.' });
  });
  it('rejects invalid and oversized student input before provider calls', () => {
    expect(searchProfileSchema.safeParse(emptyProfile).success).toBe(false);
    expect(searchProfileSchema.safeParse({ ...profile, resume: 'a'.repeat(12001) }).success).toBe(false);
    expect(searchProfileSchema.safeParse(profile).success).toBe(true);
  });
  it('preserves target company mode and never asks to apply or fabricate listings', () => {
    const task = buildSearchTask({ ...profile, searchMode: 'companies', companies: 'Requested employer' });
    expect(task.url).toContain('Requested%20employer');
    expect(task.goal).toContain('Only include the requested target companies');
    expect(task.goal).toContain('Never invent');
    expect(task.goal).toContain('Do not sign in, apply, submit forms');
    expect(task.goal).not.toContain('resume');
  });
  it('limits work to five unique listings and only seven essential fields', () => {
    const task = buildSearchTask(profile);
    expect(task.goal).toContain('at most 5 unique');
    expect(task.goal).toContain('Stop immediately after 5');
    expect(task.goal).toContain('Do not revisit pages');
    expect(task.agent_config.max_duration_seconds).toBe(120);
    expect(Object.keys(task.output_schema.properties.internships.items.properties)).toEqual(['company', 'title', 'requiredSkills', 'location', 'stipend', 'deadline', 'applicationUrl']);
  });
  it('deduplicates listings, preserves apply URLs, limits results to five, and computes skills locally', () => {
    const listings = Array.from({ length: 6 }, (_, index) => ({
      company: `Fixture ${index}`, title: 'Engineering Intern', requiredSkills: ['React', 'SQL'], location: 'India',
      stipend: '₹15,000/month', deadline: 'Not specified', applicationUrl: `https://example.com/jobs/${index}`,
    }));
    const result = parseTinyFishResult({ internships: [
      { ...listings[0], applicationUrl: 'https://example.com/jobs/0?utm_source=test' },
      ...listings,
    ] }, ['React']);
    expect(result).toHaveLength(5);
    expect(result[0]).toMatchObject({ applicationUrl: 'https://example.com/jobs/0?utm_source=test', matchedSkills: ['React'], missingSkills: ['SQL'], match: 50, stipend: 15000, source: 'example.com' });
    expect(new Set(result.map(item => `${item.company}|${item.title}`)).size).toBe(5);
  });
  it('only derives numeric filters from explicit monthly INR stipends', () => {
    expect(monthlyInrStipend('₹15,000/month')).toBe(15000);
    expect(monthlyInrStipend('INR 12000 per month')).toBe(12000);
    expect(monthlyInrStipend('₹15,000 total')).toBe(0);
    expect(monthlyInrStipend('$100/month')).toBe(0);
    expect(monthlyInrStipend('Not disclosed')).toBe(0);
  });
  it('requires a valid unexpired capability for job access', async () => {
    const token = await signJob('run-test', testSecret, 1000);
    expect(await verifyJob(token, testSecret, 2000)).toBe('run-test');
    await expect(verifyJob(token, testSecret, 601000)).rejects.toThrow('expired');
    await expect(verifyJob(`${token}tampered`, testSecret, 2000)).rejects.toThrow('invalid');
    await expect(verifyJob(token, 'other-test-signing-value', 2000)).rejects.toThrow('invalid');
  });
  it('starts asynchronously with credentials only on the outgoing provider request', async () => {
    const fetcher = vi.fn().mockResolvedValue(Response.json({ run_id: 'run-test', error: null }));
    vi.stubGlobal('fetch', fetcher);
    const result = await startTinyFishSearch(profile, 'unit-test-provider-value', testSecret);
    expect(fetcher.mock.calls[0]?.[0]).toBe('https://agent.tinyfish.ai/v1/automation/run-async');
    expect(fetcher.mock.calls[0]?.[1].headers['X-API-Key']).toBe('unit-test-provider-value');
    expect(result.ok && result.status === 'pending').toBe(true);
    expect(JSON.stringify(result)).not.toContain('unit-test-provider-value');
  });
  it('does not call the provider for an invalid polling capability', async () => {
    const fetcher = vi.fn(); vi.stubGlobal('fetch', fetcher);
    await expect(pollTinyFishSearch('invalid', 'unit-test-provider-value', testSecret)).rejects.toThrow();
    expect(fetcher).not.toHaveBeenCalled();
  });
  it('polls the documented run endpoint and returns an honest empty completed result', async () => {
    const fetcher = vi.fn().mockResolvedValue(Response.json({ run_id: 'run-test', status: 'COMPLETED', result: { internships: [] } }));
    vi.stubGlobal('fetch', fetcher);
    const token = await signJob('run-test', testSecret);
    expect(await pollTinyFishSearch(token, 'unit-test-provider-value', testSecret)).toEqual({ ok: true, status: 'completed', internships: [] });
    expect(fetcher.mock.calls[0]?.[0]).toBe('https://agent.tinyfish.ai/v1/runs/run-test?screenshots=none&html=none');
  });
  it('keeps running jobs pending', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ run_id: 'run-test', status: 'RUNNING' })));
    const token = await signJob('run-test', testSecret);
    expect(await pollTinyFishSearch(token, 'unit-test-provider-value', testSecret)).toEqual({ ok: true, status: 'pending', token });
  });
  it('rejects failed jobs without exposing raw provider errors', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ run_id: 'run-test', status: 'FAILED', error: { message: 'private-provider-details' } })));
    await expect(pollTinyFishSearch(await signJob('run-test', testSecret), 'unit-test-provider-value', testSecret)).rejects.toThrow('could not complete');
  });
  it('rejects malformed output instead of turning it into fabricated results', () => {
    expect(() => parseTinyFishResult({ internships: [{ title: 'Incomplete' }] })).toThrow('valid internship data');
    expect(() => parseTinyFishResult(null)).toThrow();
  });
  it('rejects another run ID even if the provider returns it', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ run_id: 'other-run', status: 'COMPLETED', result: { internships: [] } })));
    await expect(pollTinyFishSearch(await signJob('run-test', testSecret), 'unit-test-provider-value', testSecret)).rejects.toThrow('unexpected');
  });
  it('never displays a non-HTTPS application link', () => {
    // Synthetic output solely to exercise URL validation; never rendered by the app.
    const listing = { company: 'Test fixture', title: 'Test', location: 'Not specified', requiredSkills: [], stipend: 'Not disclosed', deadline: 'Not specified', applicationUrl: 'javascript:alert(1)' };
    expect(parseTinyFishResult({ internships: [listing] })).toEqual([]);
    expect(parseTinyFishResult({ internships: [{ ...listing, applicationUrl: 'https://example.com/apply' }] })).toHaveLength(1);
  });
  it('rejects authorization failures without forwarding provider response bodies', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('private-provider-details', { status: 401 })));
    await expect(startTinyFishSearch(profile, 'unit-test-provider-value', testSecret)).rejects.toThrow('authorization');
  });
});