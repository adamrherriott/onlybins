import { createFileRoute, Link } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { MapPin, Camera } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ErrorState, Loading, PageHeading } from '@/components/onlybins';
import { listApproved } from '@/lib/bins-api';
import { categoryLabel, friendlyError, pageHead } from '@/lib/bins';

export const Route = createFileRoute('/')({ head: () => pageHead('Discover', 'The world’s hottest bins. Discover approved bins shared by the OnlyBins community.'), component: Discover });
function Discover() {
  const q = useQuery({ queryKey: ['approved'], queryFn: () => listApproved() });
  return <><PageHeading title="Discover" subtitle="A little rubbish. A lot to love." badge={<span className="demo-pill">Voting opens soon</span>} />
    {q.isPending ? <Loading label="Finding bins…" /> : q.isError ? <ErrorState message={friendlyError(q.error)} onRetry={() => void q.refetch()} /> : !q.data.length ? <div className="empty-state"><h2>No bins yet.</h2><p>Be the first to share one.</p><Button asChild><Link to="/upload"><Camera /> Upload a bin</Link></Button></div> :
      <div className="bin-grid">{q.data.map(b => <Link key={b.id} to="/bin/$id" params={{ id: b.id }} className="grid-bin">{b.imageUrl && <img src={b.imageUrl} alt={b.title} loading="lazy" />}<div><strong>{b.title}</strong><p className="flex items-center gap-1"><MapPin size={13} />{b.city}, {b.country}</p><p>{categoryLabel(b.category)} · @{b.username}</p></div></Link>)}</div>}</>;
}
