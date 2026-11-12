import { createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { ErrorState, Loading, PageHeading } from '@/components/onlybins';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/use-auth';
import { listByStatus } from '@/lib/bins-api';
import { categoryLabel, friendlyError, pageHead, type ModerationStatus } from '@/lib/bins';

export const Route = createFileRoute('/_authenticated/moderation')({ head: () => pageHead('Moderation', 'Review OnlyBins submissions.'), component: Moderation });
function Moderation() {
  const { isAdmin, ready } = useAuth();
  const qc = useQueryClient();
  const [tab, setTab] = useState<ModerationStatus>('pending');
  const [msg, setMsg] = useState('');
  const q = useQuery({ queryKey: ['mod', tab], enabled: isAdmin, queryFn: () => listByStatus(tab) });
  const reports = useQuery({ queryKey: ['mod-reports'], enabled: isAdmin, queryFn: async () => { const { data, error } = await supabase.from('reports').select('id, bin_id, reason, created_at').eq('status', 'open').order('created_at'); if (error) throw error; return data; } });
  const act = useMutation({ mutationFn: async ({ id, action, path }: { id: string; action: string; path: string }) => { const { error } = await supabase.rpc('moderate_bin', { _bin_id: id, _action: action }); if (error) throw error; if (action === 'remove') await supabase.storage.from('bin-images').remove([path]); }, onSuccess: () => { setMsg('Done.'); void qc.invalidateQueries({ queryKey: ['mod'] }); void qc.invalidateQueries({ queryKey: ['mod-reports'] }); }, onError: e => setMsg(friendlyError(e)) });
  if (!ready) return <Loading />;
  if (!isAdmin) return <ErrorState message="This area is for OnlyBins administrators only." />;
  return <div><PageHeading title="Moderation" subtitle="Approve, reject, hide or remove submissions." />
    <div className="period-tabs" role="group">{(['pending', 'approved', 'rejected', 'hidden'] as const).map(s => <Button key={s} variant={tab === s ? 'default' : 'ghost'} onClick={() => setTab(s)}>{s}</Button>)}</div>
    <p role="status" className="text-sm my-3">{msg}</p>
    {q.isPending ? <Loading /> : q.isError ? <ErrorState message={friendlyError(q.error)} onRetry={() => void q.refetch()} /> : !q.data.length ? <p className="empty-state">Nothing here.</p> :
      q.data.map(b => <div key={b.id} className="rank-row">{b.imageUrl && <img src={b.imageUrl} alt={b.title} />}<div><h3>{b.title}</h3><p>{b.city}, {b.country} · {categoryLabel(b.category)} · @{b.username}</p><p>{b.caption}</p></div><div className="flex flex-wrap gap-2">{tab !== 'approved' && <Button size="sm" onClick={() => act.mutate({ id: b.id, action: 'approve', path: b.image_path })}>Approve</Button>}{tab === 'pending' && <Button size="sm" variant="outline" onClick={() => act.mutate({ id: b.id, action: 'reject', path: b.image_path })}>Reject</Button>}{tab === 'approved' && <Button size="sm" variant="outline" onClick={() => act.mutate({ id: b.id, action: 'hide', path: b.image_path })}>Hide</Button>}<Button size="sm" variant="destructive" onClick={() => { if (confirm('Remove permanently?')) act.mutate({ id: b.id, action: 'remove', path: b.image_path }); }}>Remove</Button></div></div>)}
    <div className="side-rule" /><h2 className="text-2xl">Open reports</h2>{reports.data?.length ? reports.data.map(r => <p key={r.id} className="text-sm mt-2">Bin {r.bin_id.slice(0, 8)} — {r.reason}</p>) : <p className="text-sm text-muted-foreground mt-2">No open reports.</p>}</div>;
}
