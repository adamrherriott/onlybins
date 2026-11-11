import { createContext, useContext, useState, type ReactNode } from 'react';
import { Link, useLocation } from '@tanstack/react-router';
import { Compass, Camera, Trophy, UserRound, Trash2, Heart } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { demoBins, type DemoBin } from '@/lib/demo';

type DemoState = { bins: DemoBin[]; decisions: Record<string, 'love' | 'pass'>; decide: (id: string, decision: 'love' | 'pass') => void; addBin: (bin: DemoBin) => void; removeBin: (id: string) => void; restart: () => void; };
const DemoContext = createContext<DemoState | null>(null);
export function DemoProvider({ children }: { children: ReactNode }) {
  const [bins, setBins] = useState(demoBins);
  const [decisions, setDecisions] = useState<Record<string, 'love' | 'pass'>>({});
  return <DemoContext.Provider value={{ bins, decisions, decide: (id, decision) => setDecisions(previous => previous[id] ? previous : { ...previous, [id]: decision }), addBin: bin => setBins(previous => [...previous, bin]), removeBin: id => setBins(previous => previous.filter(bin => bin.id !== id)), restart: () => setDecisions({}) }}>{children}</DemoContext.Provider>;
}
export function useDemo() {
  const state = useContext(DemoContext);
  if (!state) throw new Error('DemoProvider is required');
  return state;
}
const links = [{ to: '/', label: 'Discover', icon: Compass }, { to: '/upload', label: 'Upload', icon: Camera }, { to: '/binboard', label: 'The Binboard', icon: Trophy }, { to: '/my-onlybins', label: 'My OnlyBins', icon: UserRound }] as const;
function Navigation({ mobile = false }: { mobile?: boolean }) {
  const pathname = useLocation({ select: location => location.pathname });
  return <nav className={mobile ? 'mobile-nav' : 'desktop-nav flex items-center gap-2'} aria-label={mobile ? 'Mobile navigation' : 'Main navigation'}>{links.map(({ to, label, icon: Icon }) => <Link key={to} to={to} className={`nav-link ${pathname === to ? 'active' : ''}`} aria-current={pathname === to ? 'page' : undefined}><Icon /><span>{label}</span></Link>)}</nav>;
}
export function AppShell({ children }: { children: ReactNode }) {
  return <><header className="app-header"><div className="header-inner"><Link to="/" className="brand" aria-label="OnlyBins home"><span className="brand-icon"><Trash2 strokeWidth={2.2} /></span><span>Only<span>Bins</span></span></Link><Navigation /><Button asChild variant="ghost" size="icon" className="header-account rounded-full bg-accent" aria-label="My demo profile"><Link to="/my-onlybins"><UserRound /></Link></Button><span className="demo-pill md:hidden">Demo preview</span></div></header><main className="main-content">{children}<footer className="app-footer"><span>Some bins deserve to be seen.</span><span>OnlyBins · Snap it. Rate it. Love it.</span></footer></main><Navigation mobile /></>;
}
export function PageHeading({ title, subtitle }: { title: string; subtitle: string }) {
  return <div className="page-heading"><div><h1>{title}</h1><p>{subtitle}</p></div><span className="demo-pill"><Heart size={12} /> Demo preview</span></div>;
}