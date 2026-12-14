import { describe, expect, it } from 'vitest';
import { emptyProfile, filterInternships, hasSearchService, modeLabels, profileCompletion, safeApplicationUrl, searchInternships, SearchNotConnectedError, validateProfile, type Internship, type InternshipFilters } from '@/lib/internships';
const complete = { ...emptyProfile, skills: ['React'], roles: 'Developer', degree: 'B.Tech', graduationYear: '2027', location: 'Bengaluru', domains: ['Technology'] };
// Synthetic fixture only for filter tests, never rendered or returned by the app.
const fixture: Internship = { id: 'fixture', company: 'Test fixture', title: 'Test role', location: 'Bengaluru', workMode: 'Remote', match: 80, requiredSkills: ['React'], matchedSkills: ['React'], missingSkills: [], stipend: 15000, stipendLabel: '₹15,000/month', duration: '3 months', eligibility: 'Students', deadline: '2027-01-01', source: 'Test', applicationUrl: 'https://example.com/apply', domain: 'Technology', status: 'Open' };
const filters: InternshipFilters = { workMode: '', location: '', minMatch: 0, stipend: 0, domain: '', status: '' };
describe('Student profile rules', () => {
  it('defaults to Hybrid search', () => expect(modeLabels[emptyProfile.searchMode]).toBe('Hybrid'));
  it('starts empty and requires skills', () => { expect(profileCompletion(emptyProfile)).toBe(0); expect(validateProfile(emptyProfile)).toContain('skill'); });
  it('allows Hybrid without target companies', () => expect(validateProfile(complete)).toBeNull());
  it('requires a company in target-companies mode', () => expect(validateProfile({ ...complete, searchMode: 'companies' })).toContain('company'));
  it('allows discovery without company names', () => expect(validateProfile({ ...complete, searchMode: 'discover' })).toBeNull());
  it('computes completion from the six profile sections', () => { expect(profileCompletion(complete)).toBe(100); expect(profileCompletion({ ...emptyProfile, skills: ['React'] })).toBe(17); });
});
describe('Internship filters', () => {
  it('never fabricates an empty result set', () => expect(filterInternships([], filters)).toEqual([]));
  it.each([
    ['workMode', 'Hybrid'], ['location', 'Mumbai'], ['minMatch', 85], ['stipend', 16000], ['domain', 'Finance'], ['status', 'Closed'],
  ] as const)('filters by %s', (key, value) => expect(filterInternships([fixture], { ...filters, [key]: value })).toEqual([]));
  it('includes exact minimum match and stipend values', () => expect(filterInternships([fixture], { ...filters, minMatch: 80, stipend: 15000 })).toHaveLength(1));
  it('matches location case-insensitively', () => expect(filterInternships([fixture], { ...filters, location: 'bengaluru' })).toHaveLength(1));
});
describe('Real search boundary', () => {
  it('detects that live search is not configured', () => expect(hasSearchService()).toBe(false));
  it('explicitly reports a missing service instead of returning fake results', async () => await expect(searchInternships(complete)).rejects.toBeInstanceOf(SearchNotConnectedError));
  it('rejects unsafe application links', () => { expect(safeApplicationUrl('javascript:alert(1)')).toBeNull(); expect(safeApplicationUrl('https://example.com/apply')).toBe('https://example.com/apply'); });
});
