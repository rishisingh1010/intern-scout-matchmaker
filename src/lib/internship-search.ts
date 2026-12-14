import type { StudentProfile } from './internships';
import type { TinyFishSearchResult } from './tinyfish';

export const SEARCH_TIMEOUT_MESSAGE = 'This search is taking too long. Retry to start a new search with narrower preferences.';
export const SEARCH_TIMEOUT_MS = 210_000;

type StartSearch = (input: { data: StudentProfile }) => Promise<TinyFishSearchResult>;
type PollSearch = (input: { data: { token: string; skills?: string[] } }) => Promise<TinyFishSearchResult>;
type Wait = (milliseconds: number, signal: AbortSignal) => Promise<void>;

const wait: Wait = (milliseconds, signal) => new Promise<void>((resolve, reject) => {
  const onAbort = () => { clearTimeout(timer); reject(new Error('Search stopped.')); };
  const timer = setTimeout(() => { signal.removeEventListener('abort', onAbort); resolve(); }, milliseconds);
  signal.addEventListener('abort', onAbort, { once: true });
});

export function nextPollDelay(attempt: number) {
  return Math.min(8000, Math.round(1500 * 1.5 ** Math.max(0, attempt - 1)));
}

interface SearchOptions {
  student: StudentProfile;
  start: StartSearch;
  poll: PollSearch;
  signal: AbortSignal;
  onProgress: (message: string) => void;
  timeoutMs?: number;
  now?: () => number;
  wait?: Wait;
}

export async function runInternshipSearch({ student, start, poll, signal, onProgress, timeoutMs = SEARCH_TIMEOUT_MS, now = Date.now, wait: pause = wait }: SearchOptions) {
  const deadline = now() + timeoutMs;
  onProgress('Starting a focused search for your top 5 matches…');
  let result = await start({ data: student });
  let attempt = 0;
  while (result.ok && result.status === 'pending') {
    signal.throwIfAborted();
    if (now() >= deadline) throw new Error(SEARCH_TIMEOUT_MESSAGE);
    attempt += 1;
    onProgress(attempt < 3 ? 'Checking prioritized internship sources…' : 'Verifying unique roles and application links…');
    await pause(nextPollDelay(attempt), signal);
    signal.throwIfAborted();
    if (now() >= deadline) throw new Error(SEARCH_TIMEOUT_MESSAGE);
    result = await poll({ data: { token: result.token, skills: student.skills } });
  }
  signal.throwIfAborted();
  if (!result.ok) throw new Error(result.message);
  return result.internships;
}
