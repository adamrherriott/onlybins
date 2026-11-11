import { createFileRoute, Link } from '@tanstack/react-router';
import { useState } from 'react';
import { Heart, Trophy, Info } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PageHeading, useDemo } from '@/components/onlybins';
import { pageHead } from '@/lib/demo';

export const Route = createFileRoute('/binboard')({ head: () => pageHead('The Binboard', 'Meet the finest bins. Explore the OnlyBins leaderboard preview.'), component: Binboard });
function Binboard() {
  const [period, setPeriod] = useState('Weekly');
  const { bins, decisions } = useDemo();
  const ranked = bins.filter(bin => bin.status === 'approved' && decisions[bin.id] === 'love').sort((a, b) => a.id.localeCompare(b.id));
  return <><PageHeading title="The Binboard" subtitle="Good bins. Great expectations." /><div className="flex flex-wrap items-center justify-between gap-3"><div className="period-tabs" role="group" aria-label="Competition period">{['Weekly', 'Monthly', 'Yearly', 'All time'].map(value => <Button variant={period === value ? 'default' : 'ghost'} key={value} onClick={() => setPeriod(value)} className="rounded-full">{value}</Button>)}</div><span className="eyebrow">{period === 'All time' ? 'All-time demo results' : 'Provisional · Demo results'}</span></div>{ranked.length ? <div>{ranked.map((bin, index) => <Link to="/bin/$id" params={{ id: bin.id }} className="rank-row" key={bin.id}><span className="rank-number">{index + 1}</span><img src={bin.image} alt={bin.title} width={1024} height={1280} loading="lazy" /><div><h3>{bin.title}</h3><p>{bin.city}, {bin.country}</p><p>@{bin.username} · Fictional sample</p></div><div><strong className="flex items-center gap-1 text-sm"><Heart size={15} className="text-primary" /> 1 love</strong><p>1 decision</p></div><div className="approval"><strong>100%</strong><p>approval</p></div></Link>)}</div> : <div className="empty-state"><Trophy size={45} className="text-secondary" /><h2>A podium waiting for its stars.</h2><p>Love a sample bin in Discover to see it here.</p><Button asChild><Link to="/">Find a favourite <Heart /></Link></Button></div>}<div className="side-rule" /><div className="flex gap-3 items-start text-muted-foreground text-sm"><Info size={19} className="shrink-0 mt-0.5" /><div><p>Every love counts. Even the first one.</p><p className="sample-note mt-2">These totals come only from your demo decisions, not real community activity. Period views share this temporary demo tally. Live UTC competitions, Wilson confidence ranking and historical results arrive in Stage 3.</p></div></div></>;
}