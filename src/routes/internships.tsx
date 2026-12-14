import { createFileRoute, Link, useRouterState } from '@tanstack/react-router';
import { useMutation } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { startInternshipSearch, pollInternshipSearch } from '@/lib/tinyfish.functions';
import { useEffect, useRef, useState } from 'react';
import { z } from 'zod';
import { ArrowRight, BriefcaseBusiness, CalendarDays, Check, Clock3, Compass, ExternalLink, Info, MapPin, RotateCcw, Search, ShieldCheck, SlidersHorizontal, Sparkles, X } from 'lucide-react';
import { useProfile } from '@/components/internmatch/profile-context';
import { filterInternships, modeLabels, safeApplicationUrl, validateProfile, type Internship, type StudentProfile } from '@/lib/internships';

export const Route = createFileRoute('/internships')({
  validateSearch: z.object({ workMode: z.string().optional(), location: z.string().optional(), minMatch: z.number().optional(), stipend: z.number().optional(), domain: z.string().optional(), status: z.string().optional(), run: z.boolean().optional() }),
  head: () => ({ meta: [{ title: 'Find internships — InternMatch AI' }, { name: 'description', content: 'Find your fit with personalized internship matches and transparent skill insights.' }, { property: 'og:title', content: 'Find your internship match — InternMatch AI' }, { property: 'og:description', content: 'Explore real internship opportunities tailored to you.' }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary_large_image' }] }),
  component: Internships,
});
function Internships() {
  const { profile } = useProfile();
  const filters = Route.useSearch();
  const navigate = Route.useNavigate();
  const attempted = useRef(false);
  const navigationReady = useRouterState({ select: state => state.status === 'idle' && !state.isLoading });
  const start = useServerFn(startInternshipSearch);
  const poll = useServerFn(pollInternshipSearch);
  const controller = useRef<AbortController | null>(null);
  const [progress, setProgress] = useState('Starting TinyFish search…');
  useEffect(() => () => controller.current?.abort(), []);
  const timestamp = useRef('');
  const mutation = useMutation({ mutationFn: async (student: StudentProfile) => {
    controller.current?.abort();
    const abort = new AbortController();
    controller.current = abort;
    setProgress('Starting TinyFish search…');
    let result = await start({ data: student });
    const deadline = Date.now() + 5 * 60 * 1000;
    while (result.ok && result.status === 'pending') {
      abort.signal.throwIfAborted();
      if (Date.now() >= deadline) throw new Error('This search is taking longer than expected. Please try again with narrower preferences.');
      setProgress('TinyFish is checking live listings. This can take a few minutes…');
      await new Promise<void>((resolve, reject) => {
        const onAbort = () => { clearTimeout(timer); reject(new Error('Search stopped.')); };
        const timer = setTimeout(() => { abort.signal.removeEventListener('abort', onAbort); resolve(); }, 3000);
        abort.signal.addEventListener('abort', onAbort, { once: true });
      });
      abort.signal.throwIfAborted();
      result = await poll({ data: { token: result.token } });
    }
    abort.signal.throwIfAborted();
    if (!result.ok) throw new Error(result.message);
    return result.internships;
  }, onMutate: () => { timestamp.current = new Date().toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }); } });
  const validation = validateProfile(profile);
  useEffect(() => { if (navigationReady && filters.run && !attempted.current && !validation) { attempted.current = true; mutation.mutate(profile); } }, [navigationReady, filters.run, validation, profile, mutation.mutate]);
  const update = (key: 'workMode' | 'location' | 'minMatch' | 'stipend' | 'domain' | 'status', value: string | number) => { void navigate({ to: '.', search: previous => ({ ...previous, [key]: value || undefined }), replace: true }); };
  const activeFilters = Boolean(filters.workMode || filters.location || filters.minMatch || filters.stipend || filters.domain || filters.status);
  const items = filterInternships(mutation.data ?? [], { workMode: filters.workMode ?? '', location: filters.location ?? '', minMatch: Math.max(0, Math.min(100, filters.minMatch ?? 0)), stipend: Math.max(0, filters.stipend ?? 0), domain: filters.domain ?? '', status: filters.status ?? '' });
  const startSearch = () => { if (validation) { void navigate({ to: '/profile' }); } else { mutation.mutate(profile); } };
  return <div className="entrance"><div className="page-heading"><div><div className="eyebrow">OPPORTUNITIES WITH YOUR NAME ON THEM</div><h1>Find your next big step<span className="heading-dot">.</span></h1><p>Not just a list of openings. A better way to find your fit.</p></div><Link to="/profile" className="button secondary-button">Edit profile <ArrowRight size={16} /></Link></div>
    <section className="search-summary panel"><span className="feature-icon blue"><Sparkles size={21} /></span><div><h2>Your personalized search</h2><p>{profile.skills.length ? `${profile.skills.length} skills · ${profile.roles || 'Add your preferred roles'}` : 'Add your skills and preferences to get started.'}</p></div><span className="search-mode-pill">{modeLabels[profile.searchMode]}</span><button className="button primary-button" disabled={mutation.isPending} onClick={startSearch}><Search size={17} />{mutation.isPending ? 'Searching…' : 'Find my internships'}</button></section>
    <div className="results-layout"><aside className="panel filters-panel"><div className="panel-heading"><h2><SlidersHorizontal size={17} /> Filters</h2><button className="text-button" onClick={() => void navigate({ to: '.', search: {}, replace: true })}>Reset</button></div><div className="filter-group"><label>Work mode</label>{['Remote', 'Hybrid', 'On-site'].map(mode => <label className="checkbox-row" key={mode}><input type="checkbox" checked={filters.workMode === mode} onChange={() => update('workMode', filters.workMode === mode ? '' : mode)} /><span>{mode}</span></label>)}</div><label className="field filter-group"><span className="field-label">Location</span><input value={filters.location ?? ''} placeholder="City or country" onChange={e => update('location', e.target.value)} /></label><label className="field filter-group"><span className="filter-range-label">Minimum match <strong>{Math.max(0, Math.min(100, filters.minMatch ?? 0))}%</strong></span><input type="range" min="0" max="100" step="5" value={Math.max(0, Math.min(100, filters.minMatch ?? 0))} onChange={e => update('minMatch', Number(e.target.value))} aria-label="Minimum match percentage" /><span className="range-ends"><span>0%</span><span>100%</span></span></label><label className="field filter-group"><span className="field-label">Minimum stipend (₹/month)</span><input type="number" min="0" value={filters.stipend ?? ''} placeholder="No minimum" onChange={e => update('stipend', Math.max(0, Number(e.target.value)))} /></label><label className="field filter-group"><span className="field-label">Preferred domain</span><input value={filters.domain ?? ''} placeholder="e.g. Technology" onChange={e => update('domain', e.target.value)} /></label><label className="field filter-group"><span className="field-label">Internship status</span><select value={filters.status ?? ''} onChange={e => update('status', e.target.value)}><option value="">All statuses</option><option>Open</option><option>Closing soon</option><option>Closed</option></select></label><div className="filter-note"><ShieldCheck size={17} /><p>Real sources.<br />Transparent opportunities.</p></div></aside>
    <section className="results-content" aria-label="Internship results"><div className="results-heading"><div><h2>{mutation.isSuccess ? `${items.length} internships found` : 'Your internship matches'}</h2><p>{timestamp.current ? `Last search attempt: ${timestamp.current}` : 'Your personalized opportunities will appear here.'}</p></div><span className="results-count">{mutation.isSuccess ? `${items.length} results` : 'Awaiting your search'}</span></div>
      {mutation.isPending ? <div role="status" className="loading-results"><div className="search-progress"><Sparkles size={18} /><div><strong>Searching for your next chapter</strong><p>{progress}</p></div><span className="loading-spinner" /></div>{[1, 2, 3].map(n => <div className="panel skeleton-card" key={n}><div className="skeleton skeleton-title" /><div className="skeleton skeleton-line" /><div className="skeleton skeleton-line short" /><div className="skeleton skeleton-footer" /></div>)}</div> : mutation.isError ? <div className="panel results-empty"><span className="large-empty-icon"><Info size={34} strokeWidth={1.4} /></span><span className="empty-eyebrow">LET’S TRY THAT AGAIN</span><h2>We couldn’t complete your search</h2><p>{mutation.error?.message}</p><Link to="/profile" className="button secondary-button">Review your profile <ArrowRight size={16} /></Link>{<button className="text-button retry-button" onClick={() => mutation.mutate(profile)}><RotateCcw size={15} /> Try again</button>}<div className="honest-note"><ShieldCheck size={14} /> Only real listings. No made-up matches.</div></div> : items.length ? <div className="internship-list">{items.map(item => <InternshipCard item={item} key={item.id} />)}</div> : <div className="panel results-empty"><div className="empty-orbits"><span className="large-empty-icon"><Compass size={37} strokeWidth={1.3} /></span><span className="empty-orbit-spark"><Sparkles size={16} /></span></div><span className="empty-eyebrow">YOUR FUTURE LOOKS BRIGHT</span><h2>{mutation.isSuccess ? 'No matches this time' : 'Great opportunities start with you'}</h2><p>{mutation.isSuccess ? 'Try broadening your preferences or adjusting your filters to discover more possibilities.' : 'Tell us about your skills, education, and ambitions. Your personalized internship matches will appear right here.'}</p>{mutation.isSuccess && activeFilters ? <button className="button secondary-button" onClick={() => void navigate({ to: '.', search: {}, replace: true })}>Clear filters <X size={15} /></button> : <Link to="/profile" className="button primary-button">{profile.skills.length ? 'Review your profile' : 'Build my profile'} <ArrowRight size={16} /></Link>}<div className="honest-note"><ShieldCheck size={14} /> Real listings only. Powered by TinyFish.</div></div>}
      <div className="results-tip"><Sparkles size={17} /><span>Your match is more than a number. You’ll see the skills you bring—and the ones you can grow.</span></div>
    </section></div></div>;
}
function InternshipCard({ item }: { item: Internship }) {
  const url = safeApplicationUrl(item.applicationUrl);
  return <article className="panel internship-card"><div className="internship-top"><span className="company-monogram">{item.company.slice(0, 1)}</span><div><span className="company-name">{item.company}</span><h2>{item.title}</h2></div><span className="match-badge"><Sparkles size={14} />{item.match}% match</span></div><div className="job-meta"><span><MapPin size={14} />{item.location}</span><span><BriefcaseBusiness size={14} />{item.workMode}</span><span><Clock3 size={14} />{item.duration}</span></div><div className="skills-block"><strong>Required skills</strong><div className="skills-row">{item.requiredSkills.map(skill => <span className="neutral-tag" key={skill}>{skill}</span>)}</div><strong>Matched skills</strong><div className="skills-row">{item.matchedSkills.length ? item.matchedSkills.map(skill => <span className="matched-tag" key={skill}><Check size={12} />{skill}</span>) : <span className="field-hint">No matching skills yet</span>}</div>{item.missingSkills.length > 0 && <><strong>Skills to grow</strong><div className="skills-row">{item.missingSkills.map(skill => <span className="missing-tag" key={skill}>{skill}</span>)}</div></>}</div><div className="job-details"><div><span>Stipend</span><strong>{item.stipendLabel}</strong></div><div><span>Eligibility</span><strong>{item.eligibility}</strong></div><div><span>Application deadline</span><strong>{item.deadline}</strong></div></div><div className="job-footer"><span>Source: {item.source}</span>{url && <a className="button primary-button" href={url} target="_blank" rel="noopener noreferrer">Apply directly <ExternalLink size={14} /></a>}</div></article>;
}
