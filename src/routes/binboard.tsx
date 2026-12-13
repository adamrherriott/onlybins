import { BattleArchive } from "@/components/battles";
import { createFileRoute, Link, useRouter, type ErrorComponentProps } from '@tanstack/react-router';
import { useSuspenseQuery } from '@tanstack/react-query';
import { Heart, MapPin, Trophy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ErrorState, Loading, PageHeading } from '@/components/onlybins';
import { friendlyError, pageHead } from '@/lib/bins';
import { binboardPeriods, parseBinboardPeriod } from '@/lib/binboard';
import { binboardQueryOptions } from '@/lib/binboard-query';

export const Route = createFileRoute('/binboard')({
  validateSearch: (search: Record<string, unknown>) => ({ period: parseBinboardPeriod(search['period']) }),
  loaderDeps: ({ search }) => ({ period: search.period }),
  loader: async ({ context, deps }) => { await context.queryClient.ensureQueryData(binboardQueryOptions(deps.period)); },
  head: () => pageHead('The Binboard – most-loved bins', 'The world’s most-loved bins. Explore weekly, monthly, yearly and all-time OnlyBins rankings and find your next bin crush.', { path: '/binboard' }),
  pendingComponent: () => <Loading label="Finding the most-loved bins…" />,
  errorComponent: BinboardError,
  component: Binboard,
});
function BinboardError({ error }: ErrorComponentProps) {
  const router = useRouter();
  return <ErrorState message={friendlyError(error)} onRetry={() => void router.invalidate()} />;
}
function Binboard() {
  const { period } = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data: bins } = useSuspenseQuery(binboardQueryOptions(period));
  return <><PageHeading title="The Binboard" subtitle="Good bins. A whole lot of love." />
      <BattleArchive />
    <div className="period-tabs" role="group" aria-label="Leaderboard period">{binboardPeriods.map(p => <Button key={p.value} variant={period === p.value ? 'default' : 'outline'} aria-pressed={period === p.value} onClick={() => void navigate({ search: { period: p.value } })}>{p.label}</Button>)}</div>
    {bins.length ? <ol className="binboard-list" aria-label="Most-loved bins">{bins.map(b => <li key={b.id}><Link to="/bin/$id" params={{ id: b.id }} className="rank-row binboard-row"><span className="rank-number" aria-label={`Rank ${b.rank}`}>{b.rank}</span>{b.imageUrl ? <img src={b.imageUrl} alt={b.title} loading="lazy" decoding="async" /> : <div className="rank-photo-placeholder"><Trophy aria-label="Photo unavailable" /></div>}<div className="min-w-0"><h2>{b.title}</h2><p className="flex gap-1 items-center"><MapPin size={12} />{b.city}, {b.country}</p></div><span className="binboard-loves"><Heart size={16} className="text-primary" /><strong>{b.loveCount.toLocaleString()}</strong><span>{b.loveCount === 1 ? 'Love' : 'Loves'}</span></span></Link></li>)}</ol> : <div className="empty-state"><Trophy size={45} className="text-secondary" /><h2>No Loves yet.</h2><p>No approved bins have received a Love {period === 'all' ? 'yet' : 'in this period'}.</p><Button asChild><Link to="/">Discover bins</Link></Button></div>}
  </>;
}
