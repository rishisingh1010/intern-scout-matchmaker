import { QueryClient } from '@tanstack/react-query';
import { createMemoryHistory, createRouter, RouterProvider } from '@tanstack/react-router';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { emptyProfile } from '@/lib/internships';
import { routeTree } from '@/routeTree.gen';
import { Route as rootRoute } from '@/routes/__root';

// Unit tests render the workspace, not the document shell or remote stylesheets.
Object.assign(rootRoute.options, { shellComponent: ({ children }: { children: React.ReactNode }) => children });
rootRoute.update({ head: () => ({}) });

const calls = vi.hoisted(() => ({ start: vi.fn(), poll: vi.fn() }));
vi.mock('@/lib/tinyfish.functions', () => ({ startInternshipSearch: calls.start, pollInternshipSearch: calls.poll }));
vi.mock('@tanstack/react-start', async importOriginal => ({ ...await importOriginal<typeof import('@tanstack/react-start')>(), useServerFn: (fn: unknown) => fn }));
vi.mock('@/components/internmatch/profile-context', () => ({
  ProfileProvider: ({ children }: { children: React.ReactNode }) => children,
  useProfile: () => ({ profile: { ...emptyProfile, skills: ['Python'], roles: 'Engineering Intern', degree: 'B.Tech', graduationYear: '2028', searchMode: 'discover' }, setProfile: vi.fn() }),
}));
afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe('Automatic internship search navigation', () => {
  it('leaves loading and displays an honest empty completed search', async () => {
    calls.start.mockResolvedValue({ ok: true, status: 'completed', internships: [] });
    const router = createRouter({ routeTree, history: createMemoryHistory({ initialEntries: ['/internships?run=true'] }), context: { queryClient: new QueryClient() } });
    render(<RouterProvider router={router} />);
    expect(await screen.findByRole('heading', { name: '0 internships found' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'No matches this time' })).toBeInTheDocument();
    expect(calls.start).toHaveBeenCalledTimes(1);
    expect(calls.poll).not.toHaveBeenCalled();
  });
  it('leaves loading and shows a recoverable provider failure', async () => {
    calls.start.mockResolvedValue({ ok: false, message: 'TinyFish is busy. Please try again shortly.' });
    const router = createRouter({ routeTree, history: createMemoryHistory({ initialEntries: ['/internships?run=true'] }), context: { queryClient: new QueryClient() } });
    render(<RouterProvider router={router} />);
    expect(await screen.findByRole('heading', { name: 'We couldn’t complete your search' })).toBeInTheDocument();
    expect(screen.getByText('TinyFish is busy. Please try again shortly.', { exact: true })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeEnabled();
    expect(calls.start).toHaveBeenCalledTimes(1);
  });
  it('polls the returned capability and displays a completed empty search', async () => {
    calls.start.mockResolvedValue({ ok: true, status: 'pending', token: 'test-only-capability' });
    calls.poll.mockResolvedValue({ ok: true, status: 'completed', internships: [] });
    const router = createRouter({ routeTree, history: createMemoryHistory({ initialEntries: ['/internships?run=true'] }), context: { queryClient: new QueryClient() } });
    render(<RouterProvider router={router} />);
    expect(await screen.findByRole('heading', { name: '0 internships found' }, { timeout: 5000 })).toBeInTheDocument();
    expect(calls.poll).toHaveBeenCalledWith({ data: { token: 'test-only-capability' } });
    expect(calls.start).toHaveBeenCalledTimes(1);
  });
  it('displays a polling failure instead of remaining stuck on loading', async () => {
    calls.start.mockResolvedValue({ ok: true, status: 'pending', token: 'test-only-capability' });
    calls.poll.mockResolvedValue({ ok: false, message: 'This search has expired or is invalid. Start a new search.' });
    const router = createRouter({ routeTree, history: createMemoryHistory({ initialEntries: ['/internships?run=true'] }), context: { queryClient: new QueryClient() } });
    render(<RouterProvider router={router} />);
    expect(await screen.findByRole('heading', { name: 'We couldn’t complete your search' }, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.getByText('This search has expired or is invalid. Start a new search.')).toBeInTheDocument();
    expect(calls.poll).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });
});
