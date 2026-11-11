import { createFileRoute, Link } from '@tanstack/react-router';
import { ArrowLeft, Heart, MapPin } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useDemo } from '@/components/onlybins';
import { pageHead } from '@/lib/demo';
export const Route = createFileRoute('/bin/$id')({ head: () => pageHead('Sample bin', 'A closer look at an OnlyBins fictional sample. Discover the world’s hottest bins.'), component: BinDetail });
function BinDetail() {
  const { id } = Route.useParams();
  const { bins, decisions } = useDemo();
  const bin = bins.find(item => item.id === id);
  if (!bin) return <div className="empty-state"><h2>This bin has moved on.</h2><Button asChild><Link to="/">Back to Discover</Link></Button></div>;
  return <div className="form-layout"><Button variant="ghost" asChild className="mb-5"><Link to="/"><ArrowLeft /> Back to Discover</Link></Button><div className="grid md:grid-cols-2 gap-8 items-start"><img src={bin.image} alt={bin.title} width={1024} height={1280} className="w-full rounded-2xl" /><div><span className="demo-pill">{bin.status === 'pending' ? 'Pending demo submission' : 'Fictional sample'}</span><h1 className="text-4xl mt-5">{bin.title}</h1><p className="flex gap-1 items-center text-sm text-muted-foreground mt-3"><MapPin size={15} />{bin.city}, {bin.country}</p><p className="text-sm mt-5">{bin.category}</p><p className="mt-5 leading-relaxed">{bin.caption}</p><p className="text-sm text-muted-foreground mt-5">Submitted by @{bin.username}</p><div className="side-rule" /><p className="flex gap-2 items-center"><Heart size={18} className="text-primary" /> {decisions[id] === 'love' ? 1 : 0} demo loves · {decisions[id] ? 1 : 0} decisions</p><p className="sample-note mt-5">No real community votes. Public sharing and social previews arrive in Stage 4.</p></div></div></div>;
}