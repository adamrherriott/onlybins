import { createFileRoute, Link } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { ArrowLeft, MapPin } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ErrorState, Loading, StatusPill } from '@/components/onlybins';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/use-auth';
import { getBin } from '@/lib/bins-api';
import { categoryLabel, friendlyError, pageHead } from '@/lib/bins';

export const Route = createFileRoute('/bin/$id')({ head: () => pageHead('A bin on OnlyBins', 'A closer look at one of the world’s hottest bins.'), component: BinDetail });
function BinDetail() {
  const { id } = Route.useParams();
  const { user } = useAuth();
  const q = useQuery({ queryKey: ['bin', id, user?.id], queryFn: () => getBin(id) });
  const [reason, setReason] = useState(''); const [msg, setMsg] = useState('');
  async function report(e: FormEvent) {
    e.preventDefault(); if (!user) return;
    const { error } = await supabase.from('reports').insert({ bin_id: id, reporter_id: user.id, reason: reason.trim() });
    setMsg(error ? friendlyError(error) : 'Thanks — a moderator will take a look.'); if (!error) setReason('');
  }
  if (q.isPending) return <Loading />;
  if (q.isError) return <ErrorState message={friendlyError(q.error)} onRetry={() => void q.refetch()} />;
  const bin = q.data;
  if (!bin) return <div className="empty-state"><h2>This bin has moved on.</h2><Button asChild><Link to="/">Back to Discover</Link></Button></div>;
  return <div className="form-layout"><Button variant="ghost" asChild className="mb-5"><Link to="/"><ArrowLeft /> Back to Discover</Link></Button><div className="grid md:grid-cols-2 gap-8 items-start">{bin.imageUrl && <img src={bin.imageUrl} alt={bin.title} className="w-full rounded-2xl" />}<div><StatusPill status={bin.moderation_status} /><h1 className="text-4xl mt-5">{bin.title}</h1><p className="flex gap-1 items-center text-sm text-muted-foreground mt-3"><MapPin size={15} />{bin.city}, {bin.country}</p><p className="text-sm mt-5">{categoryLabel(bin.category)}</p><p className="mt-5 leading-relaxed">{bin.caption}</p>{bin.username && <p className="text-sm text-muted-foreground mt-5">Submitted by @{bin.username}</p>}
    {user && bin.moderation_status === 'approved' && <form onSubmit={report} className="mt-6"><label className="field full">Report this bin<input required minLength={3} maxLength={300} value={reason} onChange={e => setReason(e.target.value)} placeholder="What’s wrong?" /></label><Button type="submit" variant="outline" className="mt-2">Send report</Button><p role="status" className="text-sm mt-2">{msg}</p></form>}</div></div></div>;
}
