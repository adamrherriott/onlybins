import { createFileRoute, Link } from '@tanstack/react-router';
import { useQuery, useSuspenseQuery, queryOptions } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { ArrowLeft, MapPin } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ErrorState, Loading, StatusPill } from '@/components/onlybins';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/use-auth';
import { getBin } from '@/lib/bins-api';
import { categoryLabel, friendlyError, pageHead } from '@/lib/bins';
import { getPublicBin } from '@/lib/public-bin.functions';
import { publicBinUrl, publicBinPhotoUrl, isShareableBin } from '@/lib/bin-sharing';
import { BinSharing } from '@/components/bin-sharing';

const publicBinQuery = (id: string) => queryOptions({ queryKey: ['public-bin', id], queryFn: () => getPublicBin({ data: { id } }), staleTime: 0 });
export const Route = createFileRoute('/bin/$id')({
  loader: ({ params, context }) => context.queryClient.fetchQuery(publicBinQuery(params.id)),
  head: ({ loaderData: bin, params }) => {
    if (!isShareableBin(bin) || !bin) return {
      ...pageHead('Bin unavailable', 'This bin is not currently publicly available on OnlyBins.'),
      meta: [...pageHead('Bin unavailable', 'This bin is not currently publicly available on OnlyBins.').meta, { name: 'robots', content: 'noindex' }],
    };
    const description = [bin.city, bin.country].filter(Boolean).join(', ');
    return {
      meta: [...pageHead(bin.title, `${description ? description + '. ' : ''}Some bins deserve to be seen.`).meta,
        { property: 'og:url', content: publicBinUrl(bin.id) },
        { property: 'og:image', content: publicBinPhotoUrl(bin.id) },
        { property: 'og:image:alt', content: bin.title },
        { name: 'twitter:image', content: publicBinPhotoUrl(bin.id) },
        { name: 'twitter:title', content: `${bin.title} · OnlyBins` }],
      links: [{ rel: 'canonical', href: publicBinUrl(bin.id) }],
    };
  },
  component: BinDetail,
});
function BinDetail() {
  const { id } = Route.useParams();
  const { user, ready } = useAuth();
  const publicQuery = useSuspenseQuery(publicBinQuery(id));
  // Preserve the existing owner/admin view of hidden submissions without exposing them to public loaders or metadata.
  const q = useQuery({ queryKey: ['bin', id, user?.id], queryFn: () => getBin(id), enabled: !!user && !publicQuery.data });
  const [reason, setReason] = useState(''); const [msg, setMsg] = useState('');
  async function report(e: FormEvent) {
    e.preventDefault(); if (!user) return;
    const { error } = await supabase.from('reports').insert({ bin_id: id, reporter_id: user.id, reason: reason.trim() });
    setMsg(error ? friendlyError(error) : 'Thanks — a moderator will take a look.'); if (!error) setReason('');
  }
  if (!publicQuery.data && (!ready || (user && q.isPending))) return <Loading />;
  if (!publicQuery.data && user && q.isError) return <ErrorState message={friendlyError(q.error)} onRetry={() => void q.refetch()} />;
  const publicBin = publicQuery.data;
  const bin = publicBin ? { ...publicBin, imageUrl: `/api/public/bin-photo/${encodeURIComponent(publicBin.id)}?full=1` } : user ? q.data : null;
  if (!bin) return <div className="empty-state"><h2>This bin has moved on.</h2><Button asChild><Link to="/">Back to Discover</Link></Button></div>;
  return <div className="form-layout"><Button variant="ghost" asChild className="mb-5"><Link to="/"><ArrowLeft /> Back to Discover</Link></Button><div className="grid md:grid-cols-2 gap-8 items-start">{bin.imageUrl && <img src={bin.imageUrl} alt={bin.title} className="w-full rounded-2xl" />}<div className="min-w-0"><StatusPill status={bin.moderation_status} /><h1 className="text-4xl mt-5 break-words">{bin.title}</h1><p className="flex gap-1 items-center text-sm text-muted-foreground mt-3"><MapPin size={15} />{[bin.city, bin.country].filter(Boolean).join(', ')}</p><p className="text-sm mt-5">{categoryLabel(bin.category)}</p><p className="mt-5 leading-relaxed break-words">{bin.caption}</p>{bin.username && <p className="text-sm text-muted-foreground mt-5">Submitted by @{bin.username}</p>}
    {isShareableBin(bin) && <BinSharing key={bin.id} bin={bin} />}
    {user && bin.moderation_status === 'approved' && <form onSubmit={report} className="mt-6"><label className="field full">Report this bin<input required minLength={3} maxLength={300} value={reason} onChange={e => setReason(e.target.value)} placeholder="What’s wrong?" /></label><Button type="submit" variant="outline" className="mt-2">Send report</Button><p role="status" className="text-sm mt-2">{msg}</p></form>}</div></div></div>;
}
