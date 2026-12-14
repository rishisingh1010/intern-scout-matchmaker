import { Link, useRouterState } from '@tanstack/react-router';
import { ArrowUpRight, BriefcaseBusiness, ChevronRight, Compass, GraduationCap, LayoutDashboard, Menu, ShieldCheck, Sparkles, UserRound, X } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { profileCompletion } from '@/lib/internships';
import { useProfile } from './profile-context';

export function BrandMark({ small = false }: { small?: boolean }) {
  return <span className={`brand-mark ${small ? 'small' : ''}`}><GraduationCap size={small ? 19 : 23} strokeWidth={1.8} /><span className="brand-spark"><Sparkles size={10} /></span></span>;
}
export function AppShell({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: state => state.location.pathname });
  const [open, setOpen] = useState(false);
  const { profile } = useProfile();
  const completion = profileCompletion(profile);
  const nav = [{ to: '/', label: 'Overview', icon: LayoutDashboard }, { to: '/profile', label: 'My profile', icon: UserRound }, { to: '/internships', label: 'Find internships', icon: Compass }] as const;
  const title = pathname === '/profile' ? 'My profile' : pathname === '/internships' ? 'Find internships' : 'Overview';
  return <div className="app-layout">
    {open && <button className="sidebar-backdrop" aria-label="Close navigation" onClick={() => setOpen(false)} />}
    <aside className={`sidebar ${open ? 'is-open' : ''}`}>
      <Link to="/" className="brand" onClick={() => setOpen(false)}><BrandMark /><span>InternMatch <span className="brand-ai">AI</span></span></Link>
      <div className="workspace-label">YOUR WORKSPACE</div>
      <nav aria-label="Main navigation">{nav.map(({ to, label, icon: Icon }) => <Link key={to} to={to} onClick={() => setOpen(false)} className={`nav-item ${pathname === to ? 'active' : ''}`}><Icon size={19} /><span>{label}</span>{pathname === to && <span className="nav-dot" />}</Link>)}</nav>
      <div className="sidebar-note"><div className="note-icon"><Sparkles size={19} /></div><h3>A little you. A better match.</h3><p>Your skills are the starting point. Your next opportunity is out there.</p><Link to="/profile" onClick={() => setOpen(false)}>Build your profile <ArrowUpRight size={15} /></Link></div>
      <div className="sidebar-bottom"><div className="privacy-note"><ShieldCheck size={16} /><span>Your career, your control</span></div><div className="student-account"><span className="student-avatar"><GraduationCap size={20} /></span><div><strong>Student workspace</strong><span>Your next chapter</span></div><ChevronRight size={15} /></div></div>
    </aside>
    <div className="main-column"><header className="topbar"><div className="breadcrumbs"><button className="mobile-menu icon-button" aria-label={open ? 'Close menu' : 'Open menu'} onClick={() => setOpen(!open)}>{open ? <X size={20} /> : <Menu size={20} />}</button><span className="breadcrumb-home">Workspace</span><ChevronRight size={13} /><span>{title}</span></div><div className="topbar-right"><span className="student-badge"><span /> Built for students</span><span className="header-avatar"><GraduationCap size={18} /></span></div></header>
      <main className="page-content">{children}</main>
      <footer className="page-footer"><span>Made for your next big step.</span><span>InternMatch AI <span className="footer-dot">·</span> Discover your potential</span></footer>
    </div>
  </div>;
}
