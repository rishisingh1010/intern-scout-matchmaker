import { describe, expect, it, vi } from 'vitest';
import { emptyProfile } from '@/lib/internships';
import { nextPollDelay, runInternshipSearch, SEARCH_TIMEOUT_MESSAGE } from '@/lib/internship-search';

const student = { ...emptyProfile, skills: ['React'], roles: 'Developer', degree: 'B.Tech', graduationYear: '2028' };
const pending = { ok: true, status: 'pending', token: 'test-capability' } as const;

describe('Focused internship search lifecycle', () => {
  it('backs off from 1.5 seconds to an 8-second ceiling', () => {
    expect([1, 2, 3, 4, 5, 6, 20].map(nextPollDelay)).toEqual([1500, 2250, 3375, 5063, 7594, 8000, 8000]);
  });
  it('starts one job, forwards skills for local matching, and stops polling as soon as results complete', async () => {
    const start = vi.fn().mockResolvedValue(pending);
    const poll = vi.fn()
      .mockResolvedValueOnce(pending)
      .mockResolvedValueOnce({ ok: true, status: 'completed', internships: [] });
    const waits: number[] = [];
    let time = 0;
    const result = await runInternshipSearch({
      student, start, poll, signal: new AbortController().signal, onProgress: vi.fn(), now: () => time,
      wait: async milliseconds => { waits.push(milliseconds); time += milliseconds; },
    });
    expect(result).toEqual([]);
    expect(start).toHaveBeenCalledTimes(1);
    expect(poll).toHaveBeenCalledTimes(2);
    expect(poll).toHaveBeenLastCalledWith({ data: { token: 'test-capability', skills: ['React'] } });
    expect(waits).toEqual([1500, 2250]);
  });
  it('times out without starting another job or making an extra poll', async () => {
    const start = vi.fn().mockResolvedValue(pending);
    const poll = vi.fn().mockResolvedValue(pending);
    let time = 0;
    await expect(runInternshipSearch({
      student, start, poll, signal: new AbortController().signal, onProgress: vi.fn(), timeoutMs: 2000, now: () => time,
      wait: async milliseconds => { time += milliseconds; },
    })).rejects.toThrow(SEARCH_TIMEOUT_MESSAGE);
    expect(start).toHaveBeenCalledTimes(1);
    expect(poll).toHaveBeenCalledTimes(1);
  });
  it('reports distinct source-checking and link-verification progress', async () => {
    const progress = vi.fn();
    let time = 0;
    await runInternshipSearch({
      student, start: vi.fn().mockResolvedValue(pending), poll: vi.fn().mockResolvedValue({ ok: true, status: 'completed', internships: [] }),
      signal: new AbortController().signal, onProgress: progress, now: () => time,
      wait: async milliseconds => { time += milliseconds; },
    });
    expect(progress).toHaveBeenCalledWith('Starting a focused search for your top 5 matches…');
    expect(progress).toHaveBeenCalledWith('Checking prioritized internship sources…');
  });
});
